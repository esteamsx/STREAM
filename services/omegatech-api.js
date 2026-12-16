import { deepFind, parseDuration, pickMediaUrl, pickText, DURATION_KEYS, TITLE_KEYS } from "./emmy-api.js";

const DEFAULT_BASE_URL = "https://api.omegatech.app";
const DEFAULT_TIMEOUT_MS = 25000;
const UA = "Mozilla/5.0 (compatible; ESTeamsTV/1.0; +https://esteamstv.devs.surf)";

function baseUrl() {
  return String(process.env.OMEGATECH_API_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
}

function fail(message, status = 502) {
  return Object.assign(new Error(message), { status, provider: "omegatech" });
}

async function omegaGet(path, params, { timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params || {})) {
    if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  }
  const url = `${baseUrl()}${path}?${query}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response;
  let body;
  try {
    response = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": UA },
      signal: controller.signal,
    });
    const text = await response.text();
    try { body = text ? JSON.parse(text) : null; } catch { body = null; }
  } catch (err) {
    const timedOut = err?.name === "AbortError" || err?.name === "TimeoutError";
    throw fail(timedOut ? "OmegaTech timed out." : "Could not reach OmegaTech.");
  } finally {
    clearTimeout(timer);
  }

  const message = body && typeof body === "object" && (body.error || body.message);
  if (!response.ok || body?.success === false || body?.status === false) {
    throw fail(typeof message === "string" && message ? message : `OmegaTech responded ${response.status}.`);
  }
  if (!body || typeof body !== "object") throw fail("OmegaTech returned an unreadable response.");
  return body.data !== undefined ? body.data : body.result !== undefined ? body.result : body;
}

function videoIdFrom(url) {
  const value = String(url || "");
  const match = [
    /youtube\.com\/watch\?(?:.*&)?v=([a-zA-Z0-9_-]{11})/i,
    /music\.youtube\.com\/watch\?(?:.*&)?v=([a-zA-Z0-9_-]{11})/i,
    /youtu\.be\/([a-zA-Z0-9_-]{11})/i,
    /youtube\.com\/(?:embed|shorts|v)\/([a-zA-Z0-9_-]{11})/i,
  ].map((pattern) => value.match(pattern)).find(Boolean);
  return match?.[1] || null;
}

function media(result, kind, input) {
  return pickMediaUrl(result, kind, input) || deepFind(result, kind === "audio"
    ? ["audioUrl", "audio_url", "mp3Url", "mp3_url", "downloadUrl", "download_url"]
    : ["videoUrl", "video_url", "mp4Url", "mp4_url", "downloadUrl", "download_url"]);
}

export async function fetchOmegaYoutubeMp3(videoUrl) {
  const videoId = videoIdFrom(videoUrl);
  if (!videoId) throw fail("Could not extract a YouTube video id for OmegaTech.", 400);
  const result = await omegaGet("/api/download/play", { action: "download", videoId, format: "mp3" });
  const audioUrl = media(result, "audio", videoUrl);
  if (!audioUrl) throw fail("OmegaTech returned no MP3 link.");
  return {
    title: pickText(result, TITLE_KEYS) || "Untitled",
    thumbnail: pickMediaUrl(result, "thumb", videoUrl),
    duration: parseDuration(deepFind(result, DURATION_KEYS)),
    download: audioUrl,
    audioTranscodeUrl: null,
  };
}

export async function fetchOmegaYoutubeMp4(videoUrl, quality = "720") {
  const result = await omegaGet("/api/download/ytultra", { action: "download", url: videoUrl });
  const videoUrlResult = media(result, "video", videoUrl);
  if (!videoUrlResult) throw fail("OmegaTech returned no MP4 link.");
  return {
    title: pickText(result, TITLE_KEYS) || "Untitled",
    thumbnail: pickMediaUrl(result, "thumb", videoUrl),
    duration: parseDuration(deepFind(result, DURATION_KEYS)),
    quality: String(quality),
    download: videoUrlResult,
    fallbackAudioUrl: media(result, "audio", videoUrl),
    forceMux: false,
  };
}

export function __omegaVideoIdForTests(url) {
  return videoIdFrom(url);
}
