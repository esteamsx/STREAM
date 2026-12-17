// In-memory Firestore for the chat tests and local end-to-end runs.
/* In-memory Firestore: nested collections, merge sets, dotted updates, increment / arrayUnion / delete,
   transactions, array-contains / orderBy / startAfter / limit / collection-group queries, counters. */
export function fakeDb() {
  const docs = new Map();
  const stats = { reads: 0, writes: 0 };
  const inc = (n) => ({ __inc: n });
  const union = (...v) => ({ __union: v });
  const del = () => ({ __del: true });
  const apply = (obj, k, v) => {
    if (v && v.__inc !== undefined) obj[k] = (Number(obj[k]) || 0) + v.__inc;
    else if (v && v.__union) obj[k] = [...new Set([...(obj[k] || []), ...v.__union])];
    else if (v && v.__del) delete obj[k];
    else obj[k] = v;
  };
  const merge = (target, patch) => {
    for (const [k, v] of Object.entries(patch)) {
      if (v && typeof v === "object" && !Array.isArray(v) && v.__inc === undefined && !v.__union && !v.__del && !v.__ts) {
        target[k] = target[k] && typeof target[k] === "object" ? target[k] : {};
        merge(target[k], v);
      } else apply(target, k, v);
    }
  };
  const setPath = (obj, path, v) => {
    const parts = path.split(".");
    let cur = obj;
    parts.slice(0, -1).forEach((p) => { cur[p] = cur[p] && typeof cur[p] === "object" ? cur[p] : {}; cur = cur[p]; });
    apply(cur, parts[parts.length - 1], v);
  };
  const clone = (d) => JSON.parse(JSON.stringify(d));
  const docRef = (path) => {
    const parts = path.split("/");
    return {
      id: parts[parts.length - 1], path,
      parent: { id: parts[parts.length - 2], parent: parts.length > 2 ? docRef(parts.slice(0, -2).join("/")) : null },
      collection: (name) => colRef(`${path}/${name}`),
      async get() { stats.reads++; const d = docs.get(path); return { exists: !!d, id: parts[parts.length - 1], data: () => clone(d || {}) }; },
      async set(data, opts = {}) { stats.writes++; const cur = opts.merge ? docs.get(path) || {} : {}; merge(cur, data); docs.set(path, cur); },
      async update(patch) { stats.writes++; const cur = docs.get(path); if (!cur) throw new Error("not found"); Object.entries(patch).forEach(([k, v]) => setPath(cur, k, v)); },
      async delete() { stats.writes++; docs.delete(path); },
    };
  };
  const colRef = (path, group = null) => {
    const filters = []; let order = null, after = null, max = Infinity;
    const q = {
      doc: (id) => docRef(`${path}/${id || Math.random().toString(36).slice(2, 12)}`),
      where(f, op, v) { filters.push([f, op, v]); return q; },
      orderBy(f, dir) { order = [f, dir]; return q; },
      startAfter(v) { after = v; return q; },
      limit(n) { max = n; return q; },
      async get() {
        let rows = [...docs.entries()].filter(([p]) => (group ? new RegExp(`/${group}/[^/]+$`).test(p) : p.startsWith(path + "/") && p.split("/").length === path.split("/").length + 1))
          .map(([p, d]) => ({ id: p.split("/").pop(), ref: docRef(p), data: () => clone(d), _d: d }));
        for (const [f, op, v] of filters) {
          if (op === "array-contains") rows = rows.filter((r) => (r._d[f] || []).includes(v));
          if (op === "<=") rows = rows.filter((r) => r._d[f] != null && r._d[f] <= v);
        }
        if (order) {
          rows.sort((a, b) => (a._d[order[0]] - b._d[order[0]]) * (order[1] === "desc" ? -1 : 1));
          if (after != null) rows = rows.filter((r) => (order[1] === "desc" ? r._d[order[0]] < after : r._d[order[0]] > after));
        }
        rows = rows.slice(0, max);
        stats.reads += Math.max(1, rows.length);
        return { docs: rows, empty: !rows.length, forEach: (fn) => rows.forEach(fn) };
      },
    };
    return q;
  };
  const db = {
    collection: (n) => colRef(n),
    collectionGroup: (g) => colRef("", g),
    runTransaction: async (fn) => fn({ get: (r) => r.get(), update: (r, p) => r.update(p) }),
  };
  const admin = { firestore: { FieldValue: { increment: inc, arrayUnion: union, delete: del }, Timestamp: { fromMillis: (ms) => ({ __ts: ms }) } } };
  return { db, admin, stats, docs };
}

