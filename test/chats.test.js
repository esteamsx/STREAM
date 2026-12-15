import test from "node:test";
import assert from "node:assert/strict";
import { createChatsService } from "../services/chats.js";

/* Small in-memory Firestore: nested collections, merge sets, dotted updates, increments,
   array-contains / orderBy / startAfter / limit queries, plus read/write counters. */
function fakeDb() {
  const docs = new Map();
  const stats = { reads: 0, writes: 0 };
  const inc = (n) => ({ __inc: n });
  const applyInto = (target, patch, merge) => {
    for (const [k, v] of Object.entries(patch)) {
      if (v && v.__inc !== undefined) target[k] = (Number(target[k]) || 0) + v.__inc;
      else if (merge && v && typeof v === "object" && !Array.isArray(v)) { target[k] = target[k] && typeof target[k] === "object" ? target[k] : {}; applyInto(target[k], v, true); }
      else target[k] = v;
    }
  };
  const setPath = (obj, path, v) => {
    const parts = path.split(".");
    let cur = obj;
    parts.slice(0, -1).forEach((p) => { cur[p] = cur[p] && typeof cur[p] === "object" ? cur[p] : {}; cur = cur[p]; });
    const last = parts[parts.length - 1];
    cur[last] = v && v.__inc !== undefined ? (Number(cur[last]) || 0) + v.__inc : v;
  };
  const docRef = (path) => ({
    id: path.split("/").pop(),
    path,
    collection: (name) => colRef(`${path}/${name}`),
    async get() { stats.reads++; const d = docs.get(path); return { exists: !!d, id: path.split("/").pop(), data: () => JSON.parse(JSON.stringify(d || {})) }; },
    async set(data, opts = {}) { stats.writes++; const cur = opts.merge ? docs.get(path) || {} : {}; applyInto(cur, data, !!opts.merge); docs.set(path, cur); },
    async update(patch) { stats.writes++; const cur = docs.get(path); if (!cur) throw new Error("not found"); Object.entries(patch).forEach(([k, v]) => setPath(cur, k, v)); },
    async delete() { stats.writes++; docs.delete(path); },
  });
  const colRef = (path) => {
    let filters = [], order = null, after = null, max = Infinity;
    const q = {
      doc: (id) => docRef(`${path}/${id || Math.random().toString(36).slice(2, 12)}`),
      where(f, op, v) { filters.push([f, op, v]); return q; },
      orderBy(f, dir) { order = [f, dir]; return q; },
      startAfter(v) { after = v; return q; },
      limit(n) { max = n; return q; },
      async get() {
        let rows = [...docs.entries()].filter(([p]) => p.startsWith(path + "/") && p.split("/").length === path.split("/").length + 1)
          .map(([p, d]) => ({ id: p.split("/").pop(), data: () => JSON.parse(JSON.stringify(d)), _d: d }));
        for (const [f, op, v] of filters) if (op === "array-contains") rows = rows.filter((r) => (r._d[f] || []).includes(v));
        if (order) { rows.sort((a, b) => (a._d[order[0]] - b._d[order[0]]) * (order[1] === "desc" ? -1 : 1)); if (after != null) rows = rows.filter((r) => (order[1] === "desc" ? r._d[order[0]] < after : r._d[order[0]] > after)); }
        rows = rows.slice(0, max);
        stats.reads += Math.max(1, rows.length);
        return { docs: rows, empty: !rows.length, forEach: (fn) => rows.forEach(fn) };
      },
    };
    return q;
  };
  return { db: { collection: (n) => colRef(n) }, admin: { firestore: { FieldValue: { increment: inc } } }, stats, docs };
}

const IMG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAfbLI3wAAAABJRU5ErkJggg==";

