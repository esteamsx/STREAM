import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("Chess UI includes a compact leaderboard entry and a populated post-game analysis panel", async () => {
  const view = await read("../views/chess.js");
  const page = await read("../public/chess/chess-page.js");
  const css = await read("../public/chess/chess.css");
  assert.match(view, /id="cxLeaderboard"/);
  assert.match(view, /id="cxPostGame"/);
  assert.match(page, /Post-Game Analysis/);
  assert.match(page, /openChessLeaderboard/);
  assert.match(page, /class: "cx-leader-filters"/);
  assert.match(page, /cx-leader-table/);
  assert.match(page, /\["Wins", "wins"\], \["Losses", "losses"\], \["Draws", "draws"\], \["Change", "change"\]/);
  assert.match(page, /Number\(row\.draws \|\| 0\)\.toLocaleString\(\)/);
  assert.doesNotMatch(page, /cx-leader-choice/);
  assert.match(page, /Search leaderboard players/);
  assert.match(page, /Leaderboard pages/);
  assert.match(page, /row\.username \|\| ""\} \$\{row\.name \|\| ""\}/);
  assert.match(page, /slice\(start, start \+ pageSize\)/);
  assert.match(page, /move-by-move/i);
  assert.match(page, /Weekly · WAT/);
  assert.match(page, /Top \$\{value\}/);
  assert.match(page, /materialProtectionDraw \? "DRAW"/);
  assert.match(page, /summary", \{ text: "Learn More" \}/);
  assert.match(page, /Game ends in Draw\./);
  assert.equal((page.match(/The player who ran out of time had a material advantage of at least 3 points\./g) || []).length, 1);
  assert.match(css, /\.cx-analysis-summary/);
  assert.match(css, /\.cx-leader-table/);
  assert.match(css, /\.cx-leader-list\{[^}]*max-height:min\(300px,58vh\)/);
  assert.match(css, /\.cx-leader-table th\{[^}]*position:sticky/);
  assert.match(css, /\.cx-leader-entry/);
});

test("Chess feature endpoints require an authenticated player and analysis is scoped to a participant", async () => {
  const routes = await read("../routes/chess.js");
  assert.match(routes, /router\.get\("\/api\/chess\/leaderboard", requireAuth/);
  assert.match(routes, /router\.get\("\/api\/chess\/game\/:id\/analysis", requireAuth/);
  assert.match(routes, /getForPlayer\(req\.params\.id, req\.uid\)/);
  assert.match(routes, /retryForPlayer\(req\.params\.id, req\.uid\)/);
});
