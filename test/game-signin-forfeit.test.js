import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), "utf8");

const games = [
  ["Chess", "chess", "../public/chess/chess-page.js"],
  ["Ludo", "ludo", "../public/ludo/ludo-page.js"],
  ["Snakes and Ladders", "snakes", "../public/snakes/snakes-page.js"],
  ["Tic-Tac-Toe", "tictactoe", "../public/tictactoe/ttt-page.js"],
  ["Whot", "whot", "../public/whot/whot-page.js"],
];

for (const [name, slug, file] of games) {
  test(`${name} Google invite opens the chooser and returns to the account-join invite`, () => {
    const source = read(file);
    const link = `href: "/login?next=" + encodeURIComponent("/${slug}/guest/" + encodeURIComponent(GUEST_TOKEN) + "?account=1") + "&game=1"`;
    assert.ok(source.includes(link), "invite link opts into automatic Google account selection");
  });

  test(`${name} online back confirmation says Forfeit and preserves the existing choices`, () => {
    const source = read(file);
    assert.match(source, /online \? "Forfeit" : "Leave game", "Keep playing", true\)/);
    assert.doesNotMatch(source, /Forfeit and leave/);
    assert.match(source, /\/resign/);
  });
}

test("game invite login automatically opens Google Identity Services and preserves its fallback button", () => {
  const login = read("../views/login.js");
  assert.match(login, /new URLSearchParams\(window\.location\.search\)\.get\('game'\) === '1'[\s\S]*?window\.google\.accounts\.id\.prompt\(\)/);
  assert.match(login, /window\.google\.accounts\.id\.renderButton/);
  assert.match(login, /await establishSession\(idToken, true\)/);
  assert.match(login, /function postSignInTarget\(\)/);
});
