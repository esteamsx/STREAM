// Turns Heroku logplex output into (a) redacted display lines and (b) the same bot status values the
// site's UI has always shown. The patterns are the ones the old in-process runner matched on stdout.
const LOG_LINE_RE = /^(\d{4}-\d{2}-\d{2}T[\d:.]+(?:[+-]\d{2}:\d{2}|Z))\s+([A-Za-z0-9_-]+)\[([^\]]*)\]:\s?(.*)$/;
const ANSI_RE = /\x1b\[[0-9;]*m/g;

export function parseLogLine(raw) {
  const text = String(raw).replace(ANSI_RE, "");
  const m = text.match(LOG_LINE_RE);
  if (!m) return { at: null, source: "", proc: "", message: text.trim() };
  const at = Date.parse(m[1]);
  return { at: Number.isFinite(at) ? at : null, source: m[2], proc: m[3], message: m[4].trim() };
}

const SECRET_PATTERNS = [
  /mongodb(?:\+srv)?:\/\/[^\s"'`]+/gi,
  /postgres(?:ql)?:\/\/[^\s"'`]+/gi,
  /\bHRKU-[A-Za-z0-9_-]{10,}/g,
  /\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi,
  /\b(ES_TEAMS_API_KEY|MONGODB_URI|SESSION_MONGO_URI|HEROKU_API_KEY|ESTEAMS_BRIDGE_TOKEN|INTERNAL_API_KEY)\s*[=:]\s*\S+/gi,
];

export function makeRedactor(secretValues = []) {
  const literals = [...new Set(secretValues.map((v) => String(v || "")).filter((v) => v.length >= 6))].sort((a, b) => b.length - a.length);
  return (text) => {
    let out = String(text);
    for (const secret of literals) out = out.split(secret).join("[hidden]");
    for (const re of SECRET_PATTERNS) {
      out = out.replace(re, (match, name) => (name ? `${name}=[hidden]` : "[hidden]"));
    }
    return out;
  };
}

const ERROR_LINE_RE = /^(Error|TypeError|ReferenceError|Unhandled|Uncaught|\u274c|\u2716)|Process exited with status [1-9]|State changed from \w+ to crashed|\bH\d{2}\b|\bR1\d\b/;

// Bots built from older source let the Signal library print whole session objects (private keys included). Never show them.
const SESSION_DUMP_START_RE = /^(Closing session|Closing open session|Closing stale open session|Removing old closed session|Opening session)\b|\bSessionEntry\s*\{/;
const SESSION_FIELD_RE = /^'?(_chains|_?sessions|registrationId|currentRatchet|ephemeralKeyPair|lastRemoteEphemeralKey|previousCounter|rootKey|indexInfo|baseKey|baseKeyType|remoteIdentityKey|pendingPreKey|signedKeyId|preKeyId|pubKey|privKey|chainKey|chainType|messageKeys)'?\s*:|<Buffer |^'[A-Za-z0-9+/]{20,}={0,2}'\s*:/;

export function withoutSessionDumps(rawLines) {
  let depth = 0;
  return (rawLines || []).filter((raw) => {
    const { message } = parseLogLine(raw);
    const braces = (message.match(/\{/g) || []).length - (message.match(/\}/g) || []).length;
    if (depth > 0) { depth = Math.max(0, depth + braces); return false; }
    if (SESSION_DUMP_START_RE.test(message)) { depth = Math.max(0, braces); return false; }
    return !SESSION_FIELD_RE.test(message);
  });
}

export function toDisplayLines(rawLines, redact, limit = 300) {
  const out = [];
  for (const raw of withoutSessionDumps(rawLines)) {
    const { message, source } = parseLogLine(raw);
    if (!message) continue;
    if (source === "heroku" && /^(Stopping all processes|Cleaning up|Unidling|Idling)/i.test(message)) continue;
    let line = redact(message);
    if (/IS PINGING/i.test(line)) line = line.replace(/IS PINGING\s+\S+/i, "IS PINGING");
    out.push({ t: ERROR_LINE_RE.test(message) ? "err" : "out", l: line.length > 2000 ? `${line.slice(0, 2000)}\u2026` : line });
  }
  return out.slice(-limit);
}

export const LOGGED_OUT_MESSAGE = "WhatsApp logged this device out (it was removed from Linked Devices). The saved session was cleared. Use Re-pair to link again with a new pairing code.";
const SESSION_STUCK_MESSAGE = "WhatsApp keeps rejecting the saved session. Automatic attempts stopped to protect your number. Use Re-pair to start a fresh link.";
const BAN_MESSAGE = "This WhatsApp number has been banned by WhatsApp. Automatic restarts are paused to avoid repeated connection attempts.";
export const FORBIDDEN_MESSAGE = "WhatsApp refused this connection (HTTP 403). Automatic restarts are paused to avoid repeated pairing attempts; check the number in WhatsApp before restarting.";

/**
 * Folds the whole log window, oldest to newest, into the bot's state. The fold is deterministic, so
 * re-reading the same window gives the same answer. A dyno boundary ("Starting process") resets the
 * counters; if the window holds no relevant event at all, the previously stored state carries over, so a
 * long-running connected bot whose "Connected" line has scrolled out of the log buffer stays "connected".
 */
export function deriveBotState(rawLines, prev = {}, { since = 0 } = {}) {
  let st = {
    status: prev.status || null,
    pairingCode: prev.pairingCode ?? null,
    pairingCodeAt: prev.pairingCodeAt ?? null,
    connectedAt: prev.connectedAt ?? null,
    lastError: prev.lastError ?? null,
    autoRestartDisabled: !!prev.autoRestartDisabled,
  };
  let c = { deleteSession: 0, disconnect: 0, pingFail: 0 };
  let sawBoundary = false;
  let lastAt = prev.lastLogAt || 0;

  for (const raw of rawLines) {
    const { at, source, message } = parseLogLine(raw);
    if (!message) continue;
    if (since && at && at < since) continue; // output of a previous dyno run (before the latest restart)
    if (at && at > lastAt) lastAt = at;

    if (source === "heroku") {
      if (/^Starting process with command/i.test(message)) {
        sawBoundary = true;
        c = { deleteSession: 0, disconnect: 0, pingFail: 0 };
        st = { ...st, status: "starting", pairingCode: null, pairingCodeAt: null, lastError: null, autoRestartDisabled: false };
      } else if (/^Process exited with status (\d+)/i.test(message) || /State changed from \w+ to crashed/i.test(message)) {
        const code = (message.match(/status (\d+)/i) || [])[1];
        if (!["needs_repair", "disconnected", "stopped"].includes(st.status)) {
          const had = st.status === "crashed" ? st.lastError : null;
          st.status = "crashed";
          st.lastError = code && code !== "0" ? `Process exited (code ${code}).` : had || "Process exited.";
        }
      } else if (/^State changed from \w+ to down/i.test(message) && st.status !== "stopped") {
        // dyno scaled down or being replaced; the orchestrator decides the final state
      }
      continue;
    }

    const pair = message.match(/Pairing Code\s*:\s*([A-Za-z0-9-]{4,20})/i);
    if (pair) { st = { ...st, status: "pairing", pairingCode: pair[1], pairingCodeAt: at || Date.now(), lastError: null, autoRestartDisabled: false }; continue; }
    // The bot reports these itself and then stops trying on purpose. Treat them as final: no automatic restarts, which would
    // look like repeated login attempts to WhatsApp.
    if (/logged out from WhatsApp \(Linked Devices\)|This device was logged out/i.test(message)) {
      st = { ...st, status: "needs_repair", autoRestartDisabled: true, pairingCode: null, pairingCodeAt: null, connectedAt: null, lastError: LOGGED_OUT_MESSAGE };
      continue;
    }
    if (/Saved session is unreadable|Session was rejected by WhatsApp repeatedly/i.test(message)) {
      st = { ...st, status: "needs_repair", autoRestartDisabled: true, pairingCode: null, pairingCodeAt: null, lastError: SESSION_STUCK_MESSAGE };
      continue;
    }
    if (/^Connected to\s*:/i.test(message)) {
      st = { ...st, status: "connected", connectedAt: at || Date.now(), lastError: null, pairingCode: null, pairingCodeAt: null, autoRestartDisabled: false };
      c = { deleteSession: 0, disconnect: 0, pingFail: 0 };
      continue;
    }
    if (/Delete Session and Scan again/i.test(message)) {
      if (++c.deleteSession >= 3) st = { ...st, status: "needs_repair", lastError: "Session invalid, restart to get a new pairing code." };
      continue;
    }
    // "Bad MAC" / "Failed to decrypt" lines are routine: WhatsApp re-sends the message and the session recovers by itself.
    // Restarting (or stopping) a busy bot over them is what made active servers go quiet, so they change nothing.
    // A dropped connection must not keep showing as "Running".
    if (/Reconnecting in \d+s/i.test(message)) {
      if (st.status === "connected") st = { ...st, status: "reconnecting" };
      continue;
    }
    if (/Another instance keeps taking over this WhatsApp session/i.test(message)) {
      st = { ...st, status: "disconnected", autoRestartDisabled: true, lastError: "Another copy of this bot keeps taking over the WhatsApp session. Remove the extra copy or linked device, then restart." };
      continue;
    }
    if (/^Scan again/i.test(message) || /Close current Session first/i.test(message)) {
      if (++c.disconnect >= 2) st = { ...st, status: "disconnected", lastError: "Disconnected from WhatsApp, restart to get a new pairing code." };
      continue;
    }
    if (/ACCOUNT BANNED|WhatsApp refused this connection \(HTTP 403\)|may be restricted or banned/i.test(message)) {
      st = { ...st, status: "disconnected", autoRestartDisabled: true, lastError: /ACCOUNT BANNED/i.test(message) ? BAN_MESSAGE : FORBIDDEN_MESSAGE };
      continue;
    }
  }
  return { ...st, lastLogAt: lastAt, sawBoundary };
}

/** Pulls the useful tail of a failed build's output for the user-facing error, with secrets removed. */
export function summarizeBuildFailure(resultLines, redact, max = 360) {
  const lines = (resultLines || []).map((l) => (typeof l === "string" ? l : l && l.line) || "").map((l) => redact(l.replace(ANSI_RE, "").trim())).filter(Boolean);
  const errLines = lines.filter((l) => /error|failed|denied|not found|cannot|unable|invalid/i.test(l));
  const picked = (errLines.length ? errLines : lines).slice(-3).join(" | ");
  return (picked || "The build failed.").slice(0, max);
}

// ---------------------------------------------------------------------------------------------------------------
// User-facing console. Ordinary users never see raw Heroku platform/audit events (they name internal accounts and
// e-mail addresses), router lines (client IPs), Heroku app names, tokens or internal ids. Admins use toDisplayLines().
const WA_DOMAIN_RE = /@(?:s\.whatsapp\.net|g\.us|lid|broadcast|newsletter|c\.us)\b/i;
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
const IPV4_RE = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;
const UUID_RE = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
const HOST_RE = /\b[a-z0-9-]+\.herokuapp\.com\b/gi;
const LONG_HEX_RE = /\b[0-9a-f]{32,}\b/gi;
const APP_NAME_RE = /\b(?:esbot|[a-z]{2,15})-[0-9a-f]{10}\b/g;

/** Strips anything internal from one message. */
export function scrubForUser(message, extraLiterals = []) {
  let out = String(message);
  for (const lit of extraLiterals.filter((l) => l && String(l).length >= 4)) out = out.split(String(lit)).join("[server]");
  out = out.replace(HOST_RE, "[server]").replace(APP_NAME_RE, "[server]").replace(UUID_RE, "[id]").replace(LONG_HEX_RE, "[hidden]");
  out = out.replace(EMAIL_RE, (m) => (WA_DOMAIN_RE.test(m) ? m : "[email hidden]"));
  // IPv4 addresses are internal infrastructure detail (router/dyno addresses), not WhatsApp data.
  out = out.replace(IPV4_RE, "[ip hidden]");
  return out;
}

/** Heroku platform messages -> friendly text (string), or null to hide the line entirely. */
export function friendlyPlatformEvent(message) {
  const m = String(message);
  if (/^Starting process with command/i.test(m)) return "Starting your bot…";
  if (/^State changed from starting to up/i.test(m)) return "Your bot process is running.";
  if (/^State changed from \w+ to crashed/i.test(m)) return "The bot process crashed. It will be restarted automatically.";
  if (/^Process exited with status (\d+)/i.test(m)) { const code = m.match(/status (\d+)/i)[1]; return code === "0" ? "The bot process stopped." : `The bot process stopped unexpectedly (exit code ${code}).`; }
  if (/^Stopping all processes/i.test(m)) return "Stopping your bot…";
  if (/^Error R14|Memory quota exceeded/i.test(m) || /\bR1[4-5]\b/.test(m)) return "The bot is using more memory than its server allows.";
  if (/\bH1[0-9]\b|\bH2[0-9]\b/.test(m)) return null; // router errors carry request details
  return null; // everything else the platform says (releases, config changes, builds, scaling, router) is internal
}

export function toUserLines(rawLines, { redact = (s) => s, literals = [], limit = 300 } = {}) {
  const out = [];
  for (const raw of withoutSessionDumps(rawLines)) {
    const { message, source, proc } = parseLogLine(raw);
    if (!message) continue;
    let text;
    if (source === "heroku" || source === "app" && /^api$/i.test(proc)) {
      text = friendlyPlatformEvent(message);
      if (!text) continue;
    } else {
      text = message;
      if (/IS PINGING/i.test(text)) text = text.replace(/IS PINGING\s+\S+/i, "IS PINGING");
    }
    text = scrubForUser(redact(text), literals);
    out.push({ t: ERROR_LINE_RE.test(message) || /crashed|stopped unexpectedly/i.test(text) ? "err" : "out", l: text.length > 2000 ? `${text.slice(0, 2000)}\u2026` : text });
  }
  return out.slice(-limit);
}

/** Friendly build/deploy error for users: no build log excerpts that could carry internal names or addresses. */
export function userSafeError(message, literals = []) {
  return scrubForUser(String(message || ""), literals).slice(0, 300);
}
