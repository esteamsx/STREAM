import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { spawn } from "node:child_process";
import { packDirectoryToTarGz } from "../tar-pack.js";
import { SourceStoreError } from "../source-store.js";
import { loadConfig, bridgeTokenFor } from "../config.js";
import { HerokuClient } from "../heroku-api.js";
import { BotStore } from "../bot-store.js";
import { BotOrchestrator } from "../bots.js";
import { startMockHeroku, logLine } from "./mock-heroku.js";

const DB = process.env.TEST_DATABASE_URL;
const SHA1 = "1".repeat(40), SHA2 = "2".repeat(40);
const V1 = "0123456789abcdef", V2 = "fedcba9876543210";
const MONGO = "mongodb+srv://botuser:s3cr3tpass@cluster0.example.mongodb.net/sessions";

const skip = DB ? false : "TEST_DATABASE_URL is not set (these tests need a real Postgres)";

async function setup({ heroku = {}, env = {}, latest = SHA1 } = {}) {
  const mock = await startMockHeroku(heroku);
  const config = loadConfig({
    HEROKU_API_KEY: "test-token", HEROKU_API_BASE: mock.base, DATABASE_URL: DB, DATABASE_SSL: "false",
    INTERNAL_API_KEY: "internal-secret-xyz", BOT_SESSION_MONGODB_URI: MONGO,
    MARK_ONLINE: "true", ...env,
  });
  const store = BotStore.create(config);
  await store.init();
  await store.pool.query("DELETE FROM bot_deployments; DELETE FROM bot_settings; DELETE FROM bot_audit; DELETE FROM bot_notifications; DELETE FROM bot_used_nonces; DELETE FROM bot_source_versions;");
  await store.saveGitHubSourceVersion({ id: V1, originalName: "https://github.com/esteamsx/STREAM", sizeBytes: 0, sha256: SHA1, fileCount: 0, unpackedBytes: 0, packageName: "main", uploadedBy: "test", uploadedAt: Date.now(), settingValue: JSON.stringify({ url: "https://github.com/esteamsx/STREAM", branch: "main", commitSha: SHA1 }) });
  const clock = { t: Date.now() };
  const prepared = [];
  const cleared = [];
  const state = { latest, sourceError: null };
  const orch = new BotOrchestrator({
    config, store,
    heroku: new HerokuClient(config, { sleep: async () => {} }),
    now: () => clock.t,
    log: { log() {}, warn() {}, error() {} },
    sourceStore: {
      storageStatus: () => ({ ready: true }),
      async getActiveSourceVersion() { return store.getActiveSourceVersion(); },
      async prepareBundle({ versionId } = {}) {
        if (state.sourceError) throw state.sourceError;
        const sha = state.latest;
        prepared.push(sha);
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pf-"));
        fs.writeFileSync(path.join(dir, "Procfile"), "web: node esteams-command-bridge.cjs\n");
        const { tarball } = packDirectoryToTarGz(dir);
        fs.rmSync(dir, { recursive: true, force: true });
        return { tarball, sha, versionId: versionId || V1, versionNo: versionId === V2 ? 2 : 1, bridged: true, fileCount: 1 };
      },
    },
    clearSessionFn: async (uri, id) => { cleared.push([uri, id]); },
  });
  const drive = async (n = 1, ms = 11000) => { for (let i = 0; i < n; i++) { clock.t += ms; await orch.tick(); } };
  const finish = async () => { await mock.close(); await store.close(); };
  return { mock, orch, store, config, clock, drive, finish, prepared, cleared, state };
}

async function deployToRunning(ctx, uid = "u1", phone = "2349037524605") {
  const { id } = await ctx.orch.deployBot(uid, { label: "Test", phoneNumber: phone }, { plan: "premium" });
  for (let i = 0; i < 12; i++) {
    await ctx.drive();
    const bot = await ctx.store.get(id);
    if (bot.phase === "running") return id;
  }
  throw new Error("never reached running: " + JSON.stringify(await ctx.store.get(id)));
}

