// Admin-uploaded bot source: validated ZIP -> durable source storage, with versions, activation and a safe file manager.
// The production path is FirebaseSourceStore (Firebase Storage). This local store is retained for
// disposable workspaces and explicitly configured local/testing deployments only.
//   <root>/versions/<versionId>/original.zip   the archive exactly as uploaded
//   <root>/versions/<versionId>/tree/...       the extracted source (this is what deployments build from)
// Metadata (versions, uploader, active flag) lives in PostgreSQL; this module touches no other database.
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { ZipError, ZIP_LIMITS, readZipIndex, readZipEntry, sanitizeEntryPath } from "./zip-safe.js";
import { packDirectoryToTarGz } from "./tar-pack.js";

export class SourceStoreError extends Error {
  constructor(message, status = 400, code = "source_error") { super(message); this.name = "SourceStoreError"; this.status = status; this.code = code; }
}

// Never stored at all: secrets, VCS data and dependency folders.
const SKIP_ON_EXTRACT = (rel) => {
  const parts = rel.split("/");
  if (parts.some((p) => p === ".git" || p === "node_modules")) return true;
  return /^\.env(\..*)?$/i.test(parts[parts.length - 1]);
};
// Present in the stored source (visible to admins) but left out of the Heroku build, as before.
const BUILD_EXCLUDED_DIRS = new Set([".git", ".github", "test", "tests", "scripts", "node_modules", "ES_TEAMS-SESSION", ".vscode", ".idea"]);
const BUILD_EXCLUDED_FILES = [/^\.env(\..*)?$/i, /^README(\..*)?$/i, /\.log$/i, /^\.DS_Store$/];
export function isBuildExcluded(rel) {
  const parts = rel.split("/").filter(Boolean);
  if (!parts.length) return false;
  if (BUILD_EXCLUDED_DIRS.has(parts[0])) return true;
  return parts.length === 1 && BUILD_EXCLUDED_FILES.some((re) => re.test(parts[0]));
}

const ID_RE = /^[a-f0-9]{16}$/;
export const BRIDGE_ENTRY = "esteams-command-bridge.cjs";

