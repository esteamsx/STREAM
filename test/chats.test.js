import test from "node:test";
import assert from "node:assert/strict";
import { createChatsService, REACTIONS } from "../services/chats.js";
import { createCallService } from "../services/chat-calls.js";
import { fakeDb } from "./helpers/fake-chat-db.js";

const IMG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAfbLI3wAAAABJRU5ErkJggg==";
const AUDIO = "data:audio/webm;codecs=opus;base64," + Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]).toString("base64");

export function setup({ friends = [["a", "b"]], profiles = {} } = {}) {
  const f = fakeDb();
  const mutual = new Map();
  friends.forEach(([x, y]) => { (mutual.get(x) || mutual.set(x, new Set()).get(x)).add(y); (mutual.get(y) || mutual.set(y, new Set()).get(y)).add(x); });
  const base = {
    a: { username: "alice", firstName: "Alice", showActiveStatus: true, lastActiveAt: 111, verified: true },
    b: { username: "bob", firstName: "Bob", showActiveStatus: true, lastActiveAt: 222 },
    c: { username: "carol", firstName: "Carol" },
  };
  const profile = (uid) => ({ ...base[uid], ...(profiles[uid] || {}) });
  const svc = createChatsService({
    db: f.db, admin: f.admin, getUserProfile: async (uid) => profile(uid), getMutualUids: async (uid) => mutual.get(uid) || new Set(),
    isVerificationActive: (p) => !!p.verified, isAdminEmail: () => false, profilePhoto: () => null,
  });
  return { svc, profile, mutual, ...f };
}
const sink = () => { const events = []; return { events, send: (e, d) => events.push([e, d]) }; };
const has = (s, pred) => s.events.some(([, d]) => pred(d));
const withClock = async (offsetMs, fn) => { const real = Date.now; Date.now = () => real() + offsetMs; try { return await fn(); } finally { Date.now = real; } };

/* ---------------- core ---------------- */

test("only friends can start a chat; a one-way follow is not friendship", async () => {
  const { svc } = setup({ friends: [["a", "b"]] });
  await assert.rejects(() => svc.send("a", "c", { text: "hi" }), (e) => e.status === 403);
  assert.equal((await svc.send("a", "b", { text: "hello" })).text, "hello");
});

test("unread: receiver only, unread first, read clears with one write, other chats keep the total", async () => {
  const { svc, stats } = setup({ friends: [["a", "b"], ["a", "c"]] });
  await svc.send("b", "a", { text: "older" });
  await svc.markRead("a", "b", {});
  await svc.send("c", "a", { text: "newer" });
  await svc.send("b", "a", { text: "again" });
  assert.equal((await svc.unreadSummary("a")).total, 2);
  const inbox = (await svc.getInbox("a", {})).threads;
  assert.ok(inbox[0].unread > 0);
  const before = stats.writes;
  assert.equal((await svc.markRead("a", "b", {})).cleared, 1);
  await svc.markRead("a", "b", {}); await svc.markRead("a", "b", {});
  assert.equal(stats.writes - before, 1, "no repeat writes");
  const s = await svc.unreadSummary("a");
  assert.deepEqual(Object.keys(s.byPeer), ["c"]);
});

/* ---------------- ticks ---------------- */

test("ticks: offline recipient = sent; ack = delivered; read = read; Inbox and chat always agree", async () => {
  const { svc } = setup();
  const m = await svc.send("a", "b", { text: "hi" });
  const view = async () => {
    const chat = await svc.getMessages("a", "b", {}, 0);
    const row = (await svc.getInbox("a", {})).threads[0];
    return { chatWm: { d: chat.peerDeliveredAt, r: chat.peerReadAt }, rowWm: { d: row.peerDeliveredAt, r: row.peerReadAt }, inboxStatus: row.last.status, at: m.createdAt };
  };
  let v = await view();
  assert.equal(v.inboxStatus, "sent", "recipient has no connected device, so one tick");
  assert.deepEqual(v.chatWm, v.rowWm);
  assert.ok(v.at > v.chatWm.d);

  await svc.ack("b", ["a"]);
  v = await view();
  assert.equal(v.inboxStatus, "delivered");
  assert.ok(v.at <= v.chatWm.d && v.at > v.chatWm.r);
  assert.deepEqual(v.chatWm, v.rowWm);

  await svc.markRead("b", "a", {});
  v = await view();
  assert.equal(v.inboxStatus, "read");
  assert.ok(v.at <= v.chatWm.r);
  assert.deepEqual(v.chatWm, v.rowWm);
});

