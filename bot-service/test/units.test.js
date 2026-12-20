import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import * as tar from "tar";
import { loadConfig, bridgeTokenFor } from "../config.js";
import { HerokuClient, HerokuError } from "../heroku-api.js";
import { prepareSource, isExcludedPath, rewriteProcfile, rewriteHerokuYml, resolveLatestSha, SourceError } from "../github-source.js";
import { deriveBotState, makeRedactor, parseLogLine, toDisplayLines, summarizeBuildFailure } from "../log-status.js";
import { encryptSetting, decryptSetting } from "../bot-store.js";

const ts = (offsetMs = 0) => new Date(Date.UTC(2026, 11, 19, 10, 0, 0) + offsetMs).toISOString();
const L = (offset, source, text, proc = "web.1") => `${ts(offset)} ${source}[${proc}]: ${text}`;

// ---------------------------------------------------------------- config
test("config rejects malformed repo, branch and app prefix", () => {
  assert.throws(() => loadConfig({ BOT_REPO: "not a repo" }), /BOT_REPO/);
  assert.throws(() => loadConfig({ BOT_REPO_BRANCH: "../evil" }), /BOT_REPO_BRANCH/);
  assert.throws(() => loadConfig({ BOT_APP_PREFIX: "Bad_Prefix" }), /BOT_APP_PREFIX/);
  const cfg = loadConfig({});
  assert.equal(cfg.github.repo, "esteamsx/ES_TEAMS-V1");
  assert.equal(cfg.github.branch, "main");
  assert.equal(cfg.heroku.stack, "container");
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
  assert.equal(deriveBotState([...base, ...Array(3).fill(L(1, "app", "Bad MAC"))], {}).status, "needs_repair");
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

// ---------------------------------------------------------------- source preparation
test("exclusion rules drop CI, tests, docs and local session files but keep what the bot needs", () => {
  for (const p of [".github/workflows/x.yml", "test/a.js", "scripts/run-tests.js", ".git/HEAD", "ES_TEAMS-SESSION/creds.json", ".env", ".env.local", "README.md", "debug.log", "node_modules/x/index.js"]) assert.ok(isExcludedPath(p), p);
  for (const p of ["index.js", "lib/store.js", "src/message.js", "Procfile", "heroku.yml", "Dockerfile", ".dockerignore", "package.json", "package-lock.json", "database/database.json", "lib/test-helper.js"]) assert.ok(!isExcludedPath(p), p);
});

test("Procfile and heroku.yml rewrites keep the rest of the bot's own startup config", () => {
  assert.equal(rewriteProcfile("web: npm start\nworker: node w.js\n", "b.cjs"), "web: node b.cjs\nworker: node w.js\n");
  assert.equal(rewriteProcfile("", "b.cjs"), "web: node b.cjs\n");
  const yml = "build:\n  docker:\n    web: Dockerfile\nrun:\n  web: npm start\n";
  assert.equal(rewriteHerokuYml(yml, "b.cjs"), "build:\n  docker:\n    web: Dockerfile\nrun:\n  web: node b.cjs\n");
  assert.equal(rewriteHerokuYml("build:\n  docker:\n    web: Dockerfile\n", "b.cjs"), "build:\n  docker:\n    web: Dockerfile\nrun:\n  web: node b.cjs\n");
});

async function makeBotTarball(files, top = "ES_TEAMS-V1-main") {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fx-"));
  const root = path.join(dir, top);
  for (const [name, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), content);
  }
  const out = path.join(dir, "fx.tgz");
  await tar.c({ gzip: true, file: out, cwd: dir }, [top]);
  const buf = fs.readFileSync(out);
  fs.rmSync(dir, { recursive: true, force: true });
  return buf;
}
export const GOOD_FILES = {
  "package.json": JSON.stringify({ name: "es-teams-v1", scripts: { start: "node start.js" } }),
  "Procfile": "web: npm start\n", "heroku.yml": "build:\n  docker:\n    web: Dockerfile\nrun:\n  web: npm start\n",
  "Dockerfile": "FROM node:24\n", "index.js": "console.log(1)\n", "lib/store.js": "x", "README.md": "docs", ".github/workflows/t.yml": "x",
  "test/a.test.js": "x", "scripts/run-tests.js": "x", ".env": "SECRET=1", "ES_TEAMS-SESSION/creds.json": "{}",
};
const SHA = "a".repeat(40);

function serve(handler) {
  return new Promise((resolve) => {
    const srv = http.createServer(handler).listen(0, "127.0.0.1", () => resolve({ srv, base: `http://127.0.0.1:${srv.address().port}` }));
  });
}
const gh = (base, extra = {}) => loadConfig({ BOT_REPO: "o/r", BOT_GITHUB_API_BASE: base, BOT_GITHUB_CODELOAD_BASE: base, ...extra });

async function listTarball(buf) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ls-"));
  const f = path.join(dir, "x.tgz");
  fs.writeFileSync(f, buf);
  const names = [];
  await tar.t({ file: f, onReadEntry: (e) => names.push(e.path) });
  fs.rmSync(dir, { recursive: true, force: true });
  return names.sort();
}

