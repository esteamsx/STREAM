import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../public/chess/chess-page.js", import.meta.url), "utf8");

test("local move sound is tied to the animation landing frame", () => {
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

test("the animation invokes its sound callback once after reaching and clearing the final transform", () => {
  const animation = source.match(/function animatePieceMove\(node, fromX, fromY, onComplete = null\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(animation);
  assert.doesNotMatch(animation, /onComplete\(\)/);
  const cleanup = animation.lastIndexOf('node.style.removeProperty("transform")');
  const callback = animation.indexOf("callback();", cleanup);
  assert.ok(cleanup >= 0 && callback > cleanup, "sound must wait until the animation's final transform is cleared");
  assert.match(animation, /if \(onComplete\) \{ const callback = onComplete; onComplete = null; callback\(\); \}/);
  assert.match(animation, /return false;/);
  assert.match(animation, /return true;/);
});

test("multi-move spectator resync keeps its existing catch-up sound behavior", () => {
  const syncSpectatorView = source.match(/function syncSpectatorView\(v, code\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(syncSpectatorView);
  assert.match(syncSpectatorView, /if \(index >= localPlies\) playMoveSound\(info\)/);
});
