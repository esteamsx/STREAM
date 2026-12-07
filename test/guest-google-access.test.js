import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), "utf8");

const games = [
  ["Chess", "chess", "../public/chess/chess-page.js", "../routes/chess.js"],
  ["Ludo", "ludo", "../public/ludo/ludo-page.js", "../routes/ludo.js"],
  ["Snakes and Ladders", "snakes", "../public/snakes/snakes-page.js", "../routes/snakes.js"],
  ["Tic-Tac-Toe", "tictactoe", "../public/tictactoe/ttt-page.js", "../routes/tictactoe.js"],
  ["Whot", "whot", "../public/whot/whot-page.js", "../routes/whot.js"],
];

for (const [name, slug, clientPath, routePath] of games) {
  test(`${name}: creator setting reaches the invite and anonymous join is guarded server-side`, () => {
    const client = read(clientPath);
    const route = read(routePath);
    assert.match(client, /Require Google sign-in/);
    assert.match(client, /id: "cxRequireGoogle"/);
    assert.match(client, /info\.requireGoogle/);
    assert.match(client, /!info\.requireGoogle[\s\S]{0,260}cxPlayAsGuest/);
    assert.match(client, /id: "cxContinueGoogle"[\s\S]*Continue with Google/);
    assert.match(route, /requireGoogle: l\.requireGoogle === true/);
    assert.match(route, /requireGoogle === true/);
    assert.match(route, /google_sign_in_required/);
    const guestJoin = route.match(new RegExp(`router\\.post\\("/api/${slug}/guest/join/:token"[\\s\\S]*?(?=\\n  router\\.|$)`));
    assert.ok(guestJoin, "guest-only join endpoint is registered");
    assert.match(guestJoin[0], /requireGoogle === true/);
  });
}
