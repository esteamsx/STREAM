const path = require("path");
const http = require("http");
const crypto = require("crypto");

const CHANNEL_REACTION_EMOJIS = ["🙏", "❤️", "👍", "🤭", "😲"];
const BAILEYS = "@whiskeysockets/baileys";

let currentSock = null;
let attached = false;

function captureSocket() {
  let baileys;
  let resolved;
  try {
    resolved = require.resolve(BAILEYS);
    baileys = require(BAILEYS);
  } catch {
    return false;
  }

  const wrap = (original) =>
    function patched(...args) {
      const sock = original.apply(this, args);
      currentSock = sock;
      return sock;
    };

  const targets = ["default", "makeWASocket"].filter((key) => typeof baileys[key] === "function");
  if (!targets.length) return false;

  const patchedByKey = new Map();
  for (const key of targets) patchedByKey.set(key, wrap(baileys[key]));

  let allApplied = true;
  for (const [key, patched] of patchedByKey) {
    try {
      baileys[key] = patched;
      if (baileys[key] === patched) continue;
      throw new Error("not writable");
    } catch {
      try {
        Object.defineProperty(baileys, key, { value: patched, configurable: true, writable: true });
        if (baileys[key] === patched) continue;
      } catch {
        allApplied = false;
      }
      allApplied = false;
    }
  }
  if (allApplied) return true;

  try {
    const entry = require.cache[resolved];
    if (!entry) return false;
    const clone = Object.create(Object.getPrototypeOf(baileys));
    for (const key of Reflect.ownKeys(baileys)) {
      if (patchedByKey.has(key)) continue;
      const desc = Object.getOwnPropertyDescriptor(baileys, key);
      if (desc) Object.defineProperty(clone, key, desc);
    }
    for (const [key, patched] of patchedByKey) {
      Object.defineProperty(clone, key, { value: patched, enumerable: true, configurable: true, writable: true });
    }
    entry.exports = clone;
    return require.cache[resolved].exports.default === patchedByKey.get("default");
  } catch {
    return false;
  }
}

const SOCKET_WAIT_MS = 8000;

function socketState() {
  if (!attached) {
    return "The command bridge could not attach to this bot build, so it cannot drive WhatsApp. Restart the bot, and if it persists the bot template changed how it loads Baileys.";
  }
  return "The bridge is attached but the bot has not opened its WhatsApp connection yet. Wait for it to show Connected, or restart it.";
}

