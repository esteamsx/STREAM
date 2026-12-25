import ytsearch from "yt-search";
import { assertPublicHttpUrl } from "./url-safety.js";
import { probeMedia } from "./media-extract.js";

const PRINCE_API_BASE = "https://api.princetechn.com/downloader";
// Gifted Tech's own hosted mirror (confirmed as one of their live products; see github.com/mauricegift).
// Only the mp3 ("yta") and search ("yts") paths were given to us and verified to exist; "ytv" for mp4 follows
// Gifted's own documented yta/ytv naming convention (api.gifted.co.ke/downloader) but was not itself confirmed
// live, since this environment cannot make outbound requests with real query parameters to test it.
const GIFTED_API_BASE = "https://mcow.gifted.eu.cc/api";
const REQUEST_TIMEOUT_MS = 30000;

function fail(message, status = 502) {
  return Object.assign(new Error(message), { status });
}

// API users only ever see these neutral messages; the real reason is written to the server log.
const UNAVAILABLE = "The download service is temporarily unavailable. Please try again shortly.";
const UNPROCESSABLE = "We couldn't prepare a download for this video. Please try again or choose another one.";
function providerFail(reason, message = UNPROCESSABLE) {
  console.error("[youtube-download]", reason);
  return fail(message);
}

async function findVideo(query) {
  const searched = await ytsearch(query).catch(() => null);
  const video = searched && searched.videos && searched.videos[0];
  if (!video) throw fail("Could not find a match for that search.", 404);
  return video;
}

async function fetchJson(url, label) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response;
  try {
    response = await fetch(url, { headers: { Accept: "application/json" }, signal: controller.signal });
  } catch (err) {
    throw providerFail(`${label}: ${err && err.name === "AbortError" ? "timeout" : "unreachable"}`, UNAVAILABLE);
  } finally {
    clearTimeout(timer);
  }
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw providerFail(`${label}: unreadable response (HTTP ${response.status})`, UNAVAILABLE);
  }
  return { response, payload };
}

// Finds a usable download link and label in a JSON body without assuming one exact shape -- used for Gifted,
// whose real response format this environment could not fetch and confirm (see the note above GIFTED_API_BASE).
function dig(node, depth = 0) {
  if (!node || typeof node !== "object" || depth > 4) return {};
  let found = {};
  for (const [key, value] of Object.entries(node)) {
    if (typeof value === "string" && /^https?:\/\//i.test(value) && /url|link|download/i.test(key) && !found.downloadUrl) {
      found.downloadUrl = value;
    } else if (typeof value === "string" && /title|filename/i.test(key) && !found.title) {
      found.title = value;
    } else if (typeof value === "string" && /thumb|cover|image/i.test(key) && !found.thumbnail) {
      found.thumbnail = value;
    } else if (value && typeof value === "object") {
      found = { ...dig(value, depth + 1), ...found };
    }
  }
  return found;
}

async function fetchPrinceResult(video, format) {
  const endpoint = format === "mp3" ? "yta" : "ytv";
  const url = new URL(`${PRINCE_API_BASE}/${endpoint}`);
  url.searchParams.set("apikey", "prince");
  url.searchParams.set("url", video.url);

  const { response, payload } = await fetchJson(url, "primary provider");
  const result = payload && payload.result;
  const downloadUrl = result && (result.download_url || result.downloadUrl);
  if (!response.ok || payload.success !== true || typeof downloadUrl !== "string" || !downloadUrl.trim()) {
    throw providerFail(`primary provider: rejected the video (HTTP ${response.status})`);
  }

  return {
    downloadUrl,
    title: typeof result.title === "string" && result.title.trim() ? result.title : null,
    thumbnail: typeof result.thumbnail === "string" && result.thumbnail.trim() ? result.thumbnail : null,
  };
}

async function fetchGiftedResult(video, format) {
  const endpoint = format === "mp3" ? "yta" : "ytv";
  const url = new URL(`${GIFTED_API_BASE}/${endpoint}`);
  url.searchParams.set("url", video.url);

  const { response, payload } = await fetchJson(url, "fallback provider");
  const found = dig(payload);
  if (!response.ok || !found.downloadUrl) {
    throw providerFail(`fallback provider: rejected the video (HTTP ${response.status})`);
  }
  return { downloadUrl: found.downloadUrl, title: found.title || null, thumbnail: found.thumbnail || null };
}

/**
 * Prince Tech first; only on an actual failure (bad response, timeout, unreachable, or an unusable/dead link)
 * does this fall back to Gifted. A provider that answers but with nothing we can verify playable never reaches
 * the caller -- both attempts go through the same safe-link and probeMedia checks before anything is trusted.
 */
async function fetchResult(video, format) {
  let lastError;
  for (const attempt of [fetchPrinceResult, fetchGiftedResult]) {
    try {
      const picked = await attempt(video, format);
      await assertPublicHttpUrl(picked.downloadUrl);
      if (!(await probeMedia(picked.downloadUrl))) throw providerFail(`${attempt === fetchPrinceResult ? "primary" : "fallback"} provider: returned a dead link`);
      return {
        title: picked.title || video.title || "Untitled",
        thumbnail: picked.thumbnail || video.thumbnail || null,
        downloadUrl: picked.downloadUrl,
      };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

export async function fetchPrinceMp3ByQuery(query) {
  const video = await findVideo(query);
  const result = await fetchResult(video, "mp3");
  return {
    title: result.title,
    thumbnail: result.thumbnail,
    audioUrl: result.downloadUrl,
    audioFallbackUrl: null,
  };
}

export async function fetchPrinceMp4ByQuery(query) {
  const video = await findVideo(query);
  const result = await fetchResult(video, "mp4");
  return {
    title: result.title,
    thumbnail: result.thumbnail,
    videoUrl: result.downloadUrl,
    fallbackVideoUrl: null,
    fallbackAudioUrl: null,
    forceMux: false,
  };
}
