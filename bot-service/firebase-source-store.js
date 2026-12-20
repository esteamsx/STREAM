import fs from "fs";
import os from "os";
import path from "path";
import { Storage } from "@google-cloud/storage";
import { SourceStore, SourceStoreError } from "./source-store.js";

// Durable object layout: <prefix>/versions/<id>/{original.zip,tree/...}.
// The local filesystem is used only as a disposable workspace for ZIP validation,
// file-manager edits, and Heroku tarball creation.
export class FirebaseSourceStore {
  constructor({ bucketName, prefix = "es-teams-bot-source", credentialsJson, projectId, bucket = null, store, config, now = Date.now, log = console } = {}) {
    if (!bucketName) throw new Error("FIREBASE_STORAGE_BUCKET is not set.");
    let credentials;
    try { credentials = credentialsJson ? JSON.parse(credentialsJson) : undefined; }
    catch { throw new Error("FIREBASE_SERVICE_ACCOUNT_KEY is not valid JSON."); }
    this.bucketName = bucketName;
    this.prefix = String(prefix).replace(/^\/+|\/+$/g, "");
    this.bucket = bucket || new Storage({ credentials, projectId }).bucket(bucketName);
    this.store = store;
    this.config = config;
    this.now = now;
    this.log = log;
    this.queue = Promise.resolve();
    this.workRoot = config.source.workDir || os.tmpdir();
  }

  #exclusive(fn) { const run = this.queue.then(fn, fn); this.queue = run.then(() => {}, () => {}); return run; }
  #object(rel) { return this.bucket.file(`${this.prefix}/${rel.replace(/^\/+/, "")}`); }
  #versionPrefix(id) { return `${this.prefix}/versions/${id}`; }
  #tempRoot() { fs.mkdirSync(this.workRoot, { recursive: true }); return fs.mkdtempSync(path.join(this.workRoot, "esbot-storage-")); }
  #localConfig(root) { return { ...this.config, source: { ...this.config.source, rootDir: root, allowEphemeral: true } }; }
  #localStore(root) { return new SourceStore({ rootDir: root, store: this.store, config: this.#localConfig(root), now: this.now, log: this.log }); }

  storageStatus() {
    return { configured: true, exists: true, writable: true, persistent: true, ready: true, provider: "firebase-storage", bucket: this.bucketName, prefix: this.prefix, path: `gs://${this.bucketName}/${this.prefix}` };
  }

  async #listVersionObjects(id) {
    const [files] = await this.bucket.getFiles({ prefix: `${this.#versionPrefix(id)}/` });
    return files;
  }
  async #downloadVersion(id, root) {
    const files = await this.#listVersionObjects(id);
    if (!files.length) throw new SourceStoreError("That version's files are missing from Firebase Storage.", 409, "missing_files");
    const dir = path.join(root, "versions", id);
    for (const file of files) {
      const rel = file.name.slice(`${this.#versionPrefix(id)}/`.length);
      if (!rel || rel.includes("..") || path.isAbsolute(rel)) continue;
      const target = path.join(dir, rel);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      await file.download({ destination: target });
    }
    return dir;
  }
  async #uploadVersion(id, root) {
    const dir = path.join(root, "versions", id);
    const walk = (current) => fs.readdirSync(current, { withFileTypes: true }).flatMap((entry) => {
      const abs = path.join(current, entry.name);
      return entry.isDirectory() ? walk(abs) : entry.isFile() ? [abs] : [];
    });
    for (const abs of walk(dir)) {
      const rel = path.relative(dir, abs).split(path.sep).join("/");
      await this.#object(`versions/${id}/${rel}`).save(fs.readFileSync(abs), { resumable: false, validation: "md5" });
    }
  }
  async #deleteVersionObjects(id) {
    const files = await this.#listVersionObjects(id);
    if (files.length) await this.bucket.deleteFiles({ prefix: `${this.#versionPrefix(id)}/` });
  }
  async #withVersion(id, fn) {
    const root = this.#tempRoot();
    try { await this.#downloadVersion(id, root); return await fn(new SourceStore({ rootDir: root, store: this.store, config: this.#localConfig(root), now: this.now, log: this.log }), root); }
    finally { fs.rmSync(root, { recursive: true, force: true }); }
  }

  inspectArchive(buffer) {
    const root = this.#tempRoot();
    try { return this.#localStore(root).inspectArchive(buffer); }
    finally { fs.rmSync(root, { recursive: true, force: true }); }
  }

  async upload(args) {
    return this.#exclusive(async () => {
      const root = this.#tempRoot();
      let version = null;
      try {
        const local = this.#localStore(root);
        version = await local.upload(args);
        await this.#uploadVersion(version.id, root);
        return version;
      } catch (err) {
        if (version?.id) {
          await this.#deleteVersionObjects(version.id).catch(() => {});
          await this.store.deleteSourceVersion(version.id).catch(() => {});
        }
        throw err;
      } finally { fs.rmSync(root, { recursive: true, force: true }); }
    });
  }
  list() { return this.store.listSourceVersions(); }
  async activate(id, adminId) {
    return this.#exclusive(() => this.#withVersion(id, (local) => local.activate(id, adminId)));
  }
  async delete(id, adminId) {
    return this.#exclusive(async () => {
      const v = await this.store.getSourceVersion(id);
      if (!v) throw new SourceStoreError("That source version does not exist.", 404, "not_found");
      const out = await this.#withVersion(id, (local) => local.delete(id, adminId));
      await this.#deleteVersionObjects(id);
      return out;
    });
  }
  async reset(id, adminId) {
    return this.#exclusive(async () => {
      const root = this.#tempRoot();
      try { await this.#downloadVersion(id, root); const local = this.#localStore(root); const out = await local.reset(id, adminId); await this.#deleteVersionObjects(id); await this.#uploadVersion(id, root); return out; }
      finally { fs.rmSync(root, { recursive: true, force: true }); }
    });
  }
  async browse(rel = "") { const id = await this.#activeId(); return this.#withVersion(id, (local) => local.browse(rel)); }
  async #activeId() { const v = await this.store.getActiveSourceVersion(); if (!v) throw new SourceStoreError("No source version is active yet. Upload a ZIP first.", 404, "no_active"); return v.id; }
  async deletePaths(paths, adminId) { const id = await this.#activeId(); return this.#exclusive(async () => { const root = this.#tempRoot(); try { await this.#downloadVersion(id, root); const local = this.#localStore(root); const out = await local.deletePaths(paths, adminId); await this.#deleteVersionObjects(id); await this.#uploadVersion(id, root); return out; } finally { fs.rmSync(root, { recursive: true, force: true }); } }); }
  async deleteAll(adminId) {
    const id = await this.#activeId();
    return this.#exclusive(async () => {
      const root = this.#tempRoot();
      try {
        await this.#downloadVersion(id, root);
        const local = this.#localStore(root);
        const tree = local.treeDir(id);
        const paths = fs.readdirSync(tree);
        if (!paths.length) return { ok: true, deleted: 0, fileCount: 0, unpackedBytes: 0 };
        const out = await local.deleteAll(adminId);
        await this.#deleteVersionObjects(id);
        await this.#uploadVersion(id, root);
        return out;
      } finally { fs.rmSync(root, { recursive: true, force: true }); }
    });
  }
  async prepareBundle(args = {}) {
    const id = args.versionId || (await this.#activeId());
    return this.#withVersion(id, (local) => local.prepareBundle(args));
  }
  treeDir() { throw new Error("treeDir is not available for Firebase Storage; use prepareBundle or file-manager methods."); }
}
