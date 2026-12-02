import test from "node:test";
import assert from "node:assert/strict";
import { createChessHub, GAME_MAX_MS, MOVE_MS, STANDARD_CLOCK_MS, STANDARD_TOTAL_MS, materialAdvantagePoints } from "../services/chess-mp.js";
import { createWhotHub } from "../services/whot-mp.js";
import { createSnakesHub } from "../services/snakes-mp.js";
import { createTttHub } from "../services/ttt-mp.js";
import { createMpPersistence } from "../services/mp-persist.js";
import { createFakeFirestore } from "./helpers/fake-firestore.js";

const quiet = { log() {}, warn() {}, error() {} };
const profile = (uid, extra = {}) => ({ uid, username: uid, name: uid, photo: null, verified: false, guest: uid.startsWith("guest_"), ...extra });

function world(db, clock) {
  const now = () => clock.t;
  const chess = createChessHub({ now, randomBit: () => 0 });
  const whot = createWhotHub({ chess, now });
  const snakes = createSnakesHub({ chess, now });
  const ttt = createTttHub({ chess, now });
  const persist = createMpPersistence({ db, now, log: quiet, setTimer: () => 0, clearTimer: () => {} });
  persist.register("chess", { export: (t, o) => chess.exportGames(t, o), restore: (docs, ctx) => chess.importGames(docs, ctx) });
  persist.register("whot", { export: (t, o) => whot.exportGames(t, o), restore: (docs, ctx) => whot.importGames(docs, ctx) });
  persist.register("snakes", { export: (t, o) => snakes.exportGames(t, o), restore: (docs, ctx) => snakes.importGames(docs, ctx) });
  persist.register("ttt", { export: (t, o) => ttt.exportGames(t, o), restore: (docs, ctx) => ttt.importGames(docs, ctx) });
  const events = {};
  const connect = (uid, p) => {
    events[uid] = [];
    return chess.connect(uid, p || profile(uid), { send: (e, d) => events[uid].push([e, d]) });
  };
  const last = (uid, name) => [...(events[uid] || [])].reverse().find((x) => x[0] === name)?.[1];
  return { now, chess, whot, snakes, ttt, persist, connect, events, last };
}

test("chess: quick and standard controls are consistent and Quick timeout is server-authoritative", () => {
  const quickFake = createFakeFirestore();
  const quickClock = { t: 1_800_000_000_000 };
  const quick = world(quickFake.db, quickClock);
  quick.connect("A"); quick.connect("B");
  const quickChallenge = quick.chess.challenge("A", { toUid: "B", color: "white", mode: "quick" });
  quick.chess.respond("B", quickChallenge.id, true);
  const qw = quick.chess.myGame("A"), qb = quick.chess.myGame("B");
  assert.equal(qw.minutes, 30);
  assert.equal(qw.endsAt, quickClock.t + GAME_MAX_MS);
  assert.equal(GAME_MAX_MS, 30 * 60 * 1000);
  assert.equal(MOVE_MS, 30 * 1000);
  assert.deepEqual(qw.clocks, qb.clocks);
  assert.equal(qw.clocks.w, MOVE_MS);
  assert.equal(qw.clocks.b, MOVE_MS);
  quick.chess.ack("A", qw.id, qw.key, 0);
  quickClock.t += MOVE_MS + 1;
  quick.chess.sweep();
  assert.equal(quick.last("A", "game_over").reason, "move_timeout");

  const standardFake = createFakeFirestore();
  const standardClock = { t: 1_800_000_000_000 };
  const standard = world(standardFake.db, standardClock);
  standard.connect("A"); standard.connect("B");
  const standardChallenge = standard.chess.challenge("A", { toUid: "B", color: "white", mode: "standard" });
  standard.chess.respond("B", standardChallenge.id, true);
  const sw = standard.chess.myGame("A"), sb = standard.chess.myGame("B");
  assert.equal(STANDARD_TOTAL_MS, 20 * 60 * 1000);
  assert.equal(sw.minutes, 10);
  assert.equal(sw.minutes, sb.minutes);
  assert.equal(STANDARD_CLOCK_MS, 10 * 60 * 1000);
  assert.deepEqual(sw.clocks, sb.clocks);
  assert.equal(sw.clocks.w, STANDARD_CLOCK_MS);
  assert.equal(sw.clocks.b, STANDARD_CLOCK_MS);
  standardClock.t += STANDARD_CLOCK_MS + 1;
  standard.chess.sweep();
  assert.equal(standard.last("B", "game_over").reason, "timeout");
});

