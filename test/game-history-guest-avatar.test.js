import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const history = readFileSync(new URL("../public/game-history.js", import.meta.url), "utf8");
const replay = readFileSync(new URL("../public/chess/chess-replay.js", import.meta.url), "utf8");

test("game history guest avatars keep the historical photo-or-initial treatment", () => {
  const avatar = history.match(/function playerAvatar\(player\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(avatar);
  assert.match(avatar, /const label = nameOf\(player\).*?\n/);
  assert.match(avatar, /if \(player\?\.photo\)/);
  assert.match(avatar, /else avatar\.textContent = label/);
  assert.doesNotMatch(avatar, /GUEST_ICON|is-guest/);
});

test("chess replay guests keep the historical photo-or-initial treatment and guest tag", () => {
  const bar = replay.match(/function pbar\(color\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(bar);
  assert.match(bar, /const av = h\("div", \{ class: "cx-av", text: name\.trim\(\)\.charAt\(0\)/);
  assert.match(bar, /if \(p\?\.photo\)/);
  assert.match(bar, /if \(isGuest\(p\)\) nameRow\.appendChild/);
  assert.doesNotMatch(bar, /GUEST_ICON|is-guest/);
});