test("being online does not mean delivered: a connected recipient who hasn't acknowledged stays at one tick", async () => {
  const { svc } = setup();
  await svc.connect("b", { showActiveStatus: true }, sink());
  await svc.send("a", "b", { text: "hi" });
  assert.equal((await svc.getInbox("a", {})).threads[0].last.status, "sent");
});

test("reconnecting device: server asks for acknowledgement of messages it never received", async () => {
  const { svc } = setup();
  await svc.send("a", "b", { text: "while offline" });
  const bob = sink();
  await svc.connect("b", { showActiveStatus: true }, bob);
  const pending = bob.events.find(([, d]) => d.t === "pending");
  assert.deepEqual(pending[1].peers, ["a"]);
  const alice = sink();
  await svc.connect("a", { showActiveStatus: true }, alice);
  await svc.ack("b", pending[1].peers);
  assert.ok(has(alice, (d) => d.t === "delivered" && d.peer === "b"));
  await svc.ack("b", ["a"]);
  assert.equal(alice.events.filter(([, d]) => d.t === "delivered").length, 1, "second ack is a no-op");
});

test("Read Receipts off: sender never learns it was read (stays at two grey ticks), in both directions independently", async () => {
  const { svc } = setup({ profiles: { b: { readReceipts: false } } });
  const alice = sink();
  await svc.connect("a", { showActiveStatus: true }, alice);
  const m = await svc.send("a", "b", { text: "did you read this" });
  await svc.markRead("b", "a", { readReceipts: false });
  assert.ok(!has(alice, (d) => d.t === "read"), "no read event leaks");
  assert.ok(has(alice, (d) => d.t === "delivered"));
  const chat = await svc.getMessages("a", "b", {}, 0);
  assert.equal(chat.peerReadAt, 0);
  assert.ok(chat.peerDeliveredAt >= m.createdAt);
  assert.equal((await svc.getInbox("a", {})).threads[0].last.status, "delivered");

  // bob's setting does not stop alice's receipts being visible to bob
  const reply = await svc.send("b", "a", { text: "yes" });
  await svc.markRead("a", "b", { readReceipts: true });
  const bobView = await svc.getMessages("b", "a", {}, 0);
  assert.ok(bobView.peerReadAt >= reply.createdAt, "alice has receipts on, so bob sees blue");
});

/* ---------------- edit / delete / react / forward ---------------- */

test("edit: author only, text only, 15 minute window, syncs preview and notifies both", async () => {
  const { svc } = setup();
  const alice = sink(), bob = sink();
  await svc.connect("a", {}, alice); await svc.connect("b", {}, bob);
  const m = await svc.send("a", "b", { text: "teh" });
  await assert.rejects(() => svc.edit("b", "a", m.id, "hijack"), (e) => e.status === 403);
  const r = await svc.edit("a", "b", m.id, "the");
  assert.ok(r.editedAt);
  assert.ok(has(bob, (d) => d.t === "edit" && d.text === "the"));
  assert.ok(has(alice, (d) => d.t === "edit" && d.mine));
  const list = await svc.getMessages("b", "a", {}, 0);
  assert.equal(list.messages[0].text, "the");
  assert.ok(list.messages[0].editedAt);
  assert.equal((await svc.getInbox("b", {})).threads[0].last.text, "the");
  await assert.rejects(() => svc.edit("a", "b", m.id, "   "), (e) => e.status === 400);
  await withClock(16 * 60 * 1000, () => assert.rejects(() => svc.edit("a", "b", m.id, "late"), (e) => e.status === 400));
  const photo = await svc.send("a", "b", { attachment: { type: "image", dataUrl: IMG } });
  await assert.rejects(() => svc.edit("a", "b", photo.id, "x"), (e) => e.status === 400);
});