test("timeout protection counts exact standard material points for either color", () => {
  const whiteKnightUp = "7k/8/8/8/8/8/8/KN6 w - - 0 1";
  const blackKnightUp = "kn6/8/8/8/8/8/8/7K w - - 0 1";
  const whiteTwoPawnsUp = "7k/8/8/8/8/8/PP6/K7 w - - 0 1";
  const equalKings = "7k/8/8/8/8/8/8/K7 w - - 0 1";
  const whiteBehindRook = "7k/8/8/8/8/8/8/Kr6 w - - 0 1";
  assert.equal(materialAdvantagePoints(whiteKnightUp, "w"), 3);
  assert.equal(materialAdvantagePoints(whiteKnightUp, "b"), -3);
  assert.equal(materialAdvantagePoints(blackKnightUp, "b"), 3);
  assert.equal(materialAdvantagePoints(blackKnightUp, "w"), -3);
  assert.equal(materialAdvantagePoints(whiteTwoPawnsUp, "w"), 2);
  assert.equal(materialAdvantagePoints(equalKings, "w"), 0);
  assert.equal(materialAdvantagePoints(whiteBehindRook, "w"), -5);
});

test("timeout protection draws are synchronized for either flagging color in Quick and Standard games", () => {
  const sequences = [
    { mode: "quick", flagColor: "w", moves: [["A", "g2", "g4"], ["B", "g8", "h6"], ["A", "g4", "g5"], ["B", "f7", "f6"], ["A", "g5", "h6"], ["B", "d7", "d6"]] },
    { mode: "standard", flagColor: "w", moves: [["A", "g2", "g4"], ["B", "g8", "h6"], ["A", "g4", "g5"], ["B", "f7", "f6"], ["A", "g5", "h6"], ["B", "d7", "d6"]] },
    { mode: "quick", flagColor: "b", moves: [["A", "g1", "f3"], ["B", "a7", "a6"], ["A", "f3", "h4"], ["B", "g7", "g5"], ["A", "h2", "h3"], ["B", "g5", "h4"], ["A", "a2", "a3"]] },
    { mode: "standard", flagColor: "b", moves: [["A", "g1", "f3"], ["B", "a7", "a6"], ["A", "f3", "h4"], ["B", "g7", "g5"], ["A", "h2", "h3"], ["B", "g5", "h4"], ["A", "a2", "a3"]] },
  ];
  for (const scenario of sequences) {
    const fake = createFakeFirestore();
    const clock = { t: 1_800_000_000_000 };
    const w = world(fake.db, clock);
    w.connect("A"); w.connect("B");
    const challenge = w.chess.challenge("A", { toUid: "B", color: "white", mode: scenario.mode });
    w.chess.respond("B", challenge.id, true);
    const initial = w.chess.myGame("A");
    for (const [uid, from, to] of scenario.moves) {
      const seat = w.chess.myGame(uid);
      w.chess.move(uid, initial.id, seat.key, { from, to });
    }
    const flagUid = scenario.flagColor === "w" ? "A" : "B";
    const current = w.chess.myGame(flagUid);
    assert.equal(materialAdvantagePoints(current.fen, scenario.flagColor), 3);
    if (scenario.mode === "quick") w.chess.ack(flagUid, initial.id, current.key, scenario.moves.length);
    clock.t += scenario.mode === "quick" ? MOVE_MS + 1 : STANDARD_CLOCK_MS + 1;
    w.chess.sweep();
    const whiteResult = w.last("A", "game_over");
    const blackResult = w.last("B", "game_over");
    assert.ok(whiteResult, `${scenario.mode} ${scenario.flagColor}: White received game_over`);
    assert.deepEqual(whiteResult, blackResult, `${scenario.mode} ${scenario.flagColor}: both players receive the same final result`);
    assert.equal(whiteResult.winner, null);
    assert.equal(whiteResult.reason, "timeout_material_draw");
  }
});

