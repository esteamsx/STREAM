import test from "node:test";
import assert from "node:assert/strict";
import { PAKIDEV_EXTRA_ENDPOINTS } from "../services/pakidev-extra-endpoints.js";
import { registerPakidevAdditionalRoutes } from "../routes/dev-api-pakidev.js";
import { requestPakidevExtra, validatePakidevUrlInputs, __setPakidevExtraUrlCheckForTests } from "../services/pakidev-extra-api.js";
import { renderDevelopersApi } from "../views/developers-api.js";

const originalFetch = globalThis.fetch;
const originalKey = process.env.PAKIDEV_API_KEY;
const originalBase = process.env.PAKIDEV_API_BASE_URL;

function restoreEnv() {
  globalThis.fetch = originalFetch;
  if (originalKey === undefined) delete process.env.PAKIDEV_API_KEY;
  else process.env.PAKIDEV_API_KEY = originalKey;
  if (originalBase === undefined) delete process.env.PAKIDEV_API_BASE_URL;
  else process.env.PAKIDEV_API_BASE_URL = originalBase;
  __setPakidevExtraUrlCheckForTests(null);
}

test("allowlist has unique keys and provider paths and excludes both requested APIs", () => {
  const keys = PAKIDEV_EXTRA_ENDPOINTS.map((spec) => spec.key);
  const paths = PAKIDEV_EXTRA_ENDPOINTS.map((spec) => spec.upstreamPath);
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(new Set(paths).size, paths.length);
  assert.ok(!keys.some((key) => /iptv|channelreact/i.test(key)));
  assert.ok(!paths.some((path) => /iptv|channelreact/i.test(path)));
  assert.ok(!keys.includes("mp3") && !keys.includes("mp4"));
});

test("rendered Developer API page hides provider branding and uses neutral endpoint paths", () => {
  const html = renderDevelopersApi({ devToolsBlock: "", paystackPublicKey: "", protectionCSS: "" });
  assert.doesNotMatch(html, /pakidev/i);
  assert.match(html, /\/api\/v1\/dev\/additional\//);
  assert.match(html, /Additional Developer APIs/);
});

test("client calls a fixed upstream path, sends its credential only as a header, and does not cache responses", async () => {
  process.env.PAKIDEV_API_KEY = "test-pakidev-secret";
  process.env.PAKIDEV_API_BASE_URL = "http://127.0.0.1:8765/v1";
  const calls = [];
  globalThis.fetch = async (input, init) => {
    calls.push({ url: new URL(String(input)), headers: init.headers });
    return new Response(JSON.stringify({ ok: true, data: { title: "One Piece" } }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  try {
    const first = await requestPakidevExtra("manga", { q: "One Piece", limit: 10 });
    const second = await requestPakidevExtra("manga", { q: "One Piece", limit: 10 });
    assert.deepEqual(first, { kind: "json", data: { title: "One Piece" } });
    assert.deepEqual(second, first);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].url.pathname, "/v1/manga");
    assert.equal(calls[0].url.searchParams.get("q"), "One Piece");
    assert.equal(calls[0].headers["x-api-key"], "test-pakidev-secret");
    assert.ok(!calls[0].url.href.includes("test-pakidev-secret"));
  } finally { restoreEnv(); }
});

test("client does not call upstream without a configured key and maps auth errors safely", async () => {
  delete process.env.PAKIDEV_API_KEY;
  let called = false;
  globalThis.fetch = async () => { called = true; return new Response("", { status: 200 }); };
  await assert.rejects(requestPakidevExtra("status"), (err) => err.status === 503);
  assert.equal(called, false);

  process.env.PAKIDEV_API_KEY = "hidden-test-secret";
  globalThis.fetch = async () => new Response("credential rejected", { status: 403 });
  try {
    await assert.rejects(requestPakidevExtra("status"), (err) => err.status === 503 && !err.message.includes("hidden-test-secret"));
  } finally { restoreEnv(); }
});

test("client returns only allowlisted binary MIME types and applies the media response cap", async () => {
  process.env.PAKIDEV_API_KEY = "test-key";
  const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0]);
  globalThis.fetch = async () => new Response(png, { status: 200, headers: { "content-type": "application/octet-stream" } });
  try {
    const result = await requestPakidevExtra("screenrecord", { url: "https://example.com" }, { responseMode: "media" });
    assert.equal(result.kind, "media");
    assert.equal(result.contentType, "image/png");
    assert.deepEqual(result.buffer, png);

    globalThis.fetch = async () => new Response("<html>not media</html>", { status: 200, headers: { "content-type": "text/html" } });
    await assert.rejects(requestPakidevExtra("screenrecord", {}, { responseMode: "media" }), (err) => err.status === 502);
  } finally { restoreEnv(); }
});

