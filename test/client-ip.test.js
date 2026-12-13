import test from "node:test";
import assert from "node:assert/strict";
import { clientIp } from "../services/client-ip.js";

test("Heroku's trusted Express IP takes precedence over a forged left-most X-Forwarded-For value", () => {
  const req = {
    headers: { "x-forwarded-for": "185.59.221.75, 103.136.204.36" },
    ip: "103.136.204.36",
    socket: { remoteAddress: "10.0.0.12" },
  };
  assert.equal(clientIp(req), "103.136.204.36");
});

test("Cloudflare's client IP header remains preferred when present", () => {
  const req = {
    headers: { "cf-connecting-ip": "198.51.100.42", "x-forwarded-for": "192.0.2.10, 203.0.113.20" },
    ip: "203.0.113.20",
    socket: { remoteAddress: "10.0.0.12" },
  };
  assert.equal(clientIp(req), "198.51.100.42");
});

test("client IP falls back to the direct socket address only when Express has no IP", () => {
  assert.equal(clientIp({ headers: { "x-forwarded-for": "185.59.221.75" }, socket: { remoteAddress: "::ffff:198.51.100.7" } }), "198.51.100.7");
});
