import {
  pickMediaUrl,
  pickText,
  deepFind,
  parseDuration,
  probeMedia,
  TITLE_KEYS,
  DURATION_KEYS,
} from "./media-extract.js";
import { pakidevRequest, assertSafeMediaUrl } from "./pakidev-api.js";

/*
 * YouTube MP3 / MP4 resolver.
 * Order: PakiDev (every configured endpoint, in order) -> direct ytdl-core as the last resort.
 * Exported function names and return shapes are unchanged, so the website downloader,
 * /api/free/*, /api/v1/dev/mp3, /api/v1/dev/mp4 and /api/v1/dev/ytdl keep working as before.
 *
 * PAKIDEV_YT_PATHS (optional, comma separated) lists the PakiDev endpoint names to try, in order.
 * Default: "youtube". Run `node scripts/pakidev-live-check.mjs` to see which names work for your key.
 */

const BUDGET_MS = 55000;
const VIDEO_QUALITIES = ["144", "240", "360", "480", "720", "1080"];

function providerPaths() {
  const raw = String(process.env.PAKIDEV_YT_PATHS || "youtube");
  const list = raw.split(",").map((s) => s.trim().replace(/^\/+/, "")).filter((s) => /^[a-z0-9_\-/]{1,40}$/i.test(s));
  return list.length ? list : ["youtube"];
}

