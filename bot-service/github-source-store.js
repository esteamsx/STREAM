import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { SourceStoreError } from "./source-store.js";
import { ZIP_LIMITS, readZipIndex, readZipEntry, sanitizeEntryPath } from "./zip-safe.js";
import { packDirectoryToTarGz } from "./tar-pack.js";

const GITHUB_API = "https://api.github.com";
const SKIP_ON_EXTRACT = (rel) => {
  const parts = rel.split("/");
  return parts.some((p) => p === ".git" || p === "node_modules") || /^\.env(\..*)?$/i.test(parts.at(-1));
};
const BUILD_EXCLUDED_DIRS = new Set([".git", ".github", "test", "tests", "scripts", "node_modules", "ES_TEAMS-SESSION", ".vscode", ".idea"]);
const BUILD_EXCLUDED_FILES = [/^\.env(\..*)?$/i, /^README(\..*)?$/i, /\.log$/i, /^\.DS_Store$/];

export function normalizeGitHubRepository(input) {
  const raw = String(input ?? "").trim();
  if (!raw || raw.length > 500) throw new SourceStoreError("Enter a GitHub repository URL.", 400, "invalid_url");
  let url;
  try { url = new URL(raw); } catch { throw new SourceStoreError("Enter a valid GitHub repository URL, for example https://github.com/owner/repository.", 400, "invalid_url"); }
  if (url.protocol !== "https:" || url.hostname.toLowerCase() !== "github.com" || url.port || url.username || url.password || url.search || url.hash) {
    throw new SourceStoreError("Use a public HTTPS GitHub repository URL without credentials, query parameters, or fragments.", 400, "invalid_url");
  }
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts.length === 2 && parts[1].endsWith(".git")) parts[1] = parts[1].slice(0, -4);
  if (parts.length !== 2 || !/^[A-Za-z0-9_.-]{1,100}$/.test(parts[0]) || !/^[A-Za-z0-9_.-]{1,100}$/.test(parts[1]) || parts.some((p) => p === "." || p === "..")) {
    throw new SourceStoreError("Enter a repository URL in the form https://github.com/owner/repository.", 400, "invalid_url");
  }
  return { owner: parts[0], repo: parts[1], url: `https://github.com/${parts[0]}/${parts[1]}` };
}

function isGitHubVersion(version) {
  if (!version) return false;
  try { return normalizeGitHubRepository(version.originalName).url === version.originalName; } catch { return false; }
}

