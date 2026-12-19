import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../public/movies/movies.js", import.meta.url), "utf8");
const styles = readFileSync(new URL("../public/movies/movies.css", import.meta.url), "utf8");

test("movie player debounces transient buffering feedback", () => {
  assert.match(source, /var bufferingTimer = null/);
  assert.match(source, /Buffering video…"; \}, 3000\)/);
  assert.match(source, /video\.addEventListener\(\"playing\", function \(\) \{ clearBufferingTimer\(\); retryButton\.disabled = false; retryButton\.hidden = true; status\.textContent = \"\"; \}\)/);
});

test("movie playback accepts valid media responses when a mobile range probe is not honored", () => {
  assert.match(source, /action === \"playback\" && media && \(response\.status === 200 \|\| response\.status === 206\)/);
  assert.match(source, /if \(response\.status === 206 && media && oneByteRange\)/);
});

test("movie playback and download starts require ALTCHA proof before server authorization", () => {
  assert.match(source, /askMovieAltcha\("Confirm you are not a robot"\)/);
  assert.match(source, /playback-access/);
  assert.match(source, /askMovieAltcha\("Verify before starting this download"\)/);
  assert.match(source, /body: JSON\.stringify\(body\)/);
  assert.match(source, /altcha: altchaProof/);
  assert.match(source, /askMovieAltcha\("Verify before retrying this download"\)/);
});

test("the first Download click verifies before probing or starting the job", () => {
  const start = source.indexOf('var downloadButton = el("button"');
  const end = source.indexOf("actions.appendChild(downloadButton);", start);
  const handler = source.slice(start, end);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  assert.ok(handler.indexOf("askMovieAltcha") < handler.indexOf("verifyDownloadReady"));
  assert.match(handler, /startSiteDownload\(url, filename, downloadButton, null, altcha\)/);
});

test("movie player exposes a reconnect action after extended buffering or a media error", () => {
  assert.match(source, /text: \"Reconnect stream\", hidden: true/);
  assert.match(source, /The stream has stopped delivering video\. Reconnect to try again\./);
  assert.match(source, /retryButton\.addEventListener\(\"click\", retryPlayback\)/);
});

test("recent searches show seven rows before scrolling", () => {
  assert.match(styles, /\.mv-history-list\{max-height:min\(238px,62vh\);overflow-y:auto/);
  assert.match(styles, /\.mv-history-row\{display:flex;align-items:center;gap:4px;height:34px/);
});

test("Premium-only qualities retain clickable Play and Download actions with lock icons", () => {
  assert.match(source, /var playText = locked \|\| source\.playUrl \? \"Play\" : \"Unavailable\"/);
  assert.match(source, /var downloadText = locked \|\| source\.downloadUrl \? \"Download\" : \"Unavailable\"/);
  assert.match(source, /onclick: locked \? accountForPremium : function/);
  assert.match(source, /mv-source-lock.*aria-hidden.*svg\(ICON\.lock, 13\)/s);
  assert.match(source, /function accountForPremium\(\) \{ window\.location\.href = \"\/account#verify\"; \}/);
  assert.match(styles, /\.mv-source-action\.is-locked\{[^}]*opacity:\.72;cursor:pointer\}/);
});
