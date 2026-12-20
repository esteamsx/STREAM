import fs from "fs";
import os from "os";
import path from "path";
import { Readable } from "stream";
import { pipeline } from "stream/promises";
import * as tar from "tar";

export class SourceError extends Error {
  constructor(message, code, { retryable = false } = {}) {
    super(message);
    this.name = "SourceError";
    this.code = code;
    this.retryable = retryable;
  }
}

export const BRIDGE_ENTRY = "esteams-command-bridge.cjs";

// Paths that are never needed to build or run the bot on Heroku.
const EXCLUDED_DIRS = new Set([".git", ".github", "test", "tests", "scripts", "node_modules", "ES_TEAMS-SESSION", ".vscode", ".idea"]);
const EXCLUDED_FILES = [/^\.env(\..*)?$/i, /^README(\..*)?$/i, /\.log$/i, /^\.DS_Store$/];
const MAX_ENTRIES = 20000;
const MAX_UNPACKED_BYTES = 300 * 1024 * 1024;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function isExcludedPath(relPath) {
  const parts = relPath.split("/").filter(Boolean);
  if (!parts.length) return false;
  if (EXCLUDED_DIRS.has(parts[0])) return true;
  const base = parts[parts.length - 1];
  return parts.length === 1 && EXCLUDED_FILES.some((re) => re.test(base));
}

function githubHeaders(config, extra = {}) {
  const headers = { "User-Agent": "es-teams-tv-deploy", ...extra };
  if (config.github.token) headers.Authorization = `Bearer ${config.github.token}`;
  return headers;
}

export async function resolveLatestSha(config, fetchImpl = globalThis.fetch) {
  const { repo, branch, apiBase, timeoutMs } = config.github;
  let resp;
  try {
    resp = await fetchImpl(`${apiBase}/repos/${repo}/commits/${encodeURIComponent(branch)}`, {
      headers: githubHeaders(config, { Accept: "application/vnd.github+json" }),
      signal: AbortSignal.timeout(Math.min(timeoutMs, 20000)),
    });
  } catch {
    throw new SourceError("Could not reach GitHub.", "github_unavailable", { retryable: true });
  }
  if (resp.status === 404) throw new SourceError("The bot repository or branch was not found on GitHub.", "repo_not_found");
  if (resp.status === 403 || resp.status === 429) throw new SourceError("GitHub rate-limited this request.", "github_rate_limited", { retryable: true });
  if (!resp.ok) throw new SourceError(`GitHub returned HTTP ${resp.status}.`, "github_unavailable", { retryable: resp.status >= 500 });
  const data = await resp.json().catch(() => null);
  const sha = data && typeof data.sha === "string" && /^[0-9a-f]{40}$/i.test(data.sha) ? data.sha.toLowerCase() : null;
  if (!sha) throw new SourceError("GitHub did not return a usable commit.", "github_unavailable", { retryable: true });
  return sha;
}

