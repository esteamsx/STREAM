import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const calls = readFileSync(new URL("../public/chat-calls.js", import.meta.url), "utf8");
const chats = readFileSync(new URL("../public/chats.js", import.meta.url), "utf8");

test("call overlay uses a light liquid-glass treatment instead of an opaque dark layer", () => {
  assert.match(calls, /\.cc-ov\{position:fixed;inset:0/);
  assert.match(calls, /rgba\(10,10,15,\.34\)/);
  assert.match(calls, /backdrop-filter:blur\(3px\)/);
  assert.match(calls, /\.cc-bar\{[^}]*backdrop-filter:blur\(20px\)/);
});

test("call name shows the existing verification badge and clears profile-ring overlap", () => {
  assert.match(calls, /p\.verified && window\.EsBadges/);
  assert.match(calls, /window\.EsBadges\.html\(p, 18\)/);
  assert.match(calls, /\.cc-av:has\(\.esbr\)\{margin-bottom:92px!important\}/);
  assert.match(calls, /\.cc-status\{margin-top:8px/);
  assert.match(calls, /\.cc-kind\{margin-top:8px/);
  assert.match(calls, /\.cc-name-text\{[^}]*overflow-wrap:anywhere/);
  assert.match(chats, /chat-calls\.js\?v=7/);
});
