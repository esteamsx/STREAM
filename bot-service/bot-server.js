import crypto from "crypto";
import express from "express";
import "dotenv/config";
import { createOrchestrator } from "./bots.js";

const app = express();
app.use(express.json({ limit: "64kb" }));

process.on("uncaughtException", (err) => {
  console.error("Uncaught exception (service kept running):", err);
});
process.on("unhandledRejection", (err) => {
  console.error("Unhandled rejection (service kept running):", err);
});

const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY;
if (!INTERNAL_API_KEY) {
  console.error("FATAL: INTERNAL_API_KEY is not set. Refusing to start with an unprotected bot service.");
  process.exit(1);
}

const bots = createOrchestrator();
const BOT_UPLOAD_LIMIT = bots.config.source.maxUploadBytes + 1024;

app.use((req, res, next) => {
  if (req.path === "/internal/health") return next();
  const given = Buffer.from(String(req.get("x-internal-key") || ""));
  const want = Buffer.from(INTERNAL_API_KEY);
  if (given.length !== want.length || !crypto.timingSafeEqual(given, want)) return res.status(401).json({ error: "Unauthorized." });
  next();
});

const SAFE_SEGMENT_RE = /^[A-Za-z0-9_-]{1,64}$/;

app.use((req, res, next) => {
  const rawPath = String(req.originalUrl || "").split("?")[0];
  if (/%2f|%5c|%2e/i.test(rawPath) || rawPath.includes("..")) {
    return res.status(400).json({ error: "Bad request." });
  }
  next();
});

app.param("id", (req, res, next, value) => {
  if (!SAFE_SEGMENT_RE.test(String(value || ""))) {
    return res.status(404).json({ error: "Deployment not found." });
  }
  next();
});

app.param("uid", (req, res, next, value) => {
  if (!SAFE_SEGMENT_RE.test(String(value || ""))) {
    return res.status(404).json({ error: "Not found." });
  }
  next();
});

app.param("versionId", (req, res, next, value) => {
  if (!/^[a-f0-9]{16}$/.test(String(value || ""))) return res.status(404).json({ error: "Source version not found." });
  next();
});

const fail = (res, err, fallbackStatus, fallbackMessage) => {
  const status = Number.isInteger(err?.status) && err.status >= 400 && err.status < 600 ? err.status : fallbackStatus;
  res.status(status).json({ error: (status >= 500 && !err?.status ? fallbackMessage : err?.message) || fallbackMessage });
};

app.get("/internal/health", (req, res) => res.status(200).send("ok"));

app.get("/internal/version", (req, res) => {
  res.json({ commandRoute: true, commandBridge: bots.commandBridgeAvailable(), host: "render+heroku", sourceZip: true });
});

app.get("/internal/system/storage", async (req, res) => {
  try {
    res.json(await bots.storageInfo());
  } catch (err) {
    res.status(500).json({ error: "Could not read bot deployment storage." });
  }
});

app.get("/internal/admin/heroku/status", (req, res) => {
  res.set("Cache-Control", "no-store").json(bots.herokuStatus());
});

const uidOf = (req) => String(req.query.uid || req.body?.uid || "");
const planOf = (req) => String(req.query.plan || req.body?.plan || "") || null;
const adminOf = (req) => String(req.get("x-actor") || req.body?.adminId || "admin").slice(0, 128);

app.get("/internal/bots/cap", async (req, res) => {
  try { res.json(await bots.capInfo(uidOf(req), planOf(req), req.query.isAdmin === "true")); }
  catch (err) { res.status(500).json({ error: "Could not load server capacity." }); }
});

app.get("/internal/bots/connected", async (req, res) => {
  try { res.json({ bots: await bots.serviceBots() }); }
  catch (err) { res.status(500).json({ error: "Could not load connected bots." }); }
});

app.get("/internal/bots", async (req, res) => {
  try { res.json({ bots: await bots.listBotsForUser(uidOf(req), planOf(req)) }); }
  catch (err) { res.status(500).json({ error: "Could not load your servers." }); }
});

app.post("/internal/bots/deploy", async (req, res) => {
  try {
    const { uid, isAdmin, label, phoneNumber, plan, durationDays } = req.body || {};
    res.json(await bots.deployBot(uid, { label, phoneNumber }, { plan, durationDays, isAdmin: isAdmin === true }));
  } catch (err) { fail(res, err, 400, "Could not create the server."); }
});

app.post("/internal/plans/sync", async (req, res) => {
  try { res.json(await bots.syncPlans(req.body?.plans)); }
  catch (err) { res.status(500).json({ error: "Plan sync failed." }); }
});