async function downloadArchive(config, ref, destFile, fetchImpl) {
  const { repo, codeloadBase, maxArchiveBytes, timeoutMs } = config.github;
  const refPath = /^[0-9a-f]{40}$/.test(ref) ? ref : `refs/heads/${ref}`;
  const url = `${codeloadBase}/${repo}/tar.gz/${refPath}`;
  let resp;
  try {
    resp = await fetchImpl(url, { headers: githubHeaders(config), signal: AbortSignal.timeout(timeoutMs), redirect: "follow" });
  } catch {
    throw new SourceError("Could not download the bot source from GitHub.", "github_unavailable", { retryable: true });
  }
  if (resp.status === 404) throw new SourceError("The bot repository or branch was not found on GitHub.", "repo_not_found");
  if (resp.status === 403 || resp.status === 429) throw new SourceError("GitHub rate-limited the source download.", "github_rate_limited", { retryable: true });
  if (!resp.ok || !resp.body) throw new SourceError(`GitHub returned HTTP ${resp.status} for the source archive.`, "github_unavailable", { retryable: resp.status >= 500 });
  const declared = Number(resp.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxArchiveBytes) throw new SourceError("The bot source archive is larger than the allowed limit.", "archive_too_large");

  let received = 0;
  const limiter = async function* (source) {
    for await (const chunk of source) {
      received += chunk.length;
      if (received > maxArchiveBytes) throw new SourceError("The bot source archive is larger than the allowed limit.", "archive_too_large");
      yield chunk;
    }
  };
  try {
    await pipeline(Readable.fromWeb(resp.body), limiter, fs.createWriteStream(destFile));
  } catch (err) {
    if (err instanceof SourceError) throw err;
    throw new SourceError("The source download was interrupted.", "github_unavailable", { retryable: true });
  }
  const fd = fs.openSync(destFile, "r");
  const magic = Buffer.alloc(2);
  fs.readSync(fd, magic, 0, 2, 0);
  fs.closeSync(fd);
  if (received < 100 || magic[0] !== 0x1f || magic[1] !== 0x8b) {
    throw new SourceError("GitHub returned something that is not a valid source archive.", "invalid_archive");
  }
  return received;
}

async function withRetry(fn, attempts = 3) {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try { return await fn(); }
    catch (err) {
      lastErr = err;
      if (!(err instanceof SourceError) || !err.retryable || i === attempts - 1) throw err;
      await sleep(Math.min(8000, 800 * 2 ** i) + Math.floor(Math.random() * 300));
    }
  }
  throw lastErr;
}

function validateSource(srcDir, config) {
  const has = (name) => fs.existsSync(path.join(srcDir, name));
  if (!has("package.json")) throw new SourceError("The bot source has no package.json.", "invalid_source");
  let pkg;
  try { pkg = JSON.parse(fs.readFileSync(path.join(srcDir, "package.json"), "utf8")); }
  catch { throw new SourceError("The bot's package.json is not valid JSON.", "invalid_source"); }
  if (config.heroku.stack === "container") {
    if (!has("heroku.yml")) throw new SourceError("The bot source has no heroku.yml, which the container stack requires.", "invalid_source");
    if (!has("Dockerfile")) throw new SourceError("The bot source has no Dockerfile, which heroku.yml builds from.", "invalid_source");
  } else if (!has("Procfile") && !(pkg.scripts && pkg.scripts.start)) {
    throw new SourceError("The bot source has no Procfile and no npm start script.", "invalid_source");
  }
  return pkg;
}

export function rewriteProcfile(text, entry) {
  const lines = String(text || "").split(/\r?\n/).filter((l, i, a) => l !== "" || i < a.length - 1 && a.slice(i).some(Boolean));
  let replaced = false;
  const out = lines.map((line) => (/^web\s*:/.test(line) ? ((replaced = true), `web: node ${entry}`) : line));
  if (!replaced) out.push(`web: node ${entry}`);
  return out.join("\n").replace(/\n*$/, "\n");
}

export function rewriteHerokuYml(text, entry) {
  const lines = String(text || "").split(/\r?\n/);
  const runAt = lines.findIndex((l) => /^run\s*:\s*$/.test(l));
  if (runAt === -1) return `${lines.join("\n").replace(/\n*$/, "\n")}run:\n  web: node ${entry}\n`;
  let end = runAt + 1;
  while (end < lines.length && (/^\s+/.test(lines[end]) || lines[end].trim() === "")) end++;
  const block = lines.slice(runAt + 1, end);
  const webAt = block.findIndex((l) => /^\s+web\s*:/.test(l));
  if (webAt === -1) block.unshift(`  web: node ${entry}`);
  else block[webAt] = block[webAt].replace(/(web\s*:).*/, `$1 node ${entry}`);
  return [...lines.slice(0, runAt + 1), ...block, ...lines.slice(end)].join("\n").replace(/\n*$/, "\n");
}

