import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { loadConfig, bridgeTokenFor } from "../config.js";
import { HerokuClient, HerokuError } from "../heroku-api.js";
import { rewriteProcfile, rewriteHerokuYml } from "../github-source-store.js";
import { deriveBotState, makeRedactor, parseLogLine, toDisplayLines, summarizeBuildFailure } from "../log-status.js";
import { BotStore, encryptSetting, decryptSetting } from "../bot-store.js";

const ts = (offsetMs = 0) => new Date(Date.UTC(2026, 11, 19, 10, 0, 0) + offsetMs).toISOString();
const L = (offset, source, text, proc = "web.1") => `${ts(offset)} ${source}[${proc}]: ${text}`;

// ---------------------------------------------------------------- config
test("config rejects a malformed app prefix and defaults to the container stack and a 60 MB GitHub archive limit", () => {
  assert.throws(() => loadConfig({ BOT_APP_PREFIX: "Bad_Prefix" }), /BOT_APP_PREFIX/);
  const cfg = loadConfig({});
  assert.equal(cfg.heroku.stack, "container");
  assert.equal(cfg.source.maxArchiveBytes, 60 * 1024 * 1024);
  assert.equal(cfg.github.token, "");
  assert.equal(cfg.github.requestTimeoutMs, 20000);
});

test("config never forwards infrastructure secrets to bots, even if an operator lists them", () => {
  const cfg = loadConfig({ BOT_EXTRA_ENV_KEYS: "HEROKU_API_KEY,DATABASE_URL,INTERNAL_API_KEY,FIREBASE_SERVICE_ACCOUNT_KEY,BOT_SESSION_MONGODB_URI,MY_SAFE_FLAG", HEROKU_API_KEY: "x", MY_SAFE_FLAG: "1", MARK_ONLINE: "true" });
  assert.ok(cfg.passthrough.includes("MY_SAFE_FLAG"));
  assert.ok(cfg.passthrough.includes("MARK_ONLINE"));
  for (const bad of ["HEROKU_API_KEY", "DATABASE_URL", "INTERNAL_API_KEY", "FIREBASE_SERVICE_ACCOUNT_KEY", "BOT_SESSION_MONGODB_URI"]) assert.ok(!cfg.passthrough.includes(bad), bad);
  assert.deepEqual(cfg.passthroughValues, { MARK_ONLINE: "true", MY_SAFE_FLAG: "1" });
});

test("bridge token is deterministic per app and differs between apps", () => {
  const cfg = loadConfig({ INTERNAL_API_KEY: "secret-secret" });
  assert.equal(bridgeTokenFor(cfg, "esbot-a"), bridgeTokenFor(cfg, "esbot-a"));
  assert.notEqual(bridgeTokenFor(cfg, "esbot-a"), bridgeTokenFor(cfg, "esbot-b"));
});

test("stored deploy API key is encrypted at rest and tamper-evident", () => {
  const enc = encryptSetting("k1", "my-api-key-123");
  assert.ok(!enc.includes("my-api-key-123"));
  assert.equal(decryptSetting("k1", enc), "my-api-key-123");
  assert.equal(decryptSetting("other", enc), null);
  assert.equal(decryptSetting("k1", enc.slice(0, -4) + "AAAA"), null);
});

