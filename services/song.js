import ytsearch from "yt-search";
import { fetchYoutubeMp3, fetchYoutubeMp4 } from "./youtube-downloader.js";
import { emmyGet } from "./emmy-api.js";

async function findVideo(query) {
  try {
    const result = await emmyGet("y2mate-search", { query });
    const videos = Array.isArray(result) ? result : result && Array.isArray(result.results) ? result.results : [];
    const match = videos.find((item) => item && /^[\w-]{11}$/.test(String(item.videoId || "")));
    if (match) {
      return {
        url: `https://www.youtube.com/watch?v=${match.videoId}`,
        title: typeof match.title === "string" ? match.title : "",
        thumbnail: match.thumb_webp || match.thumbnail || null,
      };
    }
  } catch {
    // Keep the existing search path available when the provider is unavailable.
  }

  const searched = await ytsearch(query).catch(() => null);
  const video = searched && searched.videos && searched.videos[0];
  if (!video) {
    throw Object.assign(new Error("Could not find a match for that search."), { status: 404 });
  }
  return video;
}

export async function fetchMp3ByQuery(query) {
  const video = await findVideo(query);
  const result = await fetchYoutubeMp3(video.url);
  return {
    title: result.title || video.title || "Untitled",
    thumbnail: result.thumbnail || video.thumbnail || null,
    audioUrl: result.audioUrl,
    audioFallbackUrl: result.directAudioUrl || null,
  };
}

export async function fetchMp4ByQuery(query) {
  const video = await findVideo(query);
  const result = await fetchYoutubeMp4(video.url);
  return {
    title: result.title || video.title || "Untitled",
    thumbnail: result.thumbnail || video.thumbnail || null,
    videoUrl: result.videoUrl,
    fallbackVideoUrl: result.fallbackVideoUrl,
    fallbackAudioUrl: result.fallbackAudioUrl,
    forceMux: result.forceMux,
  };
}
