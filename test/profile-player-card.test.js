import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const server = read("../server.js");
const profilePage = read("../views/profile.js");

test("target player-card stats remain authenticated and return per-game totals", () => {
  const route = server.match(/app\.get\("\/api\/profile\/game-stats\/:uid"[\s\S]*?\n\}\);/)?.[0];
  assert.ok(route, "target stats endpoint exists");
  assert.match(route, /requireAuth, profileGameStatsLimiter/);
  assert.match(route, /getUserProfile\(targetUid\)/);
  assert.match(route, /playerStats\.getOverallStats\(targetUid\)/);
  assert.match(route, /Cache-Control", "no-store"/);
});

test("authenticated public profile avatars open the target player's rating breakdown", () => {
  assert.match(profilePage, /user\.isViewerLoggedIn && user\.uid/);
  assert.match(profilePage, /pf-avatar-stats-hitarea/);
  assert.match(profilePage, /\/api\/profile\/game-stats\/['"] \+ encodeURIComponent\(user\.uid\)/);
  assert.match(profilePage, /EsStatus\.ring\(document\.getElementById\('pfAvatar'\), user\.uid, statsHitArea/);
});

test("all five game pages attach player cards to account avatars beyond active boards", () => {
  const pages = [
    "../public/chess/chess-page.js",
    "../public/whot/whot-page.js",
    "../public/snakes/snakes-page.js",
    "../public/tictactoe/ttt-page.js",
    "../public/ludo/ludo-page.js",
  ];
  for (const path of pages) {
    const source = read(path);
    const avatar = source.match(/function avatar\(p, status\) \{[\s\S]*?\n\}/)?.[0];
    assert.ok(avatar, `${path} has an avatar helper`);
    assert.match(avatar, /attachPlayerCard\(box, p,/);
    assert.match(source, /\/api\/profile\/game-stats\//);
  }
});
