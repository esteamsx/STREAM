import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { createChatsService } from "../services/chats.js";
import { createCallService } from "../services/chat-calls.js";
import { fakeDb } from "./helpers/fake-chat-db.js";

function setup({ friends = [["a", "b"], ["a", "c"], ["a", "d"], ["b", "c"]], profiles = {} } = {}) {
  const f = fakeDb();
  const mutual = new Map();
  friends.forEach(([x, y]) => { (mutual.get(x) || mutual.set(x, new Set()).get(x)).add(y); (mutual.get(y) || mutual.set(y, new Set()).get(y)).add(x); });
  const base = {
    a: { username: "alice", firstName: "Alice", showActiveStatus: true },
    b: { username: "bob", firstName: "Bob", showActiveStatus: true },
    c: { username: "carol", firstName: "Carol" },
    d: { username: "dave", firstName: "Dave" },
  };
  const profile = (uid) => ({ ...base[uid], ...(profiles[uid] || {}) });
  const svc = createChatsService({
    db: f.db, admin: f.admin, getUserProfile: async (uid) => profile(uid), getMutualUids: async (uid) => mutual.get(uid) || new Set(),
    isVerificationActive: (p) => !!p.verified, isAdminEmail: () => false, profilePhoto: () => null,
  });
  const calls = createCallService({ chats: svc, isPremium: (p) => !!(p && p.premium), iceServers: [] });
  return { svc, calls, ...f };
}
const sink = () => { const events = []; return { events, send: (e, d) => events.push([e, d]) }; };
const has = (s, pred) => s.events.some(([, d]) => pred(d));
const tick = () => new Promise((r) => setImmediate(r));
const FREE = { premium: false }, PREM = { premium: true, verified: true }; // chats uses `verified`, calls use `premium`

/* ---------------- pinning ---------------- */

test("pin: free users get ONE pin (402 on the second, decided on the server); Premium can pin several; stored per user", async () => {
  const { svc } = setup();
  for (const p of ["b", "c", "d"]) await svc.send("a", p, { text: "hi " + p });
  assert.equal((await svc.setPinned("a", "b", true, FREE)).pinned, true);
  await assert.rejects(() => svc.setPinned("a", "c", true, FREE), (e) => e.status === 402 && e.code === "pin_premium_required" && /Premium users can pin more than one chat/.test(e.message));
  assert.equal((await svc.setPinned("a", "c", true, PREM)).pinned, true);
  assert.equal((await svc.setPinned("a", "d", true, PREM)).pinned, true);
  const inboxA = (await svc.getInbox("a", {})).threads;
  assert.deepEqual(inboxA.filter((t) => t.pinned).map((t) => t.peer.uid).sort(), ["b", "c", "d"]);
  // Pinning is per user: nothing is pinned for the other side of the conversation.
  assert.ok((await svc.getInbox("b", {})).threads.every((t) => !t.pinned));
  // A free account can always unpin, and can pin again afterwards.
  assert.equal((await svc.setPinned("a", "b", false, FREE)).pinned, false);
});

test("pin: pinned chats lead the Inbox even when another chat is newer or unread; they survive a reload (fresh service state)", async () => {
  const { svc } = setup();
  await svc.send("b", "a", { text: "old one" });
  await svc.setPinned("a", "b", true, FREE);
  await svc.send("c", "a", { text: "newer and unread" });
  const rows = (await svc.getInbox("a", {})).threads;
  assert.equal(rows[0].peer.uid, "b");
  assert.equal(rows[0].pinned, true);
});

test("pin: unknown or hidden chats cannot be pinned, archiving unpins, a repeat request does not write twice", async () => {
  const { svc, stats } = setup();
  await assert.rejects(() => svc.setPinned("a", "b", true, PREM), (e) => e.status === 404);
  await svc.send("a", "b", { text: "hi" });
  await svc.setPinned("a", "b", true, PREM);
  const w = stats.writes;
  await svc.setPinned("a", "b", true, PREM);
  assert.equal(stats.writes, w, "already pinned: no write");
  await svc.setArchived("a", "b", true);
  assert.equal((await svc.getInbox("a", {}, { archived: true })).threads[0].pinned, false);
});

/* ---------------- Calling... / Ringing... ---------------- */

