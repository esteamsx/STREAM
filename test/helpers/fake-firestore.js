export function createFakeFirestore() {
  const stores = new Map();
  const log = { sets: 0, deletes: 0, gets: 0 };
  const colOf = (name) => { if (!stores.has(name)) stores.set(name, new Map()); return stores.get(name); };

  function docRef(colName, id) {
    return {
      id,
      path: colName + "/" + id,
      async get() { log.gets += 1; return snap(colName, id); },
      async set(data, options = {}) {
        const value = options.merge ? { ...(colOf(colName).get(id) || {}), ...data } : data;
        colOf(colName).set(id, JSON.parse(JSON.stringify(value)));
        log.sets += 1;
      },
      async delete() { colOf(colName).delete(id); log.deletes += 1; },
    };
  }
  function snap(colName, id) {
    const data = colOf(colName).get(id);
    return { id, exists: data !== undefined, ref: docRef(colName, id), data: () => (data === undefined ? undefined : JSON.parse(JSON.stringify(data))) };
  }
  function query(colName, filters = [], max = Infinity, orders = []) {
    return {
      where(field, op, value) { return query(colName, filters.concat([[field, op, value]]), max, orders); },
      orderBy(field, direction = "asc") { return query(colName, filters, max, orders.concat([[field, direction]])); },
      limit(n) { return query(colName, filters, n, orders); },
      async get() {
        log.gets += 1;
        let docs = [];
        for (const [id, data] of colOf(colName)) {
          const ok = filters.every(([f, op, v]) => (op === ">" ? data[f] > v : op === ">=" ? data[f] >= v : op === "<=" ? data[f] <= v : op === "==" ? data[f] === v : false));
          if (ok) docs.push(snap(colName, id));
        }
        docs.sort((a, b) => {
          const av = a.data() || {}, bv = b.data() || {};
          for (const [field, direction] of orders) {
            const cmp = (av[field] ?? 0) < (bv[field] ?? 0) ? -1 : (av[field] ?? 0) > (bv[field] ?? 0) ? 1 : 0;
            if (cmp) return direction === "desc" ? -cmp : cmp;
          }
          return a.id.localeCompare(b.id);
        });
        docs = docs.slice(0, max);
        return { docs, size: docs.length, empty: docs.length === 0, forEach: (fn) => docs.forEach(fn) };
      },
    };
  }

  const db = {
    collection(name) {
      return { doc: (id) => docRef(name, String(id)), where: (f, op, v) => query(name).where(f, op, v), orderBy: (f, d) => query(name).orderBy(f, d), limit: (n) => query(name).limit(n), get: () => query(name).get() };
    },
    async runTransaction(fn) {
      const writes = [];
      const tx = {
        async get(ref) { const [c, id] = ref.path.split("/"); return snap(c, id); },
        set(ref, data) { writes.push(["set", ref, data]); },
        delete(ref) { writes.push(["delete", ref]); },
      };
      const out = await fn(tx);
      for (const [op, ref, data] of writes) { if (op === "set") await ref.set(data); else await ref.delete(); }
      return out;
    },
  };
  return { db, stores, log, raw: (col, id) => (stores.get(col) || new Map()).get(id) };
}
