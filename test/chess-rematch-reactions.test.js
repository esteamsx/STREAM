import test from "node:test";
import assert from "node:assert/strict";
import { createChessHub } from "../services/chess-mp.js";

function setup() {
  let time = 1_000_000;
  let n = 0;
  const inbox = new Map();
  const hub = createChessHub({ now: () => time, randomHex: (bytes) => `${(++n).toString(16).padStart(bytes * 2, "0")}` });
  for (const uid of ["guest_a", "guest_b", "guest_c"]) {
    inbox.set(uid, []);
    hub.connect(uid, { uid, username: uid, guest: true }, { send: (event, data) => inbox.get(uid).push({ event, data }) });
  }
  return {
    hub, inbox, advance: (ms) => { time += ms; },
    last: (uid, event) => inbox.get(uid).filter((x) => x.event === event).at(-1)?.data,
    all: (uid, event) => inbox.get(uid).filter((x) => x.event === event).map((x) => x.data),
  };
}
function completed(ctx, options = { mode: "standard", minutes: 5, friendly: true }) {
  const id = ctx.hub.startDirect("guest_a", "guest_b", { color: "white", mode: options.mode, minutes: options.minutes, friendly: options.friendly });
  const a = ctx.last("guest_a", "game_start"), b = ctx.last("guest_b", "game_start");
  ctx.hub.resign("guest_a", id, a.key);
  return { id, a, b };
}

test("reactions whitelist, authenticate, cooldown per user/game, deliver only to opponent without changing game", () => {
  const ctx = setup();
  const id = ctx.hub.startDirect("guest_a", "guest_b", { color: "white", mode: "standard", minutes: 5 });
  const a = ctx.last("guest_a", "game_start"), before = ctx.hub.syncState("guest_a", id, a.key);
  assert.throws(() => ctx.hub.react("guest_a", id, "bad", "Wow!"), /session is not valid/i);
  assert.throws(() => ctx.hub.react("guest_a", id, a.key, "hello"));
  assert.deepEqual(ctx.hub.react("guest_a", id, a.key, "Good move!"), { ok: true });
  assert.equal(ctx.all("guest_b", "game_reaction").at(-1).reaction, "Good move!");
  assert.equal(ctx.all("guest_a", "game_reaction").length, 0);
  assert.throws(() => ctx.hub.react("guest_a", id, a.key, "Wow!"), /slow down/i);
  ctx.advance(2500);
  ctx.hub.react("guest_a", id, a.key, "Wow!");
  const after = ctx.hub.syncState("guest_a", id, a.key);
  assert.equal(after.fen, before.fen);
  assert.deepEqual(after.moves, before.moves);
  assert.equal(after.clocks.b, before.clocks.b);
  assert.equal(after.clocks.w, before.clocks.w - 2500); // only normal passage of time affected the running clock
});

test("rematch decline and offerer-only cancellation notify both participants", () => {
  const ctx = setup();
  const g = completed(ctx);
  ctx.hub.offerRematch("guest_a", g.id, g.a.key);
  assert.equal(ctx.last("guest_b", "rematch_update").status, "offered");
  assert.throws(() => ctx.hub.offerRematch("guest_b", g.id, g.b.key));
  assert.throws(() => ctx.hub.cancelRematch("guest_b", g.id, g.b.key));
  ctx.hub.respondRematch("guest_b", g.id, g.b.key, false);
  assert.equal(ctx.last("guest_a", "rematch_update").status, "declined");
  ctx.hub.offerRematch("guest_b", g.id, g.b.key);
  ctx.hub.cancelRematch("guest_b", g.id, g.b.key);
  assert.equal(ctx.last("guest_a", "rematch_update").status, "cancelled");
});

test("pending rematch expires on sweep after 60 seconds", () => {
  const ctx = setup();
  const g = completed(ctx);
  ctx.hub.offerRematch("guest_a", g.id, g.a.key);
  ctx.advance(60_000);
  ctx.hub.sweep();
  assert.equal(ctx.last("guest_b", "rematch_update").status, "expired");
  assert.throws(() => ctx.hub.respondRematch("guest_b", g.id, g.b.key, true));
});

test("accept creates distinct reversed-color game with original settings and fresh session keys", () => {
  const ctx = setup();
  const g = completed(ctx);
  const oldBefore = ctx.hub.exportGames().find((x) => x.id === g.id).data;
  ctx.hub.offerRematch("guest_a", g.id, g.a.key);
  assert.throws(() => ctx.hub.respondRematch("guest_c", g.id, "", true));
  const result = ctx.hub.respondRematch("guest_b", g.id, g.b.key, true);
  assert.ok(result.gameId && result.gameId !== g.id);
  const a2 = ctx.last("guest_a", "game_start"), b2 = ctx.last("guest_b", "game_start");
  assert.equal(a2.id, result.gameId);
  assert.equal(a2.color, "b");
  assert.equal(b2.color, "w");
  assert.notEqual(a2.key, g.a.key);
  assert.notEqual(b2.key, g.b.key);
  assert.equal(a2.gameMode, "standard");
  assert.equal(a2.minutes, 5);
  assert.equal(a2.friendly, true);
  assert.equal(ctx.last("guest_a", "rematch_update").status, "accepted");
  const oldAfter = ctx.hub.exportGames().find((x) => x.id === g.id).data;
  assert.deepEqual(oldAfter, oldBefore);
});

 test("rematch requests require completed game and valid participant game key", () => {
  const ctx = setup();
  const id = ctx.hub.startDirect("guest_a", "guest_b", { color: "white" });
  const a = ctx.last("guest_a", "game_start");
  assert.throws(() => ctx.hub.offerRematch("guest_a", id, a.key));
  ctx.hub.resign("guest_a", id, a.key);
  assert.throws(() => ctx.hub.offerRematch("guest_c", id, "not-a-key"));
});
