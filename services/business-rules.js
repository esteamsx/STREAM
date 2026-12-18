import crypto from "node:crypto";

export const BUSINESS_DAY_MS = 24 * 60 * 60 * 1000;
export const BUSINESS_DAYS = 31;
export const BUSINESS_PRICE_NEW_NGN = 10900;
export const BUSINESS_CHECKOUT_NGN = BUSINESS_PRICE_NEW_NGN;
export const BUSINESS_RENEWAL_NGN = 8400;
export const BUSINESS_CRYPTO_USD = Number((BUSINESS_PRICE_NEW_NGN / 1500).toFixed(4));
export const BUSINESS_DISCOUNT_RATE = 0.75;
export const BUSINESS_DAILY_COINS = 7;
export const BUSINESS_REFERRAL_MULTIPLIER = 2.5;
export const BUSINESS_DRAFT_TTL_MS = 24 * 60 * 60 * 1000;
export const BUSINESS_REMINDER_MS = 3 * BUSINESS_DAY_MS;

export function isBusinessActive(data, now = Date.now()) {
  if (!data) return false;
  const exp = Number(data.businessExpiresAt);
  return data.businessStatus === "active" && Number.isFinite(exp) && exp > now;
}

export function isBusinessBadgeActive(data, now = Date.now()) {
  return isBusinessActive(data, now) && data.businessBadge === "active" && !!data.businessWebsite;
}

export function nextBusinessExpiry(currentExpiresAt, now = Date.now()) {
  const current = Number(currentExpiresAt);
  const base = Number.isFinite(current) && current > now ? current : now;
  return base + BUSINESS_DAYS * BUSINESS_DAY_MS;
}

function fail(message, code) {
  return Object.assign(new Error(message), { status: 400, code });
}

export function normalizeWebsite(raw) {
  let text = String(raw == null ? "" : raw).trim();
  if (!text || text.length > 300) throw fail("Enter your business website.", "business/bad-website");
  if (/\s/.test(text)) throw fail("The website address cannot contain spaces.", "business/bad-website");
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) text = "https://" + text;
  let url;
  try { url = new URL(text); } catch { throw fail("Enter a valid website address, like https://yourbusiness.com", "business/bad-website"); }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw fail("The website must start with http:// or https://", "business/bad-website");
  if (url.username || url.password) throw fail("The website address cannot contain a username or password.", "business/bad-website");
  const host = url.hostname.toLowerCase();
  if (!host.includes(".") || host.endsWith(".") || host.startsWith(".") || host === "localhost" || /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":") || host.startsWith("[")) {
    throw fail("Enter a real website domain, not an IP address or local address.", "business/bad-website");
  }
  if (!/^[a-z0-9.-]+$/.test(host) && !host.startsWith("xn--") && !/^[a-z0-9.-]*xn--/.test(host)) throw fail("That website address looks invalid.", "business/bad-website");
  if (url.port && url.port !== "80" && url.port !== "443") throw fail("Use a standard website address without a custom port.", "business/bad-website");
  url.hash = "";
  return { url: url.toString(), host };
}

const SOCIAL_PLATFORMS = ["whatsapp", "telegram", "youtube"];

export function validateSocial(platformRaw, linkRaw) {
  const platform = String(platformRaw || "").trim().toLowerCase();
  if (!SOCIAL_PLATFORMS.includes(platform)) throw fail("Choose WhatsApp, Telegram or YouTube.", "business/bad-social");
  let text = String(linkRaw == null ? "" : linkRaw).trim();
  if (!text || text.length > 300 || /\s/.test(text)) throw fail("Enter one valid " + platform + " link.", "business/bad-social");
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) text = "https://" + text;
  let url;
  try { url = new URL(text); } catch { throw fail("Enter one valid " + platform + " link.", "business/bad-social"); }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw fail("Enter one valid " + platform + " link.", "business/bad-social");
  if (url.username || url.password) throw fail("Enter one valid " + platform + " link.", "business/bad-social");
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const path = url.pathname.replace(/\/+$/, "");
  let ok = false;
  if (platform === "whatsapp") {
    if (host === "wa.me") ok = /^\/(\d{7,15}|message\/[A-Za-z0-9]{6,})$/.test(path);
    else if (host === "chat.whatsapp.com") ok = /^\/[A-Za-z0-9]{16,}$/.test(path);
    else if (host === "whatsapp.com") ok = /^\/(channel\/[A-Za-z0-9_-]{10,}|catalog\/\d{7,15})$/.test(path);
    else if (host === "api.whatsapp.com") ok = path === "/send" && /^\d{7,15}$/.test(url.searchParams.get("phone") || "");
  } else if (platform === "telegram") {
    if (host === "t.me" || host === "telegram.me" || host === "telegram.dog") {
      ok = /^\/[A-Za-z][A-Za-z0-9_]{4,31}$/.test(path) || /^\/\+[A-Za-z0-9_-]{8,}$/.test(path) || /^\/joinchat\/[A-Za-z0-9_-]{8,}$/.test(path);
    }
  } else if (platform === "youtube") {
    if (host === "youtube.com" || host === "m.youtube.com") {
      ok = /^\/@[A-Za-z0-9._-]{3,60}$/.test(path) || /^\/channel\/UC[A-Za-z0-9_-]{20,24}$/.test(path) || /^\/(c|user)\/[A-Za-z0-9._-]{2,60}$/.test(path);
    }
  }
  if (!ok) throw fail("That is not a valid " + (platform === "youtube" ? "YouTube channel" : platform === "telegram" ? "Telegram" : "WhatsApp") + " link.", "business/bad-social");
  url.hash = "";
  return { platform, url: url.toString() };
}

export function fullNameOf(profile) {
  return [profile && profile.firstName, profile && profile.lastName].filter(Boolean).join(" ").trim();
}

export function photoHash(photoURL) {
  const text = String(photoURL || "");
  if (!text) return "";
  return crypto.createHash("sha256").update(text).digest("hex").slice(0, 24);
}

export function identitySnapshot(profile) {
  return {
    username: String((profile && profile.username) || "").trim().toLowerCase(),
    fullName: fullNameOf(profile),
    photoHash: photoHash(profile && profile.photoURL),
  };
}

export function identityChanges(approved, current) {
  const a = approved || {};
  const c = current || {};
  const changed = [];
  if (String(a.username || "") !== String(c.username || "")) changed.push("username");
  if (String(a.fullName || "") !== String(c.fullName || "")) changed.push("fullName");
  if (String(a.photoHash || "") !== String(c.photoHash || "")) changed.push("photo");
  return changed;
}

export function identityChangeKey(uid, snapshot) {
  return crypto.createHash("sha256").update([uid, snapshot.username, snapshot.fullName, snapshot.photoHash].join("|")).digest("hex");
}

export const BUSINESS_IDENTITY_KEYS = ["username", "firstName", "lastName", "photoURL"];

export function businessReferralCash(baseNgn, ancestorIsBusiness) {
  return ancestorIsBusiness ? Math.round(Number(baseNgn) * BUSINESS_REFERRAL_MULTIPLIER) : Number(baseNgn);
}