test("URL validation rejects unsafe destinations without exposing provider credentials", async () => {
  __setPakidevExtraUrlCheckForTests(async () => { throw new Error("private host detail"); });
  await assert.rejects(validatePakidevUrlInputs({ url: "http://127.0.0.1/admin" }, ["url"]), (err) => err.status === 400 && err.message === "That URL is not allowed.");
  __setPakidevExtraUrlCheckForTests(async () => {});
  await validatePakidevUrlInputs({ url: "https://example.com" }, ["url"]);
  __setPakidevExtraUrlCheckForTests(null);
});

function buildRouteHarness(overrides = {}) {
  const routes = new Map();
  const requireDevApiKey = function requireDevApiKey() {};
  const limiterDetails = [];
  class FakeLimiter {
    constructor(limit, windowMs, keyFn) { limiterDetails.push({ limit, windowMs, keyFn }); }
    middleware() { return function rateLimit() {}; }
  }
  registerPakidevAdditionalRoutes({ get: (path, ...fns) => routes.set(path, fns) }, {
    requireDevApiKey,
    SimpleRateLimiter: FakeLimiter,
    requestPakidevExtra: async (path, params, options) => ({ kind: "json", data: { path, params, options } }),
    validatePakidevUrlInputs: async (params, fields) => { overrides.urlCalls?.push({ params, fields }); },
    ...overrides,
  });
  const call = async (key, query = {}) => {
    const route = routes.get(`/api/v1/dev/additional/${key}`);
    assert.ok(route, `missing route ${key}`);
    const res = {
      statusCode: 200,
      headers: {},
      status(code) { this.statusCode = code; return this; },
      set(name, value) { this.headers[name.toLowerCase()] = value; return this; },
      json(body) { this.body = body; return this; },
      send(body) { this.body = body; return this; },
    };
    await route.at(-1)({ query, apiKeyId: "api-key-id", ip: "127.0.0.1" }, res);
    return { route, res };
  };
  return { routes, requireDevApiKey, limiterDetails, call };
}

test("every route is mounted behind site API-key auth and has its own rate limiter", async () => {
  const { routes, requireDevApiKey, limiterDetails } = buildRouteHarness();
  assert.equal(routes.size, PAKIDEV_EXTRA_ENDPOINTS.length);
  assert.equal(limiterDetails.length, PAKIDEV_EXTRA_ENDPOINTS.length);
  for (const spec of PAKIDEV_EXTRA_ENDPOINTS) {
    const handlers = routes.get(`/api/v1/dev/additional/${spec.key}`);
    assert.equal(handlers[0], requireDevApiKey, `${spec.key} must require the site's API key`);
    assert.equal(limiterDetails.find((item) => item.limit === spec.rateLimit)?.windowMs, 60 * 1000);
  }
});

test("routes forward only the allowlisted provider path and validate URL/sports/media inputs", async () => {
  const forwarded = [];
  const urlCalls = [];
  const harness = buildRouteHarness({
    requestPakidevExtra: async (path, params, options) => {
      forwarded.push({ path, params, options });
      return { kind: "json", data: { ok: true } };
    },
    validatePakidevUrlInputs: async (params, fields) => urlCalls.push({ params, fields }),
  });

  const mediaLink = "https://threads.net/@demo/post/1";
  const threads = await harness.call("threads", { url: mediaLink });
  assert.deepEqual(threads.res.body, { ok: true });
  assert.equal(forwarded[0].path, "threads");
  assert.equal(forwarded[0].params.url, mediaLink);
  assert.deepEqual(urlCalls[0].fields, ["url"]);

  const sports = await harness.call("sports", { params: JSON.stringify({ sport: "basketball", type: "fixtures", date: "2026-12-19" }) });
  assert.deepEqual(sports.res.body, { ok: true });
  assert.equal(forwarded[1].path, "sports");
  assert.equal(forwarded[1].params.sport, "basketball");

  const rejectedSport = await harness.call("sports", { sport: "football" });
  assert.equal(rejectedSport.res.statusCode, 400);
  const rejectedBgRemove = await harness.call("image", { params: JSON.stringify({ op: "bgremove", url: "https://example.com/image.png" }) });
  assert.equal(rejectedBgRemove.res.statusCode, 400);
  const rejectedDuration = await harness.call("screenrecord", { params: JSON.stringify({ url: "https://example.com", seconds: 6 }) });
  assert.equal(rejectedDuration.res.statusCode, 400);
  assert.equal(forwarded.length, 2);
});

test("media routes send only approved binary output with no-store headers", async () => {
  const payload = Buffer.from("GIF89a");
  const harness = buildRouteHarness({
    requestPakidevExtra: async () => ({ kind: "media", buffer: payload, contentType: "image/gif" }),
  });
  const { res } = await harness.call("screenrecord", { url: "https://example.com" });
  assert.equal(res.headers["content-type"], "image/gif");
  assert.equal(res.headers["cache-control"], "no-store");
  assert.equal(res.headers["x-content-type-options"], "nosniff");
  assert.deepEqual(res.body, payload);
});
