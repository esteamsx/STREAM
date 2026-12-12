import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const ring = read("../public/profile-badge-ring.js");
const accountPage = read("../views/account.js");
const profilePage = read("../views/profile.js");
const siteUi = read("../public/site-ui.js");
const liveTvPage = read("../views/live-tv.js");

test("rating badges use irregular responsive offsets instead of a circular arc", () => {
  assert.match(ring, /const SCATTER_SLOTS = \[/);
  assert.match(ring, /const TIGHT_SLOTS = \[/);
  assert.match(ring, /left:var\(--x\);top:var\(--y\);width:var\(--s\)/);
  assert.doesNotMatch(ring, /Math\.sin|Math\.cos|const SLOTS =|const TIGHT_SLOTS = SLOTS/);
  assert.match(ring, /\{ x: -115, y: 10/);
  assert.match(ring, /\{ x: 197, y: 42/);
  assert.match(ring, /esbrFloat/);
});

test("floating badges are accessible buttons and call the supplied ratings action", () => {
  assert.match(ring, /button\.type = "button"/);
  assert.match(ring, /setAttribute\("aria-label", "View /);
  assert.match(ring, /pointer-events:auto/);
  assert.match(ring, /state\.onBadgeTap\(event/);
  assert.match(ring, /event\.stopPropagation\(\)/);
});

test("account owner sees interactive badges and opens the same ratings card from avatar or badge", () => {
  assert.match(accountPage, /attachBadgeRing\(avatar, \{[\s\S]*?tight: true,[\s\S]*?onBadgeTap: \(\) => openAccountRatingsCard\(\)/);
  assert.match(accountPage, /className = 'acc-avatar-stats-hitarea'/);
  assert.match(accountPage, /openPlayerCard\([\s\S]*?url: '\/api\/profile\/game-stats',[\s\S]*?editUrl: '\/account'/);
});

test("public profile and Find Friends preview badges open the player ratings overlay", () => {
  assert.match(profilePage, /onBadgeTap: \(\) => openPlayerRatingsCard\(user\)/);
  assert.match(profilePage, /mpvBadgeRing\(user\)/);
  assert.match(profilePage, /className = 'mpv-avatar-stats-hitarea'/);
  assert.match(profilePage, /openPlayerRatingsCard\(user\)/);
  assert.match(profilePage, /openPlayerRatingsCard\(profile, \{ selfEndpoint: true \}\)/);
  assert.match(profilePage, /className = 'pf-avatar-stats-hitarea'/);
});

test("shared and Live TV Find Friends previews attach tappable badges and rating-card avatar controls", () => {
  assert.match(siteUi, /onBadgeTap: function\(\)\{ esOpenPreviewRatings\(user\); \}/);
  assert.match(siteUi, /className = 'mpv-avatar-stats-hitarea'/);
  assert.match(siteUi, /esOpenPreviewRatings\(u\)/);
  assert.match(liveTvPage, /onBadgeTap: function\(\)\{ tvOpenPreviewRatings\(user\); \}/);
  assert.match(liveTvPage, /className = 'mpv-avatar-stats-hitarea'/);
  assert.match(liveTvPage, /tvOpenPreviewRatings\(u\)/);
});
