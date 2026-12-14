import { gzipSync, gunzipSync } from "node:zlib";

const DEFAULT_COLLECTION = "mpRooms";
const COMPRESS_OVER_CHARS = 2000;
const GZIP_PREFIX = "gz:";
const BATCH_LIMIT = 400;

function replacer(key, value) {
  if (value instanceof Map) return { __t: "Map", v: [...value.entries()] };
  if (value instanceof Set) return { __t: "Set", v: [...value.values()] };
  return value;
}

function reviver(key, value) {
  if (value && typeof value === "object" && value.__t === "Map" && Array.isArray(value.v)) return new Map(value.v);
  if (value && typeof value === "object" && value.__t === "Set" && Array.isArray(value.v)) return new Set(value.v);
  return value;
}

export function encodeState(value) {
  return JSON.stringify(value, replacer);
}

export function decodeState(text) {
  return JSON.parse(text, reviver);
}

export function packState(json) {
  if (json.length <= COMPRESS_OVER_CHARS) return json;
  return GZIP_PREFIX + gzipSync(json).toString("base64");
}

export function unpackState(text) {
  if (!text.startsWith(GZIP_PREFIX)) return text;
  return gunzipSync(Buffer.from(text.slice(GZIP_PREFIX.length), "base64")).toString("utf8");
}

const docIdOf = (kind, type, id) => kind + ":" + type + ":" + id;