async function requireSocket() {
  if (currentSock) return currentSock;
  const deadline = Date.now() + SOCKET_WAIT_MS;
  while (!currentSock && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  if (!currentSock) throw new Error(socketState());
  return currentSock;
}

function reply(id, payload) {
  process.stdout.write(`ES_TEAMS_CMD_RESULT ${JSON.stringify({ id, ...payload })}\n`);
}

function parseChannelLink(link) {
  const match = String(link || "").match(
    /^https:\/\/(?:www\.)?whatsapp\.com\/channel\/([A-Za-z0-9_-]{8,64})(?:\/(\d{1,12}))?$/
  );
  if (!match) return null;
  return { invite: match[1], serverId: match[2] || null };
}

// Uses the bot template's hardened channel client when present (it never feeds non-JSON bytes to JSON.parse and reports
// unsupported answers honestly). Older templates fall back to the library call, with the same error translation.
function loadChannelClient() {
  try { return require(path.join(__dirname, "lib", "newsletter.js")); } catch (err) {
    if (err && err.code === "MODULE_NOT_FOUND" && /newsletter\.js/.test(String(err.message))) return null;
    throw err;
  }
}

async function channelJidFor(sock, invite) {
  const client = loadChannelClient();
  let meta;
  try {
    meta = client ? await client.newsletterMetadata(sock, "invite", invite) : await sock.newsletterMetadata("invite", invite);
  } catch (err) {
    const text = client ? client.describeChannelError(err) : String((err && err.message) || err);
    if (/not valid JSON|Unexpected token/i.test(text)) throw new Error("WhatsApp answered in a format this bot cannot read, so the channel could not be looked up. Nothing was sent.");
    throw new Error(text);
  }
  const jid = meta && (meta.id || meta.jid);
  if (!jid) throw new Error("Could not resolve that channel.");
  return jid;
}

async function runChannelReact(msg) {
  const sock = await requireSocket();
  if (typeof sock.newsletterReactMessage !== "function") {
    throw new Error("This bot build cannot react to channel posts.");
  }

  const parsed = parseChannelLink(msg.link);
  if (!parsed) throw new Error("That is not a valid WhatsApp channel post link.");
  if (!parsed.serverId) throw new Error("That link points at the channel, not a specific post.");

  const requested = Array.isArray(msg.emojis)
    ? msg.emojis.filter((e) => typeof e === "string" && e.trim()).map((e) => e.trim().slice(0, 8))
    : [];
  const pool = requested.length ? requested : CHANNEL_REACTION_EMOJIS;
  const emoji = pool[Math.floor(Math.random() * pool.length)];

  const jid = await channelJidFor(sock, parsed.invite);
  await sock.newsletterReactMessage(jid, String(parsed.serverId), emoji);
  return { emoji, emojis: [emoji] };
}

const CLEANUP_DELAY_MS = 180000;
const REPLY_WATCH_MS = 300000;

function quotedIdOf(waMessage) {
  const content = waMessage && waMessage.message;
  if (!content) return null;
  for (const key of Object.keys(content)) {
    const ctx = content[key] && content[key].contextInfo;
    if (ctx && ctx.stanzaId) return ctx.stanzaId;
  }
  return null;
}

function deleteMessage(sock, jid, key) {
  if (!key) return Promise.resolve();
  return Promise.resolve()
    .then(() => sock.sendMessage(jid, { delete: key }))
    .catch(() => {});
}

function scheduleCleanup(sock, jid, key) {
  if (!key || !key.id) return;
  let done = false;
  const removeOwn = () => {
    if (done) return;
    done = true;
    deleteMessage(sock, jid, key);
  };
  const onUpsert = (upsert) => {
    for (const waMessage of (upsert && upsert.messages) || []) {
      const mKey = waMessage && waMessage.key;
      if (!mKey || mKey.remoteJid !== jid || mKey.id === key.id) continue;
      if (quotedIdOf(waMessage) !== key.id) continue;
      deleteMessage(sock, jid, mKey);
      removeOwn();
    }
  };
  try {
    sock.ev.on("messages.upsert", onUpsert);
  } catch {
    setTimeout(removeOwn, CLEANUP_DELAY_MS).unref?.();
    return;
  }
  setTimeout(removeOwn, CLEANUP_DELAY_MS).unref?.();
  setTimeout(() => {
    try { sock.ev.off("messages.upsert", onUpsert); } catch {}
  }, REPLY_WATCH_MS).unref?.();
}

function toJid(number) {
  const digits = String(number || "").replace(/\D/g, "");
  return digits ? `${digits}@s.whatsapp.net` : "";
}

async function runNotifyUpdate(msg) {
  const sock = await requireSocket();
  const jid = sock.decodeJid ? sock.decodeJid(sock.user.id) : sock.user.id;
  const botId = String(msg.botId || "");
  const version = String(msg.version || "");
  const body = "\u256D\u2501\u2501\u2501\u3010 UPDATE REQUIRED \u3011\u2501\u2501\u2501\u2565\n"
    + "\nA new version of ES TEAMS V1.2 is available!\n\nYour deployed bot needs an update to access the latest improvements and features.\n\nTap the button below to update your bot automatically."
    + "\n\n\u2570\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u256F";
  const content = {
    interactive: {
      body,
      footer: version ? `Build ${version}` : undefined,
      nativeFlow: { buttons: [{ name: "quick_reply", buttonParamsJson: JSON.stringify({ display_text: "\u{1F680} UPDATE BOT", id: `.botupdate ${botId}` }) }] },
    },
  };
  await sock.sendMessage(jid, content).catch(() => sock.sendMessage(jid, { text: body.replace(/[\u2500-\u257F]/g, "") }));
  return { notified: true };
}

async function runWaCheck(msg) {
  const sock = await requireSocket();
  const digits = String(msg.number || "").replace(/\D/g, "");
  if (!digits) throw new Error("No number provided.");
  const results = await sock.onWhatsApp(digits);
  const hit = Array.isArray(results) ? results.find((r) => r && r.exists) : null;
  return { exists: !!hit, jid: hit ? hit.jid : null };
}

async function runChannelRelay(msg) {
  const sock = await requireSocket();
  const parsed = parseChannelLink(msg.link);
  if (!parsed) throw new Error("That is not a valid WhatsApp channel post link.");
  if (!parsed.serverId) throw new Error("That link points at the channel, not a specific post.");

  const jid = toJid(msg.to);
  if (!jid) throw new Error("The bot has no paired number to send from.");

  const sent = await sock.sendMessage(jid, { text: `.chreact ${msg.link}` });
  scheduleCleanup(sock, jid, sent && sent.key);
  return { relayed: true };
}

async function dispatch(msg) {
  if (msg.cmd === "chreactRelay") return runChannelRelay(msg);
  if (msg.cmd === "chreact") return runChannelReact(msg);
  if (msg.cmd === "wacheck") return runWaCheck(msg);
  if (msg.cmd === "notify_update") return runNotifyUpdate(msg);
  throw new Error(`Unknown command: ${msg.cmd}`);
}

function startCommandBridge() {
  let buffer = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (chunk) => {
    buffer += chunk;
    if (buffer.length > 200000) buffer = "";
    let cut;
    while ((cut = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, cut).trim();
      buffer = buffer.slice(cut + 1);
      if (!line) continue;

      let msg;
      try {
        msg = JSON.parse(line);
      } catch {
        continue;
      }
      if (!msg || msg.esteams !== "cmd" || !msg.id) continue;

      dispatch(msg)
        .then((extra) => reply(msg.id, { ok: true, ...(extra || {}) }))
        .catch((err) => reply(msg.id, { ok: false, error: err && err.message ? err.message : "Command failed." }));
    }
  });
  process.stdin.on("error", () => {});
  process.stdin.resume();
}