test("full pipeline: saved GitHub commit -> Heroku app -> config vars -> build -> release -> dyno -> pairing -> connected", { skip }, async () => {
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

    // Config vars preserve the existing bot environment and Heroku-specific values.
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

test("transient failures are retried: Heroku 429 and a failed upload to Heroku's build-source API", { skip }, async () => {
  const ctx = await setup({ heroku: { rate429Times: 2, failFirstUpload: 1 } });
  try {
    const id = await deployToRunning(ctx, "u1", "2348000000003");
    assert.equal((await ctx.store.get(id)).phase, "running");
  } finally { await ctx.finish(); }
});

test("a missing or invalid bot source fails the deployment cleanly, without creating a Heroku app", { skip }, async () => {
  const ctx = await setup();
  try {
    ctx.state.sourceError = new SourceStoreError("The active GitHub bot source has no package.json.", 503, "invalid_source");
    const { id } = await ctx.orch.deployBot("u1", { label: "x", phoneNumber: "2348000000004" });
    await ctx.drive();
    const bot = await ctx.store.get(id);
    assert.equal(bot.phase, "failed");
    assert.match(bot.lastError, /no package\.json/);
    assert.equal(ctx.mock.state.apps.size, 0, "no Heroku app is created before the source is known good");
  } finally { await ctx.finish(); }
});

test("with no active GitHub source snapshot, creating a server is refused with a generic message", { skip }, async () => {
  const ctx = await setup();
  try {
    await ctx.store.pool.query("UPDATE bot_source_versions SET is_active = false");
    await assert.rejects(() => ctx.orch.deployBot("u1", { phoneNumber: "2348000000005" }), (e) => e.status === 503 && !/zip|source|disk/i.test(e.message));
  } finally { await ctx.finish(); }
});

test("plan limits: Free 1, Premium 5, Business Premium 15, admins unlimited; one per number; global cap", { skip }, async () => {
  const ctx = await setup({ env: { BOT_MAX_ACTIVE: "40", BOT_DEPLOYS_PER_HOUR: "1000" } });
  try {
    await ctx.orch.deployBot("u1", { phoneNumber: "2348000000011" }, { plan: "free" });
    await assert.rejects(() => ctx.orch.deployBot("u1", { phoneNumber: "2348000000012" }, { plan: "free" }), /plan allows 1 server/);
    await assert.rejects(() => ctx.orch.deployBot("u2", { phoneNumber: "2348000000011" }, { plan: "free" }), /already has a server/);
    for (let i = 0; i < 5; i++) await ctx.orch.deployBot("p1", { phoneNumber: `234800001000${i}` }, { plan: "premium" });
    await assert.rejects(() => ctx.orch.deployBot("p1", { phoneNumber: "2348000010009" }, { plan: "premium" }), /plan allows 5 servers/);
    for (let i = 0; i < 15; i++) await ctx.orch.deployBot("b1", { phoneNumber: `23480002${String(i).padStart(4, "0")}` }, { plan: "business" });
    await assert.rejects(() => ctx.orch.deployBot("b1", { phoneNumber: "2348000299999" }, { plan: "business" }), /plan allows 15 servers/);
    for (let i = 0; i < 3; i++) await ctx.orch.deployBot("admin", { phoneNumber: `23480003000${i}` }, { isAdmin: true });
    await assert.rejects(() => ctx.orch.deployBot("u9", { phoneNumber: "12" }), /valid phone number/);
    // A deleted server frees its slot
    const [mine] = await ctx.store.listForUid("u1");
    await ctx.orch.deleteBot("u1", mine.id);
    await ctx.orch.deployBot("u1", { phoneNumber: "2348000000013" }, { plan: "free" });
  } finally { await ctx.finish(); }
});

test("global capacity is enforced regardless of plan", { skip }, async () => {
  const ctx = await setup({ env: { BOT_MAX_ACTIVE: "2" } });
  try {
    await ctx.orch.deployBot("a", { phoneNumber: "2348000000061" }, { plan: "premium" });
    await ctx.orch.deployBot("b", { phoneNumber: "2348000000062" }, { plan: "premium" });
    await assert.rejects(() => ctx.orch.deployBot("c", { phoneNumber: "2348000000063" }, { plan: "premium" }), /capacity/);
  } finally { await ctx.finish(); }
});

test("concurrent creations can never exceed a plan's limit", { skip }, async () => {
  const ctx = await setup();
  try {
    const results = await Promise.allSettled(Array.from({ length: 8 }, (_, i) => ctx.orch.deployBot("race", { phoneNumber: `23480004000${i}` }, { plan: "premium" })));
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 5);
    assert.equal((await ctx.store.listForUid("race")).length, 5);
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
  const ctx = await setup({ env: { BOT_DEPLOYS_PER_HOUR: "2" } });
  try {
    await ctx.orch.deployBot("u1", { phoneNumber: "2348000000031" }, { plan: "business" });
    await ctx.orch.deployBot("u1", { phoneNumber: "2348000000032" }, { plan: "business" });
    await assert.rejects(() => ctx.orch.deployBot("u1", { phoneNumber: "2348000000033" }, { plan: "business" }), (e) => e.status === 429);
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

    const sessionId = (await ctx.store.get(id)).sessionId;
    assert.equal(sessionId, `srv_${id}`, "every new server has its own session id");
    await ctx.orch.deleteBot("u1", id);
    assert.equal(ctx.mock.state.apps.size, 0);
    assert.equal(await ctx.store.get(id), null);
    assert.deepEqual(ctx.cleared, [[MONGO, sessionId]], "the server's own session is cleared, keyed by server not by phone number");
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

test("a new source version never rebuilds existing servers; an explicit Redeploy rebuilds from the active version", { skip }, async () => {
  const ctx = await setup();
  try {
    const id = await deployToRunning(ctx);
    const before = await ctx.store.get(id);
    assert.equal(before.sourceVersionNo, 1);
    await ctx.store.saveGitHubSourceVersion({ id: V2, originalName: "https://github.com/esteamsx/STREAM", sizeBytes: 0, sha256: SHA2, fileCount: 0, unpackedBytes: 0, packageName: "main", uploadedBy: "test", uploadedAt: Date.now(), settingValue: JSON.stringify({ url: "https://github.com/esteamsx/STREAM", branch: "main", commitSha: SHA2 }) });
    ctx.state.latest = SHA2;
    await ctx.drive(6);
    assert.equal((await ctx.store.get(id)).buildId, before.buildId, "saving a new snapshot does not touch running servers");
    await ctx.orch.restartBot("u1", id);
    assert.equal((await ctx.store.get(id)).buildId, before.buildId, "a plain restart does not rebuild either");

    await ctx.orch.redeployBot("u1", id);
    for (let i = 0; i < 12; i++) await ctx.drive();
    const after = await ctx.store.get(id);
    assert.equal(after.sourceSha, SHA2);
    assert.equal(after.sourceVersionNo, 2);
    assert.notEqual(after.buildId, before.buildId);
    assert.equal(after.appName, before.appName, "redeploy reuses the same Heroku app");
    assert.equal(after.phase, "running");
  } finally { await ctx.finish(); }
});

test("a free server's 5-day clock starts when it first goes live, and Premium servers get none", { skip }, async () => {
  const ctx = await setup();
  try {
    const { id } = await ctx.orch.deployBot("f1", { phoneNumber: "2348000000071" }, { plan: "free" });
    assert.equal((await ctx.store.get(id)).expiresAt, null, "nothing counts down while it is still building");
    for (let i = 0; i < 12; i++) await ctx.drive();
    const bot = await ctx.store.get(id);
    assert.ok(bot.activatedAt);
    assert.equal(bot.expiresAt, bot.activatedAt + 5 * 24 * 3600 * 1000);
    const pid = await deployToRunning(ctx, "pp", "2348000000072");
    assert.equal((await ctx.store.get(pid)).expiresAt, null);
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

// ======================================================================================================
// Server slots: buy first, deploy later. Names and session ids are system-assigned.
// ======================================================================================================
test("a purchased server is an empty slot named by the system: no number, no Heroku app, no build", { skip }, async () => {
  const ctx = await setup();
  try {
    const a = await ctx.orch.createServerSlot("u1", { plan: "premium" });
    const b = await ctx.orch.createServerSlot("u1", { plan: "premium" });
    assert.deepEqual([a.name, b.name], ["Server 1", "Server 2"]);
    await ctx.drive(3);
    assert.equal(ctx.mock.state.apps.size, 0, "nothing is built for an empty slot");
    const list = await ctx.orch.listBotsForUser("u1");
    assert.deepEqual(list.map((x) => [x.name, x.assigned, x.status, x.phoneNumber]), [["Server 1", false, "unassigned", null], ["Server 2", false, "unassigned", null]]);
    assert.ok(!list.some((x) => "appName" in x));
    // slots count towards the plan limit but not towards the active-bot cap
    assert.equal((await ctx.orch.capInfo("u1", "premium")).mine, 2);
    assert.equal(await ctx.orch.countActiveBots(), 0);
  } finally { await ctx.finish(); }
});

test("slot numbers are sequential per user, independent between users, and a freed number is reused", { skip }, async () => {
  const ctx = await setup();
  try {
    const s = [];
    for (let i = 0; i < 3; i++) s.push(await ctx.orch.createServerSlot("u1", { plan: "premium" }));
    assert.equal((await ctx.orch.createServerSlot("u2", { plan: "premium" })).name, "Server 1");
    await ctx.orch.deleteBot("u1", s[1].id);
    assert.equal((await ctx.orch.createServerSlot("u1", { plan: "premium" })).name, "Server 2", "Server 2 was freed");
    assert.equal((await ctx.orch.createServerSlot("u1", { plan: "premium" })).name, "Server 4");
  } finally { await ctx.finish(); }
});

test("plan limits apply to slots, even under concurrent purchases", { skip }, async () => {
  const ctx = await setup();
  try {
    const res = await Promise.allSettled(Array.from({ length: 8 }, () => ctx.orch.createServerSlot("u1", { plan: "free" })));
    assert.equal(res.filter((r) => r.status === "fulfilled").length, 1, "Free allows exactly one");
    assert.match(String(res.find((r) => r.status === "rejected").reason.message), /plan allows 1 server/);
    const pr = await Promise.allSettled(Array.from({ length: 9 }, () => ctx.orch.createServerSlot("p1", { plan: "premium" })));
    assert.equal(pr.filter((r) => r.status === "fulfilled").length, 5);
    const nums = (await ctx.orch.listBotsForUser("p1")).map((b) => b.serverNo).sort();
    assert.deepEqual(nums, [1, 2, 3, 4, 5], "no duplicate numbers even under races");
  } finally { await ctx.finish(); }
});

test("deploying onto a slot: its own session id reaches the bot, and the slot keeps its name and identity", { skip }, async () => {
  const ctx = await setup();
  try {
    const slot = await ctx.orch.createServerSlot("u1", { plan: "premium" });
    const other = await ctx.orch.createServerSlot("u1", { plan: "premium" });
    const r = await ctx.orch.deployToServer("u1", slot.id, { phoneNumber: "+234 903 752 4605" });
    assert.equal(r.name, "Server 1");
    for (let i = 0; i < 12; i++) { await ctx.drive(); if ((await ctx.store.get(slot.id)).phase === "running") break; }
    const bot = await ctx.store.get(slot.id);
    assert.equal(bot.phase, "running");
    assert.equal(bot.serverNo, 1);
    assert.equal(bot.label, "Server 1");
    const app = ctx.mock.state.apps.get(bot.appName);
    assert.equal(app.config.PHONE_NUMBER, "2349037524605");
    assert.equal(app.config.SESSION_ID, `srv_${slot.id}`);
    assert.equal(ctx.mock.state.apps.size, 1, "the other slot got no app");
    assert.equal((await ctx.store.get(other.id)).phase, "empty");
    // already occupied
    await assert.rejects(() => ctx.orch.deployToServer("u1", slot.id, { phoneNumber: "2348000000099" }), /already has a bot/);
    // the same number cannot run on two servers
    await assert.rejects(() => ctx.orch.deployToServer("u1", other.id, { phoneNumber: "2349037524605" }), /already used by another server/);
    // ownership
    await assert.rejects(() => ctx.orch.deployToServer("u2", other.id, { phoneNumber: "2348000000098" }), /Server not found/);
    await assert.rejects(() => ctx.orch.deployToServer("u1", other.id, { phoneNumber: "12" }), /valid phone number/);
  } finally { await ctx.finish(); }
});

test("simultaneous deploy requests for one slot start exactly one deployment", { skip }, async () => {
  const ctx = await setup();
  try {
    const slot = await ctx.orch.createServerSlot("u1", { plan: "premium" });
    const res = await Promise.allSettled([1, 2, 3, 4].map((i) => ctx.orch.deployToServer("u1", slot.id, { phoneNumber: `23480000000${i}0` })));
    assert.equal(res.filter((r) => r.status === "fulfilled").length, 1);
  } finally { await ctx.finish(); }
});

test("an empty slot cannot be started, restarted, stopped or redeployed", { skip }, async () => {
  const ctx = await setup();
  try {
    const slot = await ctx.orch.createServerSlot("u1", { plan: "premium" });
    for (const op of ["startBot", "restartBot", "redeployBot", "stopBot", "repairBot", "unlinkBot"]) {
      await assert.rejects(() => ctx.orch[op]("u1", slot.id), /Choose a WhatsApp number|Nothing is deployed|no number linked/, op);
    }
    assert.equal(ctx.mock.state.apps.size, 0);
  } finally { await ctx.finish(); }
});

test("each server has its own session: deleting one never clears another's, and legacy servers keep the phone-number key", { skip }, async () => {
  const ctx = await setup();
  try {
    const a = await ctx.orch.createServerSlot("u1", { plan: "premium" });
    const b = await ctx.orch.createServerSlot("u1", { plan: "premium" });
    await ctx.orch.deployToServer("u1", a.id, { phoneNumber: "2348000000001" });
    await ctx.orch.deployToServer("u1", b.id, { phoneNumber: "2348000000002" });
    const [A, B] = [await ctx.store.get(a.id), await ctx.store.get(b.id)];
    assert.notEqual(A.sessionId, B.sessionId);
    await ctx.orch.deleteBot("u1", a.id);
    assert.deepEqual(ctx.cleared.map((c) => c[1]), [A.sessionId]);
    // a row created before this feature has no session id and is keyed by its number
    await ctx.store.pool.query("UPDATE bot_deployments SET session_id = NULL WHERE id = $1", [b.id]);
    await ctx.orch.deleteBot("u1", b.id);
    assert.deepEqual(ctx.cleared.map((c) => c[1]), [A.sessionId, "2348000000002"]);
  } finally { await ctx.finish(); }
});

test("WhatsApp logout: the dyno is stopped, nothing is retried automatically, and the reason is shown", { skip }, async () => {
  const ctx = await setup();
  try {
    const slot = await ctx.orch.createServerSlot("u1", { plan: "premium" });
    await ctx.orch.deployToServer("u1", slot.id, { phoneNumber: "2349037524605" });
    for (let i = 0; i < 12; i++) { await ctx.drive(); if ((await ctx.store.get(slot.id)).phase === "running") break; }
    const app = ctx.mock.state.apps.get((await ctx.store.get(slot.id)).appName);
    app.dynos = [{ type: "web", state: "up" }];
    app.logs.push(logLine(app.name, "Connected to : 2349037524605", ctx.clock.t));
    await ctx.drive(2, 31000);
    assert.equal((await ctx.store.get(slot.id)).status, "connected");
    app.logs.push(logLine(app.name, "This device was logged out from WhatsApp (Linked Devices) and the saved session was cleared. Not retrying automatically, because repeated login attempts risk a ban. To link again, restart the service once and enter the new pairing code.", ctx.clock.t));
    const restartsBefore = ctx.mock.state.calls.filter((c) => /DELETE \/apps\/[^/]+\/dynos/.test(`${c.method} ${c.path}`)).length;
    await ctx.drive(3, 301000); // a connected server is re-checked every 5 minutes
    const bot = await ctx.store.get(slot.id);
    assert.equal(bot.status, "needs_repair");
    assert.equal(bot.phase, "stopped");
    assert.equal(app.formation.quantity, 0, "the dyno is stopped");
    assert.equal(bot.repairCount, 0, "no automatic repair restarts were attempted");
    assert.equal(ctx.mock.state.calls.filter((c) => /DELETE \/apps\/[^/]+\/dynos/.test(`${c.method} ${c.path}`)).length, restartsBefore);
    assert.match((await ctx.orch.getBotStatus("u1", slot.id)).lastError, /Re-pair/);
  } finally { await ctx.finish(); }
});

test("Re-pair clears only this server's session, restarts it, and is limited to 3 per hour", { skip }, async () => {
  const ctx = await setup();
  try {
    const slot = await ctx.orch.createServerSlot("u1", { plan: "premium" });
    await ctx.orch.deployToServer("u1", slot.id, { phoneNumber: "2349037524605" });
    for (let i = 0; i < 12; i++) { await ctx.drive(); if ((await ctx.store.get(slot.id)).phase === "running") break; }
    const sid = (await ctx.store.get(slot.id)).sessionId;
    for (let i = 0; i < 3; i++) await ctx.orch.repairBot("u1", slot.id);
    assert.deepEqual(ctx.cleared.map((c) => c[1]), [sid, sid, sid]);
    assert.equal((await ctx.store.get(slot.id)).status, "starting");
    await assert.rejects(() => ctx.orch.repairBot("u1", slot.id), /3 times in the last hour/);
    assert.equal(ctx.cleared.length, 3, "a refused re-pair does not touch the session");
    await assert.rejects(() => ctx.orch.repairBot("u2", slot.id), /Server not found/);
  } finally { await ctx.finish(); }
});

test("Unlink returns the slot to empty (session cleared, app stopped) and the slot can take another number", { skip }, async () => {
  const ctx = await setup();
  try {
    const slot = await ctx.orch.createServerSlot("u1", { plan: "premium" });
    await ctx.orch.deployToServer("u1", slot.id, { phoneNumber: "2349037524605" });
    for (let i = 0; i < 12; i++) { await ctx.drive(); if ((await ctx.store.get(slot.id)).phase === "running") break; }
    const before = await ctx.store.get(slot.id);
    const app = ctx.mock.state.apps.get(before.appName);
    await ctx.orch.unlinkBot("u1", slot.id);
    const after = await ctx.store.get(slot.id);
    assert.equal(after.phase, "empty");
    assert.equal(after.phoneNumber, null);
    assert.equal(after.serverNo, before.serverNo, "same slot, same name");
    assert.equal(app.formation.quantity, 0);
    assert.deepEqual(ctx.cleared.map((c) => c[1]), [before.sessionId]);
    await ctx.drive(3);
    assert.equal((await ctx.store.get(slot.id)).phase, "empty", "the reconciler leaves it alone");
    await ctx.orch.deployToServer("u1", slot.id, { phoneNumber: "2348000000777" });
    for (let i = 0; i < 12; i++) { await ctx.drive(); if ((await ctx.store.get(slot.id)).phase === "running") break; }
    assert.equal(ctx.mock.state.apps.size, 1, "the existing Heroku app is reused");
    assert.equal(ctx.mock.state.apps.get(before.appName).config.PHONE_NUMBER, "2348000000777");
  } finally { await ctx.finish(); }
});

test("existing rows are migrated: sequential names per user, old labels replaced, session keyed by number until re-created", { skip }, async () => {
  const ctx = await setup();
  try {
    await ctx.store.pool.query("DROP INDEX IF EXISTS bot_deployments_uid_serverno_uq");
    const now = Date.now();
    for (const [i, id] of ["m1", "m2", "m3"].entries()) {
      await ctx.store.pool.query(`INSERT INTO bot_deployments (id, uid, label, phone_number, status, phase, phase_started_at, next_check_at, created_at, updated_at, plan_tier, plan_synced_at) VALUES ($1,'old','30 Days Server',$2,'connected','running',$3,$3,$3,$3,'premium',$3)`, [id, `23400000000${i}`, now + i]);
    }
    await ctx.store.pool.query("UPDATE bot_deployments SET server_no = NULL, session_id = NULL");
    await ctx.store.init();
    const rows = await ctx.orch.listBotsForUser("old");
    assert.deepEqual(rows.map((r) => r.name), ["Server 1", "Server 2", "Server 3"]);
    assert.ok(rows.every((r) => r.sessionId === undefined || r.sessionId === null));
    assert.equal((await ctx.store.get("m1")).sessionId, null, "legacy sessions keep their phone-number key");
    await ctx.store.init(); // idempotent
    assert.deepEqual((await ctx.orch.listBotsForUser("old")).map((r) => r.name), ["Server 1", "Server 2", "Server 3"]);
  } finally { await ctx.finish(); }
});