function setup({ friends = [["a", "b"]], profiles = {} } = {}) {
  const f = fakeDb();
  const mutual = new Map();
  friends.forEach(([x, y]) => { (mutual.get(x) || mutual.set(x, new Set()).get(x)).add(y); (mutual.get(y) || mutual.set(y, new Set()).get(y)).add(x); });
  const base = {
    a: { username: "alice", firstName: "Alice", showActiveStatus: true, lastActiveAt: 111 },
    b: { username: "bob", firstName: "Bob", showActiveStatus: true, lastActiveAt: 222 },
    c: { username: "carol", firstName: "Carol" },
  };
  const svc = createChatsService({
    db: f.db, admin: f.admin,
    getUserProfile: async (uid) => ({ ...base[uid], ...(profiles[uid] || {}) }),
    getMutualUids: async (uid) => mutual.get(uid) || new Set(),
    isVerificationActive: (p) => !!p.verified, isAdminEmail: () => false,
    profilePhoto: () => null,
  });
  return { svc, ...f };
}
const sink = () => { const events = []; return { events, send: (e, d) => events.push([e, d]) }; };

test("only friends can start a chat; a one-way follow is not friendship", async () => {
  const { svc } = setup({ friends: [["a", "b"]] });
  await assert.rejects(() => svc.send("a", "c", { text: "hi" }), (e) => e.status === 403);
  const m = await svc.send("a", "b", { text: "hello" });
  assert.equal(m.text, "hello");
});

test("send marks the thread unread for the receiver only and sorts unread first", async () => {
  const { svc } = setup({ friends: [["a", "b"], ["a", "c"]] });
  await svc.send("b", "a", { text: "older" });
  await svc.markRead("a", "b");
  await svc.send("c", "a", { text: "newer unread" });
  assert.equal((await svc.unreadSummary("a")).total, 1);
  assert.equal((await svc.unreadSummary("c")).total, 0);
  const inbox = await svc.getInbox("a", { showActiveStatus: true });
  assert.equal(inbox[0].peer.username, "carol");
  assert.equal(inbox[0].unread, 1);
  assert.equal(inbox[1].unread, 0);
});

test("reading clears unread with exactly one write and no repeat writes", async () => {
  const { svc, stats } = setup();
  await svc.send("a", "b", { text: "one" });
  await svc.send("a", "b", { text: "two" });
  assert.equal((await svc.unreadSummary("b")).total, 2);
  const before = stats.writes;
  const r1 = await svc.markRead("b", "a");
  assert.equal(r1.cleared, 2);
  assert.equal(stats.writes - before, 1);
  await svc.markRead("b", "a");
  await svc.markRead("b", "a");
  assert.equal(stats.writes - before, 1, "no extra writes when nothing is unread");
  assert.equal((await svc.unreadSummary("b")).total, 0);
});

test("other unread conversations keep the global total alive", async () => {
  const { svc } = setup({ friends: [["a", "b"], ["a", "c"]] });
  await svc.send("b", "a", { text: "x" });
  await svc.send("c", "a", { text: "y" });
  await svc.markRead("a", "b");
  const s = await svc.unreadSummary("a");
  assert.equal(s.total, 1);
  assert.deepEqual(Object.keys(s.byPeer), ["c"]);
});

test("realtime: receiver and sender's other sessions get events, read receipts reach the sender", async () => {
  const { svc } = setup();
  const bob = sink(), aliceOther = sink();
  await svc.connect("b", { showActiveStatus: true }, bob);
  await svc.connect("a", { showActiveStatus: true }, aliceOther);
  const m = await svc.send("a", "b", { text: "ping" });
  assert.ok(bob.events.some(([, d]) => d.t === "msg" && d.message.id === m.id));
  assert.ok(bob.events.some(([, d]) => d.t === "unread" && d.total === 1));
  assert.ok(aliceOther.events.some(([, d]) => d.t === "msg" && d.mine));
  assert.equal(m.deliveredAt > 0, true, "recipient was online, so delivered");
  await svc.markRead("b", "a");
  assert.ok(aliceOther.events.some(([, d]) => d.t === "read" && d.peer === "b"));
  assert.ok(bob.events.some(([, d]) => d.t === "unread" && d.total === 0));
});

test("retrying a send with the same client id does not duplicate the message", async () => {
  const { svc } = setup();
  await svc.getMessages("a", "b", {}, 0);
  const one = await svc.send("a", "b", { text: "hey", cid: "c1" });
  const two = await svc.send("a", "b", { text: "hey", cid: "c1" });
  assert.equal(one.id, two.id);
  assert.equal((await svc.getMessages("a", "b", {}, 0)).messages.length, 1);
});

