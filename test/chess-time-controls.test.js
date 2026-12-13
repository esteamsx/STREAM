import test from "node:test";
import assert from "node:assert/strict";
import { createChessHub, CLOCK_MODES, GAME_MODES } from "../services/chess-mp.js";

function setup() {
  const clock = { t: 1_800_000_000_000 };
  let n = 0;
  const hub = createChessHub({ now: () => clock.t, randomHex: (bytes) => (++n).toString(16).padStart(bytes * 2, "0") });
  const conn = {};
  const inbox = [];
  for (const uid of ["guest_a", "guest_b"]) conn[uid] = hub.connect(uid, { uid, username: uid, guest: true }, { send: (event, data) => inbox.push({ uid, event, data }) });
  return { hub, clock, conn, inbox };
}
const start = (hub, mode, friendly = false) => hub.startDirect("guest_a", "guest_b", { color: "white", mode, friendly });
const viewOf = (hub, uid) => hub.myGame(uid);
const move = (hub, uid, from, to) => { const v = viewOf(hub, uid); hub.move(uid, v.id, v.key, { from, to }); };

test("the four modes give each player 1, 5, 10 and 30 minutes and nothing else", () => {
  assert.deepEqual(CLOCK_MODES, { bullet: 1, blitz: 5, rapid: 10, standard: 30 });
  assert.deepEqual(GAME_MODES, ["bullet", "blitz", "rapid", "standard"]);
  for (const [mode, minutes] of Object.entries(CLOCK_MODES)) {
    const { hub } = setup();
    start(hub, mode);
    for (const uid of ["guest_a", "guest_b"]) {
      const v = viewOf(hub, uid);
      assert.equal(v.gameMode, mode);
      assert.equal(v.minutes, minutes);
      assert.deepEqual(v.clocks, { w: minutes * 60000, b: minutes * 60000 });
      assert.equal(v.moveMs, null, "no per-move limit");
    }
  }
});

test("only the player to move loses time, and the clock switches with the turn", () => {
  const { hub, clock } = setup();
  start(hub, "blitz");
  clock.t += 7000;
  assert.deepEqual(viewOf(hub, "guest_a").clocks, { w: 293000, b: 300000 });
  move(hub, "guest_a", "e2", "e4");
  clock.t += 4000;
  assert.deepEqual(viewOf(hub, "guest_b").clocks, { w: 293000, b: 296000 });
});

test("refreshing or reconnecting does not reset a clock", () => {
  const { hub, clock, conn } = setup();
  start(hub, "rapid");
  clock.t += 20000;
  const before = viewOf(hub, "guest_a").clocks;
  hub.disconnect("guest_a", conn.guest_a);
  clock.t += 1000;
  conn.guest_a = hub.connect("guest_a", { uid: "guest_a", username: "guest_a", guest: true }, { send() {} });
  const after = viewOf(hub, "guest_b").clocks;
  const back = viewOf(hub, "guest_a").clocks;
  assert.ok(before.w <= 580000 && back.w <= before.w && back.w > 570000, "white's clock kept its time, never back to 10:00");
  assert.equal(back.b, 600000);
});

test("running out of time ends the game as a timeout win for the opponent", () => {
  const { hub, clock, inbox } = setup();
  start(hub, "bullet");
  clock.t += 59000;
  hub.sweep();
  assert.equal(inbox.filter((e) => e.event === "game_over").length, 0, "still running at 0:01");
  clock.t += 2000;
  hub.sweep();
  const over = inbox.filter((e) => e.event === "game_over" && e.uid === "guest_b");
  assert.equal(over.length, 1);
  assert.equal(over[0].data.reason, "timeout");
  assert.equal(over[0].data.winner, "b");
});

test("old per-move requests and links start as Bullet, and unknown modes are refused", () => {
  const { hub } = setup();
  hub.startDirect("guest_a", "guest_b", { color: "white", mode: "quick" });
  assert.equal(viewOf(hub, "guest_a").gameMode, "bullet");
  assert.equal(viewOf(hub, "guest_a").minutes, 1);
  const other = setup();
  assert.throws(() => other.hub.startDirect("guest_a", "guest_b", { color: "white", mode: "hyper" }), /mode/i);
});

test("friendly games keep their time control and are flagged unrated", () => {
  const { hub } = setup();
  start(hub, "standard", true);
  const v = viewOf(hub, "guest_a");
  assert.equal(v.friendly, true);
  assert.equal(v.minutes, 30);
});

test("a game already running as the old per-move Quick mode keeps its rules after the update", () => {
  const { hub, clock } = setup();
  start(hub, "bullet");
  const saved = hub.exportGames(clock.t).map((rec) => ({ ...rec, data: { ...rec.data, gameMode: "quick", minutes: 30, clocks: { w: 30000, b: 30000 }, moveDeadline: clock.t + 30000, endsAt: clock.t + 30 * 60 * 1000, acked: false } }));
  let n = 100;
  const fresh = createChessHub({ now: () => clock.t, randomHex: (bytes) => (++n).toString(16).padStart(bytes * 2, "0") });
  for (const uid of ["guest_a", "guest_b"]) fresh.connect(uid, { uid, username: uid, guest: true }, { send() {} });
  assert.equal(fresh.importGames(saved, { now: clock.t }), 1);
  const v = fresh.myGame("guest_a");
  assert.equal(v.gameMode, "quick");
  assert.equal(v.moveMs, 30000);
  assert.equal(v.minutes, 30);
});
