import { createHash } from "node:crypto";

const AVATAR_PROXY = /^\/api\/chess\/avatar\/[A-Za-z0-9_-]+(?:\?v=[a-f0-9]+)?$/i;
const DATA_IMAGE = /^data:image\/(?:png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

export function leaderboardProfilePhoto(uid, profile = {}) {
  if (!uid || !profile || profile.showProfilePhoto === false) return null;
  const photoURL = String(profile.photoURL || "");
  if (DATA_IMAGE.test(photoURL)) {
    const version = createHash("sha1").update(photoURL).digest("hex").slice(0, 10);
    return `/api/chess/avatar/${encodeURIComponent(uid)}?v=${version}`;
  }
  if (/^https:\/\//i.test(photoURL) || AVATAR_PROXY.test(photoURL)) return photoURL.slice(0, 700);
  return null;
}
