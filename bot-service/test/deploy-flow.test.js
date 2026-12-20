import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { spawn } from "node:child_process";
import * as tar from "tar";
import { loadConfig, bridgeTokenFor } from "../config.js";
import { HerokuClient } from "../heroku-api.js";
import { BotStore } from "../bot-store.js";
import { BotOrchestrator } from "../bots.js";
import { startMockHeroku, logLine } from "./mock-heroku.js";

const DB = process.env.TEST_DATABASE_URL;
const SHA1 = "1".repeat(40), SHA2 = "2".repeat(40);
const MONGO = "mongodb+srv://botuser:s3cr3tpass@cluster0.example.mongodb.net/sessions";

const skip = DB ? false : "TEST_DATABASE_URL is not set (these tests need a real Postgres)";

async function setup({ heroku = {}, env = {}, latest = SHA1 } = {}) {
  const mock = await startMockHeroku(heroku);
  const config = loadConfig({
    HEROKU_API_KEY: "test-token", HEROKU_API_BASE: mock.base, DATABASE_URL: DB, DATABASE_SSL: "false",
    INTERNAL_API_KEY: "internal-secret-xyz", BOT_SESSION_MONGODB_URI: MONGO, BOT_AUTO_UPDATE: "false",
    BOT_REPO: "o/r", MARK_ONLINE: "true", ...env,
  });
  const store = BotStore.create(config);
  await store.init();
  await store.pool.query("DELETE FROM bot_deployments; DELETE FROM bot_settings;");
  const clock = { t: Date.now() };
  const prepared = [];
  const cleared = [];
  const state = { latest };
  const orch = new BotOrchestrator({
    config, store,
    heroku: new HerokuClient(config, { sleep: async () => {} }),
    now: () => clock.t,
    log: { log() {}, warn() {}, error() {} },
    latestSha: async () => { if (state.latest instanceof Error) throw state.latest; return state.latest; },
    prepare: async (cfg, opts) => {
      const sha = opts.knownSha || state.latest;
      prepared.push(sha);
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pf-"));
      fs.writeFileSync(path.join(dir, "Procfile"), "web: node esteams-command-bridge.cjs\n");
      const chunks = [];
      for await (const c of tar.c({ gzip: true, cwd: dir, portable: true }, ["Procfile"])) chunks.push(c);
      fs.rmSync(dir, { recursive: true, force: true });
      return { tarball: Buffer.concat(chunks), sha, ref: sha, bridged: true, fileCount: 1 };
    },
    clearSessionFn: async (uri, id) => { cleared.push([uri, id]); },
  });
  const drive = async (n = 1, ms = 11000) => { for (let i = 0; i < n; i++) { clock.t += ms; await orch.tick(); } };
  const finish = async () => { await mock.close(); await store.close(); };
  return { mock, orch, store, config, clock, drive, finish, prepared, cleared, state };
}

async function deployToRunning(ctx, uid = "u1", phone = "2349037524605") {
  const { id } = await ctx.orch.deployBot(uid, { label: "Test", phoneNumber: phone }, false);
  for (let i = 0; i < 12; i++) {
    await ctx.drive();
    const bot = await ctx.store.get(id);
    if (bot.phase === "running") return id;
  }
  throw new Error("never reached running: " + JSON.stringify(await ctx.store.get(id)));
}

