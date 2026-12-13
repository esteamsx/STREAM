import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createGameReplayHistory } from "../services/game-replay-history.js";

const chessReplaySource = readFileSync(new URL("../public/chess/chess-replay.js", import.meta.url), "utf8");

function memoryFirestore() {
  const data = new Map();
  const key = (collection, id) => `${collection}/${id}`;
  function snapshot(path) {
    const value = data.get(path);
    return { id: path.split("/").at(-1), exists: value !== undefined, data: () => value === undefined ? undefined : structuredClone(value) };
  }
  function docRef(path) {
    return {
      id: path.split("/").at(-1),
      async get() { return snapshot(path); },
      async set(value, options = {}) {
        data.set(path, options.merge ? { ...(data.get(path) || {}), ...structuredClone(value) } : structuredClone(value));
      },
      collection(name) { return collectionRef(`${path}/${name}`); },
    };
  }
  function collectionRef(path) {
    return {
      doc(id) { return docRef(`${path}/${id}`); },
      where(field, op, expected) { return query(path, [[field, op, expected]]); },
      orderBy(field, direction) { return query(path, [], [[field, direction]]); },
      limit(max) { return query(path, [], [], max); },
    };
  }
  function query(path, filters = [], orders = [], max = Infinity) {
    const q = {
      where(field, op, expected) { return query(path, [...filters, [field, op, expected]], orders, max); },
      orderBy(field, direction = "asc") { return query(path, filters, [...orders, [field, direction]], max); },
      limit(nextMax) { return query(path, filters, orders, nextMax); },
      async get() {
        const prefix = `${path}/`;
        const docs = [...data.entries()]
          .filter(([docPath]) => docPath.startsWith(prefix) && !docPath.slice(prefix.length).includes("/"))
          .map(([docPath]) => snapshot(docPath))
          .filter((doc) => filters.every(([field, op, expected]) => {
            const value = doc.data()?.[field];
            if (op === "==") return value === expected;
            if (op === "array-contains") return Array.isArray(value) && value.includes(expected);
            return false;
          }))
          .sort((a, b) => {
            for (const [field, direction] of orders) {
              const av = a.data()?.[field] ?? 0;
              const bv = b.data()?.[field] ?? 0;
              if (av !== bv) return (av < bv ? -1 : 1) * (direction === "desc" ? -1 : 1);
            }
            return a.id.localeCompare(b.id);
          }).slice(0, max);
        return { docs, size: docs.length, empty: docs.length === 0 };
      },
    };
    return q;
  }
  return { collection: collectionRef, raw: (path) => data.get(path) };
}

test("archives participant history once and refuses replay access by nonparticipants", async () => {
  const db = memoryFirestore();
  const history = createGameReplayHistory({ db, now: () => 2000 });
  const game = {
    id: "ttt-1", status: "over", createdAt: 1000, endedAt: 1900, result: { winner: 0 },
    players: [{ uid: "alice", seat: 0 }, { uid: "bob", seat: 1 }],
    replayFrames: [
      { index: 0, event: { type: "initial" }, state: { board: Array(9).fill(null) } },
      { index: 1, event: { type: "move", seat: 0, cell: 4 }, state: { board: [null, null, null, null, 0, null, null, null, null] } },
    ],
  };
  assert.equal((await history.archive("ttt", game)).saved, true);
  game.result = { winner: 1 };
  game.replayFrames = [];
  assert.equal((await history.archive("ttt", game)).saved, true);
  const list = await history.list("alice", "ttt");
  assert.equal(list.length, 1);
  assert.deepEqual(list[0].result, { winner: 0 });
  const replay = await history.get("alice", "ttt", "ttt-1");
  assert.equal(replay.frames.length, 2);
  assert.equal(replay.game.result.winner, 0);
  assert.equal(await history.get("mallory", "ttt", "ttt-1"), null);
  assert.deepEqual(await history.list("guest_123", "ttt"), []);
});

test("stores Whot frames per seat without exposing another player's cards or reveal data", async () => {
  const history = createGameReplayHistory({ db: memoryFirestore(), now: () => 3000 });
  const game = {
    id: "whot-1", status: "over", createdAt: 1000, endedAt: 2900,
    players: [{ uid: "alice", seat: 0 }, { uid: "bob", seat: 1 }],
    replayFrames: [{
      index: 0,
      eventBySeat: { 0: { type: "initial", seat: 0 }, 1: { type: "initial", seat: 1 } },
      stateBySeat: {
        0: { seats: [0, 1], hand: [11], reveal: { 1: [22] } },
        1: { seats: [0, 1], hand: [22], reveal: { 0: [11] } },
      },
    }],
  };
  await history.archive("whot", game);
  const alice = await history.get("alice", "whot", "whot-1");
  const bob = await history.get("bob", "whot", "whot-1");
  assert.deepEqual(alice.frames[0].state.hand, [11]);
  assert.equal("reveal" in alice.frames[0].state, false);
  assert.equal(JSON.stringify(alice.frames).includes("22"), false);
  assert.deepEqual(bob.frames[0].state.hand, [22]);
  assert.equal(JSON.stringify(bob.frames).includes("11"), false);
});

