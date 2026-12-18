import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const calls = readFileSync(new URL("../public/chat-calls.js", import.meta.url), "utf8");
const chats = readFileSync(new URL("../public/chats.js", import.meta.url), "utf8");

test("call screen is hosted inside the existing chat modal instead of a second viewport overlay", () => {
  assert.match(calls, /\.cc-ov\.in-chat\{position:absolute;inset:0/);
  assert.match(chats, /showCallPage: showCallPage/);
  assert.match(chats, /el\.card\.appendChild\(node\); el\.callPage = node/);
  assert.match(calls, /\.cc-ov\.video\.live \.cc-remote\{display:block\}/);
  assert.match(calls, /\.cc-bar\{[^}]*backdrop-filter:blur\(20px\)/);
});

test("call name shows the existing verification badge and clears profile-ring overlap", () => {
  assert.match(calls, /p\.verified && window\.EsBadges/);
  assert.match(calls, /window\.EsBadges\.html\(p, 18\)/);
  assert.match(calls, /\.cc-av:has\(\.esbr\)\{margin-bottom:clamp\(54px,6vh,66px\)!important\}/);
  assert.match(calls, /\.cc-name-text\{[^}]*overflow-wrap:anywhere/);
  assert.match(chats, /chat-calls\.js\?v=6/);
});