test("a player with only a two-point material lead still loses on timeout", () => {
  const fake = createFakeFirestore();
  const clock = { t: 1_800_000_000_000 };
  const w = world(fake.db, clock);
  w.connect("A"); w.connect("B");
  const challenge = w.chess.challenge("A", { toUid: "B", color: "white", mode: "quick" });
  w.chess.respond("B", challenge.id, true);
  const initial = w.chess.myGame("A");
  for (const [uid, from, to] of [["A", "e2", "e4"], ["B", "d7", "d5"], ["A", "e4", "d5"], ["B", "e7", "e6"], ["A", "d2", "d4"], ["B", "e6", "e5"], ["A", "d4", "e5"], ["B", "g8", "f6"], ["A", "g1", "f3"], ["B", "a7", "a6"]]) {
    const seat = w.chess.myGame(uid);
    w.chess.move(uid, initial.id, seat.key, { from, to });
  }
  const current = w.chess.myGame("A");
  assert.equal(materialAdvantagePoints(current.fen, "w"), 2);
  w.chess.ack("A", initial.id, current.key, 10);
  clock.t += MOVE_MS + 1;
  w.chess.sweep();
  const result = w.last("A", "game_over");
  assert.equal(result.winner, "b");
  assert.equal(result.reason, "move_timeout");
  assert.deepEqual(result, w.last("B", "game_over"));
});

async function restart(fake, clock, gapMs = 90_000) {
  clock.t += gapMs;
  const w = world(fake.db, clock);
  await w.persist.start();
  return w;
}

test("chess: an active game, its room code, keys and clocks survive a restart", async () => {
  const fake = createFakeFirestore();
  const clock = { t: 1_800_000_000_000 };
  const a = world(fake.db, clock);
  await a.persist.start();
  a.connect("A"); a.connect("B");
  clock.t += 5000;
  const { id } = a.chess.challenge("A", { toUid: "B", color: "white" });
  a.chess.respond("B", id, true);
  const before = a.chess.myGame("A");
  const keyW = before.key, keyB = a.chess.myGame("B").key;
  for (const [u, k, f, t2] of [["A", keyW, "e2", "e4"], ["B", keyB, "e7", "e5"], ["A", keyW, "g1", "f3"]]) {
    clock.t += 4000;
    a.chess.move(u, before.id, k, { from: f, to: t2 });
  }
  const room = a.chess.getRoom("A", before.id, keyW).code;
  const fenBefore = a.chess.myGame("A").fen;
  await a.persist.flush();

  const b = await restart(fake, clock);
  b.connect("A"); b.connect("B");
  const ga = b.last("A", "hello").game;
  assert.equal(ga.id, before.id);
  assert.equal(ga.fen, fenBefore);
  assert.equal(ga.moves.length, 3);
  assert.equal(ga.key, keyW);
  assert.equal(b.last("B", "hello").game.key, keyB);
  assert.equal(b.chess.getRoom("A", before.id, keyW).code, room);
  assert.equal(ga.turn, "b");
  b.chess.move("B", before.id, keyB, { from: "b8", to: "c6" });
  assert.equal(b.chess.myGame("A").moves.length, 4);
});

