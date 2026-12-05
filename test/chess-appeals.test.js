import test from "node:test";
import assert from "node:assert/strict";
import { createChessAppeals, CHESS_APPEAL_STATUSES } from "../services/chess-appeals.js";
import { createFakeFirestore } from "./helpers/fake-firestore.js";

const game = (id = "game-appeal-1", overrides = {}) => ({
  gameId: id, status: "over", playerUids: ["player-w", "player-b"],
  players: { w: "player-w", b: "player-b" }, result: { winner: "w" }, moves: [{ uci: "e2e4" }], endedAt: 900,
  ...overrides,
});
const valid = { gameId: "game-appeal-1", uid: "player-w", category: "cheating", reason: "I believe the opponent used engine assistance." };

test("submits a valid appeal from recorded completed game and duplicate does not overwrite", async () => {
  const { db } = createFakeFirestore();
  await db.collection("chessFairPlayGames").doc(valid.gameId).set(game());
  const appeals = createChessAppeals({ db, now: () => 1000 });
  const first = await appeals.submit(valid);
  assert.equal(first.ok, true);
  assert.equal(first.appeal.status, "under_review");
  assert.equal(first.appeal.createdAt, 1000);
  assert.deepEqual(await appeals.getOwn({ gameId: valid.gameId, uid: valid.uid }), { ok: true, appeal: first.appeal });
  const duplicate = await appeals.submit({ ...valid, reason: "A replacement reason that must not be saved." });
  assert.deepEqual(duplicate, { ok: false, code: "duplicate" });
  assert.equal((await appeals.getOwn({ gameId: valid.gameId, uid: valid.uid })).appeal.reason, valid.reason);
});

test("submission requires a completed participant game; guests need an explicit recorded participant entry", async () => {
  const { db } = createFakeFirestore();
  const appeals = createChessAppeals({ db });
  assert.deepEqual(await appeals.submit(valid), { ok: false, code: "game_not_found" });
  await db.collection("chessFairPlayGames").doc(valid.gameId).set(game(valid.gameId, { status: "active" }));
  assert.deepEqual(await appeals.submit(valid), { ok: false, code: "not_eligible" });
  await db.collection("chessFairPlayGames").doc("guest-match").set(game("guest-match", { playerUids: ["player-b"], participantUids: ["guest_123", "player-b"] }));
  const guestAppeal = await appeals.submit({ ...valid, gameId: "guest-match", uid: "guest_123" });
  assert.equal(guestAppeal.ok, true);
  assert.equal(guestAppeal.appeal.appellantUid, "guest_123");
  assert.deepEqual(await appeals.submit({ ...valid, uid: "outsider" }), { ok: false, code: "not_eligible" });
});

test("rejects invalid reason, category, and IDs", async () => {
  const { db } = createFakeFirestore();
  const appeals = createChessAppeals({ db });
  assert.deepEqual(await appeals.submit({ ...valid, reason: "too short" }), { ok: false, code: "invalid_reason" });
  assert.deepEqual(await appeals.submit({ ...valid, reason: "x".repeat(501) }), { ok: false, code: "invalid_reason" });
  assert.deepEqual(await appeals.submit({ ...valid, category: "invented" }), { ok: false, code: "invalid_category" });
  assert.deepEqual(await appeals.submit({ ...valid, gameId: "invalid/id" }), { ok: false, code: "invalid_id" });
  assert.deepEqual(await appeals.updateStatus({ gameId: valid.gameId, uid: valid.uid, adminUid: "admin", status: "pending" }), { ok: false, code: "invalid_status" });
});

test("admin status update writes an audit record with prior/next state and actor", async () => {
  const fake = createFakeFirestore();
  await fake.db.collection("chessFairPlayGames").doc(valid.gameId).set(game());
  const appeals = createChessAppeals({ db: fake.db, now: () => 2000 });
  await appeals.submit(valid);
  const updated = await appeals.updateStatus({ gameId: valid.gameId, uid: valid.uid, adminUid: "admin-1", status: "approved" });
  assert.equal(updated.ok, true);
  assert.equal(updated.appeal.status, "approved");
  const audit = [...fake.stores.get("chessFairPlayAppealAudit").values()][0];
  assert.deepEqual({ previousStatus: audit.previousStatus, nextStatus: audit.nextStatus, adminUid: audit.adminUid, at: audit.at }, {
    previousStatus: "under_review", nextStatus: "approved", adminUid: "admin-1", at: 2000,
  });
  assert.deepEqual([...CHESS_APPEAL_STATUSES].sort(), ["approved", "rejected", "under_review"]);
  assert.equal((await appeals.updateStatus({ gameId: valid.gameId, uid: valid.uid, adminUid: "admin-1", status: "approved" })).unchanged, true);
  assert.equal(fake.stores.get("chessFairPlayAppealAudit").size, 1);
});

test("listing is recent, capped at 100, and applies status filtering after fetching", async () => {
  const { db } = createFakeFirestore();
  let clock = 0;
  const appeals = createChessAppeals({ db, now: () => ++clock });
  for (let i = 1; i <= 105; i++) {
    const id = `game-${i}`;
    await db.collection("chessFairPlayGames").doc(id).set(game(id));
    await appeals.submit({ ...valid, gameId: id, reason: `Appeal reason number ${i} is sufficiently long.` });
    if (i % 2 === 0) await appeals.updateStatus({ gameId: id, uid: valid.uid, adminUid: "admin", status: "rejected" });
  }
  const all = await appeals.list({ limit: 1000 });
  assert.equal(all.ok, true);
  assert.equal(all.limit, 100);
  assert.equal(all.appeals.length, 100);
  assert.equal(all.appeals[0].gameId, "game-105");
  const rejected = await appeals.list({ limit: 100, status: "rejected" });
  assert.equal(rejected.appeals.length, 50);
  assert.ok(rejected.appeals.every((appeal) => appeal.status === "rejected"));
  assert.deepEqual(await appeals.list({ status: "pending" }), { ok: false, code: "invalid_status" });
});
