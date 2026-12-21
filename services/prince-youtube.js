import ytsearch from "yt-search";
import { assertPublicHttpUrl } from "./url-safety.js";
import { probeMedia } from "./media-extract.js";

const PRINCE_API_BASE = "https://api.princetechn.com/downloader";
const REQUEST_TIMEOUT_MS = 30000;

function fail(message, status = 502) {
  return Object.assign(new Error(message), { status });
}

async function findVideo(query) {
  const searched = await ytsearch(query).catch(() => null);
  const video = searched && searched.videos && searched.videos[0];
  if (!video) throw fail("Could not find a match for that search.", 404);
  return video;
}

async function fetchPrinceResult(video, format) {
  const endpoint = format === "mp3" ? "yta" : "ytv";
  const url = new URL(`${PRINCE_API_BASE}/${endpoint}`);
  url.searchParams.set("apikey", "prince");
  url.searchParams.set("url", video.url);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response;
  try {
    response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
  } catch (err) {
    throw fail(err && err.name === "AbortError"
      ? "PrinceTech download request timed out."
      : "Could not reach the PrinceTech download service.");
  } finally {
    clearTimeout(timer);
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw fail("PrinceTech returned an unreadable response.");
  }

  const result = payload && payload.result;
  const downloadUrl = result && (result.download_url || result.downloadUrl);
  if (!response.ok || payload.success !== true || typeof downloadUrl !== "string" || !downloadUrl.trim()) {
    throw fail("PrinceTech could not process that YouTube video.");
  }

  try {
    await assertPublicHttpUrl(downloadUrl);
  } catch {
    throw fail("PrinceTech returned a link that cannot be downloaded.");
  }
  if (!(await probeMedia(downloadUrl))) {
    throw fail("PrinceTech returned a link that is not downloadable.");
  }

  return {
    title: typeof result.title === "string" && result.title.trim() ? result.title : video.title || "Untitled",
    thumbnail: typeof result.thumbnail === "string" && result.thumbnail.trim() ? result.thumbnail : video.thumbnail || null,
    downloadUrl,
  };
}

export async function fetchPrinceMp3ByQuery(query) {
  const video = await findVideo(query);
  const result = await fetchPrinceResult(video, "mp3");
  return {
    title: result.title,
    thumbnail: result.thumbnail,
    audioUrl: result.downloadUrl,
    audioFallbackUrl: null,
  };
}

export async function fetchPrinceMp4ByQuery(query) {
  const video = await findVideo(query);
  const result = await fetchPrinceResult(video, "mp4");
  return {
    title: result.title,
    thumbnail: result.thumbnail,
    videoUrl: result.downloadUrl,
    fallbackVideoUrl: null,
    fallbackAudioUrl: null,
    forceMux: false,
  };
}