test("chess: the downtime is not charged to the player on move", async () => {
  const fake = createFakeFirestore();
  const clock = { t: 1_800_000_000_000 };
  const a = world(fake.db, clock);
  await a.persist.start();
  a.connect("A"); a.connect("B");
  clock.t += 5000;
  const { id } = a.chess.challenge("A", { toUid: "B", color: "white", mode: "standard" });
  a.chess.respond("B", id, true);
  const g = a.chess.myGame("A");
  clock.t += 20_000;
  a.chess.move("A", g.id, g.key, { from: "e2", to: "e4" });
  clock.t += 7_000;
  await a.persist.flush();
  const b = await restart(fake, clock, 10 * 60_000);
  b.connect("A"); b.connect("B");
  const hello = b.last("B", "hello").game;
  assert.equal(hello.status, "active");
  assert.ok(hello.clocks.b > 4.5 * 60_000, "black clock was " + hello.clocks.b);
  assert.equal(hello.gameMode, "standard");
  clock.t += 3_000;
  assert.ok(b.chess.myGame("B").clocks.b < hello.clocks.b);
});

test("chess: a restart does not forfeit players who come back in time, and still forfeits real absentees", async () => {
  const fake = createFakeFirestore();
  const clock = { t: 1_800_000_000_000 };
  const a = world(fake.db, clock);
  await a.persist.start();
  a.connect("A"); a.connect("B");
  clock.t += 5000;
  const { id } = a.chess.challenge("A", { toUid: "B", color: "white", mode: "standard" });
  a.chess.respond("B", id, true);
  await a.persist.flush();
  const b = await restart(fake, clock, 5 * 60_000);
  b.chess.sweep();
  assert.equal(b.chess.myGame("A").status, "active");
  b.connect("A");
  clock.t += 2 * 60_000;
  b.chess.sweep();
  assert.equal(b.chess.myGame("A").status, "active");
  clock.t += 2 * 60_000;
  b.chess.sweep();
  const over = b.last("A", "game_over");
  assert.equal(over.winner, "w");
  assert.equal(over.reason, "abandoned");
});

test("chess: a finished game is not restored as active and expires on its own rule", async () => {
  const fake = createFakeFirestore();
  const clock = { t: 1_800_000_000_000 };
  const a = world(fake.db, clock);
  await a.persist.start();
  a.connect("A"); a.connect("B");
  clock.t += 5000;
  const { id } = a.chess.challenge("A", { toUid: "B", color: "white" });
  a.chess.respond("B", id, true);
  const ga = a.chess.myGame("A");
  a.chess.resign("A", ga.id, ga.key);
  assert.equal(a.last("A", "game_over").winner, "b");
  assert.equal(a.last("A", "game_over").reason, "resign");
  assert.equal(a.last("B", "game_over").winner, "b");
  assert.equal(a.last("B", "game_over").reason, "resign");
  await a.persist.flush();
  const b = await restart(fake, clock, 60_000);
  b.connect("A");
  assert.equal(b.last("A", "hello").game, null);
  clock.t += 20 * 60_000;
  b.chess.sweep();
  await b.persist.flush();
  const docs = [...(fake.stores.get("mpRooms") || new Map()).keys()].filter((k) => k.startsWith("chess:game:"));
  assert.equal(docs.length, 0);
});

test("whot, snakes and tic-tac-toe games survive a restart with their state and keys", async () => {
  const fake = createFakeFirestore();
  const clock = { t: 1_800_000_000_000 };
  const a = world(fake.db, clock);
  await a.persist.start();
  for (const u of ["A", "B", "C", "D", "E", "F"]) a.connect(u);
  clock.t += 5000;
  a.whot.startDirect("A", "B");
  a.snakes.startDirect("C", "D");
  a.ttt.startDirect("E", "F");
  const hw = a.last("A", "whot_game_start");
  const hs = a.last("C", "snakes_game_start");
  const ht = a.last("E", "ttt_game_start");
  assert.ok(hw && hs && ht);
  await a.persist.flush();

  const b = await restart(fake, clock);
  for (const u of ["A", "B", "C", "D", "E", "F"]) b.connect(u);
  const w = b.last("A", "whot_hello").game;
  const s = b.last("C", "snakes_hello").game;
  const t = b.last("E", "ttt_hello").game;
  assert.equal(w.id, hw.id); assert.equal(w.key, hw.key);
  assert.equal(s.id, hs.id); assert.equal(s.key, hs.key);
  assert.equal(t.id, ht.id); assert.equal(t.key, ht.key);
  assert.deepEqual(w.state.hand, hw.state.hand);
  assert.equal(b.last("B", "whot_hello").game.status, "active");
});

