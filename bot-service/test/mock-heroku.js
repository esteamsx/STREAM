// A local stand-in for the Heroku Platform API, logplex and the S3 source bucket.
// It models the real response shapes and state transitions closely enough to exercise the
// orchestrator end to end, but it is a SIMULATION: it proves our request/response handling,
// not that Heroku accepts a given payload.
import http from "http";
import crypto from "crypto";

export function startMockHeroku({ token = "test-token", buildOutcome = "succeed", buildTicks = 2, failFirstUpload = 0, rate429Times = 0, botLogs = null } = {}) {
  const state = {
    token, apps: new Map(), calls: [], builds: new Map(), blobs: new Map(), releases: new Map(),
    buildOutcome, buildTicks, failFirstUpload, rate429Times, uploads: 0, botLogs,
  };
  let base = "";

  const send = (res, code, body, headers = {}) => {
    const payload = body === undefined ? "" : typeof body === "string" ? body : JSON.stringify(body);
    res.writeHead(code, { "Content-Type": "application/json", "RateLimit-Remaining": "4000", ...headers });
    res.end(payload);
  };
  const readBody = (req) => new Promise((resolve) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks)));
  });

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    const p = url.pathname;
    const raw = await readBody(req);

    // S3-like blob + logplex endpoints (no bearer auth)
    if (p.startsWith("/blob/")) {
      state.uploads++;
      if (req.method === "PUT") {
        if (state.uploads <= state.failFirstUpload) return send(res, 503, { message: "slow down" });
        state.blobs.set(p, raw);
        return send(res, 200, "");
      }
      return send(res, 200, state.blobs.get(p) || "");
    }
    if (p.startsWith("/logplex/")) {
      const app = state.apps.get(p.split("/")[2]);
      res.writeHead(200, { "Content-Type": "text/plain" });
      return res.end((app && app.logs ? app.logs : []).join("\n"));
    }

    const body = raw.length ? JSON.parse(raw.toString("utf8")) : undefined;
    state.calls.push({ method: req.method, path: p, body, auth: req.headers.authorization });

    if (req.headers.authorization !== `Bearer ${state.token}`) return send(res, 401, { id: "unauthorized", message: "Invalid credentials provided." });
    if (state.rate429Times > 0) { state.rate429Times--; return send(res, 429, { id: "too_many_requests", message: "Rate limit" }, { "Retry-After": "0" }); }

    let m;
    if (req.method === "POST" && (p === "/apps" || p === "/teams/apps")) {
      if (!/^[a-z][a-z0-9-]{2,29}$/.test(body.name)) return send(res, 422, { id: "invalid_params", message: "Name is invalid" });
      if (state.apps.has(body.name)) return send(res, 422, { id: "invalid_params", message: `Name ${body.name} is already taken` });
      const app = { id: crypto.randomUUID(), name: body.name, stack: body.stack, region: body.region, web_url: `https://${body.name}-abc123.herokuapp.com/`, config: {}, formation: null, dynos: [], logs: [], team: body.team || null };
      state.apps.set(body.name, app);
      return send(res, 201, { id: app.id, name: app.name, web_url: app.web_url, stack: { name: app.stack } });
    }
    if (req.method === "POST" && p === "/sources") {
      const id = crypto.randomBytes(6).toString("hex");
      return send(res, 201, { source_blob: { put_url: `${base}/blob/${id}`, get_url: `${base}/blob/${id}` } });
    }
    if ((m = p.match(/^\/apps\/([^/]+)(\/.*)?$/))) {
      const app = state.apps.get(decodeURIComponent(m[1]));
      const sub = m[2] || "";
      if (!app) return send(res, 404, { id: "not_found", message: "Couldn't find that app." });
      if (req.method === "GET" && sub === "") return send(res, 200, { id: app.id, name: app.name, web_url: app.web_url });
      if (req.method === "DELETE" && sub === "") { state.apps.delete(app.name); return send(res, 200, { id: app.id }); }
      if (req.method === "PATCH" && sub === "/config-vars") {
        for (const [k, v] of Object.entries(body)) { if (v === null) delete app.config[k]; else app.config[k] = v; }
        return send(res, 200, app.config);
      }
      if (req.method === "POST" && sub === "/builds") {
        if (!body.source_blob || !body.source_blob.url) return send(res, 422, { id: "invalid_params", message: "source_blob.url required" });
        if (!state.blobs.has(new URL(body.source_blob.url).pathname)) return send(res, 422, { id: "invalid_params", message: "source blob is empty" });
        const id = crypto.randomUUID();
        state.builds.set(id, { id, app: app.name, polls: 0, version: body.source_blob.version });
        return send(res, 201, { id, status: "pending" });
      }
      if ((m = sub.match(/^\/builds\/([^/]+)(\/result)?$/))) {
        const b = state.builds.get(m[1]);
        if (!b) return send(res, 404, { id: "not_found", message: "build not found" });
        if (m[2]) return send(res, 200, { build: { id: b.id, status: "failed" }, exit_code: 1, lines: [{ stream: "STDERR", line: "ERROR: failed to solve: process \"npm install\" did not complete successfully" }, { stream: "STDERR", line: `connecting to ${app.config.MONGODB_URI || "x"} failed` }] });
        b.polls++;
        if (b.polls < state.buildTicks) return send(res, 200, { id: b.id, status: "pending", release: null });
        if (state.buildOutcome === "fail") return send(res, 200, { id: b.id, status: "failed", release: null });
        if (!b.release) { b.release = crypto.randomUUID(); state.releases.set(b.release, { polls: 0, app: app.name }); app.formation = { type: "web", quantity: 0, size: "basic" }; }
        return send(res, 200, { id: b.id, status: "succeeded", release: { id: b.release } });
      }
      if ((m = sub.match(/^\/releases\/([^/]+)$/))) {
        const r = state.releases.get(m[1]);
        if (!r) return send(res, 404, { id: "not_found", message: "release not found" });
        r.polls++;
        return send(res, 200, { id: m[1], status: r.polls < 2 ? "pending" : "succeeded" });
      }
      if (req.method === "PATCH" && (m = sub.match(/^\/formation\/([^/]+)$/))) {
        if (!app.formation) return send(res, 404, { id: "not_found", message: "Couldn't find that formation." });
        app.formation = { ...app.formation, ...body, type: m[1] };
        app.dynos = body.quantity > 0 ? [{ type: "web", state: "starting", name: "web.1" }] : [];
        if (body.quantity > 0) app.logs.push(`${new Date().toISOString()} heroku[web.1]: Starting process with command \`node esteams-command-bridge.cjs\``);
        return send(res, 200, app.formation);
      }
      if (req.method === "GET" && sub === "/dynos") return send(res, 200, app.dynos);
      if (req.method === "DELETE" && sub === "/dynos") {
        app.logs.push(`${new Date().toISOString()} heroku[web.1]: Restarting`, `${new Date().toISOString()} heroku[web.1]: Starting process with command \`node esteams-command-bridge.cjs\``);
        return send(res, 202, {});
      }
      if (req.method === "POST" && sub === "/log-sessions") return send(res, 201, { logplex_url: `${base}/logplex/${app.name}/s` });
    }
    return send(res, 404, { id: "not_found", message: `No route for ${req.method} ${p}` });
  });

  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => {
    base = `http://127.0.0.1:${server.address().port}`;
    resolve({ state, base, close: () => new Promise((r) => server.close(r)) });
  }));
}

export const logLine = (app, text, at = Date.now(), source = "app", proc = "web.1") => `${new Date(at).toISOString()} ${source}[${proc}]: ${text}`;