test("delete for me hides it only for me; the other person still sees it", async () => {
  const { svc } = setup();
  const m = await svc.send("a", "b", { text: "keep for bob" });
  await svc.remove("b", "a", m.id, "me");
  assert.equal((await svc.getMessages("b", "a", {}, 0)).messages.length, 0);
  assert.equal((await svc.getMessages("a", "b", {}, 0)).messages.length, 1);
  assert.equal((await svc.getInbox("b", {})).threads[0].last.text, "", "preview no longer shows the hidden message");
  assert.equal((await svc.getInbox("a", {})).threads[0].last.text, "keep for bob");
});

test("delete for everyone: only the author, leaves a deleted marker for both, clears media and unread", async () => {
  const { svc } = setup();
  const m = await svc.send("a", "b", { attachment: { type: "image", dataUrl: IMG } });
  await assert.rejects(() => svc.remove("b", "a", m.id, "everyone"), (e) => e.status === 403);
  await svc.remove("a", "b", m.id, "everyone");
  for (const [u, p] of [["a", "b"], ["b", "a"]]) {
    const msg = (await svc.getMessages(u, p, {}, 0)).messages[0];
    assert.equal(msg.deleted, true); assert.equal(msg.hasImage, false); assert.equal(msg.text, "");
  }
  assert.equal(await svc.getMedia("b", "a", m.id), null);
  assert.equal((await svc.unreadSummary("b")).total, 0);
  assert.equal((await svc.getInbox("b", {})).threads[0].last.type, "deleted");
  await withClock(49 * 60 * 60 * 1000, async () => {
    const old = await withClock(-49 * 60 * 60 * 1000, () => svc.send("a", "b", { text: "old" }));
    await assert.rejects(() => svc.remove("a", "b", old.id, "everyone"), (e) => e.status === 400);
  });
});

test("reactions: allow-listed emoji, one per user, removable, synced", async () => {
  const { svc } = setup();
  const bob = sink(); await svc.connect("b", {}, bob);
  const m = await svc.send("a", "b", { text: "nice" });
  await assert.rejects(() => svc.react("b", "a", m.id, "\u{1F4A9}"), (e) => e.status === 400);
  await svc.react("b", "a", m.id, REACTIONS[1]);
  await svc.react("b", "a", m.id, REACTIONS[0]);
  assert.deepEqual((await svc.getMessages("a", "b", {}, 0)).messages[0].reactions, { b: REACTIONS[0] });
  await svc.react("b", "a", m.id, null);
  assert.deepEqual((await svc.getMessages("a", "b", {}, 0)).messages[0].reactions, {});
  assert.ok(has(bob, (d) => d.t === "react"));
});

test("forward copies text and media to another friend only; view-once cannot be forwarded", async () => {
  const { svc } = setup({ friends: [["a", "b"], ["a", "c"]] });
  const t = await svc.send("a", "b", { text: "fwd me" });
  const f = await svc.forward("a", "b", t.id, "c");
  assert.equal(f.forwarded, true); assert.equal(f.text, "fwd me");
  const p = await svc.send("a", "b", { attachment: { type: "image", dataUrl: IMG } });
  assert.equal((await svc.forward("a", "b", p.id, "c")).hasImage, true);
  const vo = await svc.send("a", "b", { attachment: { type: "image", dataUrl: IMG }, viewOnce: true });
  await assert.rejects(() => svc.forward("a", "b", vo.id, "c"), (e) => e.status === 400);
  await assert.rejects(() => svc.forward("a", "b", t.id, "stranger1"), (e) => e.status === 403);
});

test("replies keep a quote of the original", async () => {
  const { svc } = setup();
  const first = await svc.send("a", "b", { text: "original" });
  const reply = await svc.send("b", "a", { text: "answer", replyToId: first.id });
  assert.equal(reply.replyTo.text, "original");
  assert.equal(reply.replyTo.from, "a");
});

