import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const auth = fs.readFileSync(new URL("../services/auth.js", import.meta.url), "utf8");
const account = fs.readFileSync(new URL("../views/account.js", import.meta.url), "utf8");
const chats = fs.readFileSync(new URL("../public/chats.js", import.meta.url), "utf8");

test("admin support threads fall back to the Firestore document ID when legacy data has no uid", () => {
  assert.match(auth, /const threads = snap\.docs\.map\(\(d\) => \{\s*const data = d\.data\(\);\s*return \{ \.\.\.data, uid: data\.uid \|\| d\.id \};\s*\}\);/);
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
  assert.match(chats, /background:rgba\(10,10,15,\.58\);-webkit-backdrop-filter:blur\(5px\)/);
  assert.match(chats, /backdrop-filter:blur\(14px\) saturate\(1\.5\)/);
});