export function createMpPersistence({
  db = null,
  collection = DEFAULT_COLLECTION,
  now = () => Date.now(),
  log = console,
  scanMs = 5000,
  gapMs = 20000,
  setTimer = (fn, ms) => setInterval(fn, ms),
  clearTimer = (handle) => clearInterval(handle),
} = {}) {
  const providers = new Map();
  const written = new Map();
  let started = false;
  let stopped = false;
  let timer = null;
  let soon = null;
  let lastErrorLogAt = 0;
  let readyResolve = null;
  const readyPromise = new Promise((resolve) => { readyResolve = resolve; });
  const counters = { writes: 0, deletes: 0, restored: 0, expiredRemoved: 0, failures: 0 };

  function logFailure(message, err) {
    counters.failures += 1;
    const t = now();
    if (t - lastErrorLogAt < 30000) return;
    lastErrorLogAt = t;
    log.error("[mp-persist] " + message + ": " + String((err && (err.code || err.message)) || err).slice(0, 160));
  }

  function register(kind, provider) {
    providers.set(kind, provider);
  }

  async function loadDocs(t) {
    const snap = await db.collection(collection).where("expiresAt", ">", t).get();
    const out = [];
    snap.forEach((doc) => {
      const d = doc.data() || {};
      if (!d.kind || !d.type || !d.id || typeof d.data !== "string") return;
      let json;
      try { json = unpackState(d.data); } catch (err) { logFailure("skipping unreadable saved room " + d.id, err); return; }
      out.push({ ref: doc.ref, kind: d.kind, type: d.type, id: d.id, json, savedAt: Number(d.savedAt) || 0, expiresAt: Number(d.expiresAt) || 0 });
    });
    return out;
  }

  async function removeExpired(t) {
    let removed = 0;
    for (let round = 0; round < 5; round++) {
      const snap = await db.collection(collection).where("expiresAt", "<=", t).limit(BATCH_LIMIT).get();
      if (snap.empty || !snap.size) break;
      const refs = [];
      snap.forEach((doc) => refs.push(doc.ref));
      await Promise.allSettled(refs.map((ref) => ref.delete()));
      removed += refs.length;
      if (refs.length < BATCH_LIMIT) break;
    }
    counters.expiredRemoved += removed;
    return removed;
  }

  async function start() {
    if (started) return readyPromise;
    started = true;
    const t = now();
    if (!db) {
      readyResolve({ restored: 0, persistent: false });
      return readyPromise;
    }
    let docs = [];
    let loaded = false;
    for (let attempt = 0; attempt < 2 && !loaded; attempt++) {
      try {
        docs = await loadDocs(t);
        loaded = true;
      } catch (err) {
        logFailure("could not load saved rooms (attempt " + (attempt + 1) + ")", err);
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
    }
    if (loaded) {
      try { await removeExpired(t); } catch (err) { logFailure("could not remove expired rooms", err); }
      const byKind = new Map();
      for (const d of docs) {
        let data;
        try { data = decodeState(d.json); } catch (err) { logFailure("skipping unreadable saved room " + d.id, err); continue; }
        written.set(docIdOf(d.kind, d.type, d.id), { json: d.json, writtenAt: t, ref: d.ref });
        if (!byKind.has(d.kind)) byKind.set(d.kind, []);
        byKind.get(d.kind).push({ type: d.type, id: d.id, data, savedAt: d.savedAt });
      }
      for (const [kind, provider] of providers) {
        const list = byKind.get(kind) || [];
        try {
          provider.restore(list, { now: t });
          counters.restored += list.length;
        } catch (err) {
          logFailure("restore failed for " + kind, err);
        }
      }
      log.log("[mp-persist] restored " + counters.restored + " saved room records, removed " + counters.expiredRemoved + " expired");
    }
    timer = setTimer(() => { scan(false).catch(() => {}); }, scanMs);
    if (timer && typeof timer.unref === "function") timer.unref();
    readyResolve({ restored: counters.restored, persistent: true, loaded });
    return readyPromise;
  }

  async function runScan(force, final) {
    if (!db || !started || (stopped && !final)) return;
    const t = now();
    const ops = [];
    const seen = new Set();
    const failedKinds = new Set();
    for (const [kind, provider] of providers) {
      let items;
      try { items = provider.export(t, { final: !!final }) || []; } catch (err) { failedKinds.add(kind); logFailure("export failed for " + kind, err); continue; }
      for (const item of items) {
        const key = docIdOf(kind, item.type, item.id);
        seen.add(key);
        let json;
        try { json = encodeState(item.data); } catch (err) { logFailure("could not encode " + key, err); continue; }
        const prev = written.get(key);
        if (prev && prev.json === json) continue;
        if (prev && !force && !item.urgent && t - prev.writtenAt < gapMs) continue;
        ops.push({ op: "set", key, kind, item, json });
      }
    }
    for (const [key, prev] of written) {
      const kind = key.slice(0, key.indexOf(":"));
      if (seen.has(key) || failedKinds.has(kind) || !providers.has(kind)) continue;
      ops.push({ op: "delete", key });
    }
    if (!ops.length) return;
    await Promise.all(ops.map(async (o) => {
      const ref = db.collection(collection).doc(o.key);
      try {
        if (o.op === "set") {
          await ref.set({ kind: o.kind, type: o.item.type, id: o.item.id, data: packState(o.json), expiresAt: Number(o.item.expiresAt) || t + 6 * 3600 * 1000, savedAt: t });
          written.set(o.key, { json: o.json, writtenAt: t, ref });
          counters.writes += 1;
        } else {
          await ref.delete();
          written.delete(o.key);
          counters.deletes += 1;
        }
      } catch (err) {
        logFailure("write failed", err);
      }
    }));
  }

  let chain = Promise.resolve();
  function scan(force, final) {
    chain = chain.then(() => runScan(force, final)).catch((err) => { logFailure("scan failed", err); });
    return chain;
  }

  function requestScan() {
    if (!db || !started || soon) return;
    soon = setTimeout(() => { soon = null; scan(false).catch(() => {}); }, 250);
    if (soon && typeof soon.unref === "function") soon.unref();
  }

  async function flush() {
    if (!db || !started) return;
    await scan(true, true);
  }

  async function shutdown() {
    if (!db || !started || stopped) return;
    const last = scan(true, true);
    stopped = true;
    stop();
    await last;
  }

  function stop() {
    if (timer) clearTimer(timer);
    timer = null;
    if (soon) clearTimeout(soon);
    soon = null;
  }

  return {
    register,
    start,
    flush,
    shutdown,
    scan,
    requestScan,
    stop,
    ready: () => readyPromise,
    stats: () => ({ ...counters, tracked: written.size }),
  };
}
