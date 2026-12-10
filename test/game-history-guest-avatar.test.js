import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const history = readFileSync(new URL("../public/game-history.js", import.meta.url), "utf8");
const replay = readFileSync(new URL("../public/chess/chess-replay.js", import.meta.url), "utf8");
const profileHead = /<circle cx="12" cy="8" r="4"\/><path d="M4 21c0-4\.4 3\.6-7 8-7s8 2\.6 8 7"\/>/;

test("game history uses the historical profile-head icon for guests", () => {
  const avatar = history.match(/function playerAvatar\(player\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(avatar);
  assert.match(history, /const GUEST_ICON = '<svg/);
  assert.match(history, profileHead);
  assert.match(avatar, /if \(isGuest\(player\)\)/);
  assert.match(avatar, /insertAdjacentHTML\("beforeend", GUEST_ICON\)/);
  assert.doesNotMatch(history, /gh-guest-tag/);
});

test("chess replay uses the same historical guest icon without duplicating Guest labels", () => {
  const bar = replay.match(/function pbar\(color\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(bar);
  assert.match(replay, /const GUEST_ICON = '<svg/);
  assert.match(replay, profileHead);
  assert.match(bar, /if \(isGuest\(p\)\).*?GUEST_ICON/s);
  assert.doesNotMatch(replay, /cx-guest-tag/);
});
