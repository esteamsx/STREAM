import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { readFileSync } from "node:fs";

/* These tests run against a local mock of the PakiDev contract ({ ok, data }, x-api-key header).
 * They prove our integration logic. They do NOT prove the real PakiDev service works:
 * run `node scripts/pakidev-live-check.mjs` with a real key for that. */

const SECRET_PREFIX = ["sk", "live"].join("_");
const FAKE_KEY = `${SECRET_PREFIX}_pakidev_fixture`;
let server;
let handlers = {};
let calls = [];
const realFetch = globalThis.fetch;
let externalHandler = () => new Response("not stubbed", { status: 599 });

before(async () => {
  server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    const name = url.pathname.replace(/^\/v1\//, "");
    const query = Object.fromEntries(url.searchParams);
    calls.push({ name, query, apiKey: req.headers["x-api-key"] || null, url: req.url });
    const handler = handlers[name];
    const out = handler ? handler(query) : { code: 404, body: { ok: false, error: `no endpoint ${name}` } };
    res.writeHead(out.code || 200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(out.body));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  process.env.PAKIDEV_API_BASE_URL = `http://127.0.0.1:${server.address().port}/v1`;
  globalThis.fetch = (input, init) => {
    const target = typeof input === "string" ? input : input.url || String(input);
    if (target.startsWith(process.env.PAKIDEV_API_BASE_URL)) return realFetch(input, init);
    return Promise.resolve(externalHandler(target, init));
  };
});

after(async () => {
  globalThis.fetch = realFetch;
  delete process.env.PAKIDEV_API_BASE_URL;
  delete process.env.PAKIDEV_API_KEY;
  await new Promise((resolve) => server.close(resolve));
});

beforeEach(async () => {
  handlers = {};
  calls = [];
  process.env.PAKIDEV_API_KEY = FAKE_KEY;
  delete process.env.PAKIDEV_YT_PATHS;
  const pk = await import("../services/pakidev-api.js");
  pk.__resetPakidevStateForTests();
  pk.__setUrlCheckForTests(async (url) => {
    if (/^https?:\/\/(127\.|10\.|192\.168\.|localhost|169\.254\.)/.test(url)) throw new Error("private");
    return new URL(url);
  });
  externalHandler = (url) => {
    if (url.startsWith("https://dl.test/")) {
      return new Response("xx", { status: 206, headers: { "content-type": url.includes("audio") ? "audio/mpeg" : "video/mp4" } });
    }
    return new Response("not stubbed", { status: 599 });
  };
});

const ok = (data) => ({ body: { ok: true, data } });
const down = () => ({ code: 500, body: { ok: false, error: `secret upstream detail ${SECRET_PREFIX}_abc123` } });
const YT = "https://youtu.be/dQw4w9WgXcQ";
const noDirect = async () => { throw new Error("direct fallback must not run"); };

test("key goes only in the x-api-key header, never in the URL", async () => {
  const yt = await import("../services/youtube-downloader.js");
  yt.__setDirectFallbackForTests(noDirect);
  handlers["youtube"] = () => ok({ title: "Song", download: "https://dl.test/audio/a.mp3" });
  await yt.fetchYoutubeMp3(YT);
  assert.equal(calls[0].apiKey, FAKE_KEY);
  assert.ok(!calls[0].url.includes(SECRET_PREFIX));
  assert.ok(!calls[0].url.includes("key="));
});

test("MP3: first attempt fails, the next attempt succeeds, contract is unchanged", async () => {
  const yt = await import("../services/youtube-downloader.js");
  yt.__setDirectFallbackForTests(noDirect);
  handlers["youtube"] = (q) => q.format === "mp3" ? down() : ok({
    title: "Great Song", thumbnail: "https://img.test/t.jpg", duration: "03:30", audio: "https://dl.test/audio/abc?t=1",
  });
  const out = await yt.fetchYoutubeMp3(YT);
  assert.equal(calls[0].query.format, "mp3");
  assert.equal(calls[0].query.url, "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  assert.equal(out.title, "Great Song");
  assert.equal(out.duration, 210);
  assert.equal(out.audioUrl, "https://dl.test/audio/abc?t=1");
  assert.equal(out.directAudioUrl, null);
  assert.deepEqual(Object.keys(out).sort(), ["audioUrl", "directAudioUrl", "duration", "thumbnail", "title"]);
});

test("MP4: picks the requested quality and muxes a silent video with separate audio", async () => {
  const yt = await import("../services/youtube-downloader.js");
  yt.__setDirectFallbackForTests(noDirect);
  handlers["youtube"] = () => ok({ title: "Clip", medias: [
    { type: "video", ext: "mp4", quality: "360p", url: "https://dl.test/video/360.mp4", hasAudio: true },
    { type: "video", ext: "mp4", quality: "720p", url: "https://dl.test/video/720.mp4", hasAudio: false },
    { type: "audio", ext: "m4a", quality: "130kbps", url: "https://dl.test/audio/130.m4a" },
  ] });
  const out = await yt.fetchYoutubeMp4(YT, "720");
  assert.equal(out.videoUrl, "https://dl.test/video/720.mp4");
  assert.equal(out.forceMux, true);
  assert.equal(out.fallbackVideoUrl, "https://dl.test/video/720.mp4");
  assert.equal(out.fallbackAudioUrl, "https://dl.test/audio/130.m4a");

  const low = await yt.fetchYoutubeMp4(YT, "360");
  assert.equal(low.videoUrl, "https://dl.test/video/360.mp4");
  assert.equal(low.forceMux, false);
  assert.equal(low.quality, "360");
});

test("provider auth failure: caller sees a generic message, key never leaks, direct fallback is used", async () => {
  const yt = await import("../services/youtube-downloader.js");
  let used = 0;
  yt.__setDirectFallbackForTests(async () => { used += 1; return { title: "Direct", thumbnail: null, duration: 5, download: "https://dl.test/direct.mp4" }; });
  handlers["youtube"] = () => ({ code: 401, body: { ok: false, error: `bad key ${FAKE_KEY}` } });
  const out = await yt.fetchYoutubeMp4(YT);
  assert.equal(used, 1);
  assert.equal(out.videoUrl, "https://dl.test/direct.mp4");

  yt.__setDirectFallbackForTests(async () => { throw new Error("blocked"); });
  await assert.rejects(yt.fetchYoutubeMp3(YT), (e) => {
    assert.equal(e.status, 503);
    assert.ok(!e.message.includes(SECRET_PREFIX));
    assert.ok(!e.message.includes("bad key"));
    return true;
  });
});

test("missing PAKIDEV_API_KEY fails cleanly without calling the provider", async () => {
  const yt = await import("../services/youtube-downloader.js");
  delete process.env.PAKIDEV_API_KEY;
  yt.__setDirectFallbackForTests(async () => { throw new Error("blocked"); });
  await assert.rejects(yt.fetchYoutubeMp3(YT), (e) => e.status === 503 && /not configured/.test(e.message));
  assert.equal(calls.length, 0);
});

test("provider 429 and 404 map to safe statuses and messages", async () => {
  const yt = await import("../services/youtube-downloader.js");
  yt.__setDirectFallbackForTests(async () => { throw new Error("blocked"); });
  handlers["youtube"] = () => ({ code: 429, body: { ok: false, error: "slow down" } });
  await assert.rejects(yt.fetchYoutubeMp3(YT), (e) => e.status === 503 && /busy/.test(e.message));

  const pk = await import("../services/pakidev-api.js");
  pk.__resetPakidevStateForTests();
  handlers["youtube"] = () => ({ code: 404, body: { ok: false, error: "zzz-provider-detail" } });
  await assert.rejects(yt.fetchYoutubeMp4(YT), (e) => e.status === 404 && !/zzz-provider-detail/.test(e.message));
});

test("unexpected provider payloads are rejected, not trusted", async () => {
  const yt = await import("../services/youtube-downloader.js");
  yt.__setDirectFallbackForTests(async () => { throw new Error("blocked"); });
  handlers["youtube"] = () => ok({ title: "No links here" });
  await assert.rejects(yt.fetchYoutubeMp3(YT), (e) => e.status === 502);
  handlers["youtube"] = () => ({ body: "not json at all" });
  const pk = await import("../services/pakidev-api.js");
  pk.__resetPakidevStateForTests();
  await assert.rejects(yt.fetchYoutubeMp4(YT), (e) => e.status === 502);
});

test("links pointing at private addresses are never returned", async () => {
  const yt = await import("../services/youtube-downloader.js");
  yt.__setDirectFallbackForTests(async () => { throw new Error("blocked"); });
  handlers["youtube"] = () => ok({ title: "Evil", download: "http://169.254.169.254/latest/meta-data/audio.mp3" });
  await assert.rejects(yt.fetchYoutubeMp3(YT), (e) => e.status === 502);
});

test("dead links (probe fails) are skipped", async () => {
  const yt = await import("../services/youtube-downloader.js");
  yt.__setDirectFallbackForTests(async () => { throw new Error("blocked"); });
  handlers["youtube"] = () => ok({ audio: "https://dl.test/audio/dead.mp3" });
  externalHandler = () => new Response("nope", { status: 404 });
  await assert.rejects(yt.fetchYoutubeMp3(YT));
});

test("identical requests are served from cache and concurrent ones are de-duplicated", async () => {
  const pk = await import("../services/pakidev-api.js");
  handlers["thing"] = () => ok({ n: 1 });
  const [a, b] = await Promise.all([pk.pakidevRequest("thing", { q: "x" }), pk.pakidevRequest("thing", { q: "x" })]);
  await pk.pakidevRequest("thing", { q: "x" });
  assert.deepEqual(a, b);
  assert.equal(calls.length, 1);
  await pk.pakidevRequest("thing", { q: "y" });
  assert.equal(calls.length, 2);
});

test("circuit breaker opens after repeated provider failures and stops hammering it", async () => {
  const pk = await import("../services/pakidev-api.js");
  handlers["thing"] = down;
  for (let i = 0; i < 5; i += 1) await assert.rejects(pk.pakidevRequest("thing", { i }, { cacheMs: 0 }));
  const before = calls.length;
  await assert.rejects(pk.pakidevRequest("thing", { i: 99 }, { cacheMs: 0 }), (e) => e.status === 503);
  assert.equal(calls.length, before);
});

test("invalid links are rejected with 400 before any provider call", async () => {
  const yt = await import("../services/youtube-downloader.js");
  await assert.rejects(yt.fetchYoutubeMp3("not a url"), (e) => e.status === 400);
  await assert.rejects(yt.fetchYoutubeMp4("https://example.com/video"), (e) => e.status === 400);
  assert.equal(calls.length, 0);
  assert.equal(yt.normalizeVideoQuality("1000"), "1080");
  assert.equal(yt.normalizeVideoQuality("abc"), "720");
});

test("PAKIDEV_YT_PATHS adds alternative endpoints in order", async () => {
  const yt = await import("../services/youtube-downloader.js");
  yt.__setDirectFallbackForTests(noDirect);
  process.env.PAKIDEV_YT_PATHS = "youtube,ytmp3";
  handlers["youtube"] = down;
  handlers["ytmp3"] = () => ok({ title: "Alt", download: "https://dl.test/audio/alt.mp3" });
  const out = await yt.fetchYoutubeMp3(YT);
  assert.equal(out.audioUrl, "https://dl.test/audio/alt.mp3");
  assert.ok(calls.some((c) => c.name === "ytmp3"));
});

test("Emmy Henz and OmegaTech are gone from the MP3/MP4 path", () => {
  for (const file of ["../services/youtube-downloader.js", "../services/song.js"]) {
    const src = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(src, /emmy|omega/i, file);
  }
  assert.throws(() => readFileSync(new URL("../services/omegatech-api.js", import.meta.url)));
});

test("the provider key never appears in source files", () => {
  for (const file of ["../services/pakidev-api.js", "../services/youtube-downloader.js", "../scripts/pakidev-live-check.mjs"]) {
    assert.doesNotMatch(readFileSync(new URL(file, import.meta.url), "utf8"), /sk_live_[0-9a-f]{20,}/);
  }
});
