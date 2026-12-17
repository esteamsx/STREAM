import test from "node:test";
import assert from "node:assert/strict";
import { createChatsService } from "../services/chats.js";
import { composeFor, effectiveSettings, messagingPatch, MESSAGE_CHARGE_MAX } from "../services/chat-policy.js";
import { fakeDb } from "./helpers/fake-chat-db.js";

function setup({ profiles = {}, balances = {}, failCommit = false } = {}) {
  const f = fakeDb();
  const base = {
    a: { username: "alice", firstName: "Alice" },
    b: { username: "bob", firstName: "Bob", lastName: "Star", verified: true },
    p: { username: "pat", firstName: "Pat", verified: true },
  };
  const profile = (uid) => ({ ...base[uid], ...(profiles[uid] || {}) });
  const ledger = [];
  const bal = { a: 100, b: 0, p: 100, ...balances };
  const seen = new Set();
  const chargeForChatMessage = async ({ senderUid, recipientUid, amount, messageRef, commit }) => {
    if (seen.has(messageRef.id)) return { duplicate: true, spent: 0, balance: null };
    if (bal[senderUid] < amount) throw Object.assign(new Error("need coins"), { status: 402, code: "coins/insufficient" });
    const writes = [];
    commit({ set: (r, d, o) => writes.push([r, d, o]) });
    if (failCommit) throw new Error("db down");
    for (const [r, d, o] of writes) await r.set(d, o);
    bal[senderUid] -= amount; bal[recipientUid] += amount; seen.add(messageRef.id);
    ledger.push({ senderUid, recipientUid, amount });
    return { duplicate: false, spent: amount, balance: bal[senderUid] };
  };
  const svc = createChatsService({
    db: f.db, admin: f.admin, getUserProfile: async (u) => profile(u), getMutualUids: async (u) => new Set(["a", "b", "p"].filter((x) => x !== u)),
    isVerificationActive: (p) => !!p.verified, isAdminEmail: () => false, profilePhoto: () => null, chargeForChatMessage,
  });
  return { svc, bal, ledger, profile };
}
const paid = { whoCanMessage: "everyone", messageChargeEnabled: true, messageChargeAmount: 10 };

test("1 non-Premium messages a normal user for free", async () => {
  const { svc, ledger } = setup();
  assert.equal((await svc.send("a", "b", { text: "hi", cid: "c1" })).text, "hi");
  assert.equal(ledger.length, 0);
});

test("2 Premium Users Only blocks non-Premium senders on the backend", async () => {
  const { svc } = setup({ profiles: { b: { whoCanMessage: "premium_only" } } });
  await assert.rejects(() => svc.send("a", "b", { text: "hi", cid: "c1" }), (e) => e.status === 403 && e.code === "chat/premium_only" && /Only Bob Star can send message/.test(e.message));
});

test("3 No One blocks everyone, Premium included", async () => {
  const { svc } = setup({ profiles: { b: { whoCanMessage: "no_one" } } });
  await assert.rejects(() => svc.send("a", "b", { text: "hi", cid: "c1" }), (e) => e.code === "chat/no_one");
  await assert.rejects(() => svc.send("p", "b", { text: "hi", cid: "c2" }), (e) => e.code === "chat/no_one");
  await assert.rejects(() => svc.setDisappearing("p", "b", 86400), (e) => e.code === "chat/no_one");
});

test("4 Premium messages a Premium Users Only account", async () => {
  const { svc } = setup({ profiles: { b: { whoCanMessage: "premium_only" } } });
  assert.equal((await svc.send("p", "b", { text: "hi", cid: "c1" })).text, "hi");
});

test("5 Premium to Premium with Charge Per Message is free", async () => {
  const { svc, bal, ledger } = setup({ profiles: { b: paid } });
  const m = await svc.send("p", "b", { text: "hi", cid: "c1" });
  assert.equal(m.text, "hi");
  assert.equal(bal.p, 100);
  assert.equal(ledger.length, 0);
  const view = await svc.getMessages("p", "b", null);
  assert.equal(view.compose.free, true);
  assert.equal(view.compose.charge, 0);
  assert.equal(view.compose.listed, 10);
});

test("6 non-Premium must confirm payment, pays once per message, recipient is credited", async () => {
  const { svc, bal, ledger } = setup({ profiles: { b: paid } });
  await assert.rejects(() => svc.send("a", "b", { text: "hi", cid: "c1" }), (e) => e.status === 402 && e.code === "chat/payment_required" && e.amount === 10);
  assert.equal(bal.a, 100);
  const m = await svc.send("a", "b", { text: "hi", cid: "c1", confirmCharge: 10 });
  assert.equal(m.charged, 10);
  assert.equal(bal.a, 90); assert.equal(bal.b, 10);
  await svc.send("a", "b", { text: "again", cid: "c2", confirmCharge: 10 });
  assert.equal(bal.a, 80, "every message is charged, not once per chat");
  assert.equal(ledger.length, 2);
});

