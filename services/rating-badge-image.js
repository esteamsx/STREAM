import { badgeSvg } from "../public/rating-badges.js";
import { TIER_IDS } from "../public/rating-tiers.js";

const cache = new Map();

export const isBadgeFile = (file) => /^[a-z_]+\.png$/.test(String(file || "")) && TIER_IDS.includes(String(file).slice(0, -4));

// Email clients cannot show inline SVG, so the same badge artwork used on the
// site is rasterised to a transparent PNG once per tier and kept in memory.
export async function renderBadgePng(tierId) {
  if (!TIER_IDS.includes(tierId)) return null;
  if (cache.has(tierId)) return cache.get(tierId);
  const { default: sharp } = await import("sharp");
  const svg = badgeSvg(tierId, { size: 296, idPrefix: "mail" });
  const png = await sharp(Buffer.from(svg), { density: 144 }).png({ compressionLevel: 9 }).toBuffer();
  cache.set(tierId, png);
  return png;
}