/* ---------------- disappearing messages ---------------- */

test("disappearing messages: timer, notice, expiry enforced by the backend everywhere, sweeper deletes", async () => {
  const { svc, docs } = setup();
  await assert.rejects(() => svc.setDisappearing("a", "b", 12345), (e) => e.status === 400);
  const set = await svc.setDisappearing("a", "b", 24 * 60 * 60);
  assert.equal(set.message.kind, "system");
  assert.equal(set.message.sys.seconds, 86400);
  const before = await svc.send("a", "b", { text: "tracked" });
  assert.ok(before.expiresAt > Date.now());
  const img = await svc.send("a", "b", { attachment: { type: "image", dataUrl: IMG } });

  assert.equal((await svc.getMessages("b", "a", {}, 0)).messages.filter((m) => m.kind === "text").length, 1);
  await withClock(25 * 60 * 60 * 1000, async () => {
    for (const [u, p] of [["a", "b"], ["b", "a"]]) {
      const msgs = (await svc.getMessages(u, p, {}, 0)).messages;
      assert.ok(!msgs.some((m) => m.id === before.id), "expired text is gone for both people");
      assert.ok(msgs.some((m) => m.kind === "system"), "the timer notice itself stays");
    }
    assert.equal(await svc.getMedia("b", "a", img.id), null, "media of an expired message is not served");
    await assert.rejects(() => svc.forward("a", "b", before.id, "b"), (e) => e.status === 404 || e.status === 403);
    await assert.rejects(() => svc.edit("a", "b", before.id, "x"), (e) => e.status === 404);
    assert.equal((await svc.getInbox("b", {})).threads[0].last.type, "expired");
    await svc.sweepExpired();
  });
  assert.ok(![...docs.keys()].some((k) => k.endsWith(`/messages/${before.id}`)), "document physically deleted");
  assert.ok(docs.get([...docs.keys()].find((k) => k.includes("dmThreads/") && !k.includes("/messages/"))).ttl === 86400);
});

test("a message sent after turning the timer off does not expire; the timer applies only to new messages", async () => {
  const { svc } = setup();
  const old = await svc.send("a", "b", { text: "before timer" });
  assert.equal(old.expiresAt, null);
  await svc.setDisappearing("b", "a", 7 * 86400);
  await svc.setDisappearing("a", "b", 0);
  const after = await svc.send("a", "b", { text: "after off" });
  assert.equal(after.expiresAt, null);
  await withClock(100 * 86400 * 1000, async () => assert.equal((await svc.getMessages("a", "b", {}, 0)).messages.filter((m) => m.kind === "text").length, 2));
});

/* ---------------- view once + media ---------------- */

test("view once: recipient opens exactly once, sender cannot, media route never serves it, state syncs", async () => {
  const { svc, docs } = setup();
  const alice = sink(), bob = sink();
  await svc.connect("a", {}, alice); await svc.connect("b", {}, bob);
  const m = await svc.send("a", "b", { attachment: { type: "image", dataUrl: IMG }, viewOnce: true, text: "ignored caption" });
  assert.equal(m.viewOnce, true); assert.equal(m.text, "");
  assert.equal(await svc.getMedia("b", "a", m.id), null, "never served through the normal route");
  await assert.rejects(() => svc.viewOnce("a", "b", m.id), (e) => e.status === 403);

  const opened = await svc.viewOnce("b", "a", m.id);
  assert.equal(opened.dataUrl, IMG);
  assert.ok(has(alice, (d) => d.t === "viewed") && has(bob, (d) => d.t === "viewed"));
  await assert.rejects(() => svc.viewOnce("b", "a", m.id), (e) => e.status === 410);
  const stored = [...docs.entries()].find(([k]) => k.endsWith(`/messages/${m.id}`))[1];
  assert.equal(stored.attachmentDataUrl, null, "the bytes are destroyed on the server");
  const msg = (await svc.getMessages("b", "a", {}, 0)).messages[0];
  assert.ok(msg.viewedAt); assert.equal(msg.hasImage, false);
  assert.equal((await svc.getMessages("a", "b", {}, 0)).messages[0].viewedAt, msg.viewedAt, "both sides see opened");
  const plain = await svc.send("a", "b", { text: "plain" });
  await assert.rejects(() => svc.viewOnce("b", "a", plain.id), (e) => e.status === 400);
  await assert.rejects(() => svc.send("a", "b", { text: "x", viewOnce: true }), (e) => e.status === 400);
});

