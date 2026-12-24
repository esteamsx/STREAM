import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { GitHubSourceStore, normalizeGitHubRepository } from "../github-source-store.js";
import { SourceStoreError } from "../source-store.js";
import { loadConfig } from "../config.js";
import { makeZip, botFiles } from "./helpers/zip-builder.js";

const OWNER = "esteamsx";
const REPO = "STREAM";
const SHA = "a".repeat(40);
const repoInfo = (overrides = {}) => ({ full_name: `${OWNER}/${REPO}`, private: false, default_branch: "main", ...overrides });
const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers });

function makeContext({ fetchImpl, env = {} } = {}) {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "github-source-tests-"));
  const config = loadConfig({ BOT_WORK_DIR: workDir, BOT_HEROKU_STACK: "cnb", ...env });
  const versions = [];
  const audits = [];
  let setting = null;
  const store = {
    audits,
    async getSetting(key) { return key === "bot_source_repository" ? setting : null; },
    async saveGitHubSourceVersion(v) {
      versions.forEach((x) => { x.isActive = false; });
      const row = { ...v, versionNo: versions.length + 1, isActive: true, activatedAt: v.uploadedAt, activatedBy: v.uploadedBy };
      versions.push(row);
      setting = v.settingValue;
      return { ...row };
    },
    async getActiveSourceVersion() { return versions.find((v) => v.isActive) ? { ...versions.find((v) => v.isActive) } : null; },
    async getSourceVersion(id) { const row = versions.find((v) => v.id === id); return row ? { ...row } : null; },
    async audit(entry) { audits.push(entry); },
  };
  return { config, store, source: new GitHubSourceStore({ store, config, fetchImpl, now: () => 1234567890 }), workDir, versions };
}

function validFetch({ privateRepo = false, archive = null, repoStatus = 200, commitStatus = 200 } = {}) {
  const seen = [];
  const fetchImpl = async (url, init) => {
    seen.push({ url: String(url), init });
    if (String(url).includes("/zipball/")) return new Response(archive || makeZip(botFiles()), { status: 200, headers: { "content-type": "application/zip" } });
    if (String(url).includes("/commits/")) return json({ sha: SHA }, commitStatus);
    return json(repoInfo({ private: privateRepo }), repoStatus);
  };
  return { fetchImpl, seen };
}

test("repository URLs are canonicalized to owner/repository and reject non-GitHub or path-injection forms", () => {
  assert.deepEqual(normalizeGitHubRepository(" https://github.com/esteamsx/STREAM.git/ "), { owner: OWNER, repo: REPO, url: "https://github.com/esteamsx/STREAM" });
  for (const bad of ["", "git@github.com:esteamsx/STREAM.git", "http://github.com/esteamsx/STREAM", "https://github.com.evil.test/esteamsx/STREAM", "https://github.com/esteamsx/STREAM/tree/main", "https://github.com/a/../b", "https://user:pass@github.com/a/b"]) {
    assert.throws(() => normalizeGitHubRepository(bad), SourceStoreError, bad);
  }
});

test("validation checks repository access and resolves its default branch to a 40-character commit", async () => {
  const { fetchImpl, seen } = validFetch();
  const { source } = makeContext({ fetchImpl });
  const result = await source.validateRepository("https://github.com/esteamsx/STREAM/");
  assert.deepEqual({ url: result.url, fullName: result.fullName, branch: result.branch, commitSha: result.commitSha }, {
    url: "https://github.com/esteamsx/STREAM", fullName: "esteamsx/STREAM", branch: "main", commitSha: SHA,
  });
  assert.equal(seen.length, 2);
  assert.match(seen[0].url, /\/repos\/esteamsx\/STREAM$/);
  assert.match(seen[1].url, /\/commits\/main$/);
});

test("inaccessible/private repositories and GitHub outages return actionable errors", async () => {
  for (const [opts, code] of [[{ repoStatus: 404 }, "repository_inaccessible"], [{ repoStatus: 403 }, "repository_inaccessible"], [{ repoStatus: 403, limit: true }, "github_rate_limited"]]) {
    const { fetchImpl } = validFetch(opts);
    const { source } = makeContext({ fetchImpl });
    if (opts.limit) {
      const limited = async (url) => json({}, 403, { "x-ratelimit-remaining": "0" });
      source.fetchImpl = limited;
    }
    await assert.rejects(source.validateRepository("https://github.com/esteamsx/STREAM"), (err) => err instanceof SourceStoreError && err.code === code);
  }
  const { source } = makeContext({ fetchImpl: async () => { throw new Error("offline"); } });
  await assert.rejects(source.validateRepository("https://github.com/esteamsx/STREAM"), /Could not reach GitHub/);
});