test("a Theoleo guest match is also saved to the matching account's history, and nobody else gets it", async () => {
  const history = createGameReplayHistory({ db: memoryFirestore(), now: () => 5000, resolveAttribution: async (name) => (String(name).toLowerCase() === "theoleo" ? { uid: "THEO", username: "theodora" } : null) });
  const game = {
    id: "ludo-t", status: "over", createdAt: 1000, endedAt: 4000, result: { winner: 1 },
    players: [{ uid: "alice", color: 0 }, { uid: "guest_t", color: 1 }],
    profiles: { alice: { name: "Alice" }, guest_t: { name: "Theoleo" } },
    replayFrames: [{ index: 0, event: { type: "initial" }, state: { seats: [0, 1] } }, { index: 1, event: { type: "roll", color: 1, value: 6 }, state: { seats: [0, 1] } }],
  };
  assert.equal((await history.archive("ludo", game)).saved, true);
  assert.equal((await history.archive("ludo", game)).saved, true);
  const theo = await history.list("THEO", "ludo");
  assert.equal(theo.length, 1);
  assert.equal((await history.list("alice", "ludo")).length, 1);
  const replay = await history.get("THEO", "ludo", "ludo-t");
  assert.equal(replay.frames.length, 2);
  assert.deepEqual(replay.game.players.map((p) => p.seat), [0, 1], "Ludo colours are kept as seats, red included");
  assert.equal(await history.get("mallory", "ludo", "ludo-t"), null);
  const other = { ...game, id: "ludo-o", profiles: { alice: { name: "Alice" }, guest_t: { name: "Someone" } } };
  await history.archive("ludo", other);
  assert.equal((await history.list("THEO", "ludo")).length, 1);
});

test("serves surviving legacy Chess records and reconstructs FENs from UCI moves", async () => {
  const db = memoryFirestore();
  await db.collection("chessFairPlayGames").doc("legacy-1").set({
    gameId: "legacy-1", playerUids: ["alice", "bob"],
    players: { alice: { color: "w" }, bob: { color: "b" } },
    result: { winner: "w" }, createdAt: 1000, endedAt: 1500,
    moves: [{ san: "Nf3", uci: "g1f3", color: "w" }, { san: "Nf6", uci: "g8f6", color: "b" }],
  });
  const history = createGameReplayHistory({ db });
  const list = await history.list("alice", "chess");
  assert.equal(list.length, 1);
  assert.equal(list[0].legacy, true);
  const replay = await history.get("alice", "chess", "legacy-1");
  assert.equal(replay.frames.length, 3);
  assert.match(replay.frames[1].state.fen, /N/);
  assert.match(replay.frames[2].state.fen, /n/);
  assert.equal(await history.get("mallory", "chess", "legacy-1"), null);
});

test("restores guest seats in legacy Chess history and marks new guest players", async () => {
  const db = memoryFirestore();
  await db.collection("chessFairPlayGames").doc("legacy-guest").set({
    gameId: "legacy-guest", playerUids: ["alice"], participantUids: ["alice", "guest_old"],
    players: { alice: { color: "w" } }, result: { winner: "w" }, createdAt: 1000, endedAt: 1500, moves: [],
  });
  const history = createGameReplayHistory({ db });
  const legacy = await history.list("alice", "chess");
  assert.deepEqual(legacy[0].players.map((player) => ({ uid: player.uid, name: player.name, guest: player.guest })), [
    { uid: "alice", name: "w", guest: undefined },
    { uid: "guest_old", name: "Guest", guest: true },
  ]);
  const game = {
    id: "new-guest", status: "over", createdAt: 1000, endedAt: 1600,
    players: { w: "alice", b: "guest_new" }, profiles: { "guest_new": { name: "Quick Guest" } }, moves: [], result: { winner: "w" },
  };
  await history.archive("chess", game);
  const saved = await history.get("alice", "chess", "new-guest");
  const guest = saved.game.players.find((player) => player.uid === "guest_new");
  assert.deepEqual({ name: guest.name, username: guest.username, guest: guest.guest }, { name: "Quick Guest", username: "", guest: true });
});

test("restores stored guest names from legacy Chess records", async () => {
  const db = memoryFirestore();
  await db.collection("chessFairPlayGames").doc("legacy-named-guest").set({
    gameId: "legacy-named-guest", playerUids: ["alice"], participantUids: ["alice", "guest_theodora"],
    players: { alice: { color: "w" } }, guestNames: { guest_theodora: "Theodora" }, moves: [],
  });
  const replay = await createGameReplayHistory({ db }).get("alice", "chess", "legacy-named-guest");
  const guest = replay.game.players.find((player) => player.uid === "guest_theodora");
  assert.equal(guest.name, "Theodora");
  assert.equal(guest.guest, true);
});

test("saved Chess replay renders captured pieces and material advantage beneath player names", () => {
  assert.match(chessReplaySource, /function capturedAt\(frame\)/);
  assert.match(chessReplaySource, /CAPTURE_VALUE = \{ p: 1, n: 3, b: 3, r: 5, q: 9 \}/);
  assert.match(chessReplaySource, /function renderCapturedMaterial\(frame\)/);
  assert.match(chessReplaySource, /box\.appendChild\(pieceSvg\(/);
  assert.match(chessReplaySource, /h\("em", \{ text: "\+" \+ advantage \}\)/);
  assert.match(chessReplaySource, /class: "cx-cap", "data-cap": color/);
  assert.match(chessReplaySource, /if \(ok\) renderCapturedMaterial\(frame\)/);
});