function videoIdFrom(url) {
  const match = [
    /youtube\.com\/watch\?(?:.*&)?v=([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/v\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
    /music\.youtube\.com\/watch\?(?:.*&)?v=([a-zA-Z0-9_-]{11})/,
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
  ].map((pattern) => String(url).match(pattern)).find(Boolean);
  return match ? match[1] : null;
}

export function normalizeVideoQuality(wanted) {
  const target = parseInt(wanted, 10);
  if (!Number.isFinite(target) || target <= 0) return "720";
  return VIDEO_QUALITIES.reduce((best, level) =>
    Math.abs(Number(level) - target) < Math.abs(Number(best) - target) ? level : best, "720");
}

function normalizeInput(input) {
  if (!input || !/^https?:\/\//i.test(String(input)) || String(input).length > 500) {
    throw Object.assign(new Error("Invalid URL."), { status: 400 });
  }
  const id = videoIdFrom(String(input));
  if (!id) throw Object.assign(new Error("Failed to extract a YouTube video id from that link."), { status: 400 });
  return { id, url: `https://www.youtube.com/watch?v=${id}` };
}

/* ---- reading a list of media variants (audio-only, video-only, muxed) out of a response ---- */

function mimeOf(item) {
  return String(item.mimeType || item.mime_type || item.mime || item.type || "").toLowerCase();
}

function kindOf(item) {
  const mime = mimeOf(item);
  if (item.type === "audio" || item.is_audio === true || mime.startsWith("audio/")) return "audio";
  if (item.type === "video" || mime.startsWith("video/")) return "video";
  const ext = String(item.ext || item.extension || item.format || "").toLowerCase().replace(/^\./, "");
  if (/^(mp3|m4a|aac|opus|ogg|wav)$/.test(ext)) return "audio";
  if (/^(mp4|webm|mkv)$/.test(ext)) return "video";
  return null;
}

function isMp4(item) {
  const ext = String(item.ext || item.extension || item.format || "").toLowerCase().replace(/^\./, "");
  return ext === "mp4" || mimeOf(item).startsWith("video/mp4") || (!ext && !mimeOf(item));
}

function hasSound(item) {
  const mime = mimeOf(item);
  if (/mp4a|opus|vorbis|ac-3|ec-3/.test(mime)) return true;
  return item.hasAudio === true || item.has_audio === true || (item.is_audio !== false && item.hasAudio !== false && item.has_audio !== false && item.mute !== true && item.videoOnly !== true && item.video_only !== true);
}

function qualityOf(item) {
  return parseInt(item.quality || item.qualityLabel || item.label || item.height, 10) || 0;
}

function listedVariants(data) {
  const lists = [];
  const walk = (node, depth) => {
    if (!node || typeof node !== "object" || depth > 4) return;
    if (Array.isArray(node)) {
      if (node.some((x) => x && typeof x === "object" && typeof (x.url || x.link || x.download) === "string")) lists.push(node);
      node.slice(0, 40).forEach((x) => walk(x, depth + 1));
      return;
    }
    Object.values(node).forEach((v) => walk(v, depth + 1));
  };
  walk(data, 0);
  return lists.flat().map((item) => ({ ...item, url: item.url || item.link || item.download }))
    .filter((item) => typeof item.url === "string" && /^https?:\/\//i.test(item.url));
}

function chooseListed(data, kind, targetQuality) {
  const items = listedVariants(data);
  if (!items.length) return null;
  const audios = items.filter((i) => kindOf(i) === "audio").sort((a, b) => qualityOf(b) - qualityOf(a));
  if (kind === "audio") {
    if (audios[0]) return { url: audios[0].url };
    const withSound = items.filter((i) => kindOf(i) === "video" && hasSound(i)).sort((a, b) => (qualityOf(a) || 9999) - (qualityOf(b) || 9999))[0];
    return withSound ? { url: withSound.url, viaVideo: true } : null;
  }
  const videos = items.filter((i) => kindOf(i) === "video" && isMp4(i));
  if (!videos.length) return null;
  const want = Number(targetQuality || 720);
  const best = [...videos].sort((a, b) => Math.abs(qualityOf(a) - want) - Math.abs(qualityOf(b) - want))[0];
  const silent = !hasSound(best);
  return { url: best.url, quality: qualityOf(best) || null, audioUrl: silent ? (audios[0] && audios[0].url) || null : null, silent };
}

function step({ path, params, kind, url, id, targetQuality }) {
  return {
    name: `${path}${params.format ? `:${params.format}` : ""}`,
    run: async () => {
      const data = await pakidevRequest(path, { url, ...params });
      const listed = chooseListed(data, kind, targetQuality);
      let download = listed ? listed.url : pickMediaUrl(data, kind, url);
      let audioFromVideo = !!(listed && listed.viaVideo);
      if (!download && kind === "audio") {
        const videoLink = pickMediaUrl(data, "video", url);
        if (videoLink) { download = videoLink; audioFromVideo = true; }
      }
      if (!download) {
        throw Object.assign(new Error("The service did not return a download link."), { status: 502 });
      }
      await assertSafeMediaUrl(download);
      if (!(await probeMedia(download))) {
        throw Object.assign(new Error("The service returned a link that is not downloadable."), { status: 502 });
      }
      const mux = kind === "video" && listed && listed.silent && listed.audioUrl;
      if (mux) await assertSafeMediaUrl(listed.audioUrl);
      return {
        title: pickText(data, TITLE_KEYS),
        thumbnail: pickMediaUrl(data, "thumb", url) || `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`,
        duration: parseDuration(deepFind(data, DURATION_KEYS)),
        download,
        quality: params.format && /^\d+$/.test(params.format)
          ? params.format
          : listed && listed.quality ? String(listed.quality) : null,
        audioTranscodeUrl: kind === "audio" && audioFromVideo ? download : null,
        fallbackAudioUrl: mux ? listed.audioUrl : null,
        forceMux: !!mux,
      };
    },
  };
}

function audioSteps(url, id) {
  return providerPaths().flatMap((path) => [
    step({ path, params: { format: "mp3" }, kind: "audio", url, id }),
    step({ path, params: {}, kind: "audio", url, id }),
  ]);
}

function videoSteps(url, id, quality) {
  return providerPaths().flatMap((path) => [
    step({ path, params: { format: quality }, kind: "video", url, id, targetQuality: quality }),
    step({ path, params: {}, kind: "video", url, id, targetQuality: quality }),
  ]);
}

async function runSteps(steps, { budgetMs }) {
  const started = Date.now();
  let lastError = null;
  for (const item of steps) {
    if (Date.now() - started > budgetMs) break;
    try {
      const value = await item.run();
      if (value) return value;
    } catch (err) {
      lastError = err;
      console.error(`pakidev step failed step=${item.name}: ${(err && err.message) || "error"}`);
      // A rejected key or an open circuit will not improve on the next step.
      if (err && err.status === 503) break;
    }
  }
  throw lastError || Object.assign(new Error("The download service is not responding right now."), { status: 502 });
}

async function runDirectYoutubeFallback(videoUrl, format) {
  const module = await import("@distube/ytdl-core");
  const ytdl = module.default || module;
  const info = await ytdl.getInfo(videoUrl);
  const isAudio = format === "mp3";
  const candidates = info.formats.filter((item) => isAudio
    ? item.hasAudio && !item.hasVideo
    : item.hasAudio && item.hasVideo && item.container === "mp4");
  candidates.sort((a, b) => (Number(b.audioBitrate || 0) + Number(b.height || 0)) - (Number(a.audioBitrate || 0) + Number(a.height || 0)));
  const chosen = candidates[0];
  if (!chosen?.url) throw new Error("YouTube did not return a compatible media format.");
  const details = info.videoDetails || {};
  return {
    title: details.title || "Untitled",
    thumbnail: details.thumbnails?.at(-1)?.url || null,
    duration: Number(details.lengthSeconds) || 0,
    download: chosen.url,
    audioTranscodeUrl: isAudio ? chosen.url : null,
  };
}

let directFallback = runDirectYoutubeFallback;
export function __setDirectFallbackForTests(fn) {
  directFallback = fn || runDirectYoutubeFallback;
}

async function resolve(steps, url, format) {
  try {
    return await runSteps(steps, { budgetMs: BUDGET_MS });
  } catch (primaryError) {
    try {
      return await directFallback(url, format);
    } catch {
      if (!primaryError.status) primaryError.status = 502;
      throw primaryError;
    }
  }
}

export async function fetchYoutubeMp3(videoUrl) {
  const { id, url } = normalizeInput(videoUrl);
  const result = await resolve(audioSteps(url, id), url, "mp3");
  return {
    title: result.title || "Untitled",
    thumbnail: result.thumbnail || null,
    duration: result.duration,
    audioUrl: result.download,
    directAudioUrl: result.audioTranscodeUrl || null,
  };
}

export async function fetchYoutubeMp4(videoUrl, quality) {
  const { id, url } = normalizeInput(videoUrl);
  const wanted = normalizeVideoQuality(quality);
  const result = await resolve(videoSteps(url, id, wanted), url, "mp4");
  return {
    title: result.title || "Untitled",
    thumbnail: result.thumbnail || null,
    duration: result.duration,
    quality: result.quality || wanted,
    videoUrl: result.download,
    fallbackVideoUrl: result.forceMux ? result.download : null,
    fallbackAudioUrl: result.fallbackAudioUrl || null,
    forceMux: !!result.forceMux,
  };
}