const BRIDGE_HTTP_PATH = "/__esteams/cmd";
const BRIDGE_HTTP_MAX_BODY = 8192;

function bridgeTokenValid(provided) {
  const expected = process.env.ESTEAMS_BRIDGE_TOKEN || "";
  if (!expected || typeof provided !== "string" || !provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function handleBridgeHttp(req, res) {
  let finished = false;
  const send = (code, payload) => {
    if (finished) return;
    finished = true;
    res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    res.end(JSON.stringify(payload));
  };
  if (req.method !== "POST") return send(405, { ok: false, error: "Method not allowed." });
  if (!bridgeTokenValid(req.headers["x-esteams-bridge-token"])) return send(401, { ok: false, error: "Unauthorized." });

  let body = "";
  let tooBig = false;
  req.on("data", (chunk) => {
    body += chunk;
    if (body.length > BRIDGE_HTTP_MAX_BODY) {
      tooBig = true;
      send(413, { ok: false, error: "Request too large." });
      req.destroy();
    }
  });
  req.on("end", () => {
    if (tooBig) return;
    let msg;
    try { msg = JSON.parse(body); } catch { return send(400, { ok: false, error: "Bad request." }); }
    if (!msg || msg.esteams !== "cmd") return send(400, { ok: false, error: "Bad request." });
    const timer = setTimeout(() => send(504, { ok: false, error: "The bot did not answer in time." }), 12000);
    dispatch(msg)
      .then((extra) => send(200, { ok: true, ...(extra || {}) }))
      .catch((err) => send(200, { ok: false, error: err && err.message ? err.message : "Command failed." }))
      .finally(() => clearTimeout(timer));
  });
  req.on("error", () => {});
}

// On Heroku there is no parent process to write to stdin, so the same commands are also accepted over the
// bot's own HTTP port. Every request needs the per-app secret in ESTEAMS_BRIDGE_TOKEN; without it the
// endpoint does not exist and every other request is passed to the bot's own handler untouched.
function installHttpBridge() {
  if (!process.env.ESTEAMS_BRIDGE_TOKEN) return false;
  const original = http.createServer;
  http.createServer = function patchedCreateServer(...args) {
    const server = original.apply(this, args);
    const emit = server.emit;
    server.emit = function patchedEmit(event, req, res, ...rest) {
      if (event === "request" && req && String(req.url || "").split("?")[0] === BRIDGE_HTTP_PATH) {
        handleBridgeHttp(req, res);
        return true;
      }
      return emit.call(this, event, req, res, ...rest);
    };
    return server;
  };
  return true;
}

attached = captureSocket();
console.error(
  attached
    ? "ES TEAMS command bridge attached to Baileys."
    : "ES TEAMS command bridge could NOT attach to Baileys, remote commands will not work."
);
startCommandBridge();
if (installHttpBridge()) console.error("ES TEAMS command bridge accepting commands over HTTP.");
require(path.join(__dirname, "index.js"));