test("6b a wrong or stale confirmed amount is rejected and nothing is charged", async () => {
  const { svc, bal } = setup({ profiles: { b: paid } });
  await assert.rejects(() => svc.send("a", "b", { text: "hi", cid: "c1", confirmCharge: 1 }), (e) => e.code === "chat/payment_required");
  assert.equal(bal.a, 100);
});

test("6c a paid message needs a client id so retries cannot double charge", async () => {
  const { svc } = setup({ profiles: { b: paid } });
  await assert.rejects(() => svc.send("a", "b", { text: "hi", confirmCharge: 10 }), (e) => e.code === "chat/cid_required");
});

test("7 insufficient coins sends nothing and charges nothing", async () => {
  const { svc, bal } = setup({ profiles: { b: paid }, balances: { a: 3 } });
  await assert.rejects(() => svc.send("a", "b", { text: "hi", cid: "c1", confirmCharge: 10 }), (e) => e.code === "coins/insufficient");
  assert.equal(bal.a, 3);
  assert.equal((await svc.getMessages("b", "a", null)).messages.length, 0);
});

test("9 and 10 a retry with the same client id is not charged twice; a failed delivery is not charged", async () => {
  const ok = setup({ profiles: { b: paid } });
  await ok.svc.send("a", "b", { text: "hi", cid: "same", confirmCharge: 10 });
  const again = await ok.svc.send("a", "b", { text: "hi", cid: "same", confirmCharge: 10 });
  assert.equal(ok.bal.a, 90);
  assert.equal(again.text, "hi");
  const bad = setup({ profiles: { b: paid }, failCommit: true });
  await assert.rejects(() => bad.svc.send("a", "b", { text: "hi", cid: "x1", confirmCharge: 10 }));
  assert.equal(bad.bal.a, 100);
  assert.equal(bad.ledger.length, 0);
});

test("11 and 12 policy changes apply to the next send and to the compose state", async () => {
  const profiles = { b: { ...paid } };
  const { svc } = setup({ profiles });
  assert.equal((await svc.getMessages("a", "b", null)).compose.charge, 10);
  profiles.b.messageChargeEnabled = false;
  assert.equal((await svc.getMessages("a", "b", null)).compose.charge, 0);
  assert.equal((await svc.send("a", "b", { text: "free now", cid: "c1" })).text, "free now");
  profiles.b.whoCanMessage = "premium_only";
  assert.equal((await svc.getMessages("a", "b", null)).compose.reason, "premium_only");
});

test("a lapsed Premium recipient has no restriction and no charge", () => {
  assert.deepEqual(effectiveSettings({ whoCanMessage: "no_one", messageChargeEnabled: true, messageChargeAmount: 50 }, false), { whoCanMessage: "everyone", chargeEnabled: false, chargeAmount: 0 });
  assert.equal(composeFor({ recipient: { whoCanMessage: "no_one" }, recipientPremium: false, senderPremium: false }).allowed, true);
});

test("13 maximum charge is 1,000 and settings rules hold", () => {
  assert.equal(MESSAGE_CHARGE_MAX, 1000);
  assert.equal(messagingPatch({}, { chargeAmount: 1000, chargeEnabled: true }, true).messageChargeAmount, 1000);
  for (const bad of [0, -5, 1001, 2.5, "10", null]) assert.throws(() => messagingPatch({}, { chargeAmount: bad }, true), (e) => e.status === 400, String(bad));
  assert.throws(() => messagingPatch({}, { whoCanMessage: "no_one" }, false), (e) => e.status === 402);
  assert.throws(() => messagingPatch({}, { chargeEnabled: true, chargeAmount: 5 }, false), (e) => e.status === 402);
  assert.deepEqual(messagingPatch({ whoCanMessage: "everyone", messageChargeEnabled: true, messageChargeAmount: 20 }, { whoCanMessage: "no_one" }, true), { whoCanMessage: "no_one", messageChargeEnabled: false });
  assert.throws(() => messagingPatch({ whoCanMessage: "no_one" }, { chargeEnabled: true }, true), (e) => e.code === "chat/charge_needs_everyone");
  assert.throws(() => messagingPatch({}, { whoCanMessage: "bogus" }, true), (e) => e.status === 400);
  assert.deepEqual(messagingPatch({ whoCanMessage: "no_one" }, { whoCanMessage: "everyone" }, true), { whoCanMessage: "everyone", messageChargeEnabled: false });
});
