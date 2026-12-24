import express from "express";
import QRCode from "qrcode";
import { SimpleRateLimiter } from "../middleware/security-middleware.js";
import { extractTextFromImageUrl } from "../services/ocr.js";
import { fetchPrinceMp3ByQuery, fetchPrinceMp4ByQuery } from "../services/prince-youtube.js";
import { resolveCapcut } from "../services/capcut.js";
import { analyzeImage } from "../services/vision.js";
import { resolveFacebookVideo } from "../services/facebook.js";
import { resolveInstagramMedia, getInstagramProfile } from "../services/instagram.js";
import { resolveTikTokMedia, getTikTokProfile } from "../services/tiktok.js";
import { resolveTwitterVideo } from "../services/twitter.js";
import { searchApk } from "../services/apk.js";
import { getGoogleDriveFileInfo } from "../services/gdrive.js";
import { makeFakeWhatsAppCard, makeCaptionMeme, makeBookPage } from "../services/canvas.js";
import { askFreeAI } from "../services/ai.js";
import { searchMovie } from "../services/movies.js";
import { searchSportsTeam } from "../services/sportsdb.js";
import { getCryptoPrice } from "../services/crypto.js";
import { getWikipediaSummary } from "../services/wikipedia.js";
import { createTempInbox, listTempMessages, readTempMessage } from "../services/tempmail.js";
import { generateVideoFromPrompt } from "../services/videogen.js";
import { generateImageFromPrompt, removeImageBackground } from "../services/imagegen.js";
import { checkWhatsAppNumberViaBotService } from "../services/bot-relay.js";
import { recognizeSong } from "../services/recognition.js";
import { createShortLink, resolveShortLink } from "../services/shortener.js";
import { getWeatherForLocation } from "../services/weather.js";
import {
  getLyrics,
  getBibleVerse,
  getQuranVerse,
  getTopTechNews,
  getCurrencyRate,
  getDictionaryDefinition,
  lookupIp,
  getCountryInfo,
  getTriviaQuestion,
  getRandomJoke,
  getRandomAdvice,
  getCatFact,
  getPublicHolidays,
  getGithubUser,
  getRandomDogImage,
  getRandomQuote,
  getMinecraftServerStatus,
  getNpmPackageInfo,
  getYoutubeInfo,
  getGithubRepo,
  getAnimeInfo,
} from "../services/lookup.js";
import { signDownloadToken, inspectDownloadToken, streamProxiedFile, sanitizeFilename } from "../services/download-proxy.js";
import { pakidevRequest, assertSafeMediaUrl } from "../services/pakidev-api.js";
import { collectUrls, deepFind, parseCount, parseDuration, pickAvatarUrl, pickMediaUrl, pickText, TITLE_KEYS, AUTHOR_KEYS, DURATION_KEYS } from "../services/media-extract.js";
import { registerEmmyDevRoutes } from "./dev-api-emmy.js";
import { registerPakidevAdditionalRoutes } from "./dev-api-pakidev.js";
import { watermarkImageBuffer } from "../services/image-watermark.js";
import { generatePassword, encodeBase64, decodeBase64, hashText, translateText, captureScreenshot, getLinkPreview, buildChartUrl, makeSticker, resolveDirectUrl } from "../services/utils-tools.js";
import {
  requireAuth,
  createDevApiKey,
  listDevApiKeysForUser,
  revokeDevApiKey,
  findDevApiKeyByRawKey,
  getAccountDevApiUsage,
  checkAndIncrementAccountDevApiUsage,
  getUserProfile,
  getEffectiveDevApiPlan,
  getDevApiPlanConfig,
  DEV_API_PLANS,
  redeemBonusCode,
  getEffectiveBonusRequests,
  isAdminEmail,
  isVerificationActive,
  PREMIUM_DISCOUNT_RATE,
  discountRateFor,
} from "../services/auth.js";

const router = express.Router();

const PUBLIC_BASE = "https://esteamstv.devs.surf";
const DL_TTL_MS = 6 * 60 * 60 * 1000;

function pakiImageUrls(result, input) {
  return [...new Set(collectUrls(result)
    .filter(({ url, path }) => url !== input && /(images?|photos?|pictures?|slides?)/i.test(path) && !/(thumbnail|thumb|cover|poster|avatar)/i.test(path))
    .map(({ url }) => url))];
}

async function resolvePakiTikTokMedia(url) {
  const result = await pakidevRequest("tiktok", { url });
  const mediaType = String(result?.mediaType || "").toLowerCase();
  const imagePost = /photo|image|carousel/.test(mediaType);
  const videoUrl = imagePost ? null : pickMediaUrl(result, "video", url);
  const images = imagePost ? pakiImageUrls(result, url) : [];
  if (!videoUrl && !images.length) throw Object.assign(new Error("PakiDev returned no downloadable TikTok media."), { status: 502 });
  return {
    type: images.length ? "images" : "video",
    title: pickText(result, TITLE_KEYS) || "tiktok-media",
    author: pickText(result, AUTHOR_KEYS),
    cover: pickMediaUrl(result, "thumb", url),
    duration: parseDuration(deepFind(result, DURATION_KEYS)) || null,
    videoUrl,
    images,
  };
}

async function resolvePakiInstagramMedia(url) {
  const result = await pakidevRequest("instagram", { url });
  const mediaType = String(result?.mediaType || "").toLowerCase();
  const videoUrl = /photo|image|carousel/.test(mediaType) ? null : pickMediaUrl(result, "video", url);
  const imageUrl = videoUrl ? null : (pakiImageUrls(result, url)[0] || pickMediaUrl(result, "image", url));
  if (!videoUrl && !imageUrl) throw Object.assign(new Error("PakiDev returned no downloadable Instagram media."), { status: 502 });
  return {
    type: videoUrl ? "video" : "image",
    videoUrl,
    imageUrl,
    title: (pickText(result, ["title", "caption", "description", "text"]) || "instagram-media").replace(/\s*•.*$/, "").trim().slice(0, 120),
    caption: pickText(result, ["caption", "description", "text", ...TITLE_KEYS]) || null,
  };
}

