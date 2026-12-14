const GRAPH_TTL_MS = 15 * 60 * 1000;
const REBUILD_AFTER_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_PERSISTED_CHARS = 900 * 1000;
const CACHE_MAX = 3000;

const split = (text) => (text ? String(text).split(",") : []);
const join = (set) => [...set].sort().join(",");

export function createFollowGraph({ db, collection = "followIndex", followsCollection = "follows", now = () => Date.now(), log = console } = {}) {
  const cache = new Map();
  const inflight = new Map();
  const ref = (uid) => db.collection(collection).doc(String(uid));

  const fromData = (data) => ({ out: new Set(split(data.out)), in: new Set(split(data.in)) });
  const usable = (data) => !!data && now() - (Number(data.builtAt) || 0) < REBUILD_AFTER_MS;

  function encode(graph, builtAt) {
    const data = { out: join(graph.out), in: join(graph.in), builtAt };
    return data.out.length + data.in.length > MAX_PERSISTED_CHARS ? null : data;
  }

  async function build(uid) {
    return db.runTransaction(async (tx) => {
      const snap = await tx.get(ref(uid));
      if (snap.exists && usable(snap.data())) return fromData(snap.data());
      const follows = db.collection(followsCollection);
      const [out, inbound] = await Promise.all([
        tx.get(follows.where("followerUid", "==", uid).select("targetUid")),
        tx.get(follows.where("targetUid", "==", uid).select("followerUid")),
      ]);
      const graph = {
        out: new Set(out.docs.map((d) => d.data().targetUid)),
        in: new Set(inbound.docs.map((d) => d.data().followerUid)),
      };
      const data = encode(graph, now());
      if (data) tx.set(ref(uid), data);
      else log.warn("[follow-graph] index too large to persist for one account");
      return graph;
    });
  }

  async function load(uid) {
    const snap = await ref(uid).get();
    if (snap.exists && usable(snap.data())) return fromData(snap.data());
    return build(uid);
  }

  function peek(uid) {
    const hit = cache.get(uid);
    return hit && hit.exp > now() ? hit.graph : null;
  }

  function get(uid) {
    const hit = peek(uid);
    if (hit) return Promise.resolve(hit);
    const pending = inflight.get(uid);
    if (pending) return pending;
    const promise = load(uid).then((graph) => {
      if (inflight.get(uid) === promise) {
        if (cache.size >= CACHE_MAX) cache.clear();
        cache.set(uid, { graph, exp: now() + GRAPH_TTL_MS });
      }
      return graph;
    }).finally(() => {
      if (inflight.get(uid) === promise) inflight.delete(uid);
    });
    inflight.set(uid, promise);
    return promise;
  }

  function invalidate(uid) {
    cache.delete(uid);
    inflight.delete(uid);
  }

  async function prepare(tx, followerUid, targetUid, add) {
    const [a, b] = await Promise.all([tx.get(ref(followerUid)), tx.get(ref(targetUid))]);
    const apply = (uid, snap, side, other) => {
      if (!snap.exists) return;
      const data = snap.data();
      const graph = fromData(data);
      if (add) graph[side].add(other);
      else graph[side].delete(other);
      const next = encode(graph, Number(data.builtAt) || 0);
      if (next) tx.set(ref(uid), next);
      else tx.delete(ref(uid));
    };
    return () => {
      apply(followerUid, a, "out", targetUid);
      apply(targetUid, b, "in", followerUid);
    };
  }

  async function drop(uids) {
    const list = [...new Set(uids.filter(Boolean))];
    for (let i = 0; i < list.length; i += 400) {
      const batch = db.batch();
      for (const uid of list.slice(i, i + 400)) batch.delete(ref(uid));
      await batch.commit();
    }
    list.forEach(invalidate);
  }

  return { get, peek, invalidate, prepare, drop };
}