app.get("/internal/bots/:id/status", async (req, res) => {
  try { res.json(await bots.getBotStatus(uidOf(req), req.params.id, planOf(req))); }
  catch (err) { fail(res, err, 404, "Server not found."); }
});
app.get("/internal/bots/:id/activity", async (req, res) => {
  try { res.json(await bots.getActivity(uidOf(req), req.params.id)); }
  catch (err) { fail(res, err, 404, "Server not found."); }
});
app.get("/internal/bots/:id/settings", async (req, res) => {
  try { res.json(await bots.getUserConfig(uidOf(req), req.params.id)); }
  catch (err) { fail(res, err, 404, "Server not found."); }
});
app.post("/internal/bots/:id/settings", async (req, res) => {
  try {
    const { uid, label, config } = req.body || {};
    if (typeof label === "string") await bots.renameBot(uid, req.params.id, label);
    res.json(config && typeof config === "object" ? await bots.updateUserConfig(uid, req.params.id, config) : { ok: true });
  } catch (err) { fail(res, err, 400, "Could not save settings."); }
});
app.get("/internal/bots/:id/rollover", async (req, res) => {
  try { res.json(await bots.rolloverStatus(uidOf(req), req.params.id)); }
  catch (err) { fail(res, err, 404, "Server not found."); }
});
app.post("/internal/bots/:id/rollover", async (req, res) => {
  try { res.json(await bots.rolloverBot(req.body?.uid, req.params.id, req.body?.attestation)); }
  catch (err) { fail(res, err, 400, "Could not roll over this server."); }
});

for (const [name, method, msg] of [["stop", "stopBot", "Could not stop the server."], ["start", "startBot", "Could not start the server."], ["restart", "restartBot", "Could not restart the server."], ["redeploy", "redeployBot", "Could not redeploy the server."]]) {
  app.post(`/internal/bots/:id/${name}`, async (req, res) => {
    try { res.json(await bots[method](req.body?.uid, req.params.id)); }
    catch (err) { fail(res, err, 400, msg); }
  });
}

app.delete("/internal/bots/:id", async (req, res) => {
  try { res.json(await bots.deleteBot(uidOf(req), req.params.id)); }
  catch (err) { fail(res, err, 400, "Could not delete the server."); }
});

app.post("/internal/bots/:id/channel-react", async (req, res) => {
  try {
    const { uid, link, emoji, mode } = req.body || {};
    res.json(await bots.sendBotChannelReact(uid, req.params.id, { link, emoji, mode }));
  } catch (err) { fail(res, err, 400, "Could not react to that post."); }
});

app.post("/internal/wa-check", async (req, res) => {
  try { res.json(await bots.checkWhatsAppNumber(req.body?.number)); }
  catch (err) { fail(res, err, 400, "Could not check that number."); }
});

// ---- admin: servers
app.get("/internal/admin/bots/users", async (req, res) => {
  try { res.json({ users: await bots.adminListDeployingUsers() }); }
  catch (err) { res.status(500).json({ error: "Could not load deploying users." }); }
});
app.get("/internal/admin/bots/users/:uid", async (req, res) => {
  try { res.json({ bots: await bots.adminListBotsForUser(req.params.uid) }); }
  catch (err) { res.status(500).json({ error: "Could not load that user's servers." }); }
});
app.post("/internal/admin/bots/:id/stop", async (req, res) => {
  try { res.json(await bots.adminStopBot(req.params.id, adminOf(req))); } catch (err) { fail(res, err, 400, "Could not stop that server."); }
});
app.post("/internal/admin/bots/:id/restart", async (req, res) => {
  try { res.json(await bots.adminRestartBot(req.params.id, adminOf(req))); } catch (err) { fail(res, err, 400, "Could not restart that server."); }
});
app.delete("/internal/admin/bots/:id", async (req, res) => {
  try { res.json(await bots.adminDeleteBot(req.params.id, adminOf(req))); } catch (err) { fail(res, err, 400, "Could not delete that server."); }
});
app.get("/internal/admin/bots/:id/logs", async (req, res) => {
  try { res.set("Cache-Control", "no-store").json(await bots.adminLogs(req.params.id)); } catch (err) { fail(res, err, 404, "Server not found."); }
});

// ---- admin: bot source (ZIP upload, versions, file manager, audit)
const source = bots.sourceStore;
const sourceFail = (res, err, msg) => fail(res, err, 400, msg);

