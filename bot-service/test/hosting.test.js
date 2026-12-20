import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { makeZip, botFiles } from "./helpers/zip-builder.js";
import { readZipIndex, readZipEntry, ZipError } from "../zip-safe.js";
import { SourceStore, SourceStoreError } from "../source-store.js";
import { packDirectoryToTarGz } from "../tar-pack.js";
import { loadConfig } from "../config.js";
import { DAY_MS, HOUR_MS, serverLimitFor, normalizePlan, expiryInfo, rolloverDecision, sweepAction, freeExpiryFrom, planHasExpiry } from "../plans.js";
import { toUserLines, scrubForUser, makeRedactor } from "../log-status.js";

const rejects = (buf, re) => assert.throws(() => readZipIndex(buf), (e) => e instanceof ZipError && re.test(e.message));

// ---------------------------------------------------------------- ZIP safety
test("a normal archive is indexed and every file inflates with a matching checksum", () => {
  const zip = makeZip(botFiles([{ name: "lib/", data: "" }, { name: "lib/util.js", data: "x".repeat(5000) }]));
  const { entries } = readZipIndex(zip);
  assert.deepEqual(entries.map((e) => e.path).sort(), ["Procfile", "index.js", "lib", "lib/util.js", "package.json"]);
  const f = entries.find((e) => e.path === "lib/util.js");
  assert.equal(readZipEntry(zip, f).length, 5000);
});

test("path traversal, absolute paths, backslashes and drive letters are all rejected", () => {
  rejects(makeZip([{ name: "../evil.js", data: "x" }]), /escapes|traversal/i);
  rejects(makeZip([{ name: "a/../../evil.js", data: "x" }]), /escapes|traversal/i);
  rejects(makeZip([{ name: "/etc/passwd", data: "x" }]), /absolute/i);
  rejects(makeZip([{ name: "C:/Windows/x.dll", data: "x" }]), /absolute/i);
  rejects(makeZip([{ name: "a\\..\\b.js", data: "x" }]), /backslash/i);
  rejects(makeZip([{ name: "bad\u0001name.js", data: "x" }]), /control/i);
});

test("symlinks, special files, encrypted entries and duplicate names are rejected", () => {
  rejects(makeZip([{ name: "link", data: "/etc/passwd", unix: true, mode: 0o120777 }]), /symbolic link/i);
  rejects(makeZip([{ name: "dev", data: "", unix: true, mode: 0o020666 }]), /special file/i);
  rejects(makeZip([{ name: "s.js", data: "x", encrypted: true }]), /encrypted/i);
  rejects(makeZip([{ name: "a.js", data: "1" }, { name: "a.js", data: "2" }]), /duplicate/i);
  rejects(makeZip([{ name: "A.js", data: "1" }, { name: "a.JS", data: "2" }]), /duplicate/i);
  rejects(makeZip([{ name: "a", data: "1" }, { name: "a/b.js", data: "2" }]), /also used as a folder/i);
});

test("decompression bombs and corrupt checksums are rejected", () => {
  rejects(makeZip([{ name: "zeros.bin", data: Buffer.alloc(8 * 1024 * 1024) }]), /bomb/i);
  const zip = makeZip([{ name: "a.js", data: "hello world, hello world", badCrc: true }]);
  const [e] = readZipIndex(zip).entries;
  assert.throws(() => readZipEntry(zip, e), /checksum/i);
  assert.throws(() => readZipIndex(Buffer.from("not a zip at all, definitely not")), ZipError);
});

// ---------------------------------------------------------------- tar bundle
test("packed source bundles are valid tar.gz archives that preserve names, including long paths", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tarpack-"));
  const long = "a".repeat(60) + "/" + "b".repeat(60) + "/file.txt";
  fs.mkdirSync(path.dirname(path.join(dir, long)), { recursive: true });
  fs.writeFileSync(path.join(dir, long), "deep");
  fs.writeFileSync(path.join(dir, "index.js"), "ok");
  const { tarball, fileCount } = packDirectoryToTarGz(dir);
  const f = path.join(dir, "..", `t-${crypto.randomUUID()}.tgz`);
  fs.writeFileSync(f, tarball);
  const listing = execFileSync("tar", ["-tzf", f]).toString();
  assert.match(listing, /index\.js/);
  assert.ok(listing.includes(long), "PAX long path preserved");
  assert.equal(fileCount, 2);
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "untar-"));
  execFileSync("tar", ["-xzf", f, "-C", out]);
  assert.equal(fs.readFileSync(path.join(out, long), "utf8"), "deep");
});