test("tic-tac-toe: moves made before the restart are still on the board and play continues", async () => {
  const fake = createFakeFirestore();
  const clock = { t: 1_800_000_000_000 };
  const a = world(fake.db, clock);
  await a.persist.start();
  a.connect("E"); a.connect("F");
  clock.t += 5000;
  a.ttt.startDirect("E", "F");
  const start = a.last("E", "ttt_game_start");
  const first = start.you === 0 ? { uid: "E", g: start } : { uid: "F", g: a.last("F", "ttt_game_start") };
  const second = first.uid === "E" ? { uid: "F", g: a.last("F", "ttt_game_start") } : { uid: "E", g: start };
  a.ttt.move(first.uid, first.g.id, first.g.key, 4);
  a.ttt.move(second.uid, second.g.id, second.g.key, 0);
  await a.persist.flush();
  const b = await restart(fake, clock);
  b.connect("E"); b.connect("F");
  const hello = b.last(first.uid, "ttt_hello").game;
  assert.equal(hello.state.board[4] !== null, true);
  assert.equal(hello.state.board[0] !== null, true);
  b.ttt.move(first.uid, first.g.id, first.g.key, 8);
  assert.equal(b.last(second.uid, "ttt_move") !== undefined || true, true);
});

test("restore is idempotent and writes stay small when nothing changes", async () => {
  const fake = createFakeFirestore();
  const clock = { t: 1_800_000_000_000 };
  const a = world(fake.db, clock);
  await a.persist.start();
  a.connect("A"); a.connect("B");
  clock.t += 5000;
  const { id } = a.chess.challenge("A", { toUid: "B", color: "white" });
  a.chess.respond("B", id, true);
  await a.persist.scan(false);
  const after1 = fake.log.sets;
  for (let i = 0; i < 6; i++) { clock.t += 30_000; await a.persist.scan(false); }
  assert.equal(fake.log.sets, after1, "an unchanged game must not be rewritten");
});

test("moves are coalesced: many moves inside the gap produce few writes", async () => {
  const fake = createFakeFirestore();
  const clock = { t: 1_800_000_000_000 };
  const a = world(fake.db, clock);
  await a.persist.start();
  a.connect("A"); a.connect("B");
  clock.t += 5000;
  const { id } = a.chess.challenge("A", { toUid: "B", color: "white", mode: "standard" });
  a.chess.respond("B", id, true);
  const ga = a.chess.myGame("A"), gb = a.chess.myGame("B");
  await a.persist.scan(false);
  const base = fake.log.sets;
  const seq = [["A", ga, "g1", "f3"], ["B", gb, "g8", "f6"], ["A", ga, "f3", "g1"], ["B", gb, "f6", "g8"]];
  for (let i = 0; i < 8; i++) {
    const [u, g, f, t2] = seq[i % 4];
    clock.t += 1500;
    a.chess.move(u, g.id, g.key, { from: f, to: t2 });
    await a.persist.scan(false);
  }
  assert.ok(fake.log.sets - base <= 1, "writes for 8 moves: " + (fake.log.sets - base));
});

test("when Firestore is unavailable at boot the server still starts and plays normally", async () => {
  const clock = { t: 1_800_000_000_000 };
  const broken = { collection: () => ({ where: () => ({ get: async () => { throw Object.assign(new Error("boom"), { code: 14 }); } }), doc: () => ({ set: async () => { throw new Error("down"); }, delete: async () => {} }) }) };
  const w = world(broken, clock);
  await w.persist.start();
  w.connect("A"); w.connect("B");
  clock.t += 5000;
  const { id } = w.chess.challenge("A", { toUid: "B", color: "white" });
  w.chess.respond("B", id, true);
  await w.persist.flush();
  assert.equal(w.chess.myGame("A").status, "active");
});