async function resolvePakiFacebookVideo(url) {
  const result = await pakidevRequest("facebook", { url });
  const formats = (Array.isArray(result?.formats) ? result.formats : [])
    .map((format) => ({
      url: pickMediaUrl(format, "video", url),
      quality: pickText(format, ["quality", "resolution", "label", "name", "format"]) || "",
    }))
    .filter((format) => format.url);
  const rank = (quality) => {
    const pixels = Number((String(quality).match(/\d{3,4}/) || [])[0]) || 0;
    return pixels || (/\bhd\b|high|best/i.test(quality) ? 1 : 0);
  };
  formats.sort((a, b) => rank(b.quality) - rank(a.quality));
  const hd = formats[0]?.url || pickMediaUrl(result, "video", url);
  const sd = formats[1]?.url || null;
  if (!hd) throw Object.assign(new Error("PakiDev returned no downloadable Facebook video."), { status: 502 });
  return { hd, sd, title: pickText(result, TITLE_KEYS) || "facebook-video" };
}

async function resolvePakiTikTokProfile(username) {
  const handle = String(username || "").trim().replace(/^@/, "");
  if (!handle) throw Object.assign(new Error("Missing username."), { status: 400 });
  const result = await pakidevRequest("ttinfo", { username: handle });
  const profileName = pickText(result, ["uniqueId", "unique_id", "username", "handle", "nickname", "name", "displayName"]);
  const followers = parseCount(deepFind(result, ["followerCount", "followers", "fans"]));
  if (!profileName && followers === null) throw Object.assign(new Error("PakiDev returned no TikTok profile data."), { status: 502 });
  const uniqueId = pickText(result, ["uniqueId", "unique_id", "username", "handle"]) || handle;
  const nickname = pickText(result, ["nickname", "name", "displayName"]) || uniqueId;
  return {
    uniqueId,
    nickname,
    verified: deepFind(result, ["verified", "isVerified"]) === true,
    bio: pickText(result, ["signature", "bio", "description"]) || "",
    avatar: pickAvatarUrl(result),
    followers,
    following: parseCount(deepFind(result, ["followingCount", "following"])),
    likes: parseCount(deepFind(result, ["heartCount", "likeCount", "likes", "hearts", "heart"])),
    videos: parseCount(deepFind(result, ["videoCount", "videos", "posts"])),
  };
}

async function pakiFirst(label, primary, fallback) {
  try {
    return await primary();
  } catch {
    console.error(`Developer API PakiDev ${label} failed; using the existing provider fallback.`);
    return fallback();
  }
}

const DEFAULT_PROMO_NOTICE = "Visit our Channel: https://whatsapp.com/channel/0029VatAyCwFy72JdZXFPm29";
const WHATSAPP_CHANNEL_URL = "https://whatsapp.com/channel/0029VatAyCwFy72JdZXFPm29";
const TELEGRAM_CHANNEL_URL = "https://t.me/esteams_btc";

function buildChannelPromo(url, label) {
  const text = label || "Join our Channel";
  return { text, url };
}

const rpsLimitersByRate = new Map();
function getRpsLimiter(requestsPerSecond) {
  if (!rpsLimitersByRate.has(requestsPerSecond)) {
    rpsLimitersByRate.set(requestsPerSecond, new SimpleRateLimiter(requestsPerSecond, 1000));
  }
  return rpsLimitersByRate.get(requestsPerSecond);
}

const PROVIDER_KEY_PATTERN = /sk_(?:live|test)_[A-Za-z0-9]{8,}/g;

async function requireDevApiKey(req, res, next) {
  const key = req.headers["x-api-key"] || req.query.key;
  if (!key) return res.status(401).json({ error: "Missing API key. Pass it in the x-api-key header." });
  if (req.query.key && !req.headers["x-api-key"]) {
    res.set("Warning", '299 - "Passing the API key as ?key= is deprecated and less safe than the x-api-key header; it gets logged in more places. Please switch to the header."');
  }
  try {
    const found = await findDevApiKeyByRawKey(String(key));
    if (!found) return res.status(401).json({ error: "Invalid or revoked API key." });
    req.apiKeyId = found.id;
    req.apiKeyUid = found.uid;

    const ownerProfile = await getUserProfile(found.uid).catch(() => null);
    const isAdminAccount = isAdminEmail(ownerProfile && ownerProfile.email);
    const plan = isAdminAccount ? DEV_API_PLANS.max : getDevApiPlanConfig(ownerProfile);
    req.devApiPlanKey = isAdminAccount ? "max" : getEffectiveDevApiPlan(ownerProfile);
    req.devApiNoAds = !!plan.noAds;

    const originalJson = res.json.bind(res);
    res.json = (body) => {
      // Safety net: a provider credential must never reach a response, even by accident.
      if (body && typeof body === "object" && typeof body.error === "string") {
        body = { ...body, error: body.error.replace(PROVIDER_KEY_PATTERN, "[redacted]") };
      }
      if (body && typeof body === "object" && !Array.isArray(body)) {
        if (!plan.noAds) {
          body = { ...body, promo: buildChannelPromo(WHATSAPP_CHANNEL_URL, "Join our WhatsApp Channel") };
          if (res.statusCode >= 400 && typeof body.error === "string") {
            body.error = `${body.error} ${DEFAULT_PROMO_NOTICE}`;
          }
        } else if (ownerProfile && ownerProfile.devApiCustomAdsUrl) {
          body = { ...body, promo: buildChannelPromo(ownerProfile.devApiCustomAdsUrl, "Check this out") };
          if (res.statusCode >= 400 && typeof body.error === "string") {
            body.error = `${body.error} ${ownerProfile.devApiCustomAdsUrl}`;
          }
        }
      }
      return originalJson(body);
    };

    if (!isAdminAccount && !getRpsLimiter(plan.requestsPerSecond).check(found.id)) {
      return res.status(429).json({ error: "Too many requests per second for your plan." });
    }

    {
      const monthlyLimit = plan.monthlyRequests + getEffectiveBonusRequests(ownerProfile, "devapi");
      const usage = await checkAndIncrementAccountDevApiUsage(found.uid, monthlyLimit, { enforceQuota: !isAdminAccount });
      if (!isAdminAccount && !usage.allowed) {
        return res.status(429).json({
          error: "Monthly request limit reached for this account.",
          requests_this_month: usage.requestsThisMonth,
          monthly_limit: usage.monthlyLimit,
        });
      }
    }
    next();
  } catch (err) {
    console.error("dev api key check error:", err.message);
    res.status(500).json({ error: "Could not verify API key." });
  }
}

