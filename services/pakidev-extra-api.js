import { assertPublicHttpUrl } from "./url-safety.js";

const DEFAULT_BASE_URL = "https://api.pakidev.com/v1";
const USER_AGENT = "Mozilla/5.0 (compatible; ESTeamsTV/1.0; +https://esteamstv.devs.surf)";
const MAX_JSON_BYTES = 6 * 1024 * 1024;
const MAX_MEDIA_BYTES = 16 * 1024 * 1024;
let urlCheck = assertPublicHttpUrl;

function fail(message, status = 502) {
  return Object.assign(new Error(message), { status, provider: "pakidev" });
}

export function __setPakidevExtraUrlCheckForTests(fn) {
  urlCheck = fn || assertPublicHttpUrl;
}

function configuredKey() {
  return String(process.env.PAKIDEV_API_KEY || "").trim();
}

function makeRequestUrl(path, params) {
  const cleanPath = String(path || "").replace(/^\/+/, "");
  if (!/^[a-z0-9]+(?:[/-][a-z0-9]+)*$/i.test(cleanPath) || cleanPath.includes("..")) {
    throw fail("That PakiDev endpoint is not available.", 404);
  }
  const base = String(process.env.PAKIDEV_API_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
  const url = new URL(`${base}/${cleanPath}`);
  for (const [name, value] of Object.entries(params || {})) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(name, String(value));
  }
  return url;
}

function responseError(status) {
  if (status === 400 || status === 404 || status === 422) {
    return fail("The provider could not process those inputs. Check the endpoint documentation and try again.", 404);
  }
  if (status === 401 || status === 403) {
    console.error("pakidev extra endpoint rejected the configured key (check PAKIDEV_API_KEY)");
    return fail("The PakiDev service is temporarily unavailable.", 503);
  }
  if (status === 429) return fail("The PakiDev service is busy. Try again shortly.", 503);
  return fail("The PakiDev service could not process that request.", 502);
}

async function readLimited(response, maxBytes) {
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    await response.body?.cancel().catch(() => {});
    throw fail("The provider response is too large to return.", 502);
  }
  if (!response.body) return Buffer.alloc(0);
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel().catch(() => {});
        throw fail("The provider response is too large to return.", 502);
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, size);
}

function parseJsonEnvelope(buffer) {
  let body;
  try { body = JSON.parse(buffer.toString("utf8")); } catch { throw fail("The provider returned an unreadable response.", 502); }
  if (!body || typeof body !== "object" || body.ok === false) {
    throw fail("The provider could not process that request.", 502);
  }
  const data = body.data !== undefined ? body.data : body.result;
  if (data === undefined || data === null) throw fail("The provider returned an empty result.", 502);
  return data;
}

function detectMediaType(contentType, buffer) {
  const supplied = String(contentType || "").split(";")[0].trim().toLowerCase();
  if (["image/png", "image/jpeg", "image/webp", "image/gif", "video/mp4", "video/webm", "audio/wav", "audio/x-wav", "audio/mpeg", "audio/ogg", "audio/webm"].includes(supplied)) {
    return supplied === "audio/x-wav" ? "audio/wav" : supplied;
  }
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "image/png";
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  if (buffer.length >= 6 && (buffer.toString("ascii", 0, 6) === "GIF87a" || buffer.toString("ascii", 0, 6) === "GIF89a")) return "image/gif";
  if (buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  if (buffer.length >= 12 && buffer.toString("ascii", 4, 8) === "ftyp") return "video/mp4";
  if (buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WAVE") return "audio/wav";
  if (buffer.length >= 3 && buffer.toString("ascii", 0, 3) === "ID3") return "audio/mpeg";
  if (buffer.length >= 4 && buffer.toString("ascii", 0, 4) === "OggS") return "audio/ogg";
  return null;
}

/**
 * Call a fixed PakiDev endpoint selected by the site's static allowlist.
 * Returns { kind: 'json', data } or, when the provider returns media,
 * { kind: 'media', buffer, contentType }. Results are deliberately not cached
 * because this client can carry personal inputs or one-time share/mail tokens.
 */
export async function requestPakidevExtra(path, params = {}, { responseMode = "json", timeoutMs = 30000, maxBytes } = {}) {
  const key = configuredKey();
  if (!key) throw fail("The PakiDev service is not configured.", 503);

  const url = makeRequestUrl(path, params);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response;
  let bytes;
  try {
    response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: responseMode === "json" ? "application/json" : "application/json, image/*, video/*, audio/*",
        "User-Agent": USER_AGENT,
        "x-api-key": key,
      },
      signal: controller.signal,
    });
    const cap = maxBytes || (responseMode === "json" ? MAX_JSON_BYTES : MAX_MEDIA_BYTES);
    bytes = await readLimited(response, cap);
  } catch (err) {
    if (err && err.status) throw err;
    const timedOut = err && (err.name === "AbortError" || err.name === "TimeoutError");
    console.error(`pakidev extra endpoint failed path=${path}: ${timedOut ? "timeout" : "network error"}`);
    throw fail(timedOut ? "The PakiDev service timed out." : "Could not reach the PakiDev service right now.", 502);
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    console.error(`pakidev extra upstream status=${response.status} path=${path}`);
    throw responseError(response.status);
  }

  const contentType = response.headers.get("content-type") || "";
  if (contentType.toLowerCase().includes("json")) {
    return { kind: "json", data: parseJsonEnvelope(bytes) };
  }
  if (responseMode === "json") {
    throw fail("The provider returned an unexpected non-JSON response.", 502);
  }
  const safeContentType = detectMediaType(contentType, bytes);
  if (!safeContentType) throw fail("The provider returned an unsupported media type.", 502);
  return { kind: "media", buffer: bytes, contentType: safeContentType };
}

export async function validatePakidevUrlInputs(params, fields = []) {
  for (const field of fields) {
    const value = params[field];
    if (!value) continue;
    try {
      await urlCheck(value);
    } catch (err) {
      throw Object.assign(new Error(err && err.message === "Could not resolve that URL's host." ? err.message : "That URL is not allowed."), { status: 400 });
    }
  }
}