test("photos and voice notes: validated, size limited, served only to participants", async () => {
  const { svc } = setup({ friends: [["a", "b"]] });
  await assert.rejects(() => svc.send("a", "b", { attachment: { type: "image", dataUrl: "data:image/png;base64,AAAA" } }), (e) => e.status === 400);
  await assert.rejects(() => svc.send("a", "b", { attachment: { type: "audio", dataUrl: "data:audio/webm;base64,AAAAAAAAAAAA", duration: 5 } }), (e) => e.status === 400);
  await assert.rejects(() => svc.send("a", "b", { attachment: { type: "audio", dataUrl: AUDIO, duration: 400 } }), (e) => e.status === 400);
  const v = await svc.send("a", "b", { attachment: { type: "audio", dataUrl: AUDIO, duration: 7, wave: [1, 50, 999, -4] } });
  assert.equal(v.kind, "audio"); assert.equal(v.audioDur, 7); assert.deepEqual(v.wave, [1, 50, 100, 0]);
  const media = await svc.getMedia("b", "a", v.id);
  assert.equal(media.mime, "audio/webm");
  await assert.rejects(() => svc.getMedia("c", "a", v.id), (e) => e.status === 403);
  assert.equal((await svc.getInbox("b", {})).threads[0].last.type, "audio");
});

/* ---------------- archive / delete chat ---------------- */

test("archive is per user, keeps messages, still counts unread, and incoming messages stay archived", async () => {
  const { svc } = setup();
  await svc.send("b", "a", { text: "hi" });
  await svc.setArchived("a", "b", true);
  let inbox = await svc.getInbox("a", {});
  assert.equal(inbox.threads.length, 0);
  assert.deepEqual(inbox.archived, { count: 1, unread: 1 });
  assert.equal((await svc.getInbox("b", {})).threads.length, 1, "the other person is unaffected");
  await svc.send("b", "a", { text: "another while archived" });
  inbox = await svc.getInbox("a", {});
  assert.equal(inbox.threads.length, 0, "stays archived");
  assert.equal((await svc.unreadSummary("a")).total, 2, "global unread still accurate");
  const archived = await svc.getInbox("a", {}, { archived: true });
  assert.equal(archived.threads[0].unread, 2);
  assert.equal((await svc.getMessages("a", "b", {}, 0)).messages.length, 2);
  await svc.setArchived("a", "b", false);
  assert.equal((await svc.getInbox("a", {})).threads.length, 1);
});

test("delete chat is per user, undo restores it, a new message revives it, the peer keeps everything", async () => {
  const { svc } = setup();
  await svc.send("a", "b", { text: "one" });
  await svc.send("b", "a", { text: "two" });
  const r = await svc.deleteChat("a", "b");
  assert.equal((await svc.getInbox("a", {})).threads.length, 0);
  assert.equal((await svc.getMessages("a", "b", {}, 0)).messages.length, 0);
  assert.equal((await svc.getInbox("b", {})).threads.length, 1);
  assert.equal((await svc.getMessages("b", "a", {}, 0)).messages.length, 2);
  await svc.restoreChat("a", "b", r.prev);
  assert.equal((await svc.getInbox("a", {})).threads.length, 1);
  assert.equal((await svc.getMessages("a", "b", {}, 0)).messages.length, 2);
  await svc.deleteChat("a", "b");
  await new Promise((r2) => setTimeout(r2, 3));
  await svc.send("b", "a", { text: "three" });
  assert.deepEqual((await svc.getMessages("a", "b", {}, 0)).messages.map((m) => m.text), ["three"]);
  assert.equal((await svc.getInbox("a", {})).threads.length, 1);
});

