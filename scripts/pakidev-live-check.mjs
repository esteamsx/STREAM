/*
 * Live check for the PakiDev integration. Run this on YOUR server (or laptop) where api.pakidev.com is reachable:
 *
 *   PAKIDEV_API_KEY=sk_live_... node scripts/pakidev-live-check.mjs
 *
 * Optional: TEST_YOUTUBE_URL, PAKIDEV_YT_PATHS (comma list of endpoint names to try).
 * The key is read from the environment, sent only as a header, and never printed.
 */
import { pakidevRequest, isPakidevConfigured } from "../services/pakidev-api.js";
import { pickMediaUrl, probeMedia } from "../services/media-extract.js";
import { fetchYoutubeMp3, fetchYoutubeMp4 } from "../services/youtube-downloader.js";

if (!isPakidevConfigured()) {
  console.error("Set PAKIDEV_API_KEY in the environment first.");
  process.exit(2);
}

const YT = process.env.TEST_YOUTUBE_URL || "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
const paths = String(process.env.PAKIDEV_YT_PATHS || "youtube").split(",").map((s) => s.trim()).filter(Boolean);
let failures = 0;

function shape(data) {
  if (!data || typeof data !== "object") return typeof data;
  return Object.keys(data).slice(0, 10).join(", ");
}

console.log("== Raw PakiDev YouTube endpoints");
for (const path of paths) {
  for (const [label, params] of [["mp3", { url: YT, format: "mp3" }], ["720", { url: YT, format: "720" }], ["no format", { url: YT }]]) {
    const started = Date.now();
    try {
      const data = await pakidevRequest(path, params, { cacheMs: 0, timeoutMs: 45000 });
      const audio = pickMediaUrl(data, "audio", YT);
      const video = pickMediaUrl(data, "video", YT);
      const live = audio ? await probeMedia(audio) : video ? await probeMedia(video) : false;
      console.log(`  ${live ? "OK  " : "WARN"} ${path} [${label}] ${Date.now() - started}ms fields: ${shape(data)} audio:${!!audio} video:${!!video} downloadable:${live}`);
    } catch (err) {
      failures += 1;
      console.log(`  FAIL ${path} [${label}] ${Date.now() - started}ms status=${err.status} ${err.message}`);
    }
  }
}

console.log("\n== Candidate endpoints for future Developer API additions (documented on api.pakidev.com)");
const candidates = [
  ["tempmail/domains", {}],
  ["translate", { text: "Hello", to: "fr" }],
  ["football", { live: 1 }],
  ["cricket", {}],
  ["iptv", {}],
];
for (const [path, params] of candidates) {
  const started = Date.now();
  try {
    const data = await pakidevRequest(path, params, { cacheMs: 0, timeoutMs: 30000 });
    console.log(`  OK   ${path} ${Date.now() - started}ms fields: ${shape(data)}`);
  } catch (err) {
    console.log(`  FAIL ${path} ${Date.now() - started}ms status=${err.status} ${err.message}`);
  }
}

console.log("\n== End-to-end through the website downloader");
for (const [label, run] of [["MP3", () => fetchYoutubeMp3(YT)], ["MP4 720", () => fetchYoutubeMp4(YT, "720")], ["MP4 360", () => fetchYoutubeMp4(YT, "360")]]) {
  const started = Date.now();
  try {
    const out = await run();
    const link = out.audioUrl || out.videoUrl;
    console.log(`  OK   ${label} ${Date.now() - started}ms title="${String(out.title).slice(0, 40)}" host=${new URL(link).host} mux=${!!out.forceMux}`);
  } catch (err) {
    failures += 1;
    console.log(`  FAIL ${label} ${Date.now() - started}ms status=${err.status} ${err.message}`);
  }
}

console.log(failures ? `\n${failures} check(s) failed. Failed raw calls fall back to the next step or to ytdl-core; read the lines above.` : "\nAll checks passed.");
process.exit(failures ? 1 : 0);