function installBridge(srcDir, bridgeSourcePath) {
  fs.copyFileSync(bridgeSourcePath, path.join(srcDir, BRIDGE_ENTRY));
  const procfile = path.join(srcDir, "Procfile");
  fs.writeFileSync(procfile, rewriteProcfile(fs.existsSync(procfile) ? fs.readFileSync(procfile, "utf8") : "", BRIDGE_ENTRY));
  const yml = path.join(srcDir, "heroku.yml");
  if (fs.existsSync(yml)) fs.writeFileSync(yml, rewriteHerokuYml(fs.readFileSync(yml, "utf8"), BRIDGE_ENTRY));
}

async function packDirectory(srcDir) {
  const entries = fs.readdirSync(srcDir).sort();
  const chunks = [];
  const stream = tar.c({ gzip: { level: 9 }, cwd: srcDir, portable: true, noMtime: true }, entries);
  for await (const chunk of stream) chunks.push(chunk);
  return Buffer.concat(chunks);
}

/**
 * Downloads the configured repository/branch, strips what Heroku does not need, validates that the
 * bot's own Procfile/package.json/Dockerfile/heroku.yml survived, optionally installs the command
 * bridge, and returns a gzip tarball ready to upload as a Heroku source blob.
 */
export async function prepareSource(config, { bridgeSourcePath = null, fetchImpl = globalThis.fetch, tmpRoot = os.tmpdir(), knownSha = null } = {}) {
  let sha = knownSha;
  if (!sha) {
    try { sha = await withRetry(() => resolveLatestSha(config, fetchImpl), 2); }
    catch (err) {
      if (err.code === "repo_not_found") throw err;
      sha = null; // fall back to the branch tip; the version label is then the branch name
    }
  }
  const ref = sha || config.github.branch;
  const work = fs.mkdtempSync(path.join(tmpRoot, "esbot-src-"));
  try {
    const archive = path.join(work, "source.tar.gz");
    const srcDir = path.join(work, "src");
    fs.mkdirSync(srcDir);
    const archiveBytes = await withRetry(() => downloadArchive(config, ref, archive, fetchImpl));

    let entries = 0, unpacked = 0, kept = 0;
    try {
      await tar.x({
        file: archive, cwd: srcDir, strip: 1,
        filter: (entryPath, entry) => {
          if (++entries > MAX_ENTRIES) throw new SourceError("The bot source contains too many files.", "invalid_source");
          unpacked += Number(entry.size) || 0;
          if (unpacked > MAX_UNPACKED_BYTES) throw new SourceError("The bot source is too large once unpacked.", "archive_too_large");
          if (entry.type && !["File", "OldFile", "ContiguousFile", "Directory"].includes(entry.type)) return false; // no symlinks/devices
          const rel = entryPath.split("/").slice(1).join("/");
          if (!rel) return false;
          if (isExcludedPath(rel)) return false;
          if (entry.type !== "Directory") kept++;
          return true;
        },
      });
    } catch (err) {
      if (err instanceof SourceError) throw err;
      throw new SourceError("The bot source archive could not be unpacked.", "invalid_archive");
    }

    const pkg = validateSource(srcDir, config);
    const bridged = !!(bridgeSourcePath && config.commandBridge && fs.existsSync(bridgeSourcePath));
    if (bridged) installBridge(srcDir, bridgeSourcePath);
    const tarball = await packDirectory(srcDir);
    return { tarball, sha, ref, bridged, fileCount: kept + (bridged ? 1 : 0), archiveBytes, packedBytes: tarball.length, packageName: pkg.name || null };
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

export class PreparedSourceCache {
  constructor(ttlMs = 10 * 60 * 1000, max = 2) {
    this.ttlMs = ttlMs; this.max = max; this.items = new Map();
  }
  get(key) {
    const hit = this.items.get(key);
    if (!hit) return null;
    if (Date.now() - hit.at > this.ttlMs) { this.items.delete(key); return null; }
    return hit.value;
  }
  set(key, value) {
    this.items.set(key, { value, at: Date.now() });
    while (this.items.size > this.max) this.items.delete(this.items.keys().next().value);
  }
}
