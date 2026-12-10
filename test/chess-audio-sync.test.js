import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../public/chess/chess-page.js", import.meta.url), "utf8");

test("local move sound starts from the first paint animation frame", () => {
  const afterMove = source.match(/function afterMove\(info\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(afterMove);
  assert.doesNotMatch(afterMove, /playMoveSound\(info\);\s*g\.last/);
  assert.match(afterMove, /paintBoard\(info, \(\) => playMoveSound\(info\)\)/);
});

test("opponent and one-step spectator move sounds are tied to board painting", () => {
  const onServerMove = source.match(/function onServerMove\(ev\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(onServerMove);
  assert.doesNotMatch(onServerMove, /playMoveSound\(info\)/);
  assert.match(onServerMove, /paintBoard\(animationInfo, animationInfo \? \(\) => playMoveSound\(animationInfo\) : null\)/);

  const syncSpectatorView = source.match(/function syncSpectatorView\(v, code\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(syncSpectatorView);
  assert.doesNotMatch(syncSpectatorView, /if \(animationInfo\) playMoveSound\(animationInfo\)/);
  assert.match(syncSpectatorView, /added\.length === 1 && animationInfo \? \(\) => playMoveSound\(animationInfo\) : null/);
});

test("the animation invokes its sound callback only once on its first frame", () => {
  const animation = source.match(/function animatePieceMove\(node, fromX, fromY, onStart = null\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(animation);
  assert.match(animation, /if \(onStart\) \{ const callback = onStart; onStart = null; callback\(\); \}/);
  assert.match(animation, /return false;/);
  assert.match(animation, /return true;/);
});

test("multi-move spectator resync keeps its existing catch-up sound behavior", () => {
  const syncSpectatorView = source.match(/function syncSpectatorView\(v, code\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(syncSpectatorView);
  assert.match(syncSpectatorView, /if \(index >= localPlies\) playMoveSound\(info\)/);
});