test("full pipeline: GitHub source -> Heroku app -> config vars -> build -> release -> dyno -> pairing -> connected", { skip }, async () => {
  const ctx = await setup();
  try {
    await ctx.orch.setDeployApiKey("dev-api-key-123456", "admin1");
    const id = await deployToRunning(ctx);
    const bot = await ctx.store.get(id);
    const app = ctx.mock.state.apps.get(bot.appName);

    assert.match(bot.appName, /^esbot-[0-9a-f]{10}$/);
    assert.equal(app.stack, "container");
    assert.equal(app.formation.quantity, 1);
    assert.equal(bot.sourceSha, SHA1);
    assert.equal(bot.status, "starting");

    // Config vars: same values the old runner put in the child environment, plus the Heroku-specific ones.
    assert.equal(app.config.PHONE_NUMBER, "2349037524605");
    assert.equal(app.config.ES_TEAMS_API_KEY, "dev-api-key-123456");
    assert.equal(app.config.MONGODB_URI, MONGO);
    assert.equal(app.config.SELF_URL, app.web_url.replace(/\/$/, ""));
    assert.equal(app.config.MARK_ONLINE, "true");
    assert.equal(app.config.ESTEAMS_BRIDGE_TOKEN, bridgeTokenFor(ctx.config, bot.appName));
    assert.ok(!("PORT" in app.config));
    assert.ok(!("HEROKU_API_KEY" in app.config) && !("INTERNAL_API_KEY" in app.config) && !("DATABASE_URL" in app.config));

    // Order of Heroku API calls, and config was set before the build started.
    const seq = ctx.mock.state.calls.map((c) => `${c.method} ${c.path.replace(bot.appName, "APP")}`);
    const idx = (s) => seq.findIndex((x) => x.startsWith(s));
    assert.ok(idx("POST /apps") < idx("PATCH /apps/APP/config-vars"));
    assert.ok(idx("PATCH /apps/APP/config-vars") < idx("POST /sources"));
    assert.ok(idx("POST /sources") < idx("POST /apps/APP/builds"));
    assert.ok(idx("POST /apps/APP/builds") < idx("PATCH /apps/APP/formation/web"));
    assert.ok(ctx.mock.state.calls.every((c) => c.auth === "Bearer test-token"));
    assert.equal([...ctx.mock.state.blobs.values()][0].subarray(0, 2).toString("hex"), "1f8b");

    // Dyno comes up and the bot prints a pairing code.
    app.dynos = [{ type: "web", state: "up" }];
    app.logs.push(logLine(app.name, "Pairing Code : WXYZ-1234", ctx.clock.t));
    await ctx.drive();
    let status = await ctx.orch.getBotStatus("u1", id);
    assert.equal(status.status, "pairing");
    assert.equal(status.pairingCode, "WXYZ-1234");
    assert.ok(!("appName" in status), "normal users must not receive Heroku identifiers");

    // Pairing completes. A line containing secrets must never reach the browser.
    app.logs.push(logLine(app.name, "Connected to : 2349037524605", ctx.clock.t), logLine(app.name, `debug ${MONGO} key dev-api-key-123456`, ctx.clock.t));
    await ctx.drive(3, 31000);
    status = await ctx.orch.getBotStatus("u1", id);
    assert.equal(status.status, "connected");
    assert.equal(status.pairingCode, null);
    const dump = JSON.stringify(status.logs);
    assert.ok(!dump.includes("s3cr3tpass") && !dump.includes("dev-api-key-123456"), dump);
    assert.ok(status.logs.length > 0);

    const admin = await ctx.orch.adminListBotsForUser("u1");
    assert.equal(admin[0].appName, bot.appName);
    assert.ok(admin[0].appUrl.startsWith("https://"));
  } finally { await ctx.finish(); }
});

test("a failed build is reported as failed, with secrets removed, and is never shown as deployed", { skip }, async () => {
  const ctx = await setup({ heroku: { buildOutcome: "fail" } });
  try {
    const { id } = await ctx.orch.deployBot("u1", { label: "x", phoneNumber: "2348000000001" });
    for (let i = 0; i < 8; i++) await ctx.drive();
    const bot = await ctx.store.get(id);
    assert.equal(bot.status, "crashed");
    assert.equal(bot.phase, "failed");
    assert.match(bot.lastError, /build failed/i);
    assert.ok(!bot.lastError.includes("s3cr3tpass"), bot.lastError);
    assert.equal(ctx.mock.state.apps.get(bot.appName).formation, null, "no dyno may be started for a failed build");
    assert.equal(bot.releaseId, null);
  } finally { await ctx.finish(); }
});

