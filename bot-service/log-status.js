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

export function toDisplayLines(rawLines, redact, limit = 300) {
  const out = [];
  for (const raw of rawLines) {
    const { message, source } = parseLogLine(raw);
    if (!message) continue;
    if (source === "heroku" && /^(Stopping all processes|Cleaning up|Unidling|Idling)/i.test(message)) continue;
    let line = redact(message);
    if (/IS PINGING/i.test(line)) line = line.replace(/IS PINGING\s+\S+/i, "IS PINGING");
    out.push({ t: ERROR_LINE_RE.test(message) ? "err" : "out", l: line.length > 2000 ? `${line.slice(0, 2000)}\u2026` : line });
  }
  return out.slice(-limit);
}

export const BAN_MESSAGE = "This WhatsApp number has been banned by WhatsApp. Automatic restarts are paused to avoid repeated connection attempts.";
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
  let c = { deleteSession: 0, badMac: 0, disconnect: 0, pingFail: 0 };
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
        c = { deleteSession: 0, badMac: 0, disconnect: 0, pingFail: 0 };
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
    if (pair) { st = { ...st, status: "pairing", pairingCode: pair[1], pairingCodeAt: at || Date.now(), lastError: null }; continue; }
    if (/^Connected to\s*:/i.test(message)) {
      st = { ...st, status: "connected", connectedAt: at || Date.now(), lastError: null, pairingCode: null, pairingCodeAt: null };
      c = { deleteSession: 0, badMac: 0, disconnect: 0, pingFail: 0 };
      continue;
    }
    if (/Delete Session and Scan again/i.test(message)) {
      if (++c.deleteSession >= 3) st = { ...st, status: "needs_repair", lastError: "Session invalid, restart to get a new pairing code." };
      continue;
    }
    if (/Bad MAC|Failed to decrypt message with any known session/i.test(message)) {
      if (++c.badMac >= 3) st = { ...st, status: "needs_repair", lastError: "Session out of sync with WhatsApp (messages failing to decrypt), restart to get a new pairing code." };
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