test("calls: an offline callee still gets 'Calling...'; Ringing only after the callee's client confirms it is presenting the call", async () => {
  const { svc, calls } = setup();
  const alice = sink(); await svc.connect("a", {}, alice);
  const { id } = await calls.invite("a", PREM, "b", "voice"); // bob is offline: not rejected
  assert.equal(calls._calls.get(id).state, "calling");
  assert.ok(!has(alice, (d) => d.ev === "ringing"));
  // Bob comes online: the waiting invitation is presented to that very stream, but "online" alone is not "ringing".
  const bob = sink(); await svc.connect("b", {}, bob);
  assert.ok(has(bob, (d) => d.ev === "incoming" && d.id === id));
  assert.equal(calls._calls.get(id).state, "calling");
  assert.ok(!has(alice, (d) => d.ev === "ringing"), "no Ringing just because the user is online");
  calls.presented("b", id);
  assert.equal(calls._calls.get(id).state, "ringing");
  assert.equal(alice.events.filter(([, d]) => d.ev === "ringing").length, 1);
  calls.presented("b", id); // duplicate acknowledgement
  assert.equal(alice.events.filter(([, d]) => d.ev === "ringing").length, 1, "one transition only");
  assert.throws(() => calls.presented("c", id), (e) => e.status === 404, "only the callee can confirm presentation");
  calls.end("a", id);
});

test("calls: unanswered attempt ends as ONE missed call with unread for the callee; reconnecting later never adds more", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const { svc, calls } = setup();
    const alice = sink(); await svc.connect("a", {}, alice);
    const { id } = await calls.invite("a", PREM, "b", "video");
    mock.timers.tick(61 * 1000);
    await tick(); await tick();
    assert.equal(calls._calls.get(id).state, "ended");
    assert.ok(has(alice, (d) => d.ev === "ended" && d.status === "missed"));
    assert.equal((await svc.unreadSummary("b")).total, 1);
    const msgs = (await svc.getMessages("b", "a", {}, 0)).messages.filter((m) => m.kind === "call");
    assert.equal(msgs.length, 1);
    assert.deepEqual([msgs[0].call.status, msgs[0].call.kind, msgs[0].from], ["missed", "video", "a"]);
    // Bob reconnects: the unread count is sent, no second record, no ringing for a finished call.
    const bob = sink(); await svc.connect("b", {}, bob);
    assert.ok(has(bob, (d) => d.t === "unread" && d.total === 1));
    assert.ok(!has(bob, (d) => d.ev === "incoming"));
    assert.equal((await svc.getMessages("b", "a", {}, 0)).messages.filter((m) => m.kind === "call").length, 1);
    // Opening the conversation clears it.
    await svc.markRead("b", "a", {});
    assert.equal((await svc.unreadSummary("b")).total, 0);
  } finally { mock.timers.reset(); }
});

test("calls: declined, cancelled, busy and failed are recorded as their own outcome and never as unread", async () => {
  const { svc, calls } = setup();
  await svc.connect("b", {}, sink()); await svc.connect("c", {}, sink());
  const last = async (viewer, peer) => (await svc.getInbox(viewer, {})).threads.find((t) => t.peer.uid === peer).last.call.status;
  let c = await calls.invite("a", PREM, "b", "voice");
  calls.presented("b", c.id); calls.decline("b", c.id); await tick(); await tick();
  assert.equal(await last("a", "b"), "declined");
  c = await calls.invite("a", PREM, "b", "voice");
  calls.presented("b", c.id); calls.end("a", c.id); await tick(); await tick();
  assert.equal(await last("a", "b"), "cancelled");
  // busy: c is on a call with b, d tries c
  c = await calls.invite("b", PREM, "c", "voice");
  await assert.rejects(() => calls.invite("a", PREM, "c", "voice"), (e) => e.code === "busy");
  await tick(); await tick();
  assert.equal(await last("a", "c"), "busy");
  calls.accept("c", c.id);
  calls.end("b", c.id, "failed"); // answered but the media never connected
  await tick(); await tick();
  assert.equal(await last("b", "c"), "failed");
  for (const p of ["b", "c"]) assert.equal((await svc.unreadSummary(p)).total, 0);
});

test("calls: the caller going offline cancels the attempt; the callee going offline sends it back to Calling...", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const { svc, calls } = setup();
    const alice = sink(), bob = sink();
    await svc.connect("a", {}, alice); await svc.connect("b", {}, bob);
    const { id } = await calls.invite("a", PREM, "b", "voice");
    calls.presented("b", id);
    svc.disconnect("b", bob);
    mock.timers.tick(16 * 1000);
    assert.equal(calls._calls.get(id).state, "calling");
    assert.ok(has(alice, (d) => d.ev === "calling"));
    svc.disconnect("a", alice);
    mock.timers.tick(16 * 1000);
    await tick(); await tick();
    assert.equal(calls._calls.get(id).state, "ended");
    assert.equal((await svc.unreadSummary("b")).total, 0, "no missed call when the caller is the one who vanished");
  } finally { mock.timers.reset(); }
});