test("restarting a failed deployment re-runs it on the same Heroku app instead of creating another", { skip }, async () => {
  const ctx = await setup({ heroku: { buildOutcome: "fail" } });
  try {
    const { id } = await ctx.orch.deployBot("u1", { label: "x", phoneNumber: "2348000000002" });
    for (let i = 0; i < 8; i++) await ctx.drive();
    const failed = await ctx.store.get(id);
    ctx.mock.state.buildOutcome = "succeed";
    await ctx.orch.restartBot("u1", id);
    for (let i = 0; i < 12; i++) await ctx.drive();
    const bot = await ctx.store.get(id);
    assert.equal(bot.phase, "running");
    assert.equal(bot.appName, failed.appName);
    assert.equal(ctx.mock.state.apps.size, 1);
  } finally { await ctx.finish(); }
});

test("transient failures are retried: 429 from Heroku and a failed source upload", { skip }, async () => {
  const ctx = await setup({ heroku: { rate429Times: 2, failFirstUpload: 1 } });
  try {
    const id = await deployToRunning(ctx, "u1", "2348000000003");
    assert.equal((await ctx.store.get(id)).phase, "running");
  } finally { await ctx.finish(); }
});

test("a GitHub outage is retried with backoff and fails cleanly only after the attempt limit", { skip }, async () => {
  const ctx = await setup({ env: { BOT_MAX_STEP_ATTEMPTS: "3" } });
  try {
    const { SourceError } = await import("../github-source.js");
    ctx.orch.prepare = async () => { throw new SourceError("Could not reach GitHub.", "github_unavailable", { retryable: true }); };
    const { id } = await ctx.orch.deployBot("u1", { label: "x", phoneNumber: "2348000000004" });
    await ctx.drive();
    let bot = await ctx.store.get(id);
    assert.equal(bot.phase, "prepare");
    assert.equal(bot.attempts, 1);
    assert.equal(ctx.mock.state.apps.size, 0, "no Heroku app is created before the source is known good");
    await ctx.drive(3, 60000);
    bot = await ctx.store.get(id);
    assert.equal(bot.phase, "failed");
    assert.match(bot.lastError, /gave up after 3 attempts/);
  } finally { await ctx.finish(); }
});

test("capacity rules: one per user, one per number, global cap, admins exempt from the per-user cap", { skip }, async () => {
  const ctx = await setup({ env: { BOT_MAX_ACTIVE: "3" } });
  try {
    await ctx.orch.deployBot("u1", { phoneNumber: "2348000000011" });
    await assert.rejects(() => ctx.orch.deployBot("u1", { phoneNumber: "2348000000012" }), /only deploy 1 instance/);
    await assert.rejects(() => ctx.orch.deployBot("u2", { phoneNumber: "2348000000011" }), /already has a deployment/);
    await ctx.orch.deployBot("admin", { phoneNumber: "2348000000013" }, true);
    await ctx.orch.deployBot("admin", { phoneNumber: "2348000000014" }, true);
    await assert.rejects(() => ctx.orch.deployBot("u3", { phoneNumber: "2348000000015" }), /limit reached/);
    await assert.rejects(() => ctx.orch.deployBot("u9", { phoneNumber: "12" }), /valid phone number/);
  } finally { await ctx.finish(); }
});

test("simultaneous duplicate deploy requests create exactly one deployment", { skip }, async () => {
  const ctx = await setup();
  try {
    const results = await Promise.allSettled(Array.from({ length: 6 }, () => ctx.orch.deployBot("u1", { phoneNumber: "2348000000021" })));
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal((await ctx.store.listForUid("u1")).length, 1);
  } finally { await ctx.finish(); }
});

test("hourly deploy limiter and owner isolation", { skip }, async () => {
  const ctx = await setup({ env: { BOT_DEPLOYS_PER_HOUR: "2", BOT_MAX_PER_USER: "9" } });
  try {
    await ctx.orch.deployBot("u1", { phoneNumber: "2348000000031" });
    await ctx.orch.deployBot("u1", { phoneNumber: "2348000000032" });
    await assert.rejects(() => ctx.orch.deployBot("u1", { phoneNumber: "2348000000033" }), (e) => e.status === 429);
    const [mine] = await ctx.store.listForUid("u1");
    await assert.rejects(() => ctx.orch.getBotStatus("someone-else", mine.id), /not found/);
    await assert.rejects(() => ctx.orch.stopBot("someone-else", mine.id), /not found/);
    await assert.rejects(() => ctx.orch.deleteBot("someone-else", mine.id), /not found/);
  } finally { await ctx.finish(); }
});