function rewriteProcfile(text, entry) {
  const lines = String(text || "").split(/\r?\n/).filter((l) => l.trim() !== "");
  let replaced = false;
  const out = lines.map((line) => (/^web\s*:/.test(line) ? ((replaced = true), `web: node ${entry}`) : line));
  if (!replaced) out.push(`web: node ${entry}`);
  return out.join("\n") + "\n";
}
function rewriteHerokuYml(text, entry) {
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
export { rewriteProcfile, rewriteHerokuYml };

export class SourceStore {
  constructor({ rootDir, store, config, now = Date.now, log = console } = {}) {
    this.rootDir = rootDir ? path.resolve(rootDir) : "";
    this.store = store;
    this.config = config;
    this.now = now;
    this.log = log;
    this.queue = Promise.resolve();
  }

  /** Serialises state-changing operations so two admins cannot interleave an upload with a delete. */
  #exclusive(fn) {
    const run = this.queue.then(fn, fn);
    this.queue = run.then(() => {}, () => {});
    return run;
  }

  storageStatus() {
    const info = { configured: !!this.rootDir, exists: false, writable: false, persistent: false, ready: false, path: null };
    if (!this.rootDir) return { ...info, message: "Firebase Storage is not configured. Set FIREBASE_STORAGE_BUCKET on the bot service and redeploy it." };
    try {
      const st = fs.statSync(this.rootDir);
      info.exists = st.isDirectory();
      fs.accessSync(this.rootDir, fs.constants.W_OK);
      info.writable = true;
      // A separate mount (a disk) has a different device id than the container's own root filesystem.
      info.persistent = st.dev !== fs.statSync("/").dev;
    } catch { /* reported below */ }
    const allowEphemeral = !!this.config?.source?.allowEphemeral;
    info.ready = info.exists && info.writable && (info.persistent || allowEphemeral);
    info.message = info.ready ? "Persistent source storage is ready."
      : !info.exists ? "BOT_SOURCE_DIR does not exist."
      : !info.writable ? "BOT_SOURCE_DIR is not writable."
      : "Local source storage is on the container's temporary filesystem and is not persistent. Configure Firebase Storage with FIREBASE_STORAGE_BUCKET instead.";
    return info;
  }

  #requireReady() {
    const s = this.storageStatus();
    if (!s.ready) throw new SourceStoreError(s.message, 503, "storage_unavailable");
  }

  #versionDir(id) {
    if (!ID_RE.test(String(id))) throw new SourceStoreError("Invalid source version.", 400, "bad_id");
    return path.join(this.rootDir, "versions", id);
  }
  treeDir(id) { return path.join(this.#versionDir(id), "tree"); }

  /** Resolves an admin-supplied relative path inside a tree. Throws unless it stays strictly inside, with no symlink on the way. */
  resolveInside(treeDir, rel) {
    const cleaned = String(rel ?? "").replace(/^\/+|\/+$/g, "");
    if (cleaned === "") return treeDir;
    let clean;
    try { clean = sanitizeEntryPath(cleaned).path; } catch { throw new SourceStoreError("That path is not allowed.", 400, "bad_path"); }
    const abs = path.resolve(treeDir, clean);
    if (abs !== treeDir && !abs.startsWith(treeDir + path.sep)) throw new SourceStoreError("That path is outside the source folder.", 400, "bad_path");
    let cur = treeDir;
    for (const part of clean.split("/")) {
      cur = path.join(cur, part);
      let st;
      try { st = fs.lstatSync(cur); } catch { throw new SourceStoreError("That file or folder does not exist.", 404, "not_found"); }
      if (st.isSymbolicLink()) throw new SourceStoreError("That path is not allowed.", 400, "bad_path");
    }
    return abs;
  }

  // ----------------------------------------------------------------------------------------------- upload
  inspectArchive(buffer) {
    const maxBytes = this.config.source.maxUploadBytes;
    if (!Buffer.isBuffer(buffer) || !buffer.length) throw new SourceStoreError("Choose a ZIP file to upload.", 400, "empty");
    if (buffer.length > maxBytes) throw new SourceStoreError(`The ZIP is larger than the ${Math.round(maxBytes / 1048576)} MB limit.`, 413, "too_large");
    let index;
    try { index = readZipIndex(buffer, { ...ZIP_LIMITS, maxUnpackedBytes: this.config.source.maxUnpackedBytes }); }
    catch (err) { if (err instanceof ZipError) throw new SourceStoreError(err.message, 400, err.code); throw err; }
    // Strip a single wrapping folder (GitHub "repo-main/" style) when package.json is not already at the top.
    const tops = new Set(index.entries.map((e) => e.path.split("/")[0]));
    const rootPkg = index.entries.some((e) => e.path === "package.json" && !e.isDir);
    let strip = "";
    if (!rootPkg && tops.size === 1) {
      const only = [...tops][0];
      if (index.entries.some((e) => e.path === `${only}/package.json` && !e.isDir)) strip = `${only}/`;
    }
    const entries = [];
    for (const e of index.entries) {
      let rel = e.path;
      if (strip) { if (rel === strip.slice(0, -1)) continue; rel = rel.slice(strip.length); }
      if (!rel || SKIP_ON_EXTRACT(rel)) continue;
      entries.push({ ...e, rel });
    }
    const has = (name) => entries.some((e) => e.rel === name && !e.isDir);
    if (!has("package.json")) throw new SourceStoreError("The ZIP has no package.json at its top level, so it does not look like a bot project.", 400, "invalid_source");
    const pkgEntry = entries.find((e) => e.rel === "package.json");
    let pkg;
    try { pkg = JSON.parse(readZipEntry(buffer, pkgEntry).toString("utf8")); }
    catch (err) { throw new SourceStoreError(err instanceof ZipError ? err.message : "The bot's package.json is not valid JSON.", 400, "invalid_source"); }
    if (this.config.heroku.stack === "container") {
      if (!has("heroku.yml")) throw new SourceStoreError("The ZIP has no heroku.yml, which the container stack requires.", 400, "invalid_source");
      if (!has("Dockerfile")) throw new SourceStoreError("The ZIP has no Dockerfile, which heroku.yml builds from.", 400, "invalid_source");
    } else if (!has("Procfile") && !(pkg.scripts && pkg.scripts.start)) {
      throw new SourceStoreError("The ZIP has no Procfile and no npm start script.", 400, "invalid_source");
    }
    return { entries, packageName: typeof pkg.name === "string" ? pkg.name.slice(0, 100) : null };
  }

  upload({ buffer, originalName, adminId, activate = false }) {
    return this.#exclusive(async () => {
      this.#requireReady();
      const info = this.inspectArchive(buffer);
      const id = crypto.randomBytes(8).toString("hex");
      const vdir = this.#versionDir(id);
      const tmp = `${vdir}.tmp-${crypto.randomBytes(4).toString("hex")}`;
      let fileCount = 0, unpacked = 0;
      try {
        fs.mkdirSync(path.join(tmp, "tree"), { recursive: true });
        const tree = path.join(tmp, "tree");
        for (const e of info.entries) {
          const abs = path.resolve(tree, e.rel);
          if (abs !== tree && !abs.startsWith(tree + path.sep)) throw new SourceStoreError("The ZIP contains an unsafe path.", 400, "unsafe_path");
          if (e.isDir) { fs.mkdirSync(abs, { recursive: true }); continue; }
          fs.mkdirSync(path.dirname(abs), { recursive: true });
          const data = readZipEntry(buffer, e);
          fs.writeFileSync(abs, data, { flag: "wx", mode: 0o644 });
          fileCount++; unpacked += data.length;
        }
        fs.writeFileSync(path.join(tmp, "original.zip"), buffer, { flag: "wx", mode: 0o600 });
        fs.renameSync(tmp, vdir);
      } catch (err) {
        fs.rmSync(tmp, { recursive: true, force: true });
        if (err instanceof ZipError) throw new SourceStoreError(err.message, 400, err.code);
        throw err;
      }
      const cleanName = String(originalName || "source.zip").replace(/[^\w.\- ]+/g, "_").slice(0, 120) || "source.zip";
      let version;
      try {
        version = await this.store.insertSourceVersion({
          id, originalName: cleanName, sizeBytes: buffer.length, sha256: crypto.createHash("sha256").update(buffer).digest("hex"),
          fileCount, unpackedBytes: unpacked, packageName: info.packageName, uploadedBy: adminId, uploadedAt: this.now(),
        });
      } catch (err) { fs.rmSync(vdir, { recursive: true, force: true }); throw err; }
      const hadActive = await this.store.getActiveSourceVersion();
      if (activate || !hadActive) version = await this.store.activateSourceVersion(id, adminId);
      await this.store.audit({ actor: adminId, actorRole: "admin", action: "source.upload", targetType: "source", targetId: id, detail: { name: cleanName, bytes: buffer.length, files: fileCount, activated: version.isActive } });
      return version;
    });
  }

  async list() { return this.store.listSourceVersions(); }

  activate(id, adminId) {
    return this.#exclusive(async () => {
      this.#requireReady();
      const v = await this.store.getSourceVersion(id);
      if (!v) throw new SourceStoreError("That source version does not exist.", 404, "not_found");
      if (!fs.existsSync(this.treeDir(id))) throw new SourceStoreError("That version's files are missing from storage.", 409, "missing_files");
      const out = await this.store.activateSourceVersion(id, adminId);
      await this.store.audit({ actor: adminId, actorRole: "admin", action: "source.activate", targetType: "source", targetId: id, detail: { versionNo: v.versionNo } });
      return out;
    });
  }

  delete(id, adminId) {
    return this.#exclusive(async () => {
      const v = await this.store.getSourceVersion(id);
      if (!v) throw new SourceStoreError("That source version does not exist.", 404, "not_found");
      if (v.isActive) throw new SourceStoreError("Activate a different version before deleting the active one.", 409, "active");
      if (!(await this.store.deleteSourceVersion(id))) throw new SourceStoreError("That version could not be deleted.", 409, "active");
      fs.rmSync(this.#versionDir(id), { recursive: true, force: true });
      await this.store.audit({ actor: adminId, actorRole: "admin", action: "source.delete_version", targetType: "source", targetId: id, detail: { versionNo: v.versionNo, name: v.originalName } });
      return { ok: true };
    });
  }

  /** Restores a version's tree from its untouched original.zip (undoes file-manager deletions). */
  reset(id, adminId) {
    return this.#exclusive(async () => {
      this.#requireReady();
      const v = await this.store.getSourceVersion(id);
      if (!v) throw new SourceStoreError("That source version does not exist.", 404, "not_found");
      const zipPath = path.join(this.#versionDir(id), "original.zip");
      if (!fs.existsSync(zipPath)) throw new SourceStoreError("The original archive for that version is missing.", 409, "missing_files");
      const info = this.inspectArchive(fs.readFileSync(zipPath));
      const tree = this.treeDir(id);
      fs.rmSync(tree, { recursive: true, force: true });
      fs.mkdirSync(tree, { recursive: true });
      const buf = fs.readFileSync(zipPath);
      for (const e of info.entries) {
        const abs = path.resolve(tree, e.rel);
        if (abs !== tree && !abs.startsWith(tree + path.sep)) throw new SourceStoreError("The ZIP contains an unsafe path.", 400, "unsafe_path");
        if (e.isDir) { fs.mkdirSync(abs, { recursive: true }); continue; }
        fs.mkdirSync(path.dirname(abs), { recursive: true });
        fs.writeFileSync(abs, readZipEntry(buf, e), { flag: "wx", mode: 0o644 });
      }
      const counts = this.#scan(tree);
      const out = await this.store.updateSourceVersion(id, { ...counts, modifiedAt: null });
      await this.store.audit({ actor: adminId, actorRole: "admin", action: "source.reset", targetType: "source", targetId: id, detail: { versionNo: v.versionNo } });
      return out;
    });
  }

  #scan(tree) {
    let fileCount = 0, unpackedBytes = 0;
    const walk = (dir) => {
      for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, d.name);
        if (d.isDirectory()) walk(p);
        else if (d.isFile()) { fileCount++; unpackedBytes += fs.statSync(p).size; }
      }
    };
    if (fs.existsSync(tree)) walk(tree);
    return { fileCount, unpackedBytes };
  }

  // ----------------------------------------------------------------------------------------------- file manager (active version)
  async #activeTree() {
    this.#requireReady();
    const v = await this.store.getActiveSourceVersion();
    if (!v) throw new SourceStoreError("No source version is active yet. Upload a ZIP first.", 404, "no_active");
    const tree = this.treeDir(v.id);
    if (!fs.existsSync(tree)) throw new SourceStoreError("The active version's files are missing from storage.", 409, "missing_files");
    return { version: v, tree };
  }

  async browse(rel = "") {
    const { version, tree } = await this.#activeTree();
    const abs = this.resolveInside(tree, rel);
    let st;
    try { st = fs.lstatSync(abs); } catch { throw new SourceStoreError("That folder does not exist.", 404, "not_found"); }
    if (!st.isDirectory()) throw new SourceStoreError("That path is not a folder.", 400, "not_folder");
    const cleaned = String(rel || "").replace(/^\/+|\/+$/g, "");
    const entries = fs.readdirSync(abs, { withFileTypes: true }).filter((d) => d.isDirectory() || d.isFile()).slice(0, 2000).map((d) => {
      const s = fs.lstatSync(path.join(abs, d.name));
      return { name: d.name, type: d.isDirectory() ? "folder" : "file", size: d.isDirectory() ? null : s.size, modifiedAt: Math.round(s.mtimeMs) };
    }).sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === "folder" ? -1 : 1));
    return { version: { id: version.id, versionNo: version.versionNo, originalName: version.originalName }, path: cleaned, parent: cleaned ? cleaned.split("/").slice(0, -1).join("/") : null, entries };
  }

  deletePaths(paths, adminId) {
    return this.#exclusive(async () => {
      const list = [...new Set((Array.isArray(paths) ? paths : []).map((p) => String(p ?? "").replace(/^\/+|\/+$/g, "")))];
      if (!list.length || list.length > 500) throw new SourceStoreError("Choose between 1 and 500 items to delete.", 400, "bad_request");
      if (list.some((p) => p === "")) throw new SourceStoreError("Use \"Delete all\" to clear the whole source folder.", 400, "bad_path");
      const { version, tree } = await this.#activeTree();
      const targets = list.map((p) => ({ rel: p, abs: this.resolveInside(tree, p) }));
      for (const t of targets) fs.rmSync(t.abs, { recursive: true, force: true });
      const counts = this.#scan(tree);
      await this.store.updateSourceVersion(version.id, { ...counts, modifiedAt: this.now() });
      await this.store.audit({ actor: adminId, actorRole: "admin", action: "source.delete_files", targetType: "source", targetId: version.id, detail: { paths: list.slice(0, 50), count: list.length } });
      return { ok: true, deleted: list.length, ...counts };
    });
  }

  deleteAll(adminId) {
    return this.#exclusive(async () => {
      const { version, tree } = await this.#activeTree();
      for (const name of fs.readdirSync(tree)) fs.rmSync(path.join(tree, name), { recursive: true, force: true });
      await this.store.updateSourceVersion(version.id, { fileCount: 0, unpackedBytes: 0, modifiedAt: this.now() });
      await this.store.audit({ actor: adminId, actorRole: "admin", action: "source.delete_all", targetType: "source", targetId: version.id, detail: { versionNo: version.versionNo } });
      return { ok: true };
    });
  }

  // ----------------------------------------------------------------------------------------------- build bundle for Heroku
  /**
   * Builds the tar.gz uploaded to Heroku from the ACTIVE admin version. There is deliberately no fallback to GitHub:
   * with no active version the deployment fails with a clear message instead.
   */
  async prepareBundle({ bridgeSourcePath = null, versionId = null } = {}) {
    this.#requireReady();
    const v = versionId ? await this.store.getSourceVersion(versionId) : await this.store.getActiveSourceVersion();
    if (!v) throw Object.assign(new SourceStoreError("No bot source has been uploaded and activated yet.", 503, "no_active"), { retryable: false });
    const tree = this.treeDir(v.id);
    if (!fs.existsSync(tree)) throw new SourceStoreError("The bot source files are missing from storage.", 503, "missing_files");
    const work = fs.mkdtempSync(path.join(this.config.source.workDir, "esbot-build-"));
    try {
      const copyDir = path.join(work, "src");
      fs.mkdirSync(copyDir);
      const copy = (rel) => {
        for (const d of fs.readdirSync(path.join(tree, rel), { withFileTypes: true })) {
          const childRel = rel ? `${rel}/${d.name}` : d.name;
          if (isBuildExcluded(childRel)) continue;
          if (d.isDirectory()) { fs.mkdirSync(path.join(copyDir, childRel)); copy(childRel); }
          else if (d.isFile()) fs.copyFileSync(path.join(tree, childRel), path.join(copyDir, childRel));
        }
      };
      copy("");
      const has = (n) => fs.existsSync(path.join(copyDir, n));
      if (!has("package.json")) throw new SourceStoreError("The active bot source has no package.json (was it deleted in the file manager?).", 503, "invalid_source");
      if (this.config.heroku.stack === "container" && (!has("heroku.yml") || !has("Dockerfile"))) throw new SourceStoreError("The active bot source is missing heroku.yml or Dockerfile.", 503, "invalid_source");
      const bridged = !!(bridgeSourcePath && this.config.commandBridge && fs.existsSync(bridgeSourcePath));
      if (bridged) {
        fs.copyFileSync(bridgeSourcePath, path.join(copyDir, BRIDGE_ENTRY));
        const procfile = path.join(copyDir, "Procfile");
        fs.writeFileSync(procfile, rewriteProcfile(fs.existsSync(procfile) ? fs.readFileSync(procfile, "utf8") : "", BRIDGE_ENTRY));
        const yml = path.join(copyDir, "heroku.yml");
        if (fs.existsSync(yml)) fs.writeFileSync(yml, rewriteHerokuYml(fs.readFileSync(yml, "utf8"), BRIDGE_ENTRY));
      }
      const packed = packDirectoryToTarGz(copyDir);
      const stamp = v.modifiedAt ? `m${v.modifiedAt}` : "orig";
      return { tarball: packed.tarball, fileCount: packed.fileCount, bridged, packedBytes: packed.tarball.length, versionId: v.id, versionNo: v.versionNo, sha: `v${v.versionNo}-${v.sha256.slice(0, 8)}-${stamp}` };
    } finally {
      fs.rmSync(work, { recursive: true, force: true });
    }
  }
}
