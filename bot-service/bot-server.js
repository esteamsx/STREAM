import express from "express";
import "dotenv/config";
import { createOrchestrator } from "./bots.js";

const app = express();
app.use(express.json({ limit: "32kb" }));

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

app.use((req, res, next) => {
  if (req.path === "/internal/health") return next();
  if (req.get("x-internal-key") !== INTERNAL_API_KEY) return res.status(401).json({ error: "Unauthorized." });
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

const fail = (res, err, fallbackStatus, fallbackMessage) => {
  const status = Number.isInteger(err?.status) && err.status >= 400 && err.status < 600 ? err.status : fallbackStatus;
  res.status(status).json({ error: (status >= 500 && !err?.status ? fallbackMessage : err?.message) || fallbackMessage });
};

app.get("/internal/health", (req, res) => res.status(200).send("ok"));

app.get("/internal/version", (req, res) => {
  res.json({ commandRoute: true, commandBridge: bots.commandBridgeAvailable(), host: "heroku" });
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

app.get("/internal/bots/cap", async (req, res) => {
  try {
    const uid = String(req.query.uid || "");
    const isAdmin = req.query.isAdmin === "true";
    const [active, mine] = await Promise.all([bots.countActiveBots(), bots.countBotsForUser(uid)]);
    res.json({ active, max: bots.config.maxActiveBots, mine, maxMine: isAdmin ? null : bots.config.maxPerUser, isAdmin });
  } catch (err) {
    res.status(500).json({ error: "Could not load deployment capacity." });
  }
});

app.get("/internal/bots/connected", async (req, res) => {
  try {
    res.json({ bots: await bots.serviceBots() });
  } catch (err) {
    res.status(500).json({ error: "Could not load connected bots." });
  }
});

app.get("/internal/bots", async (req, res) => {
  try {
    res.json({ bots: await bots.listBotsForUser(String(req.query.uid || "")) });
  } catch (err) {
    res.status(500).json({ error: "Could not load your deployments." });
  }
});

app.post("/internal/bots/deploy", async (req, res) => {
  try {
    const { uid, isAdmin, label, phoneNumber } = req.body || {};
    res.json(await bots.deployBot(uid, { label, phoneNumber }, isAdmin === true));
  } catch (err) {
    fail(res, err, 400, "Deploy failed.");
  }
});

app.get("/internal/bots/:id/status", async (req, res) => {
  try {
    res.json(await bots.getBotStatus(String(req.query.uid || ""), req.params.id));
  } catch (err) {
    fail(res, err, 404, "Deployment not found.");
  }
});

app.post("/internal/bots/:id/stop", async (req, res) => {
  try {
    res.json(await bots.stopBot(req.body?.uid, req.params.id));
  } catch (err) {
    fail(res, err, 400, "Could not stop deployment.");
  }
});

app.post("/internal/bots/:id/restart", async (req, res) => {
  try {
    res.json(await bots.restartBot(req.body?.uid, req.params.id));
  } catch (err) {
    fail(res, err, 400, "Could not restart deployment.");
  }
});

app.delete("/internal/bots/:id", async (req, res) => {
  try {
    res.json(await bots.deleteBot(String(req.query.uid || ""), req.params.id));
  } catch (err) {
    fail(res, err, 400, "Could not delete deployment.");
  }
});

app.post("/internal/bots/:id/channel-react", async (req, res) => {
  try {
    const { uid, link, emoji, mode } = req.body || {};
    res.json(await bots.sendBotChannelReact(uid, req.params.id, { link, emoji, mode }));
  } catch (err) {
    fail(res, err, 400, "Could not react to that post.");
  }
});

app.post("/internal/wa-check", async (req, res) => {
  try {
    res.json(await bots.checkWhatsAppNumber(req.body?.number));
  } catch (err) {
    fail(res, err, 400, "Could not check that number.");
  }
});

app.get("/internal/admin/bots/users", async (req, res) => {
  try {
    res.json({ users: await bots.adminListDeployingUsers() });
  } catch (err) {
    res.status(500).json({ error: "Could not load deploying users." });
  }
});

app.get("/internal/admin/bots/users/:uid", async (req, res) => {
  try {
    res.json({ bots: await bots.adminListBotsForUser(req.params.uid) });
  } catch (err) {
    res.status(500).json({ error: "Could not load that user's deployments." });
  }
});

app.post("/internal/admin/bots/:id/stop", async (req, res) => {
  try {
    res.json(await bots.adminStopBot(req.params.id));
  } catch (err) {
    fail(res, err, 400, "Could not stop that deployment.");
  }
});

app.post("/internal/admin/bots/:id/restart", async (req, res) => {
  try {
    res.json(await bots.adminRestartBot(req.params.id));
  } catch (err) {
    fail(res, err, 400, "Could not restart that deployment.");
  }
});

app.delete("/internal/admin/bots/:id", async (req, res) => {
  try {
    res.json(await bots.adminDeleteBot(req.params.id));
  } catch (err) {
    fail(res, err, 400, "Could not delete that deployment.");
  }
});

app.get("/internal/admin/bots/template-status", async (req, res) => {
  try {
    res.json(await bots.getTemplateStatus());
  } catch (err) {
    res.status(500).json({ error: "Could not check template status." });
  }
});

app.post("/internal/admin/bots/check-updates", async (req, res) => {
  try {
    res.json(await bots.checkForUpdates());
  } catch (err) {
    res.status(500).json({ error: err.message || "Update check failed." });
  }
});

app.get("/internal/admin/deploy-api-key", async (req, res) => {
  try {
    res.set("Cache-Control", "no-store").json({ configured: await bots.deployApiKeyConfigured() });
  } catch (err) {
    res.status(500).json({ error: "Could not check the deploy bot API key setting." });
  }
});

app.post("/internal/admin/deploy-api-key", async (req, res) => {
  const apiKey = typeof req.body?.apiKey === "string" ? req.body.apiKey.trim() : "";
  if (apiKey.length < 8 || apiKey.length > 512 || /[\u0000-\u001f\u007f]/.test(apiKey)) {
    return res.status(400).json({ error: "Enter a valid developer API key." });
  }
  try {
    res.set("Cache-Control", "no-store").json(await bots.setDeployApiKey(apiKey, String(req.body?.updatedBy || "").slice(0, 128)));
  } catch (err) {
    res.status(500).json({ error: "Could not save the deploy bot API key." });
  }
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

  // Render tracks inactivity for this service separately from the main site.
  // Set SELF_URL to this service's public Render URL to prevent free-tier spin-down.
  const SELF_URL = process.env.SELF_URL || `http://localhost:${PORT}`;
  setInterval(() => {
    fetch(`${SELF_URL}/internal/health`)
      .then(() => console.log("Bot service self-ping OK"))
      .catch((err) => console.error("Bot service self-ping failed:", err.message));
  }, 240000);
});