test("expired Heroku credentials pause work without failing deployments and block new ones with a generic message", { skip }, async () => {
  const ctx = await setup();
  try {
    const { id } = await ctx.orch.deployBot("u1", { phoneNumber: "2348000000041" });
    ctx.mock.state.token = "rotated-away";
    await ctx.drive();
    const bot = await ctx.store.get(id);
    assert.notEqual(bot.phase, "failed");
    assert.match(bot.lastError, /paused/i);
    assert.equal(ctx.orch.heroku.authState, "expired");
    await assert.rejects(() => ctx.orch.deployBot("u2", { phoneNumber: "2348000000042" }), (e) => e.status === 503 && !/heroku|token/i.test(e.message));
    assert.equal(ctx.orch.herokuStatus().authState, "expired");
    assert.ok(!JSON.stringify(ctx.orch.herokuStatus()).includes("test-token"));
  } finally { await ctx.finish(); }
});

test("deploys are refused rather than falling back to Heroku's ephemeral disk when no session database is configured", { skip }, async () => {
  const ctx = await setup({ env: { BOT_SESSION_MONGODB_URI: "" } });
  try {
    await assert.rejects(() => ctx.orch.deployBot("u1", { phoneNumber: "2348000000051" }), (e) => e.status === 503);
    assert.equal(ctx.orch.herokuStatus().sessionStorage, "missing");
  } finally { await ctx.finish(); }
});

test("stop scales to zero, restart brings it back, delete removes the app and clears the stored session", { skip }, async () => {
  const ctx = await setup();
  try {
    const id = await deployToRunning(ctx);
    const app = ctx.mock.state.apps.get((await ctx.store.get(id)).appName);
    await ctx.orch.stopBot("u1", id);
    assert.equal(app.formation.quantity, 0);
    assert.equal((await ctx.store.get(id)).status, "stopped");
    await ctx.drive(2);
    assert.equal((await ctx.store.get(id)).status, "stopped", "a stopped bot is not polled back to life");

    await ctx.orch.restartBot("u1", id);
    assert.equal(app.formation.quantity, 1);
    assert.equal((await ctx.store.get(id)).status, "starting");

    await ctx.orch.deleteBot("u1", id);
    assert.equal(ctx.mock.state.apps.size, 0);
    assert.equal(await ctx.store.get(id), null);
    assert.deepEqual(ctx.cleared, [[MONGO, "2349037524605"]]);
  } finally { await ctx.finish(); }
});

test("restart re-applies config vars so a changed deploy API key reaches the bot", { skip }, async () => {
  const ctx = await setup();
  try {
    await ctx.orch.setDeployApiKey("old-key-1234567", "a");
    const id = await deployToRunning(ctx);
    const app = ctx.mock.state.apps.get((await ctx.store.get(id)).appName);
    assert.equal(app.config.ES_TEAMS_API_KEY, "old-key-1234567");
    await ctx.orch.setDeployApiKey("new-key-7654321", "a");
    await ctx.orch.restartBot("u1", id);
    assert.equal(app.config.ES_TEAMS_API_KEY, "new-key-7654321");
  } finally { await ctx.finish(); }
});

test("repeated invalid-session signals trigger a dyno restart for a fresh pairing code, up to the limit", { skip }, async () => {
  const ctx = await setup({ env: { BOT_MAX_AUTO_REPAIRS: "1" } });
  try {
    const id = await deployToRunning(ctx);
    const app = ctx.mock.state.apps.get((await ctx.store.get(id)).appName);
    app.dynos = [{ type: "web", state: "up" }];
    app.logs.push(...Array(3).fill(0).map(() => logLine(app.name, "Delete Session and Scan again", ctx.clock.t)));
    await ctx.drive();
    let bot = await ctx.store.get(id);
    assert.equal(bot.repairCount, 1);
    assert.equal(bot.status, "starting");
    assert.ok(ctx.mock.state.calls.some((c) => c.method === "DELETE" && c.path.endsWith("/dynos")));

    ctx.clock.t += 20000;
    app.logs.push(...Array(3).fill(0).map(() => logLine(app.name, "Delete Session and Scan again", ctx.clock.t)));
    await ctx.drive(1, 1000);
    bot = await ctx.store.get(id);
    assert.equal(bot.phase, "stopped", "after the repair limit the dyno is scaled down instead of looping");
    assert.equal(app.formation.quantity, 0);
  } finally { await ctx.finish(); }
});