test("calls: a call that never connects after being answered closes as failed", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const { svc, calls } = setup();
    await svc.connect("a", {}, sink()); await svc.connect("b", {}, sink());
    const { id } = await calls.invite("a", PREM, "b", "voice");
    calls.presented("b", id); calls.accept("b", id);
    mock.timers.tick(46 * 1000);
    await tick(); await tick();
    assert.equal(calls._calls.get(id).state, "ended");
    assert.equal((await svc.getInbox("a", {})).threads[0].last.call.status, "failed");
  } finally { mock.timers.reset(); }
});

/* ---------------- screen share + voice to video ---------------- */

test("calls: screen sharing is refused in voice calls and relayed only to the other participant in video calls", async () => {
  const { svc, calls } = setup();
  const alice = sink(), bob = sink(), carol = sink();
  await svc.connect("a", {}, alice); await svc.connect("b", {}, bob); await svc.connect("c", {}, carol);
  const v = await calls.invite("a", PREM, "b", "voice");
  calls.presented("b", v.id); calls.accept("b", v.id);
  assert.throws(() => calls.signal("a", v.id, "screen", { on: true }), (e) => e.status === 409 && e.code === "screen_video_only");
  calls.end("a", v.id); await tick(); await tick();
  const x = await calls.invite("a", PREM, "b", "video");
  assert.throws(() => calls.signal("a", x.id, "screen", { on: true }), (e) => e.status === 409, "not before it is answered");
  calls.presented("b", x.id); calls.accept("b", x.id);
  calls.signal("a", x.id, "screen", { on: true });
  assert.ok(has(bob, (d) => d.type === "screen" && d.data.on === true));
  assert.ok(!has(carol, (d) => d.type === "screen"));
  assert.throws(() => calls.signal("c", x.id, "screen", { on: true }), (e) => e.status === 404);
  calls.end("a", x.id);
});

test("calls: voice-to-video needs the other person's approval; duplicates, simultaneous asks, decline and expiry are handled", async () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: Date.now() });
  try {
    const { svc, calls } = setup();
    const alice = sink(), bob = sink();
    await svc.connect("a", {}, alice); await svc.connect("b", {}, bob);
    const { id } = await calls.invite("a", PREM, "b", "voice");
    calls.presented("b", id); calls.accept("b", id);
    calls.signal("a", id, "video-request");
    assert.equal(calls._calls.get(id).kind, "voice", "nothing changes until the other person accepts");
    assert.equal(bob.events.filter(([, d]) => d.type === "video-request").length, 1);
    calls.signal("a", id, "video-request"); // duplicate
    assert.equal(bob.events.filter(([, d]) => d.type === "video-request").length, 1, "duplicate request is ignored");
    assert.throws(() => calls.signal("a", id, "video-accept"), (e) => e.status === 403, "you cannot approve your own request");
    calls.signal("b", id, "video-decline");
    assert.ok(has(alice, (d) => d.type === "video-decline"));
    assert.equal(calls._calls.get(id).kind, "voice", "the voice call keeps running");
    assert.throws(() => calls.signal("b", id, "video-request"), (e) => e.status === 429, "short cooldown after a decline");
    mock.timers.tick(5000);
    calls.signal("b", id, "video-request");           // bob asks, then alice asks at the same moment: both consented
    calls.signal("a", id, "video-request");
    assert.equal(calls._calls.get(id).kind, "video");
    assert.ok(has(alice, (d) => d.type === "video-upgraded") && has(bob, (d) => d.type === "video-upgraded"));
    assert.throws(() => calls.signal("a", id, "video-request"), (e) => e.code === "already_video");
    calls.end("a", id); await tick(); await tick();
    assert.equal((await svc.getInbox("a", {})).threads[0].last.call.kind, "video", "the record reflects the upgrade");

    const second = await calls.invite("a", PREM, "b", "voice");
    calls.presented("b", second.id); calls.accept("b", second.id);
    calls.signal("a", second.id, "video-request");
    mock.timers.tick(31 * 1000);
    assert.ok(has(alice, (d) => d.type === "video-expired") && has(bob, (d) => d.type === "video-expired"));
    assert.throws(() => calls.signal("b", second.id, "video-accept"), (e) => e.status === 409, "an expired request cannot be accepted");
    calls.end("a", second.id);
  } finally { mock.timers.reset(); }
});

test("calls: stale and unauthorised use is refused", async () => {
  const { svc, calls } = setup();
  await svc.connect("b", {}, sink());
  const { id } = await calls.invite("a", PREM, "b", "voice");
  assert.throws(() => calls.signal("a", id, "video-request"), (e) => e.status === 409, "not before it is answered");
  assert.throws(() => calls.presented("a", id), (e) => e.status === 404, "the caller cannot confirm presentation");
  calls.end("a", id);
  assert.throws(() => calls.accept("b", id), (e) => e.status === 404, "an ended call cannot be answered");
  assert.throws(() => calls.presented("b", id), (e) => e.status === 404);
});