test("delete: only the author, replaces the content, fixes preview and unread", async () => {
  const { svc } = setup();
  const m = await svc.send("a", "b", { text: "oops" });
  await assert.rejects(() => svc.remove("b", "a", m.id), (e) => e.status === 403);
  await svc.remove("a", "b", m.id);
  const list = await svc.getMessages("b", "a", {}, 0);
  assert.equal(list.messages[0].deleted, true);
  assert.equal(list.messages[0].text, "");
  assert.equal((await svc.unreadSummary("b")).total, 0, "deleted unread message no longer counts");
  const inbox = await svc.getInbox("b", {});
  assert.equal(inbox[0].last.type, "deleted");
});

test("replies keep a preview of the quoted message", async () => {
  const { svc } = setup();
  const first = await svc.send("a", "b", { text: "original" });
  const reply = await svc.send("b", "a", { text: "answer", replyToId: first.id });
  assert.equal(reply.replyTo.text, "original");
  assert.equal(reply.replyTo.from, "a");
});

test("images must be real images and small enough", async () => {
  const { svc } = setup();
  await assert.rejects(() => svc.send("a", "b", { attachment: { type: "image", dataUrl: "data:image/png;base64,AAAA" } }), (e) => e.status === 400);
  await assert.rejects(() => svc.send("a", "b", { attachment: { type: "file", dataUrl: IMG } }), (e) => e.status === 400);
  const m = await svc.send("a", "b", { attachment: { type: "image", dataUrl: IMG } });
  assert.equal(m.hasImage, true);
  const img = await svc.getImage("b", "a", m.id);
  assert.equal(img.mime, "image/png");
  await assert.rejects(() => svc.getImage("c", "a", m.id), (e) => e.status === 403);
});

test("Active Status privacy: hidden on either side means nobody sees online", async () => {
  const { svc } = setup({ profiles: { b: { showActiveStatus: false } } });
  await svc.connect("b", { showActiveStatus: false }, sink());
  const hidden = await svc.getFriends("a", { showActiveStatus: true }, 0, 20);
  assert.equal(hidden.friends[0].online, false);
  assert.equal(hidden.friends[0].lastActiveAt, null);

  const open = setup();
  await open.svc.connect("b", { showActiveStatus: true }, sink());
  assert.equal((await open.svc.getFriends("a", { showActiveStatus: true }, 0, 20)).friends[0].online, true);
  assert.equal((await open.svc.getFriends("a", { showActiveStatus: false }, 0, 20)).friends[0].online, false, "viewer who hides theirs cannot see others");
});

test("presence is announced to connected friends only when the user shares it", async () => {
  const shared = setup();
  const aliceStream = sink();
  await shared.svc.connect("a", { showActiveStatus: true }, aliceStream);
  await shared.svc.connect("b", { showActiveStatus: true }, sink());
  await new Promise((r) => setTimeout(r, 10));
  assert.ok(aliceStream.events.some(([, d]) => d.t === "presence" && d.uid === "b" && d.online));

  const hidden = setup();
  const aStream = sink();
  await hidden.svc.connect("a", { showActiveStatus: true }, aStream);
  await hidden.svc.connect("b", { showActiveStatus: false }, sink());
  await new Promise((r) => setTimeout(r, 10));
  assert.ok(!aStream.events.some(([, d]) => d.t === "presence"));
});

test("friends list returns only mutual follows and pages", async () => {
  const { svc } = setup({ friends: [["a", "b"]] });
  const page = await svc.getFriends("a", {}, 0, 20);
  assert.deepEqual(page.friends.map((f) => f.username), ["bob"]);
  assert.equal(page.next, null);
});

test("opening a chat is served from memory after the first load (no repeat reads)", async () => {
  const { svc, stats } = setup();
  await svc.send("a", "b", { text: "1" });
  await svc.getMessages("b", "a", {}, 0);
  const reads = stats.reads;
  await svc.getMessages("b", "a", {}, 0);
  await svc.getMessages("b", "a", {}, 0);
  assert.equal(stats.reads, reads);
});
