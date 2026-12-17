import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const auth = fs.readFileSync(new URL("../services/auth.js", import.meta.url), "utf8");
const account = fs.readFileSync(new URL("../views/account.js", import.meta.url), "utf8");
const chats = fs.readFileSync(new URL("../public/chats.js", import.meta.url), "utf8");
const server = fs.readFileSync(new URL("../server.js", import.meta.url), "utf8");

test("admin support threads always use the canonical Firestore document ID", () => {
  assert.match(auth, /const threads = snap\.docs\.map\(\(d\) => \{\s*const data = d\.data\(\);\s*return \{ \.\.\.data, uid: d\.id \};\s*\}\);/);
});

test("admin customer-care loading surfaces a safe API error code instead of hiding it", () => {
  assert.match(server, /Could not load customer care chats \(\$\{code\}\)/);
  assert.match(account, /Could not load chats\.<br><small>' \+ esc\(err && err\.message/);
});

test("concurrent cold support-chat reads share an in-flight Firestore load", () => {
  assert.match(auth, /const supportMsgLoads = new Map\(\);/);
  assert.match(auth, /let pending = supportMsgLoads\.get\(uid\);/);
  assert.match(auth, /supportMsgLoads\.set\(uid, pending\);/);
  assert.match(auth, /if \(supportMsgLoads\.get\(uid\) === pending\) supportMsgLoads\.delete\(uid\);/);
});

test("privacy settings accordion expands beyond the generic card height", () => {
  assert.match(account, /#privacyCard\.open \.tfa-body\{max-height:1600px\}/);
});

test("customer-care polling pauses when its overlay is hidden and uses a lighter cadence", () => {
  assert.match(account, /overlay\.classList\.contains\('show'\).*loadSupportChatMessages\(false\)/);
  assert.match(account, /\}, 8000\);/);
});

test("Chats overlay uses a lighter veil and a clearer saturated glass surface", () => {
  assert.match(chats, /background:rgba\(10,10,15,\.34\);-webkit-backdrop-filter:blur\(3px\)/);
  assert.match(chats, /backdrop-filter:blur\(8px\) saturate\(1\.35\)/);
});

test("Chat profile and confirmation overlays use clearer translucent glass in both themes", () => {
  assert.match(chats, /\.ch-sheetbk\{[^}]*background:rgba\(10,10,16,\.32\)[^}]*blur\(3px\)/);
  assert.match(chats, /\.ch-sheet\{[^}]*rgba\(8,14,22,\.12\)[^}]*blur\(8px\) saturate\(1\.35\)/);
  assert.match(chats, /\.ch-info\{[^}]*background:rgba\(10,10,15,\.32\)[^}]*blur\(3px\)/);
  assert.match(chats, /rgba\(8,14,22,\.04\);-webkit-backdrop-filter:blur\(8px\) saturate\(1\.35\)/);
  assert.match(chats, /:root\[data-theme='light'\] \.ch-sheet\{background:rgba\(255,255,255,\.72\)/);
});

test("No One privacy dims tappable voice/video call buttons and shows named call feedback", () => {
  assert.match(chats, /\.ch-ic\.call-blocked\{[^}]*grayscale\(1\)/);
  assert.match(chats, /\.ch-iact\.call-blocked\{[^}]*grayscale\(1\)/);
  assert.match(chats, /function callBlocked\(c\).*reason === "no_one"/);
  assert.match(chats, /function callUnavailableMessage\(kind, peer\)/);
  assert.match(chats, /return name \+ " isn't accepting " \+ \(kind === "video" \? "video" : "voice"\) \+ " calls\."/);
  assert.match(chats, /if \(callBlocked\(c\)\) return showToast\(callUnavailableMessage\(kind, c\.peer\)\)/);
  assert.match(chats, /button\.setAttribute\("aria-disabled", blocked \? "true" : "false"\)/);
  assert.match(chats, /c\.callsBlockedByMessagePrivacy = d\.compose\.reason === "no_one"/);
});