/* ---------------- people ---------------- */

test("friends search matches username or name among mutual follows only", async () => {
  const { svc } = setup({ friends: [["a", "b"], ["a", "c"]] });
  assert.deepEqual((await svc.getFriends("a", {}, 0, 20, "bo")).friends.map((f) => f.username), ["bob"]);
  assert.deepEqual((await svc.getFriends("a", {}, 0, 20, "@CAR")).friends.map((f) => f.username), ["carol"]);
  assert.equal((await svc.getFriends("a", {}, 0, 20, "zzz")).friends.length, 0);
  assert.equal((await svc.getFriends("a", {}, 0, 20, "")).total, 2);
});

test("Active Status privacy and presence fan-out", async () => {
  const hidden = setup({ profiles: { b: { showActiveStatus: false } } });
  await hidden.svc.connect("b", { showActiveStatus: false }, sink());
  const row = (await hidden.svc.getFriends("a", { showActiveStatus: true }, 0, 20)).friends[0];
  assert.equal(row.online, false); assert.equal(row.lastActiveAt, null);
  const open = setup();
  const a = sink();
  await open.svc.connect("a", { showActiveStatus: true }, a);
  await open.svc.connect("b", { showActiveStatus: true }, sink());
  await new Promise((r) => setTimeout(r, 10));
  assert.ok(has(a, (d) => d.t === "presence" && d.uid === "b" && d.online));
  assert.equal((await open.svc.getFriends("a", { showActiveStatus: false }, 0, 20)).friends[0].online, false);
});

test("opening a chat is served from memory after the first load; retried sends are not duplicated", async () => {
  const { svc, stats } = setup();
  await svc.getMessages("a", "b", {}, 0);
  const one = await svc.send("a", "b", { text: "hey", cid: "c1" });
  assert.equal((await svc.send("a", "b", { text: "hey", cid: "c1" })).id, one.id);
  const reads = stats.reads;
  await svc.getMessages("b", "a", {}, 0); await svc.getMessages("b", "a", {}, 0);
  assert.equal(stats.reads, reads);
});

/* ---------------- calls ---------------- */

function callSetup(opts = {}) {
  const s = setup({ friends: [["a", "b"], ["a", "c"], ["b", "c"]], ...opts });
  const calls = createCallService({
    chats: s.svc, isPremium: (p) => !!(p && p.premium),
    iceServers: [{ urls: ["turn:turn.example.com:3478"], username: "u", credential: "p" }],
  });
  return { ...s, calls };
}

test("calls: Premium is enforced on the server; only friends; callee must be connected; no double calls", async () => {
  const { svc, calls } = callSetup();
  await assert.rejects(() => calls.invite("a", { premium: false }, "b", "voice"), (e) => e.status === 402 && e.code === "premium_required");
  await assert.rejects(() => calls.invite("a", { premium: true }, "b", "voice"), (e) => e.status === 409 && e.code === "offline");
  await svc.connect("b", {}, sink()); await svc.connect("c", {}, sink());
  await assert.rejects(() => calls.invite("a", { premium: true }, "stranger1", "voice"), (e) => e.status === 403);
  await assert.rejects(() => calls.invite("a", { premium: true }, "b", "hologram"), (e) => e.status === 400);
  const call = await calls.invite("a", { premium: true }, "b", "video");
  await assert.rejects(() => calls.invite("a", { premium: true }, "c", "voice"), (e) => e.code === "busy_self");
  await assert.rejects(() => calls.invite("c", { premium: true }, "b", "voice"), (e) => e.code === "busy");
  calls.end("a", call.id);
});