// ---------------------------------------------------------------- source store (in-memory metadata, real disk)
function memStore() {
  const versions = []; let n = 0; const audits = [];
  return {
    audits,
    async insertSourceVersion(v) { const row = { id: v.id, versionNo: ++n, originalName: v.originalName, sizeBytes: v.sizeBytes, sha256: v.sha256, fileCount: v.fileCount, unpackedBytes: v.unpackedBytes, packageName: v.packageName, uploadedBy: v.uploadedBy, uploadedAt: v.uploadedAt, isActive: false, activatedAt: null, activatedBy: null, modifiedAt: null }; versions.push(row); return { ...row }; },
    async listSourceVersions() { return versions.map((v) => ({ ...v })).reverse(); },
    async getSourceVersion(id) { const v = versions.find((x) => x.id === id); return v ? { ...v } : null; },
    async getActiveSourceVersion() { const v = versions.find((x) => x.isActive); return v ? { ...v } : null; },
    async activateSourceVersion(id, by) { versions.forEach((v) => { v.isActive = v.id === id; }); const v = versions.find((x) => x.id === id); v.activatedBy = by; return { ...v }; },
    async updateSourceVersion(id, p) { const v = versions.find((x) => x.id === id); Object.assign(v, p); return { ...v }; },
    async deleteSourceVersion(id) { const i = versions.findIndex((v) => v.id === id && !v.isActive); if (i < 0) return false; versions.splice(i, 1); return true; },
    async audit(a) { audits.push(a); },
  };
}
function sourceCtx(env = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "srcroot-"));
  const config = loadConfig({ INTERNAL_API_KEY: "k", BOT_SOURCE_ALLOW_EPHEMERAL: "true", BOT_SOURCE_DIR: root, BOT_HEROKU_STACK: "cnb", ...env });
  const store = memStore();
  return { root, config, store, ss: new SourceStore({ rootDir: root, store, config }) };
}

test("uploading a valid ZIP stores the extracted tree, skips secrets/node_modules/.git and activates the first version", async () => {
  const { ss, root, store } = sourceCtx();
  const zip = makeZip(botFiles([{ name: ".env", data: "SECRET=1" }, { name: "node_modules/x/index.js", data: "x" }, { name: ".git/config", data: "x" }, { name: "src/a.js", data: "1" }]));
  const v = await ss.upload({ buffer: zip, originalName: "my bot.zip", adminId: "admin1" });
  assert.equal(v.isActive, true);
  assert.equal(v.fileCount, 4);
  const tree = ss.treeDir(v.id);
  assert.ok(fs.existsSync(path.join(tree, "src/a.js")));
  assert.ok(!fs.existsSync(path.join(tree, ".env")));
  assert.ok(!fs.existsSync(path.join(tree, "node_modules")));
  assert.ok(fs.existsSync(path.join(root, "versions", v.id, "original.zip")));
  assert.equal(store.audits[0].action, "source.upload");
});

test("a GitHub-style wrapper folder is stripped and a project without package.json is refused", async () => {
  const { ss } = sourceCtx();
  const wrapped = makeZip(botFiles().map((e) => ({ ...e, name: `repo-main/${e.name}` })));
  const v = await ss.upload({ buffer: wrapped, originalName: "w.zip", adminId: "a" });
  assert.ok(fs.existsSync(path.join(ss.treeDir(v.id), "package.json")));
  await assert.rejects(ss.upload({ buffer: makeZip([{ name: "readme.txt", data: "x" }]), originalName: "n.zip", adminId: "a" }), /package\.json/);
  await assert.rejects(ss.upload({ buffer: makeZip([{ name: "package.json", data: "{nope" }]), originalName: "n.zip", adminId: "a" }), /valid JSON/);
  await assert.rejects(ss.upload({ buffer: makeZip([{ name: "package.json", data: "{}" }]), originalName: "n.zip", adminId: "a" }), /Procfile/);
});

