import test from "node:test";
import assert from "node:assert/strict";
import { createFollowGraph } from "../services/follow-graph.js";
import { createRecentPosts } from "../services/recent-posts.js";
import { createAchievements } from "../services/achievements.js";
import { createMpPersistence, packState, unpackState } from "../services/mp-persist.js";

function fakeDb() {
  const data = new Map();
  const count = { docReads: 0, queryDocs: 0, queries: 0, writes: 0 };
  const snapOf = (path) => ({ exists: data.has(path), data: () => structuredClone(data.get(path)) });
  const write = (path, value, options) => {
    count.writes += 1;
    if (options?.merge) {
      const next = { ...(data.get(path) || {}) };
      for (const [k, v] of Object.entries(value)) {
        if (k === "counts") {
          next.counts = { ...(next.counts || {}) };
          for (const [id, n] of Object.entries(v)) next.counts[id] = (next.counts[id] || 0) + n.inc;
        } else next[k] = v;
      }
      data.set(path, next);
    } else data.set(path, structuredClone(value));
  };
  const docRef = (name, id) => ({
    path: `${name}/${id}`, id,
    async get() { count.docReads += 1; return snapOf(this.path); },
    async set(value, options) { write(this.path, value, options); },
    async delete() { count.writes += 1; data.delete(this.path); },
  });
  const query = (name, filters = [], order = null, max = Infinity) => ({
    doc: (id) => docRef(name, id),
    where: (f, op, v) => query(name, [...filters, [f, op, v]], order, max),
    orderBy: (f, dir) => query(name, filters, [f, dir], max),
    limit: (n) => query(name, filters, order, n),
    select: () => query(name, filters, order, max),
    async get() {
      let docs = [...data].filter(([k]) => k.startsWith(`${name}/`))
        .filter(([, v]) => filters.every(([f, op, x]) => (op === "==" ? v[f] === x : v[f] > x)));
      if (order) docs.sort((a, b) => (b[1][order[0]] - a[1][order[0]]));
      docs = docs.slice(0, max);
      count.queries += 1;
      count.queryDocs += docs.length;
      return { size: docs.length, docs: docs.map(([k, v]) => ({ id: k.slice(name.length + 1), data: () => structuredClone(v) })) };
    },
  });
  const db = {
    collection: (name) => query(name),
    batch() { const ops = []; return { delete: (r) => ops.push(r), async commit() { for (const r of ops) await r.delete(); } }; },
    async runTransaction(fn) {
      return fn({
        get: (r) => r.get(),
        set: (r, v, o) => write(r.path, v, o),
        update: (r, v) => write(r.path, { ...data.get(r.path), ...v }),
        delete: (r) => { count.writes += 1; data.delete(r.path); },
      });
    },
  };
  return { db, data, count };
}

test("follow graph builds once, then serves repeat loads without reading follows", async () => {
  const { db, data, count } = fakeDb();
  for (let i = 0; i < 200; i++) {
    data.set(`follows/u${i}_admin`, { followerUid: `u${i}`, targetUid: "admin" });
    data.set(`follows/admin_u${i}`, { followerUid: "admin", targetUid: `u${i}` });
  }
  const first = createFollowGraph({ db });
  await Promise.all([first.get("admin"), first.get("admin"), first.get("admin")]);
  assert.equal(count.queries, 2);
  assert.equal(count.queryDocs, 400);
  const restarted = createFollowGraph({ db });
  const before = { ...count };
  const graph = await restarted.get("admin");
  assert.equal(graph.in.size, 200);
  assert.equal(count.queries, before.queries);
  assert.equal(count.docReads - before.docReads, 1);
});

test("follow and unfollow keep the persisted index accurate", async () => {
  const { db, data } = fakeDb();
  const graph = createFollowGraph({ db });
  await graph.get("a");
  await graph.get("b");
  for (const add of [true, false]) {
    await db.runTransaction(async (tx) => (await graph.prepare(tx, "a", "b", add))());
    graph.invalidate("a");
    graph.invalidate("b");
    assert.equal((await graph.get("a")).out.has("b"), add);
    assert.equal((await graph.get("b")).in.has("a"), add);
  }
  await graph.drop(["a"]);
  assert.equal(data.has("followIndex/a"), false);
});

test("recent posts are shared between viewers and refreshed by delta", async () => {
  const { db, data, count } = fakeDb();
  for (let i = 0; i < 150; i++) data.set(`posts/p${i}`, { uid: "x", createdAt: i + 1 });
  let time = 0;
  const recent = createRecentPosts({ db, now: () => time });
  for (let i = 0; i < 20; i++) await recent.list();
  assert.equal(count.queryDocs, 100);
  data.set("posts/new", { uid: "x", createdAt: 1000 });
  time = 2 * 60 * 1000;
  const rows = await recent.list();
  assert.equal(rows[0].id, "new");
  assert.equal(count.queryDocs, 101);
});

test("achievements: repeat logins and views cost nothing and unlocks are not duplicated", async () => {
  const { db, data, count } = fakeDb();
  let paid = 0;
  const engine = createAchievements({
    db, increment: (n) => ({ inc: n }), log: { error() {} },
    creditCoinsTx: (tx, ref, user, coins) => { paid += coins; return true; },
  });
  data.set("users/player1", {});
  await engine.onGameSettled({ kind: "chess", gameId: "g1", players: [{ uid: "player1", outcome: "win" }] });
  const counts = structuredClone(data.get("achievementMeta/counts").counts);
  const paidOnce = paid;
  await engine.onGameSettled({ kind: "chess", gameId: "g1", players: [{ uid: "player1", outcome: "win" }] });
  assert.deepEqual(data.get("achievementMeta/counts").counts, counts);
  assert.equal(paid, paidOnce);
  await engine.onLogin("player1");
  await engine.getState("player1");
  const before = { ...count };
  for (let i = 0; i < 10; i++) { await engine.onLogin("player1"); await engine.getState("player1"); await engine.loadDefinitions(); }
  assert.deepEqual(count, before);
});

test("multiplayer room state is compressed and legacy plain records still load", () => {
  const json = JSON.stringify({ replayFrames: Array.from({ length: 80 }, (_, i) => ({ index: i, state: { board: Array(40).fill("x") } })) });
  const packed = packState(json);
  assert.ok(packed.length < json.length / 5);
  assert.equal(unpackState(packed), json);
  assert.equal(unpackState('{"a":1}'), '{"a":1}');
  assert.equal(typeof createMpPersistence, "function");
});