test("a banned number is not retried: the dyno is scaled to zero and the reason is shown", { skip }, async () => {
  const ctx = await setup();
  try {
    const id = await deployToRunning(ctx);
    const app = ctx.mock.state.apps.get((await ctx.store.get(id)).appName);
    app.dynos = [{ type: "web", state: "up" }];
    app.logs.push(logLine(app.name, "ACCOUNT BANNED", ctx.clock.t));
    await ctx.drive();
    const bot = await ctx.store.get(id);
    assert.equal(bot.status, "disconnected");
    assert.match(bot.lastError, /banned/);
    assert.equal(app.formation.quantity, 0);
  } finally { await ctx.finish(); }
});

test("a new bot commit rebuilds running deployments in place and the admin template status reflects it", { skip }, async () => {
  const ctx = await setup();
  try {
    const id = await deployToRunning(ctx);
    const before = await ctx.store.get(id);
    let tpl = await ctx.orch.getTemplateStatus();
    assert.equal(tpl.upToDate, true);
    assert.equal(tpl.currentSha, SHA1);

    ctx.state.latest = SHA2;
    tpl = await ctx.orch.getTemplateStatus();
    assert.equal(tpl.upToDate, false);
    const res = await ctx.orch.checkForUpdates();
    assert.equal(res.updated, true);
    assert.equal(res.restarted, 1);
    for (let i = 0; i < 12; i++) await ctx.drive();
    const after = await ctx.store.get(id);
    assert.equal(after.sourceSha, SHA2);
    assert.notEqual(after.buildId, before.buildId);
    assert.equal(after.appName, before.appName);
    assert.equal(after.phase, "running");
    assert.equal((await ctx.orch.checkForUpdates()).updated, false);

    ctx.state.latest = new Error("GitHub down");
    const down = await ctx.orch.getTemplateStatus();
    assert.match(down.latestShaError, /GitHub down/);
  } finally { await ctx.finish(); }
});

test("stored deploy API key is encrypted in Postgres and only a boolean leaves the service", { skip }, async () => {
  const ctx = await setup();
  try {
    assert.equal(await ctx.orch.deployApiKeyConfigured(), false);
    await ctx.orch.setDeployApiKey("plain-key-abcdefgh", "admin1");
    const { rows } = await ctx.store.pool.query("SELECT value FROM bot_settings");
    assert.ok(!rows[0].value.includes("plain-key"));
    assert.equal(await ctx.orch.deployApiKeyConfigured(), true);
  } finally { await ctx.finish(); }
});

test("no deployment code path touches Firebase: the service has no firebase module installed or imported", { skip }, async () => {
  assert.equal(fs.existsSync(new URL("../node_modules/firebase-admin", import.meta.url)), false);
});