test("hostile archives never touch the disk outside the version folder", async () => {
  const { ss, root } = sourceCtx();
  const marker = path.join(path.dirname(root), "pwned.txt");
  await assert.rejects(ss.upload({ buffer: makeZip([...botFiles(), { name: "../pwned.txt", data: "x" }]), originalName: "evil.zip", adminId: "a" }), SourceStoreError);
  assert.ok(!fs.existsSync(marker));
  const vdir = path.join(root, "versions");
  assert.deepEqual(fs.existsSync(vdir) ? fs.readdirSync(vdir) : [], [], "nothing was left behind, not even a temp folder");
});

test("size limit, empty uploads and the container stack's required files are enforced", async () => {
  const { ss } = sourceCtx({ BOT_SOURCE_MAX_MB: "1" });
  await assert.rejects(ss.upload({ buffer: Buffer.alloc(2 * 1024 * 1024, 7), originalName: "big.zip", adminId: "a" }), /larger than/);
  await assert.rejects(ss.upload({ buffer: Buffer.alloc(0), originalName: "e.zip", adminId: "a" }), /Choose a ZIP/);
  const c = sourceCtx({ BOT_HEROKU_STACK: "container" });
  await assert.rejects(c.ss.upload({ buffer: makeZip(botFiles()), originalName: "c.zip", adminId: "a" }), /heroku\.yml/);
});

test("versions: activation switches the active one, only inactive versions can be deleted", async () => {
  const { ss, store } = sourceCtx();
  const v1 = await ss.upload({ buffer: makeZip(botFiles()), originalName: "1.zip", adminId: "a" });
  const v2 = await ss.upload({ buffer: makeZip(botFiles([{ name: "x.js", data: "2" }])), originalName: "2.zip", adminId: "a" });
  assert.equal((await store.getActiveSourceVersion()).id, v1.id, "a second upload does not auto-activate");
  await ss.activate(v2.id, "admin");
  assert.equal((await store.getActiveSourceVersion()).id, v2.id);
  await assert.rejects(ss.delete(v2.id, "a"), /different version/);
  await ss.delete(v1.id, "a");
  assert.ok(!fs.existsSync(path.join(ss.rootDir, "versions", v1.id)));
});

test("file manager lists, deletes, rejects traversal, and Restore brings the original files back", async () => {
  const { ss } = sourceCtx();
  const v = await ss.upload({ buffer: makeZip(botFiles([{ name: "src/a.js", data: "1" }, { name: "src/b.js", data: "2" }])), originalName: "f.zip", adminId: "a" });
  const root = await ss.browse("");
  assert.deepEqual(root.entries.map((e) => e.name).sort(), ["Procfile", "index.js", "package.json", "src"]);
  assert.equal(root.entries[0].type, "folder", "folders are listed first");
  assert.equal((await ss.browse("src")).entries.length, 2);
  for (const bad of ["../", "../../etc", "src/../../x", "/etc", "src/\0x"]) await assert.rejects(ss.browse(bad), SourceStoreError, bad);
  await assert.rejects(ss.deletePaths([""], "a"), /Delete all/);
  await assert.rejects(ss.deletePaths(["../x"], "a"), SourceStoreError);
  const out = await ss.deletePaths(["src/a.js", "Procfile"], "admin");
  assert.equal(out.deleted, 2);
  assert.ok(!fs.existsSync(path.join(ss.treeDir(v.id), "src/a.js")));
  await ss.deleteAll("admin");
  assert.equal((await ss.browse("")).entries.length, 0);
  await ss.reset(v.id, "admin");
  assert.ok(fs.existsSync(path.join(ss.treeDir(v.id), "src/a.js")));
});

