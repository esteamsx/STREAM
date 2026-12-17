import test from "node:test";
import assert from "node:assert/strict";
import { DdosBurstGuard } from "../middleware/ddos-burst-guard.js";

function run(middleware, { ip = "203.0.113.1", path = "/api/example", method = "GET" } = {}) {
  const result = { next: false, code: 200, headers: {}, body: null };
  const req = { ip, path, method, socket: { remoteAddress: ip } };
  const res = {
    setHeader(name, value) { result.headers[name] = value; return this; },
    status(code) { result.code = code; return this; },
    json(body) { result.body = body; return this; },
  };
  middleware(req, res, () => { result.next = true; });
  return result;
}

test("burst guard temporarily blocks a client after its configured burst threshold", () => {
  const guard = new DdosBurstGuard(2, 10000, 60000, 20);
  const middleware = guard.middleware();
  assert.equal(run(middleware).next, true);
  assert.equal(run(middleware).next, true);
  const blocked = run(middleware);
  assert.equal(blocked.code, 429);
  assert.equal(blocked.headers["Retry-After"], "60");
  assert.equal(run(middleware).code, 429);
});

test("burst counts are per client and do not prevent another IP from proceeding", () => {
  const middleware = new DdosBurstGuard(1, 10000, 60000, 20).middleware();
  assert.equal(run(middleware, { ip: "203.0.113.1" }).next, true);
  assert.equal(run(middleware, { ip: "203.0.113.1" }).code, 429);
  assert.equal(run(middleware, { ip: "203.0.113.2" }).next, true);
});

test("static assets and HLS segments bypass the application burst guard", () => {
  const middleware = new DdosBurstGuard(1, 10000, 60000, 20).middleware();
  for (const path of ["/app.js", "/images/logo.png", "/api/v1/hls/segment/123"]) {
    assert.equal(run(middleware, { ip: "203.0.113.1", path }).next, true, path);
  }
});

test("tracked-client state stays within its configured memory bound", () => {
  const guard = new DdosBurstGuard(100, 10000, 60000, 2);
  const middleware = guard.middleware();
  for (const ip of ["203.0.113.1", "203.0.113.2", "203.0.113.3"]) {
    assert.equal(run(middleware, { ip }).next, true);
  }
  assert.equal(guard.clients.size, 2);
});