test("private repositories require a configured token, and authorized private repositories can be validated", async () => {
  const noToken = validFetch({ privateRepo: true });
  const noTokenContext = makeContext({ fetchImpl: async (url, init) => {
    const response = await noToken.fetchImpl(url, init);
    return String(url).includes("/repos/") && !String(url).includes("/commits/") ? json({}, 404) : response;
  } });
  await assert.rejects(noTokenContext.source.validateRepository("https://github.com/esteamsx/STREAM"), /private repositories require a valid BOT_GITHUB_TOKEN/);

  const authorized = validFetch({ privateRepo: true });
  const { source } = makeContext({ fetchImpl: authorized.fetchImpl, env: { BOT_GITHUB_TOKEN: "read-only-token" } });
  const result = await source.validateRepository("https://github.com/esteamsx/STREAM");
  assert.equal(result.private, true);
  assert.equal(authorized.seen[0].init.headers.Authorization, "Bearer read-only-token");
});

test("saving validates first, stores the canonical URL and resolved commit, and audits the change", async () => {
  const { fetchImpl } = validFetch();
  const { source, store, versions } = makeContext({ fetchImpl });
  const saved = await source.saveRepository("https://github.com/esteamsx/STREAM.git", "admin-1");
  assert.equal(saved.repository.url, "https://github.com/esteamsx/STREAM");
  assert.equal(saved.repository.commitSha, SHA);
  assert.equal(versions.length, 1);
  assert.equal((await source.configuration()).repositoryUrl, saved.repository.url);
  assert.equal((await source.configuration()).commitSha, SHA);
  assert.equal(store.audits[0].action, "source.github_config");

  const { source: invalidSource, store: invalidStore } = makeContext({ fetchImpl: async () => json({}, 404) });
  await assert.rejects(invalidSource.saveRepository("https://github.com/esteamsx/STREAM", "admin-1"), SourceStoreError);
  assert.equal(invalidStore.audits.length, 0);
});

test("deployment downloads the saved immutable commit, strips wrapper, excludes build-only paths, and creates a Heroku tarball", async () => {
  const archive = makeZip(botFiles([
    { name: "src/main.js", data: "source" },
    { name: "tests/fixture.js", data: "test" },
    { name: "nested/node_modules/pkg/index.js", data: "vendor" },
    { name: "README.md", data: "docs" },
  ]).map((file) => ({ ...file, name: `STREAM-main/${file.name}` })));
  const { fetchImpl, seen } = validFetch({ archive });
  const ctx = makeContext({ fetchImpl });
  const { version } = await ctx.source.saveRepository("https://github.com/esteamsx/STREAM", "admin-1");
  const result = await ctx.source.prepareBundle({ versionId: version.id });
  assert.equal(result.commitSha, SHA);
  assert.equal(result.versionNo, 1);
  assert.ok(seen.at(-1).url.endsWith(`/zipball/${SHA}`), "archive URL is pinned to the validated commit");
  const tarPath = path.join(ctx.workDir, "source.tgz");
  fs.writeFileSync(tarPath, result.tarball);
  const listing = execFileSync("tar", ["-tzf", tarPath], { encoding: "utf8" });
  assert.match(listing, /src\/main\.js/);
  assert.match(listing, /Procfile/);
  assert.doesNotMatch(listing, /tests\/|node_modules|README/);
});

test("archive size and bot project requirements are checked before bundling", async () => {
  const valid = validFetch();
  const tooLarge = makeContext({ fetchImpl: valid.fetchImpl, env: { BOT_GITHUB_MAX_ARCHIVE_MB: "1" } });
  const { version } = await tooLarge.source.saveRepository("https://github.com/esteamsx/STREAM", "admin");
  tooLarge.source.fetchImpl = async (url, init) => String(url).includes("/zipball/")
    ? new Response(Buffer.alloc(1024 * 1024 + 1), { status: 200 })
    : valid.fetchImpl(url, init);
  await assert.rejects(tooLarge.source.prepareBundle({ versionId: version.id }), /larger than the configured download limit/);

  const missingProject = validFetch({ archive: makeZip([{ name: "notes.txt", data: "not a bot" }]) });
  const ctx = makeContext({ fetchImpl: missingProject.fetchImpl });
  const saved = await ctx.source.saveRepository("https://github.com/esteamsx/STREAM", "admin");
  await assert.rejects(ctx.source.prepareBundle({ versionId: saved.version.id }), /package\.json/);
});

test("a new deployment picks up the newest commit of the saved repository, and fails rather than reuse old files", async () => {
  let head = SHA;
  const { source, versions } = makeContext({ fetchImpl: async (url) => (String(url).includes("/commits/") ? json({ sha: head }) : json(repoInfo())) });
  await source.saveRepository("https://github.com/esteamsx/STREAM", "admin-1");
  assert.equal((await source.refresh()).sha256, SHA);
  assert.equal(versions.length, 1);
  head = "b".repeat(40);
  assert.equal((await source.refresh()).sha256, head);
  assert.equal(versions.length, 2);
  source.fetchImpl = async () => { throw new Error("offline"); };
  await assert.rejects(source.refresh(), /Could not reach GitHub/);
});