test("a symlink planted on disk is never followed by the file manager", async () => {
  const { ss } = sourceCtx();
  const v = await ss.upload({ buffer: makeZip(botFiles([{ name: "src/a.js", data: "1" }])), originalName: "s.zip", adminId: "a" });
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), "outside-")); fs.writeFileSync(path.join(outside, "keep.txt"), "keep");
  fs.symlinkSync(outside, path.join(ss.treeDir(v.id), "escape"));
  await assert.rejects(ss.browse("escape"), SourceStoreError);
  await assert.rejects(ss.deletePaths(["escape/keep.txt"], "a"), SourceStoreError);
  assert.ok(fs.existsSync(path.join(outside, "keep.txt")));
});

test("deployment bundles come from the active uploaded version, drop excluded folders and have no GitHub fallback", async () => {
  const { ss, config } = sourceCtx();
  await assert.rejects(ss.prepareBundle(), /No bot source has been uploaded/);
  await ss.upload({ buffer: makeZip(botFiles([{ name: "test/t.js", data: "x" }, { name: "scripts/s.js", data: "x" }, { name: "README.md", data: "x" }, { name: "src/a.js", data: "1" }])), originalName: "p.zip", adminId: "a" });
  const b = await ss.prepareBundle();
  assert.match(b.sha, /^v1-/);
  const f = path.join(os.tmpdir(), `b-${crypto.randomUUID()}.tgz`); fs.writeFileSync(f, b.tarball);
  const listing = execFileSync("tar", ["-tzf", f]).toString();
  assert.match(listing, /src\/a\.js/); assert.match(listing, /Procfile/);
  assert.doesNotMatch(listing, /test\/|scripts\/|README/);
  assert.equal(config.source.workDir.length > 0, true);
});

test("an unmounted (ephemeral) source directory is refused unless explicitly allowed", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "eph-"));
  const config = loadConfig({ INTERNAL_API_KEY: "k", BOT_SOURCE_DIR: root });
  const ss = new SourceStore({ rootDir: root, store: memStore(), config });
  const st = ss.storageStatus();
  if (!st.persistent) { assert.equal(st.ready, false); await assert.rejects(ss.upload({ buffer: makeZip(botFiles()), originalName: "x.zip", adminId: "a" }), /Persistent Disk|temporary/i); }
  assert.equal(new SourceStore({ rootDir: "", store: memStore(), config }).storageStatus().configured, false);
});

// ---------------------------------------------------------------- plans and expiry
test("plan limits: Free 1, Premium 5, Business Premium 15, admin unlimited, unknown plans fall back to Free", () => {
  assert.equal(serverLimitFor("free"), 1); assert.equal(serverLimitFor("premium"), 5); assert.equal(serverLimitFor("business"), 15);
  assert.equal(serverLimitFor("admin"), null); assert.equal(serverLimitFor("platinum"), 1); assert.equal(normalizePlan(undefined), "free");
  assert.equal(planHasExpiry("free"), true); assert.equal(planHasExpiry("premium"), false); assert.equal(planHasExpiry("business"), false);
});

test("expiry labels and warning levels follow the 3/2/1-day and under-24-hour rules", () => {
  const now = 1_000_000_000_000, mk = (ms) => expiryInfo({ planTier: "free", expiresAt: now + ms }, now);
  assert.deepEqual([mk(5 * DAY_MS).label, mk(5 * DAY_MS).level], ["5 days remaining", "none"]);
  assert.deepEqual([mk(3 * DAY_MS).label, mk(3 * DAY_MS).level], ["3 days remaining", "amber"]);
  assert.deepEqual([mk(2.5 * DAY_MS).label, mk(2.5 * DAY_MS).level], ["3 days remaining", "amber"]);
  assert.deepEqual([mk(2 * DAY_MS).label, mk(2 * DAY_MS).level], ["2 days remaining", "strong"]);
  assert.deepEqual([mk(1 * DAY_MS).label, mk(1 * DAY_MS).level], ["1 day remaining", "red"]);
  assert.deepEqual([mk(23 * HOUR_MS + 30 * 60000).label, mk(23 * HOUR_MS).level], ["23h 30m remaining", "urgent"]);
  assert.equal(mk(-1).state, "expired");
  assert.equal(expiryInfo({ planTier: "premium", expiresAt: null }, now).state, "exempt");
  assert.equal(expiryInfo({ planTier: "free", expiresAt: null }, now).state, "pending");
});