export function rewriteProcfile(text, entry) {
  const lines = String(text || "").split(/\r?\n/).filter((l) => l.trim() !== "");
  let replaced = false;
  const out = lines.map((line) => (/^web\s*:/.test(line) ? ((replaced = true), `web: node ${entry}`) : line));
  if (!replaced) out.push(`web: node ${entry}`);
  return out.join("\n") + "\n";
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
function isBuildExcluded(rel) {
  const parts = rel.split("/").filter(Boolean);
  if (!parts.length) return false;
  if (parts.some((part) => BUILD_EXCLUDED_DIRS.has(part))) return true;
  return BUILD_EXCLUDED_FILES.some((re) => re.test(parts.at(-1)));
}

export class GitHubSourceStore {
  constructor({ store, config, fetchImpl = globalThis.fetch, now = Date.now, log = console } = {}) {
    this.store = store;
    this.config = config;
    this.fetchImpl = fetchImpl;
    this.now = now;
    this.log = log;
  }

  #headers(accept = "application/vnd.github+json") {
    const headers = { Accept: accept, "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "ES-TEAMS-Bot-Deployment" };
    if (this.config.github?.token) headers.Authorization = `Bearer ${this.config.github.token}`;
    return headers;
  }

  async #request(url, { headers = this.#headers(), maxBytes = null } = {}) {
    let response;
    try {
      response = await this.fetchImpl(url, { headers, signal: AbortSignal.timeout(this.config.github?.requestTimeoutMs || 20000), redirect: "follow" });
    } catch (err) {
      const message = err?.name === "TimeoutError" || err?.name === "AbortError" ? "GitHub did not respond in time. Try again." : "Could not reach GitHub. Check the bot service network and try again.";
      throw new SourceStoreError(message, 503, "github_unavailable");
    }
    if (!response.ok) {
      if (response.status === 404) throw new SourceStoreError("GitHub could not access this repository. Check the URL; private repositories require a valid BOT_GITHUB_TOKEN on the bot service.", 400, "repository_inaccessible");
      if (response.status === 401) throw new SourceStoreError("GitHub authorization failed. Check BOT_GITHUB_TOKEN on the bot service.", 503, "github_auth_failed");
      if (response.status === 403 && (response.headers?.get?.("x-ratelimit-remaining") === "0")) throw new SourceStoreError("GitHub's API rate limit was reached. Try again later or configure BOT_GITHUB_TOKEN on the bot service.", 503, "github_rate_limited");
      if (response.status === 403) throw new SourceStoreError("GitHub denied access to this repository. Check repository access and BOT_GITHUB_TOKEN permissions.", 400, "repository_inaccessible");
      if (response.status === 429 || response.status >= 500) throw new SourceStoreError(`GitHub is temporarily unavailable (HTTP ${response.status}). Try again shortly.`, 503, "github_unavailable");
      throw new SourceStoreError(`GitHub returned HTTP ${response.status} while checking the repository.`, 400, "github_error");
    }
    if (maxBytes == null) return response;
    const length = Number(response.headers?.get?.("content-length"));
    if (Number.isFinite(length) && length > maxBytes) throw new SourceStoreError("The GitHub source archive is larger than the configured download limit.", 413, "source_too_large");
    if (!response.body?.getReader) {
      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.length > maxBytes) throw new SourceStoreError("The GitHub source archive is larger than the configured download limit.", 413, "source_too_large");
      return buffer;
    }
    const reader = response.body.getReader();
    const chunks = []; let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > maxBytes) { await reader.cancel(); throw new SourceStoreError("The GitHub source archive is larger than the configured download limit.", 413, "source_too_large"); }
        chunks.push(Buffer.from(value));
      }
    } finally { reader.releaseLock?.(); }
    return Buffer.concat(chunks, size);
  }

  async validateRepository(input) {
    const repo = normalizeGitHubRepository(input);
    const endpoint = `${GITHUB_API}/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.repo)}`;
    const response = await this.#request(endpoint);
    const info = await response.json().catch(() => null);
    if (!info || typeof info.default_branch !== "string" || !info.default_branch) throw new SourceStoreError("GitHub did not return valid repository information.", 502, "github_invalid_response");
    if (info.private && !this.config.github?.token) throw new SourceStoreError("This repository is private. Configure BOT_GITHUB_TOKEN on the bot service with repository read access before saving it.", 400, "private_repository");
    const branch = info.default_branch;
    const commitResponse = await this.#request(`${endpoint}/commits/${encodeURIComponent(branch)}`);
    const commit = await commitResponse.json().catch(() => null);
    const sha = String(commit?.sha || "");
    if (!/^[a-f0-9]{40}$/i.test(sha)) throw new SourceStoreError("GitHub did not return a valid commit for the repository's default branch.", 502, "github_invalid_response");
    return { ...repo, fullName: String(info.full_name || `${repo.owner}/${repo.repo}`), private: !!info.private, branch, commitSha: sha.toLowerCase() };
  }

  async configuration() {
    const settings = await this.store.getSetting("bot_source_repository");
    let saved = null;
    try { saved = settings ? JSON.parse(settings) : null; } catch { saved = null; }
    const active = await this.getActiveSourceVersion();
    return {
      configured: !!saved && !!active,
      repositoryUrl: active?.originalName || saved?.url || "",
      fullName: saved?.fullName || "",
      branch: active?.packageName || saved?.branch || "",
      commitSha: active?.sha256 || saved?.commitSha || "",
      versionNo: active?.versionNo || null,
      status: active ? "ready" : "not-configured",
    };
  }

  async saveRepository(input, adminId) {
    const validated = await this.validateRepository(input);
    const version = await this.store.saveGitHubSourceVersion({
      id: crypto.randomBytes(8).toString("hex"), originalName: validated.url, sizeBytes: 0,
      sha256: validated.commitSha, fileCount: 0, unpackedBytes: 0, packageName: validated.branch,
      uploadedBy: String(adminId || "admin").slice(0, 128), uploadedAt: this.now(),
      settingValue: JSON.stringify({ url: validated.url, fullName: validated.fullName, branch: validated.branch, commitSha: validated.commitSha }),
    });
    await this.store.audit({ actor: adminId, actorRole: "admin", action: "source.github_config", targetType: "source", targetId: version.id, detail: { repository: validated.fullName, branch: validated.branch, commitSha: validated.commitSha } });
    return { version, repository: { url: validated.url, fullName: validated.fullName, branch: validated.branch, commitSha: validated.commitSha } };
  }

  /**
   * Called at the start of every new deployment: moves the saved source to the newest commit of the saved repository.
   * Without this a deployment keeps building the commit that was current when the URL was saved.
   * Throws if GitHub cannot be asked, so old files are never deployed silently.
   */
  async refresh() {
    this.refreshing ||= this.#refresh().finally(() => { this.refreshing = null; });
    return this.refreshing;
  }

  async #refresh() {
    const active = await this.getActiveSourceVersion();
    if (!active) return null;
    const latest = await this.validateRepository(active.originalName);
    if (latest.commitSha === active.sha256 && latest.branch === active.packageName) return active;
    // An administrator may have saved another repository while GitHub was answering: theirs wins.
    const current = await this.getActiveSourceVersion();
    if (current?.id !== active.id) return current;
    await this.saveRepository(active.originalName, "auto-refresh");
    return this.getActiveSourceVersion();
  }

  async getActiveSourceVersion() {
    const version = await this.store.getActiveSourceVersion();
    return isGitHubVersion(version) ? version : null;
  }

  storageStatus() {
    return { configured: true, exists: true, writable: true, persistent: true, ready: true, provider: "github", message: "GitHub repository source is ready." };
  }

  #validateArchive(buffer) {
    const maxBytes = this.config.source.maxArchiveBytes;
    if (!Buffer.isBuffer(buffer) || !buffer.length) throw new SourceStoreError("GitHub returned an empty source archive.", 502, "empty_archive");
    if (buffer.length > maxBytes) throw new SourceStoreError("The GitHub source archive is larger than the configured download limit.", 413, "source_too_large");
    let index;
    try { index = readZipIndex(buffer, { ...ZIP_LIMITS, maxUnpackedBytes: this.config.source.maxUnpackedBytes }); }
    catch (err) { throw new SourceStoreError(`GitHub returned an invalid source archive: ${err.message}`, 502, "invalid_archive"); }
    const tops = new Set(index.entries.map((e) => e.path.split("/")[0]));
    const rootPkg = index.entries.some((e) => e.path === "package.json" && !e.isDir);
    let strip = "";
    if (!rootPkg && tops.size === 1) {
      const only = [...tops][0];
      if (index.entries.some((e) => e.path === `${only}/package.json` && !e.isDir)) strip = `${only}/`;
    }
    const entries = [];
    for (const entry of index.entries) {
      let rel = entry.path;
      if (strip) { if (rel === strip.slice(0, -1)) continue; rel = rel.slice(strip.length); }
        if (!rel || SKIP_ON_EXTRACT(rel) || isBuildExcluded(rel)) continue;
      entries.push({ ...entry, rel });
    }
    const read = (name) => { const entry = entries.find((e) => e.rel === name && !e.isDir); return entry ? readZipEntry(buffer, entry) : null; };
    const packageJson = read("package.json");
    if (!packageJson) throw new SourceStoreError("The repository has no package.json at its top level, so it does not look like a bot project.", 400, "invalid_source");
    let pkg;
    try { pkg = JSON.parse(packageJson.toString("utf8")); }
    catch { throw new SourceStoreError("The bot's package.json in the repository is not valid JSON.", 400, "invalid_source"); }
    if (this.config.heroku.stack === "container") {
      if (!read("heroku.yml")) throw new SourceStoreError("The repository has no heroku.yml, which the container stack requires.", 400, "invalid_source");
      if (!read("Dockerfile")) throw new SourceStoreError("The repository has no Dockerfile, which heroku.yml builds from.", 400, "invalid_source");
    } else if (!read("Procfile") && !(pkg.scripts && pkg.scripts.start)) {
      throw new SourceStoreError("The repository has no Procfile and no npm start script.", 400, "invalid_source");
    }
    return { entries, packageName: typeof pkg.name === "string" ? pkg.name.slice(0, 100) : null, read };
  }

  async prepareBundle({ bridgeSourcePath = null, versionId = null } = {}) {
    const version = versionId ? await this.store.getSourceVersion(versionId) : await this.getActiveSourceVersion();
    if (!isGitHubVersion(version)) throw new SourceStoreError("No GitHub bot source is configured. Ask an administrator to save a valid repository URL.", 503, "no_active");
    const repo = normalizeGitHubRepository(version.originalName);
    const archiveUrl = `${GITHUB_API}/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.repo)}/zipball/${encodeURIComponent(version.sha256)}`;
    const archive = await this.#request(archiveUrl, { headers: this.#headers("application/vnd.github+json"), maxBytes: this.config.source.maxArchiveBytes });
    const info = this.#validateArchive(archive);
    const workDir = this.config.source.workDir || os.tmpdir();
    fs.mkdirSync(workDir, { recursive: true });
    const work = fs.mkdtempSync(path.join(workDir, "esbot-github-build-"));
    try {
      const root = path.join(work, "src"); fs.mkdirSync(root);
      let fileCount = 0, unpacked = 0;
      for (const entry of info.entries) {
        let rel;
        try { rel = sanitizeEntryPath(entry.rel).path; } catch { throw new SourceStoreError("The GitHub source archive contains an unsafe path.", 502, "unsafe_path"); }
        const target = path.resolve(root, rel);
        if (target !== root && !target.startsWith(root + path.sep)) throw new SourceStoreError("The GitHub source archive contains an unsafe path.", 502, "unsafe_path");
        if (entry.isDir) { fs.mkdirSync(target, { recursive: true }); continue; }
        fs.mkdirSync(path.dirname(target), { recursive: true });
        const data = readZipEntry(archive, entry);
        fs.writeFileSync(target, data, { flag: "wx", mode: 0o644 }); fileCount++; unpacked += data.length;
      }
      const bridged = !!(bridgeSourcePath && this.config.commandBridge && fs.existsSync(bridgeSourcePath));
      if (bridged) {
        fs.copyFileSync(bridgeSourcePath, path.join(root, "esteams-command-bridge.cjs"));
        const procfile = path.join(root, "Procfile");
        fs.writeFileSync(procfile, rewriteProcfile(fs.existsSync(procfile) ? fs.readFileSync(procfile, "utf8") : "", "esteams-command-bridge.cjs"));
        const yml = path.join(root, "heroku.yml");
        if (fs.existsSync(yml)) fs.writeFileSync(yml, rewriteHerokuYml(fs.readFileSync(yml, "utf8"), "esteams-command-bridge.cjs"));
      }
      const packed = packDirectoryToTarGz(root);
      const shortSha = version.sha256.slice(0, 12);
      return { tarball: packed.tarball, fileCount, unpackedBytes: unpacked, bridged, packedBytes: packed.tarball.length, versionId: version.id, versionNo: version.versionNo, sha: `github-${shortSha}`, commitSha: version.sha256, packageName: info.packageName };
    } finally { fs.rmSync(work, { recursive: true, force: true }); }
  }
}
