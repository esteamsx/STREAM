import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const middleware = read("../middleware/security-middleware.js");
const server = read("../server.js");
const login = read("../views/login.js");
const vpnGuard = read("../services/vpn-guard.js");
const herokuManifest = JSON.parse(read("../app.json"));

test("private-mode guard is injected and has no environment-variable bypass", () => {
  assert.match(middleware, /const PRIVATE_GUARD_TAG = .*\/incognito-guard\.js/);
  assert.match(middleware, /body = body\.replace\("<\/head>", PRIVATE_GUARD_TAG \+ "<\/head>"\)/);
  assert.doesNotMatch(middleware, /ALLOW_PRIVATE_BROWSING|ALLOW_PRIVATE_LOGIN/);
  assert.match(server, /if \(req\.body && req\.body\.privateMode === true\)/);
  assert.doesNotMatch(server, /ALLOW_PRIVATE_BROWSING|ALLOW_PRIVATE_LOGIN/);
});

test("login and signup wait for the private-mode detector before creating a session", () => {
  assert.match(login, /async function refreshPrivateModeStatus\(\)/);
  assert.match(login, /const detected = await window\.EsPrivate\.gate\(\)/);
  assert.match(login, /const privateMode = await refreshPrivateModeStatus\(\)/);
  assert.match(login, /postJSON\('\/api\/session', \{ idToken, remember: true, privateMode \}\)/);
});

test("VPN blocking does not auto-pause after VPN-heavy traffic and requires its provider key in Heroku setup", () => {
  assert.match(vpnGuard, /const API_KEY = process\.env\.PROXYCHECK_API_KEY \|\| ""/);
  assert.doesNotMatch(vpnGuard, /VPN_BLOCK_DISABLED|VPN_ALLOWED_IPS|VPN_BLOCK_TYPES|pausedUntil|Blocking paused for 30 minutes/);
  assert.equal(herokuManifest.env.PROXYCHECK_API_KEY.required, true);
});