test("calls: No One message privacy blocks voice and video calls with the callee's name", async () => {
  for (const kind of ["voice", "video"]) {
    const { svc, calls } = callSetup({ profiles: { b: { firstName: "ES TEAMS TV", verified: true, whoCanMessage: "no_one" } } });
    const bob = sink();
    await svc.connect("b", {}, bob);
    const chat = await svc.getMessages("a", "b", { verified: true }, 0);
    assert.equal(chat.peer.callsBlockedByMessagePrivacy, true, "the chat header can dim call controls before loading finishes");
    await assert.rejects(() => calls.invite("a", { premium: true }, "b", kind), (e) =>
      e.status === 403 && e.code === "call/not_accepting" && e.message === `ES TEAMS TV isn't accepting ${kind} calls.`);
    assert.ok(!has(bob, (d) => d.t === "call" && d.ev === "incoming"), "a blocked invite never rings the recipient");
  }
});

test("calls: ring, accept, relay signalling only between participants, end records duration", async () => {
  const { svc, calls } = callSetup();
  const alice = sink(), bob = sink(), carol = sink();
  await svc.connect("a", {}, alice); await svc.connect("b", {}, bob); await svc.connect("c", {}, carol);
  const { id } = await calls.invite("a", { premium: true }, "b", "voice");
  const incoming = bob.events.find(([, d]) => d.t === "call" && d.ev === "incoming")[1];
  assert.equal(incoming.from.username, "alice"); assert.equal(incoming.kind, "voice");
  assert.throws(() => calls.signal("a", id, "offer", { sdp: "x" }), (e) => e.status === 409, "no media signalling before it is answered");
  assert.throws(() => calls.accept("c", id), (e) => e.status === 404, "a stranger cannot answer");
  calls.accept("b", id);
  assert.ok(has(alice, (d) => d.ev === "accepted"));
  calls.signal("a", id, "offer", { sdp: "v=0" });
  assert.ok(has(bob, (d) => d.ev === "signal" && d.type === "offer"));
  assert.ok(!has(carol, (d) => d.ev === "signal"), "never leaks to a third person");
  assert.throws(() => calls.signal("c", id, "ice", {}), (e) => e.status === 404);
  assert.throws(() => calls.signal("a", id, "evil", {}), (e) => e.status === 400);
  await new Promise((r) => setTimeout(r, 1100));
  calls.end("b", id);
  await new Promise((r) => setTimeout(r, 5));
  const last = (await svc.getMessages("a", "b", {}, 0)).messages.find((m) => m.kind === "call");
  assert.equal(last.call.status, "ended"); assert.ok(last.call.duration >= 1); assert.equal(last.call.kind, "voice");
  assert.equal((await svc.unreadSummary("b")).total, 0, "an answered call is not a missed call");
  await calls.invite("a", { premium: true }, "b", "voice"); // both are free again
});

test("calls: unanswered or declined calls become a missed/declined record; missed counts as unread for the callee", async () => {
  const { svc, calls } = callSetup();
  await svc.connect("b", {}, sink());
  let c = await calls.invite("a", { premium: true }, "b", "voice");
  calls.end("a", c.id); // caller hangs up while ringing
  await new Promise((r) => setTimeout(r, 5));
  assert.equal((await svc.unreadSummary("b")).total, 1);
  assert.equal((await svc.getInbox("b", {})).threads[0].last.call.status, "missed");
  c = await calls.invite("a", { premium: true }, "b", "video");
  calls.decline("b", c.id);
  await new Promise((r) => setTimeout(r, 5));
  assert.equal((await svc.getInbox("a", {})).threads[0].last.call.status, "declined");
  assert.equal((await svc.unreadSummary("b")).total, 1, "declined does not add unread");
});

test("calls: TURN credentials only go to call participants", async () => {
  const { svc, calls } = callSetup();
  await svc.connect("b", {}, sink());
  const { id } = await calls.invite("a", { premium: true }, "b", "voice");
  assert.ok(calls.config("a", id).iceServers.some((s) => String(s.urls).includes("turn:")));
  assert.ok(calls.config("b", id).iceServers.some((s) => String(s.urls).includes("turn:")));
  assert.ok(!calls.config("c", id).iceServers.some((s) => String(s.urls).includes("turn:")));
  assert.ok(!calls.config("a", "").iceServers.some((s) => String(s.urls).includes("turn:")));
  calls.end("a", id);
});