// -------------------------------------------------------------------- command bridge over HTTP (real bridge file, fake Baileys)
test("the real command bridge serves wacheck and channel reactions over HTTP, authenticated per app, without disturbing the bot's own server", { skip }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bridge-"));
  const bakeries = path.join(dir, "node_modules/@whiskeysockets/baileys");
  fs.mkdirSync(bakeries, { recursive: true });
  fs.writeFileSync(path.join(bakeries, "index.js"), `
    function makeWASocket() { return {
      onWhatsApp: async (n) => [{ exists: n.endsWith("1"), jid: n + "@s.whatsapp.net" }],
      newsletterMetadata: async () => ({ id: "120363@newsletter" }),
      newsletterReactMessage: async (jid, id, emoji) => { global.__reacted = [jid, id, emoji]; },
      sendMessage: async () => ({ key: { id: "k" } }), ev: { on() {}, off() {} } }; }
    module.exports = { default: makeWASocket, makeWASocket };`);
  fs.writeFileSync(path.join(dir, "index.js"), `
    const http = require("http"); const { default: mk } = require("@whiskeysockets/baileys"); mk({});
    http.createServer((q, r) => { r.writeHead(200, { "Content-Type": "text/plain" }); r.end("ES TEAMS V1 IS ACTIVE\\n"); })
      .listen(process.env.PORT, "127.0.0.1", () => console.log("Server listening on port " + process.env.PORT));`);
  fs.copyFileSync(new URL("../command-bridge.cjs", import.meta.url), path.join(dir, "esteams-command-bridge.cjs"));

  const port = 20000 + Math.floor(Math.random() * 20000);
  const config = loadConfig({ INTERNAL_API_KEY: "internal-secret-xyz", DATABASE_URL: DB, DATABASE_SSL: "false" });
  const token = bridgeTokenFor(config, "esbot-bridgetest");
  const child = spawn("node", ["esteams-command-bridge.cjs"], { cwd: dir, env: { ...process.env, PORT: String(port), ESTEAMS_BRIDGE_TOKEN: token }, stdio: ["ignore", "pipe", "pipe"] });
  await new Promise((resolve, reject) => { child.stdout.on("data", (d) => /listening/.test(String(d)) && resolve()); child.on("exit", () => reject(new Error("bridge exited"))); setTimeout(() => reject(new Error("bridge start timeout")), 8000); });

  const store = BotStore.create(config);
  await store.init();
  await store.pool.query("DELETE FROM bot_deployments");
  const orch = new BotOrchestrator({ config, store, heroku: new HerokuClient(config), log: { log() {}, warn() {}, error() {} } });
  try {
    const base = `http://127.0.0.1:${port}`;
    assert.equal(await (await fetch(base + "/")).text(), "ES TEAMS V1 IS ACTIVE\n");
    assert.equal((await fetch(base + "/__esteams/cmd", { method: "POST", body: "{}" })).status, 401);
    assert.equal((await fetch(base + "/__esteams/cmd", { method: "POST", headers: { "x-esteams-bridge-token": "wrong" }, body: "{}" })).status, 401);
    assert.equal((await fetch(base + "/__esteams/cmd", { method: "GET", headers: { "x-esteams-bridge-token": token } })).status, 405);

    const now = Date.now();
    await store.pool.query(
      `INSERT INTO bot_deployments (id,uid,label,phone_number,status,phase,app_name,app_url,phase_started_at,next_check_at,created_at,updated_at)
       VALUES ('b1','u1','t','2349037524601','connected','running','esbot-bridgetest',$1,$2,$2,$2,$2)`, [base, now]);
    assert.deepEqual(await orch.checkWhatsAppNumber("2348011111111"), { exists: true, jid: "2348011111111@s.whatsapp.net" });
    assert.equal((await orch.checkWhatsAppNumber("2348011111112")).exists, false);
    const reacted = await orch.sendBotChannelReact("u1", "b1", { link: "https://whatsapp.com/channel/0029VaoYmHz9MF98STZg4w1h/123", emoji: null, mode: "native" });
    assert.equal(reacted.ok, true);
    assert.ok(["\u{1F64F}", "\u2764\uFE0F", "\u{1F44D}", "\u{1F92D}", "\u{1F632}"].includes(reacted.emoji));
    await assert.rejects(() => orch.sendBotChannelReact("u1", "b1", { link: "https://evil.example/x" }), /valid|not a valid/i);
    await assert.rejects(() => orch.sendBotChannelReact("u2", "b1", { link: "https://whatsapp.com/channel/0029VaoYmHz9MF98STZg4w1h/1" }), /not found/);

    await store.pool.query("UPDATE bot_deployments SET app_name='esbot-other'"); // token is bound to the app name
    await assert.rejects(() => orch.checkWhatsAppNumber("2348011111111"), /./);
  } finally {
    child.kill();
    await store.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