test("prepareSource downloads the pinned commit, filters files, validates and installs the bridge", async () => {
  const tgz = await makeBotTarball(GOOD_FILES);
  const requested = [];
  const { srv, base } = await serve((req, res) => {
    requested.push(req.url);
    if (req.url.includes("/commits/")) return res.end(JSON.stringify({ sha: SHA }));
    res.setHeader("content-length", tgz.length); res.end(tgz);
  });
  try {
    const bridge = path.join(os.tmpdir(), "bridge-fixture.cjs");
    fs.writeFileSync(bridge, "// bridge");
    const out = await prepareSource(gh(base), { bridgeSourcePath: bridge });
    assert.equal(out.sha, SHA);
    assert.ok(requested.some((u) => u.endsWith(`/o/r/tar.gz/${SHA}`)), requested.join(","));
    const names = await listTarball(out.tarball);
    assert.deepEqual(names.filter((n) => !n.endsWith("/")), ["Dockerfile", "Procfile", "esteams-command-bridge.cjs", "heroku.yml", "index.js", "lib/store.js", "package.json"]);
    assert.ok(!names.some((n) => /^(\.github|test|scripts|ES_TEAMS-SESSION|\.env|README)/.test(n)));
    assert.equal(out.bridged, true);
  } finally { srv.close(); }
});

test("prepareSource falls back to the branch when the commit lookup is rate limited, and keeps the bot's own startup when the bridge is off", async () => {
  const tgz = await makeBotTarball(GOOD_FILES);
  const requested = [];
  const { srv, base } = await serve((req, res) => {
    requested.push(req.url);
    if (req.url.includes("/commits/")) { res.statusCode = 403; return res.end("{}"); }
    res.end(tgz);
  });
  try {
    const out = await prepareSource(gh(base, { BOT_COMMAND_BRIDGE: "false" }), { bridgeSourcePath: "/nonexistent" });
    assert.equal(out.sha, null);
    assert.ok(requested.some((u) => u.endsWith("/o/r/tar.gz/refs/heads/main")));
    assert.equal(out.bridged, false);
  } finally { srv.close(); }
});

test("prepareSource reports a missing repository, rate limiting, junk archives, oversize archives and incomplete sources distinctly", async () => {
  const good = await makeBotTarball(GOOD_FILES);
  const cases = [
    ["repo_not_found", (req, res) => { res.statusCode = 404; res.end("Not Found"); }],
    ["invalid_archive", (req, res) => { if (req.url.includes("/commits/")) return res.end(JSON.stringify({ sha: SHA })); res.end("<html>definitely not a tarball, just some html text padding padding padding padding padding padding padding</html>"); }],
    ["archive_too_large", (req, res) => { if (req.url.includes("/commits/")) return res.end(JSON.stringify({ sha: SHA })); res.setHeader("content-length", String(10 * 1024 * 1024)); res.end(good); }],
  ];
  for (const [code, handler] of cases) {
    const { srv, base } = await serve(handler);
    try {
      await assert.rejects(() => prepareSource(gh(base, code === "archive_too_large" ? { BOT_MAX_ARCHIVE_MB: "1" } : {})), (e) => e instanceof SourceError && e.code === code, code);
    } finally { srv.close(); }
  }
  const files = { ...GOOD_FILES }; delete files.Dockerfile;
  const t2 = await makeBotTarball(files);
  const { srv, base } = await serve((req, res) => { if (req.url.includes("/commits/")) return res.end(JSON.stringify({ sha: SHA })); res.end(t2); });
  try { await assert.rejects(() => prepareSource(gh(base)), (e) => e.code === "invalid_source" && /Dockerfile/.test(e.message)); } finally { srv.close(); }
});

test("a GitHub outage is a retryable error, not a deployment failure on the first attempt", async () => {
  const { srv, base } = await serve((req, res) => { res.statusCode = 502; res.end("bad gateway"); });
  try {
    await assert.rejects(() => resolveLatestSha(gh(base)), (e) => e.retryable === true && e.code === "github_unavailable");
  } finally { srv.close(); }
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
