import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const js = fs.readFileSync(new URL("../public/movies/movies.js", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../public/movies/movies.css", import.meta.url), "utf8");

test("Moviebox recent searches are persisted per Firebase account and capped at twenty", () => {
  assert.match(js, /firebase:authUser:/);
  assert.match(js, /moviebox-search-history:v1:/);
  assert.match(js, /localStorage\.getItem\(searchHistoryKey\(\)/);
  assert.match(js, /localStorage\.setItem\(searchHistoryKey\(\)/);
  assert.doesNotMatch(js, /var historyKey = searchHistoryKey\(\)/);
  assert.match(js, /items\.slice\(0, 20\)/);
  assert.match(js, /previous\.slice\(0, 20\)/);
});

test("submitted searches and autocomplete selections both save the typed query", () => {
  assert.match(js, /function rememberSearch\(query\)/);
  assert.match(js, /if \(!q\) return;\s*rememberSearch\(q\);\s*closeSuggest\(\);/);
  assert.match(js, /onclick: function \(\) \{\s*rememberSearch\(q\);\s*closeSuggest\(\);/);
});

test("search dropdown renders selectable, individually removable recent items", () => {
  assert.match(js, /Recent searches/);
  assert.match(js, /Remove recent search /);
  assert.match(js, /next\.splice\(index, 1\)/);
  assert.match(js, /els\.input\.value = query; runSearch\(\)/);
  assert.match(css, /\.mv-history-list\{max-height:[^}]*overflow-y:auto/);
});

test("opening search shows history, and a second icon click searches while suggestions are open", () => {
  assert.match(js, /if \(!els\.input\.value\.trim\(\)\) renderSearchHistory\(\)/);
  assert.match(js, /els\.suggest\.classList\.contains\("open"\) && els\.input\.value\.trim\(\).*?runSearch\(\); return;/s);
});