test("rollover opens at 3 days, never stacks, is refused for exempt plans, and reactivation works only inside retention", () => {
  const now = 2_000_000_000_000, s = (ms, extra = {}) => ({ planTier: "free", expiresAt: now + ms, ...extra });
  assert.equal(rolloverDecision(s(4 * DAY_MS), now).code, "too_early");
  const d = rolloverDecision(s(3 * DAY_MS), now);
  assert.equal(d.ok, true); assert.equal(d.newExpiresAt, now + 5 * DAY_MS, "always now + 5 days, never remaining + 5");
  assert.equal(rolloverDecision(s(1000), now).newExpiresAt, now + 5 * DAY_MS);
  assert.equal(rolloverDecision({ planTier: "premium", expiresAt: null }, now).code, "exempt");
  assert.equal(rolloverDecision({ planTier: "free", expiresAt: null }, now).code, "not_started");
  const expired = s(-2 * DAY_MS, { expiredAt: now - 2 * DAY_MS });
  assert.equal(rolloverDecision(expired, now).reactivation, true);
  assert.equal(rolloverDecision(s(-8 * DAY_MS), now, { retentionMs: 7 * DAY_MS }).code, "expired_removed");
});

test("sweep actions: remind once inside 24h, expire after the deadline, delete after retention, ignore exempt plans", () => {
  const now = 3_000_000_000_000, o = { retentionMs: 7 * DAY_MS };
  const f = (ms, x = {}) => ({ planTier: "free", expiresAt: now + ms, ...x });
  assert.equal(sweepAction(f(2 * DAY_MS), now, o), "none");
  assert.equal(sweepAction(f(23 * HOUR_MS), now, o), "remind");
  assert.equal(sweepAction(f(-1), now, o), "expire");
  assert.equal(sweepAction(f(-1, { expiredAt: now }), now, o), "none");
  assert.equal(sweepAction(f(-8 * DAY_MS, { expiredAt: now }), now, o), "delete");
  assert.equal(sweepAction(f(-8 * DAY_MS, { expiredAt: now }), now, { retentionMs: 0 }), "none");
  assert.equal(sweepAction({ planTier: "premium", expiresAt: now - 1 }, now, o), "none");
  assert.equal(freeExpiryFrom(now), now + 5 * DAY_MS);
});

// ---------------------------------------------------------------- user-facing console
test("user console hides platform audit events, router lines, e-mails, IPs, app names and tokens", () => {
  const redact = makeRedactor(["tok-123456"]);
  const raw = [
    "2026-01-01T10:00:00.000000+00:00 app[api]: Release v4 created by user owner@example.com",
    "2026-01-01T10:00:00.000000+00:00 app[api]: Set ES_TEAMS_API_KEY config vars by owner@example.com",
    "2026-01-01T10:00:01.000000+00:00 heroku[router]: at=info method=GET host=esbot-abcdef1234.herokuapp.com fwd=\"41.2.3.4\"",
    "2026-01-01T10:00:02.000000+00:00 heroku[web.1]: Starting process with command `node x`",
    "2026-01-01T10:00:03.000000+00:00 heroku[web.1]: Process exited with status 1",
    "2026-01-01T10:00:04.000000+00:00 app[web.1]: Connected as 2348012345678@s.whatsapp.net key tok-123456 from 10.1.2.3 mail a@b.co",
  ];
  const lines = toUserLines(raw, { redact, literals: ["esbot-abcdef1234"] }).map((l) => l.l);
  const all = lines.join("\n");
  assert.doesNotMatch(all, /owner@example|Release v4|config vars|router|herokuapp|41\.2\.3\.4|10\.1\.2\.3|tok-123456|a@b\.co/);
  assert.match(all, /Starting your bot/); assert.match(all, /exit code 1/); assert.match(all, /2348012345678@s\.whatsapp\.net/, "WhatsApp ids are the owner's own data and stay");
  assert.equal(scrubForUser("see esbot-0123456789 now"), "see [server] now");
});
