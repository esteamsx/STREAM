import test from "node:test";
import assert from "node:assert/strict";

const realFetch = globalThis.fetch;
const answer = (body) => async () => ({ json: async () => body });

async function load(tag, env) {
  for (const k of ["PROXYCHECK_API_KEY", "VPN_BLOCK_DISABLED", "VPN_KEYLESS_DISABLED"]) delete process.env[k];
  Object.assign(process.env, env);
  return import("../services/vpn-guard.js?" + tag);
}
const run = (guard, ip, accept = "text/html", expressIp = ip) => new Promise((resolve) => {
  const res = { statusCode: 200, locals: {}, status(c) { this.statusCode = c; return this; }, set() { return this; }, type() { return this; }, send(b) { resolve({ status: this.statusCode, body: b }); }, json(b) { resolve({ status: this.statusCode, body: b }); } };
  guard.vpnGuard({ path: accept === "text/html" ? "/movies" : "/api/x", headers: { accept, "x-forwarded-for": ip }, ip: expressIp, socket: { remoteAddress: ip } }, res, () => resolve({ status: 200, passed: true }));
});

test("a VPN address is blocked, cached, and a normal address passes", async () => {
  const g = await load("a", { PROXYCHECK_API_KEY: "k" });
  let calls = 0;
  let requestUrl;
  globalThis.fetch = async (url) => { calls += 1; requestUrl = String(url); return { ok: true, status: 200, json: async () => ({ status: "ok", "8.8.4.4": { proxy: "yes", type: "VPN", provider: "Some Hosting" }, "1.1.1.9": { proxy: "no", type: "Residential" } }) }; };
  try {
    assert.equal(await g.isVpnIp("8.8.4.4"), true);
    assert.equal(await g.isVpnIp("8.8.4.4"), true);
    assert.equal(calls, 1);
    const parsedUrl = new URL(requestUrl);
    assert.equal(parsedUrl.pathname, "/v2/8.8.4.4");
    assert.equal(parsedUrl.searchParams.get("vpn"), "1");
    assert.equal(parsedUrl.searchParams.get("asn"), "1");
    assert.equal(parsedUrl.searchParams.get("key"), "k");
    assert.equal(await g.isVpnIp("1.1.1.9"), false);
    const page = await run(g, "8.8.4.4");
    assert.equal(page.status, 403);
    assert.match(page.body, /VPN Detected/);
    const api = await run(g, "8.8.4.4", "application/json");
    assert.equal(api.status, 403);
    assert.equal(api.body.code, "vpn/detected");
    assert.equal((await run(g, "1.1.1.9")).passed, true);
    assert.equal((await run(g, "8.8.4.4", "text/html", "1.1.1.9")).passed, true, "middleware must check trusted req.ip rather than the forged XFF value");
  } finally { globalThis.fetch = realFetch; }
});

test("an IPv6 answer spelled differently by the service is still read", async () => {
  const g = await load("b", { PROXYCHECK_API_KEY: "k" });
  globalThis.fetch = answer({ status: "ok", "2001:db8:0:0:0:0:0:1": { proxy: "yes", type: "VPN" } });
  try { assert.equal(await g.isVpnIp("2001:db8::1"), true); } finally { globalThis.fetch = realFetch; }
});

test("mobile carrier addresses and non-VPN proxy types are not blocked, SOCKS/Tor are", async () => {
  const g = await load("c", { PROXYCHECK_API_KEY: "k" });
  globalThis.fetch = answer({ status: "ok", "9.9.9.1": { proxy: "yes", type: "VPN", provider: "MTN Nigeria" }, "9.9.9.2": { proxy: "yes", type: "SOCKS5" }, "9.9.9.3": { proxy: "yes", type: "Compromised Server" } });
  try {
    assert.equal(await g.isVpnIp("9.9.9.1"), false);
    assert.equal(await g.isVpnIp("9.9.9.2"), true);
    assert.equal(await g.isVpnIp("9.9.9.3"), false);
  } finally { globalThis.fetch = realFetch; }
});

test("a failed lookup lets the visitor in and is reported in the status", async () => {
  const g = await load("d", { PROXYCHECK_API_KEY: "k" });
  globalThis.fetch = answer({ status: "denied", message: "daily limit reached" });
  try {
    assert.equal(await g.isVpnIp("7.7.7.7"), false);
    const st = g.vpnGuardStatus();
    assert.equal(st.mode, "api-key");
    assert.match(st.lastError, /denied/);
    assert.ok(!JSON.stringify(st).includes('"k"'));
  } finally { globalThis.fetch = realFetch; }
});

test("provider HTTP failures, timeouts, and malformed v2 replies fail open and are reported", async () => {
  const g = await load("failure-cases", { PROXYCHECK_API_KEY: "secret-api-key+123" });
  try {
    globalThis.fetch = async () => ({ ok: false, status: 401, json: async () => ({ status: "denied" }) });
    assert.equal(await g.isVpnIp("7.7.7.10"), false);
    assert.match(g.vpnGuardStatus().lastError, /HTTP 401/);

    globalThis.fetch = async () => { throw Object.assign(new Error("request timed out"), { name: "AbortError" }); };
    assert.equal(await g.isVpnIp("7.7.7.11"), false);
    assert.match(g.vpnGuardStatus().lastError, /AbortError/);

    globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ status: "denied", message: "bad key=secret-api-key%2b123" }) });
    assert.equal(await g.isVpnIp("7.7.7.12"), false);
    let state = g.vpnGuardStatus();
    assert.match(state.lastError, /status denied/);
    assert.ok(!JSON.stringify(state).includes("secret-api-key"));

    globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ status: "ok", "7.7.7.13": { proxy: "maybe", type: "VPN" } }) });
    assert.equal(await g.isVpnIp("7.7.7.13"), false);
    state = g.vpnGuardStatus();
    assert.match(state.lastError, /invalid v2 response entry/);
    assert.equal(state.failures, 4);
  } finally { globalThis.fetch = realFetch; }
});

test("without an API key the guard still works in limited keyless mode, and can be switched off", async () => {
  let g = await load("e", {});
  let seen = "";
  globalThis.fetch = async (url) => { seen = String(url); return { json: async () => ({ status: "ok", "6.6.6.6": { proxy: "yes", type: "VPN" } }) }; };
  try {
    assert.equal(await g.isVpnIp("6.6.6.6"), true);
    assert.ok(!seen.includes("key="));
    assert.equal(g.vpnGuardStatus().mode, "keyless-limited");
    g = await load("f", { VPN_BLOCK_DISABLED: "1" });
    assert.equal(await g.isVpnIp("6.6.6.7"), false);
    assert.equal(g.vpnGuardStatus().enabled, false);
  } finally { globalThis.fetch = realFetch; for (const k of ["PROXYCHECK_API_KEY", "VPN_BLOCK_DISABLED"]) delete process.env[k]; }
});