test("GitHub source activation and the encrypted repository setting commit atomically", async () => {
  const calls = [];
  const secret = "test-encryption-secret";
  const version = { id: "v1", originalName: "https://github.com/esteamsx/STREAM", sizeBytes: 0, sha256: "a".repeat(40), fileCount: 0, unpackedBytes: 0, packageName: "main", uploadedBy: "admin", uploadedAt: 1234, settingValue: JSON.stringify({ url: "https://github.com/esteamsx/STREAM", branch: "main", commitSha: "a".repeat(40) }) };
  const returnedRow = { id: version.id, version_no: 1, original_name: version.originalName, size_bytes: 0, sha256: version.sha256, file_count: 0, unpacked_bytes: 0, package_name: version.packageName, uploaded_by: version.uploadedBy, uploaded_at: version.uploadedAt, is_active: true, activated_at: version.uploadedAt, activated_by: version.uploadedBy };
  const client = {
    async query(sql, params = []) {
      calls.push({ sql: String(sql).trim(), params });
      if (String(sql).includes("INSERT INTO bot_source_versions")) return { rows: [returnedRow], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    },
    release() { calls.push({ sql: "RELEASE" }); },
  };
  const store = new BotStore({ pool: { connect: async () => client }, settingsSecret: secret });
  const row = await store.saveGitHubSourceVersion(version);
  assert.equal(row.originalName, version.originalName);
  assert.equal(row.isActive, true);
  assert.match(calls[0].sql, /^BEGIN$/);
  assert.ok(calls.some((c) => c.sql.includes("pg_advisory_xact_lock")));
  assert.ok(calls.some((c) => c.sql.includes("UPDATE bot_source_versions SET is_active = false")));
  const settingWrite = calls.find((c) => c.sql.includes("INSERT INTO bot_settings"));
  assert.ok(settingWrite, "repository setting is written in the same transaction");
  assert.equal(decryptSetting(secret, settingWrite.params[1]), version.settingValue);
  assert.equal(calls.at(-2).sql, "COMMIT");
  assert.equal(calls.at(-1).sql, "RELEASE");
});

// ---------------------------------------------------------------- logs / status
test("status derivation follows the bot's real log lines", () => {
  const lines = [
    L(0, "heroku", "Starting process with command `node esteams-command-bridge.cjs`"),
    L(1000, "app", "Pairing Code : ABCD-1234"),
  ];
  let st = deriveBotState(lines, { status: "starting" });
  assert.equal(st.status, "pairing");
  assert.equal(st.pairingCode, "ABCD-1234");
  st = deriveBotState([...lines, L(9000, "app", "Connected to : 2349037524605")], { status: "pairing" });
  assert.equal(st.status, "connected");
  assert.equal(st.pairingCode, null);
});

test("a connected bot stays connected when its Connected line has scrolled out of the log window", () => {
  const st = deriveBotState([L(0, "app", "some command handled")], { status: "connected", connectedAt: 5 });
  assert.equal(st.status, "connected");
});

test("events from before the latest restart are ignored", () => {
  const lines = [L(0, "app", "Connected to : 2349037524605"), L(5000, "heroku", "Restarting")];
  const st = deriveBotState(lines, { status: "starting" }, { since: Date.parse(ts(4000)) });
  assert.equal(st.status, "starting");
});

test("repeated invalid-session, decrypt and disconnect signals map to the same statuses as before", () => {
  const base = [L(0, "heroku", "Starting process with command `x`")];
  assert.equal(deriveBotState([...base, ...Array(3).fill(L(1, "app", "Delete Session and Scan again"))], {}).status, "needs_repair");
  assert.equal(deriveBotState([...base, ...Array(2).fill(L(1, "app", "Delete Session and Scan again"))], { status: "starting" }).status, "starting");
  assert.notEqual(deriveBotState([...base, ...Array(3).fill(L(1, "app", "Bad MAC"))], {}).status, "needs_repair");
  assert.equal(deriveBotState([...base, L(1, "app", "Scan again"), L(2, "app", "Close current Session first")], {}).status, "disconnected");
  const ban = deriveBotState([...base, L(1, "app", "ACCOUNT BANNED")], {});
  assert.equal(ban.status, "disconnected");
  assert.equal(ban.autoRestartDisabled, true);
  assert.match(ban.lastError, /banned/);
});

test("a failed dyno is reported crashed and a later Starting process clears it", () => {
  const crashed = deriveBotState([L(0, "heroku", "Process exited with status 1"), L(1, "heroku", "State changed from up to crashed")], { status: "connected" });
  assert.equal(crashed.status, "crashed");
  assert.match(crashed.lastError, /code 1/);
  const back = deriveBotState([L(0, "heroku", "Process exited with status 1"), L(5000, "heroku", "Starting process with command `x`")], { status: "crashed" });
  assert.equal(back.status, "starting");
  assert.equal(back.lastError, null);
});

test("redaction removes connection strings, tokens and configured secret values from logs", () => {
  const redact = makeRedactor(["super-secret-api-key-9"]);
  const out = redact("db mongodb+srv://u:p@cluster0.mongodb.net/db?x=1 key=super-secret-api-key-9 Bearer abcdefghijklmnop HRKU-abcdef-123456789012 ES_TEAMS_API_KEY=zzz");
  assert.ok(!/mongodb\+srv|super-secret|abcdefghijklmnop|HRKU-|zzz/.test(out), out);
  const rows = toDisplayLines([L(0, "app", "using mongodb://user:pw@host/db"), L(1, "app", "\u2705 ES TEAMS V1 IS PINGING https://x.herokuapp.com")], redact);
  assert.ok(!rows[0].l.includes("pw@host"));
  assert.equal(rows[1].l, "\u2705 ES TEAMS V1 IS PINGING");
});

test("build failure summary is short and redacted", () => {
  const redact = makeRedactor(["hunter2hunter2"]);
  const msg = summarizeBuildFailure([{ line: "step 1" }, { line: "ERROR: password hunter2hunter2 rejected" }, { line: "npm ERR! failed" }], redact);
  assert.ok(!msg.includes("hunter2"));
  assert.ok(msg.length <= 360);
  assert.equal(parseLogLine("plain text").message, "plain text");
});

// ---------------------------------------------------------------- heroku client
function fakeFetch(queue, seen = []) {
  return async (url, init) => {
    seen.push({ url, init });
    const next = queue.shift();
    if (next instanceof Error) throw next;
    const { status = 200, body = {}, headers = {} } = next;
    return new Response(status === 204 ? null : JSON.stringify(body), { status, headers });
  };
}
const cfgWith = (extra = {}) => loadConfig({ HEROKU_API_KEY: "tok", ...extra });
const noSleep = async () => {};

test("heroku client sends the bearer token and the v3 accept header, never in the URL", async () => {
  const seen = [];
  const client = new HerokuClient(cfgWith(), { fetchImpl: fakeFetch([{ body: { id: "1" } }], seen), sleep: noSleep });
  await client.getApp("esbot-x");
  assert.equal(seen[0].init.headers.Authorization, "Bearer tok");
  assert.match(seen[0].init.headers.Accept, /version=3/);
  assert.ok(!seen[0].url.includes("tok"));
});

test("429 is retried with backoff and then succeeds; exhausted retries surface rate_limited", async () => {
  const slept = [];
  const ok = new HerokuClient(cfgWith(), { fetchImpl: fakeFetch([{ status: 429, body: { id: "too_many_requests" } }, { status: 429, body: {} }, { body: { id: "x" } }]), sleep: async (ms) => slept.push(ms) });
  assert.deepEqual(await ok.getApp("a"), { id: "x" });
  assert.equal(slept.length, 2);
  const bad = new HerokuClient(cfgWith({ HEROKU_MAX_RETRIES: "1" }), { fetchImpl: fakeFetch([{ status: 429, body: {} }, { status: 429, body: {} }]), sleep: noSleep });
  await assert.rejects(() => bad.getApp("a"), (e) => e instanceof HerokuError && e.code === "rate_limited" && e.retryable);
});

test("401 marks credentials expired and blocks further calls without hitting the network", async () => {
  const seen = [];
  const client = new HerokuClient(cfgWith(), { fetchImpl: fakeFetch([{ status: 401, body: { id: "unauthorized", message: "Invalid credentials provided." } }], seen), sleep: noSleep });
  await assert.rejects(() => client.getApp("a"), (e) => e.code === "auth_expired");
  assert.equal(client.authState, "expired");
  assert.equal(client.usable, false);
  await assert.rejects(() => client.getApp("a"), (e) => e.code === "auth_expired");
  assert.equal(seen.length, 1);
});

test("an expired access token is refreshed through the OAuth refresh grant and the call is retried", async () => {
  const seen = [];
  const client = new HerokuClient(cfgWith({ HEROKU_API_KEY: "", HEROKU_OAUTH_REFRESH_TOKEN: "r", HEROKU_OAUTH_CLIENT_SECRET: "s" }), {
    fetchImpl: fakeFetch([
      { body: { access_token: "a1", expires_in: 28800 } },
      { status: 401, body: { id: "unauthorized" } },
      { body: { access_token: "a2", expires_in: 28800 } },
      { body: { id: "ok" } },
    ], seen), sleep: noSleep,
  });
  assert.deepEqual(await client.getApp("a"), { id: "ok" });
  assert.equal(seen[3].init.headers.Authorization, "Bearer a2");
  assert.equal(client.authState, "ok");
});

test("network failures and 5xx are retried for idempotent calls but a POST is not repeated", async () => {
  const getClient = new HerokuClient(cfgWith(), { fetchImpl: fakeFetch([new Error("ECONNRESET"), { status: 503, body: {} }, { body: { id: "x" } }]), sleep: noSleep });
  assert.deepEqual(await getClient.getApp("a"), { id: "x" });
  const seen = [];
  const postClient = new HerokuClient(cfgWith(), { fetchImpl: fakeFetch([new Error("timeout"), { body: { id: "dup" } }], seen), sleep: noSleep });
  await assert.rejects(() => postClient.createApp("esbot-a"), (e) => e.code === "unavailable");
  assert.equal(seen.length, 1);
});

test("app creation uses the container stack, the configured region and team endpoint", async () => {
  const seen = [];
  const client = new HerokuClient(cfgWith({ HEROKU_TEAM: "esteam", HEROKU_REGION: "eu" }), { fetchImpl: fakeFetch([{ body: { id: "1" } }], seen), sleep: noSleep });
  await client.createApp("esbot-a");
  assert.match(seen[0].url, /\/teams\/apps$/);
  assert.deepEqual(JSON.parse(seen[0].init.body), { name: "esbot-a", region: "eu", stack: "container", team: "esteam" });
});

// ---------------------------------------------------------------- source rewrites (preparation itself is covered in hosting.test.js)
test("Procfile and heroku.yml rewrites keep the rest of the bot's own startup config", () => {
  assert.equal(rewriteProcfile("web: npm start\nworker: node w.js\n", "b.cjs"), "web: node b.cjs\nworker: node w.js\n");
  assert.equal(rewriteProcfile("", "b.cjs"), "web: node b.cjs\n");
  const yml = "build:\n  docker:\n    web: Dockerfile\nrun:\n  web: npm start\n";
  assert.equal(rewriteHerokuYml(yml, "b.cjs"), "build:\n  docker:\n    web: Dockerfile\nrun:\n  web: node b.cjs\n");
  assert.equal(rewriteHerokuYml("build:\n  docker:\n    web: Dockerfile\n", "b.cjs"), "build:\n  docker:\n    web: Dockerfile\nrun:\n  web: node b.cjs\n");
});

test("the service downloads GitHub archives only through the validated, commit-pinned source store", () => {
  const dir = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
  const sourcePath = path.join(dir, "github-source-store.js");
  assert.equal(fs.existsSync(sourcePath), true);
  const source = fs.readFileSync(sourcePath, "utf8");
  assert.match(source, /\/repos\//);
  assert.match(source, /\/commits\//);
  assert.match(source, /\/zipball\/\$\{encodeURIComponent\(version\.sha256\)\}/);
  assert.doesNotMatch(source, /BOT_REPO|codeload\.github/);
  for (const f of fs.readdirSync(dir).filter((name) => /\.(js|cjs)$/.test(name) && !["config.js", "github-source-store.js"].includes(name))) {
    assert.doesNotMatch(fs.readFileSync(path.join(dir, f), "utf8"), /BOT_REPO|codeload\.github/ , `${f} must not bypass the validated source store`);
  }
});

test("deployment code no longer references Firebase anywhere in the bot service", () => {
  const dir = path.dirname(new URL(import.meta.url).pathname);
  const root = path.join(dir, "..");
  const offenders = [];
  for (const f of fs.readdirSync(root)) {
    if (!/\.(js|cjs|json)$/.test(f) || f === "package-lock.json") continue;
    if (/from ["']firebase|require\(["']firebase|firestore|initializeApp/i.test(fs.readFileSync(path.join(root, f), "utf8"))) offenders.push(f);
  }
  assert.deepEqual(offenders, []);
});

test("session migration maps Baileys multi-file names back to the bot's MongoDB keys", async () => {
  const { fileNameToKey } = await import("../scripts/session-keys.js");
  assert.equal(fileNameToKey("creds.json"), "creds");
  assert.equal(fileNameToKey("pre-key-12.json"), "pre-key-12");
  assert.equal(fileNameToKey("session-2349037524605.0.json"), "session-2349037524605.0");
  assert.equal(fileNameToKey("app-state-sync-key-AAAA__BBB.json"), "app-state-sync-key-AAAA/BBB");
  assert.equal(fileNameToKey("sender-key-1203@g.us--2349@s.whatsapp.net--0.json"), "sender-key-1203@g.us::2349@s.whatsapp.net::0");
});