app.get("/internal/admin/source", async (req, res) => {
  try {
    const versions = await source.list();
    res.set("Cache-Control", "no-store").json({ storage: source.storageStatus(), versions, maxUploadMB: Math.round(bots.config.source.maxUploadBytes / 1048576) });
  } catch (err) { res.status(500).json({ error: "Could not load bot source versions." }); }
});
app.post("/internal/admin/source/upload", express.raw({ type: "*/*", limit: BOT_UPLOAD_LIMIT }), async (req, res) => {
  try {
    const v = await source.upload({ buffer: req.body, originalName: String(req.get("x-file-name") || "source.zip"), adminId: adminOf(req), activate: req.get("x-activate") === "true" });
    res.json({ ok: true, version: v });
  } catch (err) { sourceFail(res, err, "Could not process that ZIP."); }
});
app.post("/internal/admin/source/versions/:versionId/activate", async (req, res) => {
  try { res.json({ ok: true, version: await source.activate(req.params.versionId, adminOf(req)) }); } catch (err) { sourceFail(res, err, "Could not activate that version."); }
});
app.post("/internal/admin/source/versions/:versionId/reset", async (req, res) => {
  try { res.json({ ok: true, version: await source.reset(req.params.versionId, adminOf(req)) }); } catch (err) { sourceFail(res, err, "Could not restore that version."); }
});
app.delete("/internal/admin/source/versions/:versionId", async (req, res) => {
  try { res.json(await source.delete(req.params.versionId, adminOf(req))); } catch (err) { sourceFail(res, err, "Could not delete that version."); }
});
app.get("/internal/admin/source/files", async (req, res) => {
  try { res.set("Cache-Control", "no-store").json(await source.browse(String(req.query.path || ""))); } catch (err) { sourceFail(res, err, "Could not list those files."); }
});
app.post("/internal/admin/source/files/delete", async (req, res) => {
  try { res.json(await source.deletePaths(req.body?.paths, adminOf(req))); } catch (err) { sourceFail(res, err, "Could not delete those files."); }
});
app.post("/internal/admin/source/files/delete-all", async (req, res) => {
  try { res.json(await source.deleteAll(adminOf(req))); } catch (err) { sourceFail(res, err, "Could not clear the source files."); }
});
app.get("/internal/admin/audit", async (req, res) => {
  try {
    const targetType = ["source", "server"].includes(req.query.type) ? req.query.type : null;
    res.set("Cache-Control", "no-store").json({ events: await bots.store.listAudit({ targetType, limit: Math.min(100, Number(req.query.limit) || 50) }) });
  } catch (err) { res.status(500).json({ error: "Could not load the audit log." }); }
});

app.get("/internal/admin/deploy-api-key", async (req, res) => {
  try { res.set("Cache-Control", "no-store").json({ configured: await bots.deployApiKeyConfigured() }); }
  catch (err) { res.status(500).json({ error: "Could not check the deploy bot API key setting." }); }
});
app.post("/internal/admin/deploy-api-key", async (req, res) => {
  const apiKey = typeof req.body?.apiKey === "string" ? req.body.apiKey.trim() : "";
  if (apiKey.length < 8 || apiKey.length > 512 || /[\u0000-\u001f\u007f]/.test(apiKey)) return res.status(400).json({ error: "Enter a valid developer API key." });
  try { res.set("Cache-Control", "no-store").json(await bots.setDeployApiKey(apiKey, String(req.body?.updatedBy || "").slice(0, 128))); }
  catch (err) { res.status(500).json({ error: "Could not save the deploy bot API key." }); }
});

const PORT = process.env.PORT || 3000;

try {
  await bots.store.init();
} catch (err) {
  console.error("FATAL: could not initialise the deployment database:", err.message);
  process.exit(1);
}

app.listen(PORT, () => {
  console.log(`Bot service listening on port ${PORT}`);
  const status = bots.herokuStatus();
  if (!status.configured) console.warn("WARNING: HEROKU_API_KEY is not set, deployments are disabled until it is configured.");
  if (status.sessionStorage !== "mongodb") console.warn("WARNING: BOT_SESSION_MONGODB_URI is not set, deployments are refused so WhatsApp sessions are never kept only on Heroku's ephemeral disk.");
  bots.start();

  // Only ping a real public host. On Heroku, localhost self-pings add noise and
  // cannot prevent dyno cycling; the child bots receive their own app URL separately.
  const SELF_URL = String(process.env.SELF_URL || "").trim().replace(/\/+$/, "");
  if (SELF_URL || process.env.RENDER) {
    const target = SELF_URL || `http://localhost:${PORT}`;
    setInterval(() => {
      fetch(`${target}/internal/health`)
        .then((resp) => { if (!resp.ok) throw new Error(`HTTP ${resp.status}`); console.log("Bot service self-ping OK"); })
        .catch((err) => console.error("Bot service self-ping failed:", err.message));
    }, 240000);
  }
});