const PREMIUM_PLANS = new Set(["pro", "max"]);
function requirePremiumPlan(req, res, next) {
  if (!PREMIUM_PLANS.has(req.devApiPlanKey)) {
    return res.status(403).json({ error: "This endpoint requires a Pro or Max Developer API plan. Upgrade your plan to unlock it." });
  }
  next();
}

router.post("/api/devapi/keys", requireAuth, async (req, res) => {
  try {
    const label = ((req.body && req.body.label) || "").trim();
    if (!label) return res.status(400).json({ error: "Give the key a name first." });
    const plan = getDevApiPlanConfig(req.userProfile);
    const existing = await listDevApiKeysForUser(req.uid);
    if (existing.length >= plan.apiKeys) {
      return res.status(400).json({ error: `Your ${plan.name} plan allows up to ${plan.apiKeys} API key${plan.apiKeys === 1 ? "" : "s"}. Revoke one, or upgrade your plan.` });
    }
    const { id, rawKey } = await createDevApiKey(req.uid, label);
    res.json({ id, key: rawKey });
  } catch (err) {
    console.error("create dev api key error:", err.message);
    res.status(500).json({ error: "Could not create API key." });
  }
});

router.get("/api/devapi/keys", requireAuth, async (req, res) => {
  try {
    const planKey = getEffectiveDevApiPlan(req.userProfile);
    const plan = DEV_API_PLANS[planKey];
    const bonusRequests = getEffectiveBonusRequests(req.userProfile, "devapi");
    const monthlyLimit = plan.monthlyRequests + bonusRequests;
    const [keys, usage] = await Promise.all([
      listDevApiKeysForUser(req.uid),
      getAccountDevApiUsage(req.uid, monthlyLimit),
    ]);
    res.set("Cache-Control", "no-store");
    let planExpiresAt = null;
    if (planKey !== "free" && planKey !== "starter") planExpiresAt = req.userProfile.devApiPlanExpiresAt || null;
    else if (planKey === "starter") planExpiresAt = req.userProfile.verifiedExpiresAt || null;
    res.json({
      premiumDiscountRate: discountRateFor(req.userProfile),
      keys: keys.map((k) => ({
        id: k.id,
        label: k.label,
        last4: k.last4,
        createdAt: k.createdAt,
        lastUsedAt: k.lastUsedAt,
      })),
      usage: {
        requestsThisMonth: usage.requestsThisMonth,
        monthlyLimit: Number.isFinite(usage.monthlyLimit) ? usage.monthlyLimit : null,
        bonusRequests,
      },
      plan: {
        key: planKey,
        name: plan.name,
        apiKeys: plan.apiKeys,
        requestsPerSecond: plan.requestsPerSecond,
        monthlyRequests: Number.isFinite(plan.monthlyRequests) ? plan.monthlyRequests : null,
        noAds: plan.noAds,
        customAdsLink: plan.customAdsLink,
        expiresAt: planExpiresAt,
      },
      devApiCustomAdsUrl: req.userProfile.devApiCustomAdsUrl || null,
    });
  } catch (err) {
    console.error("list dev api keys error:", err.message);
    res.status(500).json({ error: "Could not load API keys." });
  }
});

const devApiBonusRedeemLimiter = new SimpleRateLimiter(10, 60 * 1000, (req) => req.uid).middleware();

router.post("/api/devapi/bonus-redeem", requireAuth, devApiBonusRedeemLimiter, async (req, res) => {
  try {
    const code = String((req.body && req.body.code) || "").trim();
    const result = await redeemBonusCode(req.uid, code, "devapi");
    res.json({ ok: true, amount: result.amount });
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message || "Could not redeem that code." });
  }
});

router.delete("/api/devapi/keys/:id", requireAuth, async (req, res) => {
  try {
    await revokeDevApiKey(req.uid, req.params.id);
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err.message || "Could not revoke key." });
  }
});

const ocrLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const mp3Limiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const mp4Limiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const capcutLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const facebookLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const aiLimiter = new SimpleRateLimiter(15, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const qrcodeLimiter = new SimpleRateLimiter(30, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const shortenLimiter = new SimpleRateLimiter(30, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const redirectLimiter = new SimpleRateLimiter(120, 60 * 1000, (req) => req.ip).middleware();
const weatherLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const lyricsLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const bibleLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const quranLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const technewsLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const imgscanLimiter = new SimpleRateLimiter(15, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const currencyLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const passwordLimiter = new SimpleRateLimiter(30, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const hashLimiter = new SimpleRateLimiter(30, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const screenshotLimiter = new SimpleRateLimiter(10, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const translateLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const summarizeLimiter = new SimpleRateLimiter(15, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const chartLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const linkpreviewLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const stickerLimiter = new SimpleRateLimiter(15, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const dictionaryLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const iplookupLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const countryLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const triviaLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const jokeLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const adviceLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const catfactLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const holidaysLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const githubuserLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const dogimageLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const dlLimiter = new SimpleRateLimiter(120, 60 * 1000, (req) => req.ip).middleware();
const instagramLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const movieLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const sportsteamLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const tempmailLimiter = new SimpleRateLimiter(15, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const videogenLimiter = new SimpleRateLimiter(2, 60 * 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const imagegenLimiter = new SimpleRateLimiter(10, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const bgremoveLimiter = new SimpleRateLimiter(10, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const wacheckLimiter = new SimpleRateLimiter(15, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const tiktokLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const cryptoLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const wikipediaLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const quoteLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const minecraftLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const npmLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const youtubeLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const githubrepoLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const animeLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
const shazamLimiter = new SimpleRateLimiter(10, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();

router.get("/api/v1/dev/ocr", requireDevApiKey, ocrLimiter, async (req, res) => {
  const url = String(req.query.url || "").trim();
  if (!url) return res.status(400).json({ error: "Missing url query parameter." });

  try {
    const result = await extractTextFromImageUrl(url);
    res.json({ text: result.text, confidence: result.confidence });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || "Could not extract text from that image." });
  }
});

router.get("/api/v1/dev/mp3", requireDevApiKey, mp3Limiter, async (req, res) => {
  const query = String(req.query.query || "").trim();
  if (!query) return res.status(400).json({ error: "Missing query parameter." });

  try {
    const song = await fetchPrinceMp3ByQuery(query);
    if (!song.audioUrl) throw Object.assign(new Error("No audio found for that search."), { status: 404 });
    const filename = `${sanitizeFilename(song.title)}.mp3`;
    const token = signDownloadToken({
      url: song.audioUrl,
      mime: "audio/mpeg",
      filename,
      watermark: !req.devApiNoAds,
      audioFallbackUrl: song.audioFallbackUrl || null,
      forceAudioTranscode: !!song.audioFallbackUrl,
    }, DL_TTL_MS);
    res.json({
      title: song.title,
      thumbnail: song.thumbnail,
      download_url: `${PUBLIC_BASE}/api/v1/dev/dl/${token}`,
      expires_at: new Date(Date.now() + DL_TTL_MS).toISOString(),
    });
  } catch (err) {
    res.status(err.status || 502).json({ error: (err.status && err.message) || "Could not fetch that track." });
  }
});

router.get("/api/v1/dev/mp4", requireDevApiKey, mp4Limiter, async (req, res) => {
  const query = String(req.query.query || "").trim();
  if (!query) return res.status(400).json({ error: "Missing query parameter." });

  try {
    const song = await fetchPrinceMp4ByQuery(query);
    if (!song.videoUrl) throw Object.assign(new Error("No video found for that search."), { status: 404 });
    const filename = `${sanitizeFilename(song.title)}.mp4`;
    const token = signDownloadToken({
      url: song.videoUrl,
      mime: "video/mp4",
      filename,
      watermark: !req.devApiNoAds,
      fallbackVideoUrl: song.fallbackVideoUrl || null,
      fallbackAudioUrl: song.fallbackAudioUrl || null,
      forceMux: !!song.forceMux,
    }, DL_TTL_MS);
    res.json({
      title: song.title,
      thumbnail: song.thumbnail,
      download_url: `${PUBLIC_BASE}/api/v1/dev/dl/${token}`,
      expires_at: new Date(Date.now() + DL_TTL_MS).toISOString(),
    });
  } catch (err) {
    res.status(err.status || 502).json({ error: (err.status && err.message) || "Could not fetch that video." });
  }
});

router.get("/api/v1/dev/capcut", requireDevApiKey, capcutLimiter, async (req, res) => {
  const url = String(req.query.url || "").trim();
  if (!url) return res.status(400).json({ error: "Missing url query parameter." });

  try {
    res.json(await resolveCapcut(url));
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not fetch that CapCut template." });
  }
});

router.get("/api/v1/dev/facebook", requireDevApiKey, facebookLimiter, async (req, res) => {
  const url = String(req.query.url || "").trim();
  if (!url) return res.status(400).json({ error: "Missing url query parameter." });

  try {
    const video = await pakiFirst("Facebook", async () => {
      const result = await resolvePakiFacebookVideo(url);
      await assertSafeMediaUrl(result.hd);
      if (result.sd) await assertSafeMediaUrl(result.sd);
      return result;
    }, () => resolveFacebookVideo(url));
    const filename = sanitizeFilename(video.title);
    const out = { title: video.title };
    if (video.hd) {
      out.hd_download_url = `${PUBLIC_BASE}/api/v1/dev/dl/${signDownloadToken({ url: video.hd, mime: "video/mp4", filename: `${filename}.mp4`, watermark: !req.devApiNoAds }, DL_TTL_MS)}`;
    }
    if (video.sd) {
      out.sd_download_url = `${PUBLIC_BASE}/api/v1/dev/dl/${signDownloadToken({ url: video.sd, mime: "video/mp4", filename: `${filename}-sd.mp4`, watermark: !req.devApiNoAds }, DL_TTL_MS)}`;
    }
    out.expires_at = new Date(Date.now() + DL_TTL_MS).toISOString();
    res.json(out);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not fetch that video." });
  }
});

router.get("/api/v1/dev/instagram", requireDevApiKey, instagramLimiter, async (req, res) => {
  const url = String(req.query.url || "").trim();
  if (!url) return res.status(400).json({ error: "Missing url query parameter." });

  try {
    const media = await pakiFirst("Instagram", async () => {
      const result = await resolvePakiInstagramMedia(url);
      await assertSafeMediaUrl(result.videoUrl || result.imageUrl);
      return result;
    }, () => resolveInstagramMedia(url));
    const filename = sanitizeFilename(media.title || "instagram-media");
    const out = { type: media.type, title: media.title, caption: media.caption };
    if (media.videoUrl) {
      out.download_url = `${PUBLIC_BASE}/api/v1/dev/dl/${signDownloadToken({ url: media.videoUrl, mime: "video/mp4", filename: `${filename}.mp4`, watermark: !req.devApiNoAds }, DL_TTL_MS)}`;
    } else if (media.imageUrl) {
      out.download_url = `${PUBLIC_BASE}/api/v1/dev/dl/${signDownloadToken({ url: media.imageUrl, mime: "image/jpeg", filename: `${filename}.jpg`, watermark: !req.devApiNoAds }, DL_TTL_MS)}`;
    }
    out.expires_at = new Date(Date.now() + DL_TTL_MS).toISOString();
    res.json(out);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not fetch that Instagram media." });
  }
});

router.get("/api/v1/dev/tiktok", requireDevApiKey, tiktokLimiter, async (req, res) => {
  const url = String(req.query.url || "").trim();
  if (!url) return res.status(400).json({ error: "Missing url query parameter." });

  try {
    const media = await pakiFirst("TikTok", async () => {
      const result = await resolvePakiTikTokMedia(url);
      if (result.videoUrl) await assertSafeMediaUrl(result.videoUrl);
      for (const imageUrl of result.images) await assertSafeMediaUrl(imageUrl);
      return result;
    }, () => resolveTikTokMedia(url));
    const filename = sanitizeFilename(media.title || "tiktok-media");
    const out = { type: media.type, title: media.title, author: media.author };
    if (media.videoUrl) {
      out.download_url = `${PUBLIC_BASE}/api/v1/dev/dl/${signDownloadToken({ url: media.videoUrl, mime: "video/mp4", filename: `${filename}.mp4`, watermark: !req.devApiNoAds }, DL_TTL_MS)}`;
    }
    if (media.images.length) {
      out.image_urls = media.images.map((imgUrl, i) =>
        `${PUBLIC_BASE}/api/v1/dev/dl/${signDownloadToken({ url: imgUrl, mime: "image/jpeg", filename: `${filename}-${i + 1}.jpg`, watermark: !req.devApiNoAds }, DL_TTL_MS)}`
      );
    }
    out.expires_at = new Date(Date.now() + DL_TTL_MS).toISOString();
    res.json(out);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not fetch that TikTok media." });
  }
});

const tiktokstalkLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
router.get("/api/v1/dev/tiktokstalk", requireDevApiKey, tiktokstalkLimiter, async (req, res) => {
  const username = String(req.query.username || "").trim();
  if (!username) return res.status(400).json({ error: "Missing username query parameter." });
  try {
    res.json(await pakiFirst("TikTok profile", () => resolvePakiTikTokProfile(username), () => getTikTokProfile(username)));
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not find that TikTok user." });
  }
});

const igstalkLimiter = new SimpleRateLimiter(15, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
router.get("/api/v1/dev/igstalk", requireDevApiKey, igstalkLimiter, async (req, res) => {
  const username = String(req.query.username || "").trim();
  if (!username) return res.status(400).json({ error: "Missing username query parameter." });
  try {
    res.json(await getInstagramProfile(username));
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not find that Instagram profile." });
  }
});

const twitterLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
router.get("/api/v1/dev/twitter", requireDevApiKey, twitterLimiter, async (req, res) => {
  const url = String(req.query.url || "").trim();
  if (!url) return res.status(400).json({ error: "Missing url query parameter." });
  try {
    const tweet = await resolveTwitterVideo(url);
    const filename = sanitizeFilename("twitter-video");
    res.json({
      text: tweet.text,
      thumbnail: tweet.thumbnail,
      download_url: `${PUBLIC_BASE}/api/v1/dev/dl/${signDownloadToken({ url: tweet.video, mime: "video/mp4", filename: `${filename}.mp4`, watermark: !req.devApiNoAds }, DL_TTL_MS)}`,
      expires_at: new Date(Date.now() + DL_TTL_MS).toISOString(),
    });
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not fetch that tweet's video." });
  }
});

const apkLimiter = new SimpleRateLimiter(15, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
router.get("/api/v1/dev/apk", requireDevApiKey, apkLimiter, async (req, res) => {
  const query = String(req.query.query || "").trim();
  if (!query) return res.status(400).json({ error: "Missing query parameter." });
  try {
    res.json(await searchApk(query));
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not find that app." });
  }
});

const gdriveLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
router.get("/api/v1/dev/gdrive", requireDevApiKey, gdriveLimiter, async (req, res) => {
  const url = String(req.query.url || "").trim();
  if (!url) return res.status(400).json({ error: "Missing url query parameter." });
  try {
    res.json(await getGoogleDriveFileInfo(url));
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not read that Google Drive link." });
  }
});

const downloadwebLimiter = new SimpleRateLimiter(20, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
router.get("/api/v1/dev/downloadweb", requireDevApiKey, downloadwebLimiter, async (req, res) => {
  const url = String(req.query.url || "").trim();
  if (!url) return res.status(400).json({ error: "Missing url query parameter." });
  try {
    res.json(await resolveDirectUrl(url));
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not resolve that link." });
  }
});

const bookLimiter = new SimpleRateLimiter(15, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
router.get("/api/v1/dev/book", requireDevApiKey, bookLimiter, async (req, res) => {
  const text = String(req.query.text || "").trim();
  if (!text) return res.status(400).json({ error: "Missing text query parameter." });
  try {
    let buffer = await makeBookPage(text);
    if (!req.devApiNoAds) buffer = await watermarkImageBuffer(buffer, "ES TEAMS TV").catch(() => buffer);
    res.set("Content-Type", "image/png");
    res.send(buffer);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not build that page image." });
  }
});

const fakewaLimiter = new SimpleRateLimiter(15, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
router.get("/api/v1/dev/fakewa", requireDevApiKey, fakewaLimiter, async (req, res) => {
  const name = String(req.query.name || "").trim();
  const number = String(req.query.number || "").trim();
  const status = String(req.query.status || "").trim();
  if (!name) return res.status(400).json({ error: "Missing name query parameter." });
  try {
    let buffer = await makeFakeWhatsAppCard({ name, number, status });
    if (!req.devApiNoAds) buffer = await watermarkImageBuffer(buffer, "ES TEAMS TV").catch(() => buffer);
    res.set("Content-Type", "image/png");
    res.send(buffer);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not build that image." });
  }
});

const captionLimiter = new SimpleRateLimiter(15, 60 * 1000, (req) => req.apiKeyId || req.ip).middleware();
router.get("/api/v1/dev/caption", requireDevApiKey, captionLimiter, async (req, res) => {
  const image = String(req.query.image || "").trim();
  const text = String(req.query.text || "").trim();
  if (!image || !text) return res.status(400).json({ error: "Missing image or text query parameter." });
  try {
    let buffer = await makeCaptionMeme(image, text);
    if (!req.devApiNoAds) buffer = await watermarkImageBuffer(buffer, "ES TEAMS TV").catch(() => buffer);
    res.set("Content-Type", "image/png");
    res.send(buffer);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not build that image." });
  }
});

router.post("/api/v1/dev/ai", requireDevApiKey, aiLimiter, async (req, res) => {
  const prompt = String((req.body && req.body.prompt) || "").trim();
  if (!prompt) return res.status(400).json({ error: "Missing prompt in request body." });
  if (prompt.length > 4000) return res.status(400).json({ error: "Prompt is too long (4000 character limit)." });

  try {
    const response = await askFreeAI(prompt);
    res.json({ response });
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not get a response right now." });
  }
});

router.get("/api/v1/dev/qrcode", requireDevApiKey, qrcodeLimiter, async (req, res) => {
  const text = String(req.query.text || "").trim();
  if (!text) return res.status(400).json({ error: "Missing text query parameter." });
  if (text.length > 2000) return res.status(400).json({ error: "Text is too long (2000 character limit)." });
  const size = Math.min(1000, Math.max(100, parseInt(req.query.size, 10) || 400));

  try {
    const buffer = await QRCode.toBuffer(text, { errorCorrectionLevel: "M", margin: 2, width: size });
    res.set("Content-Type", "image/png");
    res.set("Cache-Control", "no-store");
    res.send(buffer);
  } catch (err) {
    res.status(400).json({ error: "Could not generate a QR code for that input." });
  }
});

router.post("/api/v1/dev/shorten", requireDevApiKey, shortenLimiter, async (req, res) => {
  const url = String((req.body && req.body.url) || "").trim();
  if (!url) return res.status(400).json({ error: "Missing url in request body." });

  try {
    const code = await createShortLink(req.apiKeyUid, url);
    res.json({ short_url: `${PUBLIC_BASE}/s/${code}`, original_url: url });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || "Could not shorten that URL." });
  }
});

router.get("/s/:code", redirectLimiter, async (req, res) => {
  try {
    const url = await resolveShortLink(req.params.code);
    if (!url) return res.status(404).type("text/plain").send("Short link not found.");
    res.redirect(302, url);
  } catch (err) {
    res.status(500).type("text/plain").send("Could not resolve that link.");
  }
});

router.get("/api/v1/dev/weather", requireDevApiKey, weatherLimiter, async (req, res) => {
  const location = String(req.query.location || "").trim();
  if (!location) return res.status(400).json({ error: "Missing location query parameter." });

  try {
    const weather = await getWeatherForLocation(location);
    res.json(weather);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not fetch weather for that location." });
  }
});

router.get("/api/v1/dev/lyrics", requireDevApiKey, lyricsLimiter, async (req, res) => {
  const artist = String(req.query.artist || "").trim();
  const title = String(req.query.title || "").trim();
  if (!artist || !title) return res.status(400).json({ error: "Missing artist and/or title query parameter." });

  try {
    const result = await getLyrics(artist, title);
    res.json(result);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not fetch lyrics." });
  }
});

router.get("/api/v1/dev/bible", requireDevApiKey, bibleLimiter, async (req, res) => {
  const reference = String(req.query.reference || "").trim();
  if (!reference) return res.status(400).json({ error: "Missing reference query parameter." });

  try {
    const result = await getBibleVerse(reference);
    res.json(result);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not fetch that Bible reference." });
  }
});

router.get("/api/v1/dev/quran", requireDevApiKey, quranLimiter, async (req, res) => {
  const reference = String(req.query.reference || "").trim();
  if (!reference) return res.status(400).json({ error: "Missing reference query parameter." });

  try {
    const result = await getQuranVerse(reference);
    res.json(result);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not fetch that Quran reference." });
  }
});

router.get("/api/v1/dev/technews", requireDevApiKey, technewsLimiter, async (req, res) => {
  const limit = Math.min(20, Math.max(1, parseInt(req.query.limit, 10) || 10));

  try {
    const stories = await getTopTechNews(limit);
    res.json({ stories });
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not fetch tech news." });
  }
});

router.get("/api/v1/dev/imgscan", requireDevApiKey, imgscanLimiter, async (req, res) => {
  const url = String(req.query.url || "").trim();
  if (!url) return res.status(400).json({ error: "Missing url query parameter." });

  try {
    const result = await analyzeImage(url);
    res.json(result);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not analyze that image." });
  }
});

router.get("/api/v1/dev/currency", requireDevApiKey, currencyLimiter, async (req, res) => {
  const from = String(req.query.from || "").trim().toUpperCase();
  const to = String(req.query.to || "").trim().toUpperCase();
  const amount = Number(req.query.amount) || 1;
  if (!from || !to) return res.status(400).json({ error: "Missing from and/or to query parameter." });

  try {
    const result = await getCurrencyRate(from, to, amount);
    res.json(result);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not fetch that exchange rate." });
  }
});

router.get("/api/v1/dev/password", requireDevApiKey, passwordLimiter, async (req, res) => {
  try {
    const result = generatePassword(req.query.length, {
      upper: req.query.upper !== "false",
      lower: req.query.lower !== "false",
      numbers: req.query.numbers !== "false",
      symbols: req.query.symbols === "true",
    });
    res.json(result);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not generate a password." });
  }
});

router.post("/api/v1/dev/hash", requireDevApiKey, hashLimiter, async (req, res) => {
  const text = String(req.body?.text || "").trim();
  const mode = String(req.body?.mode || "hash").trim().toLowerCase();
  if (!text) return res.status(400).json({ error: "Missing text field." });

  try {
    let result;
    if (mode === "base64encode") result = encodeBase64(text);
    else if (mode === "base64decode") result = decodeBase64(text);
    else result = hashText(text, req.body?.algorithm);
    res.json(result);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not process that request." });
  }
});

router.get("/api/v1/dev/screenshot", requireDevApiKey, screenshotLimiter, async (req, res) => {
  const url = String(req.query.url || "").trim();
  if (!url) return res.status(400).json({ error: "Missing url query parameter." });

  try {
    const { buffer, contentType } = await captureScreenshot(url);
    let out = buffer;
    if (!req.devApiNoAds && contentType && contentType.startsWith("image/")) {
      try {
        out = await watermarkImageBuffer(buffer, "ES TEAMS TV");
      } catch (err) {
        out = buffer;
      }
    }
    res.set("Content-Type", contentType);
    res.send(out);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not capture that screenshot." });
  }
});

router.get("/api/v1/dev/translate", requireDevApiKey, translateLimiter, async (req, res) => {
  const text = String(req.query.text || "").trim();
  const to = String(req.query.to || "").trim();
  if (!text) return res.status(400).json({ error: "Missing text query parameter." });
  if (!to) return res.status(400).json({ error: "Missing to query parameter (target language code, e.g. es, fr, ja)." });
  if (text.length > 500) return res.status(400).json({ error: "Text is too long (500 character limit)." });

  try {
    const result = await translateText(text, req.query.from, to);
    res.json(result);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not translate that text." });
  }
});

router.post("/api/v1/dev/summarize", requireDevApiKey, summarizeLimiter, async (req, res) => {
  const text = String((req.body && req.body.text) || "").trim();
  if (!text) return res.status(400).json({ error: "Missing text in request body." });
  if (text.length > 6000) return res.status(400).json({ error: "Text is too long (6000 character limit)." });

  try {
    const prompt = `Summarize the following text in 2-4 concise sentences, output only the summary with no preamble:\n\n${text}`;
    const summary = await askFreeAI(prompt);
    res.json({ summary: summary.trim() });
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not summarize that text right now." });
  }
});

router.post("/api/v1/dev/chart", requireDevApiKey, chartLimiter, async (req, res) => {
  try {
    const body = { ...(req.body || {}) };
    if (typeof body.labels === "string") body.labels = body.labels.split(",").map((s) => s.trim()).filter(Boolean);
    if (typeof body.data === "string") body.data = body.data.split(",").map((s) => Number(s.trim())).filter((n) => !Number.isNaN(n));
    const chartUrl = buildChartUrl(body);
    res.json({ chart_url: chartUrl });
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not build that chart." });
  }
});

router.get("/api/v1/dev/linkpreview", requireDevApiKey, linkpreviewLimiter, async (req, res) => {
  const url = String(req.query.url || "").trim();
  if (!url) return res.status(400).json({ error: "Missing url query parameter." });
  try {
    const result = await getLinkPreview(url);
    res.json(result);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not preview that url." });
  }
});

router.post("/api/v1/dev/sticker", requireDevApiKey, stickerLimiter, async (req, res) => {
  const imageUrl = String((req.body && req.body.image_url) || "").trim();
  if (!imageUrl) return res.status(400).json({ error: "Missing image_url in request body." });
  try {
    const { buffer, contentType } = await makeSticker(imageUrl);
    res.set("Content-Type", contentType);
    res.send(buffer);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not create that sticker." });
  }
});

router.post("/api/v1/dev/shazam", requireDevApiKey, requirePremiumPlan, shazamLimiter, async (req, res) => {
  const mediaUrl = String((req.body && req.body.url) || "").trim();
  if (!mediaUrl) return res.status(400).json({ error: "Missing url in request body." });
  try {
    const result = await recognizeSong(mediaUrl);
    res.json(result);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not recognize that media." });
  }
});

router.get("/api/v1/dev/dictionary", requireDevApiKey, dictionaryLimiter, async (req, res) => {
  const word = String(req.query.word || "").trim();
  if (!word) return res.status(400).json({ error: "Missing word query parameter." });

  try {
    const result = await getDictionaryDefinition(word);
    res.json(result);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not fetch a definition for that word." });
  }
});

router.get("/api/v1/dev/iplookup", requireDevApiKey, iplookupLimiter, async (req, res) => {
  const ip = String(req.query.ip || "").trim();
  if (!ip) return res.status(400).json({ error: "Missing ip query parameter." });

  try {
    const result = await lookupIp(ip);
    res.json(result);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not look up that IP address." });
  }
});

router.get("/api/v1/dev/country", requireDevApiKey, countryLimiter, async (req, res) => {
  const name = String(req.query.name || "").trim();
  if (!name) return res.status(400).json({ error: "Missing name query parameter." });

  try {
    const result = await getCountryInfo(name);
    res.json(result);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not find that country." });
  }
});

router.get("/api/v1/dev/trivia", requireDevApiKey, triviaLimiter, async (req, res) => {
  const category = String(req.query.category || "").trim();
  const difficulty = String(req.query.difficulty || "").trim();

  try {
    const result = await getTriviaQuestion(category, difficulty);
    res.json(result);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not fetch a trivia question." });
  }
});

router.get("/api/v1/dev/joke", requireDevApiKey, jokeLimiter, async (req, res) => {
  try {
    const result = await getRandomJoke();
    res.json(result);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not fetch a joke." });
  }
});

router.get("/api/v1/dev/advice", requireDevApiKey, adviceLimiter, async (req, res) => {
  try {
    const result = await getRandomAdvice();
    res.json(result);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not fetch advice." });
  }
});

router.get("/api/v1/dev/catfact", requireDevApiKey, catfactLimiter, async (req, res) => {
  try {
    const result = await getCatFact();
    res.json(result);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not fetch a cat fact." });
  }
});

router.get("/api/v1/dev/holidays", requireDevApiKey, holidaysLimiter, async (req, res) => {
  const year = String(req.query.year || "").trim();
  const country = String(req.query.country || "").trim();
  if (!year || !country) return res.status(400).json({ error: "Missing year and/or country query parameter." });
  try {
    const result = await getPublicHolidays(year, country);
    res.json({ holidays: result });
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not fetch public holidays." });
  }
});

router.get("/api/v1/dev/githubuser", requireDevApiKey, githubuserLimiter, async (req, res) => {
  const username = String(req.query.username || "").trim();
  if (!username) return res.status(400).json({ error: "Missing username query parameter." });
  try {
    const result = await getGithubUser(username);
    res.json(result);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not find that GitHub user." });
  }
});

router.get("/api/v1/dev/dogimage", requireDevApiKey, dogimageLimiter, async (req, res) => {
  try {
    const result = await getRandomDogImage();
    res.json(result);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not fetch a dog image." });
  }
});

router.get("/api/v1/dev/quote", requireDevApiKey, quoteLimiter, async (req, res) => {
  try {
    const result = await getRandomQuote();
    res.json(result);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not fetch a quote." });
  }
});

router.get("/api/v1/dev/minecraft", requireDevApiKey, minecraftLimiter, async (req, res) => {
  const address = String(req.query.address || "").trim();
  if (!address) return res.status(400).json({ error: "Missing address query parameter." });
  try {
    const result = await getMinecraftServerStatus(address);
    res.json(result);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not check that server." });
  }
});

router.get("/api/v1/dev/npm", requireDevApiKey, npmLimiter, async (req, res) => {
  const packageName = String(req.query.package || "").trim();
  if (!packageName) return res.status(400).json({ error: "Missing package query parameter." });
  try {
    const result = await getNpmPackageInfo(packageName);
    res.json(result);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not find that npm package." });
  }
});

router.get("/api/v1/dev/youtube", requireDevApiKey, youtubeLimiter, async (req, res) => {
  const url = String(req.query.url || "").trim();
  if (!url) return res.status(400).json({ error: "Missing url query parameter." });
  try {
    const result = await getYoutubeInfo(url);
    res.json(result);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not fetch that video's info." });
  }
});

router.get("/api/v1/dev/githubrepo", requireDevApiKey, githubrepoLimiter, async (req, res) => {
  const repo = String(req.query.repo || "").trim();
  if (!repo) return res.status(400).json({ error: "Missing repo query parameter." });
  try {
    const result = await getGithubRepo(repo);
    res.json(result);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not find that repo." });
  }
});

router.get("/api/v1/dev/anime", requireDevApiKey, animeLimiter, async (req, res) => {
  const query = String(req.query.query || "").trim();
  if (!query) return res.status(400).json({ error: "Missing query parameter." });
  try {
    const result = await getAnimeInfo(query);
    res.json(result);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not find that anime." });
  }
});

router.get("/api/v1/dev/movie", requireDevApiKey, movieLimiter, async (req, res) => {
  const query = String(req.query.query || "").trim();
  if (!query) return res.status(400).json({ error: "Missing query parameter." });
  try {
    const movie = await searchMovie(query);
    res.json(movie);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not find that movie." });
  }
});

router.get("/api/v1/dev/crypto", requireDevApiKey, cryptoLimiter, async (req, res) => {
  const coin = String(req.query.coin || "").trim();
  if (!coin) return res.status(400).json({ error: "Missing coin query parameter." });
  try {
    const result = await getCryptoPrice(coin);
    res.json(result);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not find that coin." });
  }
});

router.get("/api/v1/dev/wikipedia", requireDevApiKey, wikipediaLimiter, async (req, res) => {
  const title = String(req.query.title || "").trim();
  if (!title) return res.status(400).json({ error: "Missing title query parameter." });
  try {
    const result = await getWikipediaSummary(title);
    res.json(result);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not find that article." });
  }
});

router.get("/api/v1/dev/sportsteam", requireDevApiKey, sportsteamLimiter, async (req, res) => {
  const name = String(req.query.name || "").trim();
  if (!name) return res.status(400).json({ error: "Missing name query parameter." });
  try {
    const team = await searchSportsTeam(name);
    res.json(team);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not find that team." });
  }
});

router.post("/api/v1/dev/tempmail/create", requireDevApiKey, tempmailLimiter, async (req, res) => {
  try {
    const inbox = await createTempInbox();
    res.json(inbox);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not create a temp inbox." });
  }
});

router.get("/api/v1/dev/tempmail/inbox", requireDevApiKey, tempmailLimiter, async (req, res) => {
  const token = String(req.query.token || "").trim();
  if (!token) return res.status(400).json({ error: "Missing token query parameter." });
  try {
    const messages = await listTempMessages(token);
    res.json({ messages });
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not read that inbox." });
  }
});

router.get("/api/v1/dev/tempmail/message", requireDevApiKey, tempmailLimiter, async (req, res) => {
  const token = String(req.query.token || "").trim();
  const id = String(req.query.id || "").trim();
  if (!token || !id) return res.status(400).json({ error: "Missing token or id query parameter." });
  try {
    const message = await readTempMessage(token, id);
    res.json(message);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not read that message." });
  }
});

router.post("/api/v1/dev/videogen", requireDevApiKey, requirePremiumPlan, videogenLimiter, async (req, res) => {
  const prompt = String((req.body && req.body.prompt) || "").trim();
  if (!prompt) return res.status(400).json({ error: "Missing prompt in request body." });
  if (prompt.length > 500) return res.status(400).json({ error: "Prompt is too long (500 character limit)." });
  try {
    const result = await generateVideoFromPrompt(prompt);
    res.json({ video_url: result.videoUrl });
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not generate that video." });
  }
});

router.get("/api/v1/dev/imagegen", requireDevApiKey, requirePremiumPlan, imagegenLimiter, async (req, res) => {
  const prompt = String(req.query.prompt || "").trim();
  if (!prompt) return res.status(400).json({ error: "Missing prompt query parameter." });
  if (prompt.length > 500) return res.status(400).json({ error: "Prompt is too long (500 character limit)." });
  try {
    const { buffer, contentType } = await generateImageFromPrompt(prompt, {
      width: req.query.width,
      height: req.query.height,
      seed: req.query.seed,
    });
    res.set("Content-Type", contentType);
    res.send(buffer);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not generate that image." });
  }
});

router.post("/api/v1/dev/bg-remove", requireDevApiKey, bgremoveLimiter, async (req, res) => {
  const imageUrl = String((req.body && req.body.image_url) || "").trim();
  if (!imageUrl) return res.status(400).json({ error: "Missing image_url in request body." });
  try {
    const parsed = new URL(imageUrl);
    if (!/^https?:$/.test(parsed.protocol)) throw new Error("bad protocol");
  } catch {
    return res.status(400).json({ error: "image_url must be a valid public http(s) link." });
  }
  try {
    const result = await removeImageBackground(imageUrl);
    res.json({ image_url: result.imageUrl });
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not remove the background." });
  }
});

router.get("/api/v1/dev/wa-check", requireDevApiKey, wacheckLimiter, async (req, res) => {
  const number = String(req.query.number || "").trim();
  if (!number) return res.status(400).json({ error: "Missing number query parameter (digits only, with country code)." });
  try {
    const result = await checkWhatsAppNumberViaBotService(number);
    res.json(result);
  } catch (err) {
    res.status(err.status || 502).json({ error: err.message || "Could not check that number." });
  }
});

router.get("/api/v1/dev/dl/:token", dlLimiter, async (req, res) => {
  try {
    const checked = inspectDownloadToken(req.params.token);
    if (checked.error) {
      console.error(`dev-api dl token rejected: ${checked.error}`);
      return res.status(checked.status).json({ error: checked.error });
    }
    await streamProxiedFile(checked.payload, req, res);
  } catch (err) {
    console.error(`dev-api dl handler failed: ${err && err.stack ? err.stack : err}`);
    if (!res.headersSent) return res.status(500).json({ error: "Download failed" });
    res.end();
  }
});

registerEmmyDevRoutes(router, {
  requireDevApiKey,
  SimpleRateLimiter,
  signDownloadToken,
  sanitizeFilename,
  publicBase: PUBLIC_BASE,
  dlTtlMs: DL_TTL_MS,
});

registerPakidevAdditionalRoutes(router, {
  requireDevApiKey,
  SimpleRateLimiter,
});

export { router as devApiRouter };
