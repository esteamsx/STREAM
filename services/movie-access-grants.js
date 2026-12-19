import crypto from "node:crypto";

const PLAYBACK_GRANT_TTL_MS = 6 * 60 * 60 * 1000;

function normalizedSelection(input = {}) {
  const subjectId = String(input.subjectId || "");
  const slug = String(input.slug || "");
  const season = String(Math.min(99, Math.max(1, Math.floor(Number(input.season ?? input.se)) || 1)));
  const episode = String(Math.min(999, Math.max(1, Math.floor(Number(input.episode ?? input.ep)) || 1)));
  const resolution = String(input.resolution ?? input.res ?? "").replace(/p$/i, "");
  if (!/^[A-Za-z0-9_-]{2,64}$/.test(subjectId) || !/^[A-Za-z0-9._~-]{2,160}$/.test(slug) || !/^(?:360|480|720|1080)$/.test(resolution)) return null;
  return { subjectId, slug, season, episode, resolution };
}

function signMoviePlaybackGrant({ uid, selection, action = "play", key, now = Date.now() }) {
  if (!key || !uid || !selection || !["play", "download"].includes(action)) return null;
  const normalized = normalizedSelection(selection);
  if (!normalized) return null;
  const payload = Buffer.from(JSON.stringify({
    uid: String(uid),
    action,
    ...normalized,
    exp: Number(now) + PLAYBACK_GRANT_TTL_MS,
    nonce: crypto.randomBytes(12).toString("hex"),
  })).toString("base64url");
  const signature = crypto.createHmac("sha256", String(key)).update(payload).digest("base64url");
  return payload + "." + signature;
}

function verifyMoviePlaybackGrant(token, { uid, selection, action = "play", key, now = Date.now() } = {}) {
  if (!token || !key || !uid || !selection || !["play", "download"].includes(action)) return false;
  const [payload, signature, extra] = String(token).split(".");
  if (!payload || !signature || extra) return false;
  const expected = crypto.createHmac("sha256", String(key)).update(payload).digest();
  let actual;
  try { actual = Buffer.from(signature, "base64url"); } catch { return false; }
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return false;
  let grant;
  try { grant = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")); } catch { return false; }
  const normalized = normalizedSelection(selection);
  if (!normalized || grant.uid !== String(uid) || grant.action !== action || Number(grant.exp) <= Number(now)) return false;
  return Object.entries(normalized).every(([keyName, value]) => String(grant[keyName]) === value);
}

export { PLAYBACK_GRANT_TTL_MS, normalizedSelection, signMoviePlaybackGrant, verifyMoviePlaybackGrant };
