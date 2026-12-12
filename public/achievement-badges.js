import { tierById } from "./rating-tiers.js";

// Achievement badge artwork. Each badge is a rarity medallion (its silhouette
// changes with rarity) holding an icon unique to that achievement. Locked
// badges use the same shapes in muted grey. Output is a plain SVG string.

const F = "$F", S = "$S", L = "$L";
const sw = `stroke="${S}" stroke-width="1.1" stroke-linejoin="round" stroke-linecap="round"`;
const solid = (inner) => `<g fill="${F}" ${sw}>${inner}</g>`;
const line = (inner, w = 3) => `<g fill="none" stroke="${F}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${inner}</g>`;
const pip = (x, y, r = 1.7) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${S}"/>`;
const mirror = (inner) => `${inner}<g transform="translate(48 0) scale(-1 1)">${inner}</g>`;
const base = `<rect x="12" y="38" width="24" height="5" rx="2"/>`;

// 48 x 48 icon art, one entry per achievement icon key.
export const ICONS = {
  pawn: solid(`<circle cx="24" cy="12" r="6"/><path d="M20 19h8l2 14H18z"/>${base}`),
  laurel: solid(mirror(`<path d="M22 40C10 38 6 28 8 14c6 4 11 10 14 26z"/><path d="M20 30c-4-1-7-4-8-8"/>`) + `<path d="M24 12l2.6 5.4 5.9.8-4.3 4.1 1 5.9L24 25.4 18.8 28.2l1-5.9-4.3-4.1 5.9-.8z"/>`),
  knight: solid(`<path d="M15 39l2-10c-5-2-6-7-3-11l8-9 3 4c7 0 11 6 11 14v12z"/>${pip(23, 17)}<path d="M13 39h22v4H13z"/>`),
  rook: solid(`<path d="M13 9h5v5h4V9h4v5h4V9h5v11l-4 4v11l4 4v4H13v-4l4-4V24l-4-4z"/>`),
  bishop: solid(`<circle cx="24" cy="8" r="3"/><path d="M24 11c8 5 11 12 8 19-1 3-3 5-5 6h-6c-2-1-4-3-5-6-3-7 0-14 8-19z"/>${base}<path d="M20 20l8 6" stroke="${L}" stroke-width="2.2" fill="none"/>`),
  queen: solid(`<path d="M10 37L8 15l9 8 7-13 7 13 9-8-2 22z"/><circle cx="8" cy="13" r="2.6"/><circle cx="24" cy="8" r="2.6"/><circle cx="40" cy="13" r="2.6"/><rect x="10" y="38" width="28" height="5" rx="2"/>`),
  king: solid(`<rect x="22" y="3" width="4" height="11" rx="1"/><rect x="18.5" y="6.5" width="11" height="4" rx="1"/><path d="M14 40l2-14c-4-3-5-7-3-10 3-3 8-3 11 0 3-3 8-3 11 0 2 3 1 7-3 10l2 14z"/>`),
  flame: solid(`<path d="M24 4c3 9 12 12 12 24a12 12 0 0 1-24 0c0-6 4-9 6-15 2 4 4 4 6-9z"/><path d="M24 24c2 5 6 6 6 11a6 6 0 0 1-12 0c0-3 2-5 3-7 1 2 2 2 3-4z" fill="${L}" stroke="none" opacity=".85"/>`),
  bolt: solid(`<path d="M28 3L11 27h10l-3 18 19-26H26z"/>`),
  hourglass: solid(`<path d="M12 6h24v4c0 8-6 10-8 14 2 4 8 6 8 14v4H12v-4c0-8 6-10 8-14-2-4-8-6-8-14z"/><path d="M18 14h12c-1 3-3 4-6 6-3-2-5-3-6-6z" fill="${L}" stroke="none" opacity=".8"/>`),
  droplet: solid(`<path d="M24 5c9 12 13 18 13 25a13 13 0 0 1-26 0c0-7 4-13 13-25z"/><path d="M18 30a6 6 0 0 0 5 6" fill="none" stroke="${L}" stroke-width="2.4"/>`),
  compass: solid(`<circle cx="24" cy="24" r="17" fill="none" stroke="${F}" stroke-width="3.4"/><path d="M31 17l-5 10-10 5 5-10z"/>${pip(24, 24, 1.8)}`),
  dice: solid(`<rect x="8" y="8" width="32" height="32" rx="7"/>${pip(17, 17, 2.4)}${pip(31, 17, 2.4)}${pip(24, 24, 2.4)}${pip(17, 31, 2.4)}${pip(31, 31, 2.4)}`),
  swords: solid(`<path d="M8 8l4-1 20 22-3 3L8 12z"/><path d="M40 8l-4-1-20 22 3 3L40 12z"/><path d="M6 35l7-7 3 3-7 7zM42 35l-7-7-3 3 7 7z"/><path d="M6 36l-2 4 4-2zM42 36l2 4-4-2z"/>`),
  shield: solid(`<path d="M24 4l16 6v12c0 11-7 18-16 22C15 40 8 33 8 22V10z"/><path d="M15 23l9-7 9 7" fill="none" stroke="${L}" stroke-width="3"/><path d="M15 31l9-7 9 7" fill="none" stroke="${L}" stroke-width="3"/>`),
  trophy: solid(`<path d="M14 6h20v12c0 7-4 11-10 11S14 25 14 18z"/><path d="M14 10H7c0 8 3 11 8 12M34 10h7c0 8-3 11-8 12" fill="none" stroke="${F}" stroke-width="2.6"/><rect x="21" y="29" width="6" height="7"/><rect x="14" y="36" width="20" height="6" rx="2"/>`),
  target: line(`<circle cx="24" cy="24" r="17"/><circle cx="24" cy="24" r="10"/>`, 3) + solid(`<circle cx="24" cy="24" r="4.5"/><path d="M40 6l-1 7 7-1-6-6zM40 6L25 23" stroke-width="2"/>`),
  people: solid(`<circle cx="24" cy="15" r="6"/><path d="M12 38c0-8 5-12 12-12s12 4 12 12z"/><circle cx="10" cy="19" r="4.2"/><circle cx="38" cy="19" r="4.2"/><path d="M2 37c0-6 3-9 8-9 1 0 2 0 3 1-3 2-4 5-4 8zM46 37c0-6-3-9-8-9-1 0-2 0-3 1 3 2 4 5 4 8z"/>`),
  door: solid(`<path d="M11 42V18c0-7 6-12 13-12s13 5 13 12v24z"/><path d="M17 42V19c0-4 3-8 7-8s7 4 7 8v23z" fill="${L}" stroke="none" opacity=".35"/>${pip(30, 28, 2.2)}<path d="M8 42h32" stroke="${S}" stroke-width="2.4"/>`),
  calendar7: solid(`<rect x="7" y="10" width="34" height="31" rx="5"/><rect x="7" y="10" width="34" height="9" rx="4" fill="${L}" stroke="none" opacity=".55"/><rect x="14" y="5" width="4" height="9" rx="2"/><rect x="30" y="5" width="4" height="9" rx="2"/>${[0, 1, 2, 3].map((i) => pip(14 + i * 7, 27, 2)).join("")}${[0, 1, 2].map((i) => pip(17.5 + i * 7, 35, 2)).join("")}`),
  calendarCheck: solid(`<rect x="7" y="10" width="34" height="31" rx="5"/><rect x="7" y="10" width="34" height="9" rx="4" fill="${L}" stroke="none" opacity=".55"/><rect x="14" y="5" width="4" height="9" rx="2"/><rect x="30" y="5" width="4" height="9" rx="2"/><path d="M15 30l6 6 12-12" fill="none" stroke="${S}" stroke-width="3.6"/>`),
  heart: solid(`<path d="M24 41C10 31 6 24 6 17c0-6 4-10 9-10 4 0 7 2 9 6 2-4 5-6 9-6 5 0 9 4 9 10 0 7-4 14-18 24z"/><path d="M13 15c1-3 3-4 5-4" fill="none" stroke="${L}" stroke-width="2.4"/>`),
  star: solid(`<path d="M24 4l5.6 11.8 12.9 1.7-9.5 8.9 2.4 12.8L24 32.800 12.600 39.200l2.400-12.800-9.500-8.900 12.900-1.700z"/>`),
  userPlus: solid(`<circle cx="19" cy="15" r="7"/><path d="M5 40c0-9 6-14 14-14s14 5 14 14z"/><path d="M38 12v14M31 19h14" stroke="${F}" stroke-width="4.4" fill="none"/>`),
  network: line(`<path d="M24 14L11 33M24 14l13 19M11 33h26"/>`, 2.6) + solid(`<circle cx="24" cy="12" r="6.5"/><circle cx="10" cy="35" r="6.5"/><circle cx="38" cy="35" r="6.5"/>`),
  thumb: solid(`<path d="M6 22h8v20H6z"/><path d="M17 22l8-16c3 0 5 2 5 5l-1 8h10c3 0 5 3 4 6l-3 13c-1 3-3 4-6 4H17z"/>`),
  spark: solid(`<path d="M22 4l4 13 13 4-13 4-4 13-4-13-13-4 13-4z"/><path d="M38 28l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/><path d="M9 4l1.600 4.400L15 10l-4.400 1.600L9 16l-1.600-4.400L3 10l4.400-1.600z"/>`),
  megaphone: solid(`<path d="M6 19h9l17-10v30L15 29H6z"/><path d="M13 29l3 12h6l-3-12z"/><path d="M37 17c3 2 4 5 4 7s-1 5-4 7" fill="none" stroke="${F}" stroke-width="3"/>`),
  link: line(`<rect x="5" y="16" width="22" height="16" rx="8" transform="rotate(-35 16 24)"/><rect x="21" y="16" width="22" height="16" rx="8" transform="rotate(-35 32 24)"/>`, 4),
  nodes: line(`<path d="M24 24L24 7M24 24l16-6M24 24l10 17M24 24L14 41M24 24L8 18"/>`, 2.4) + solid(`<circle cx="24" cy="24" r="8"/><circle cx="24" cy="7" r="4.2"/><circle cx="40" cy="18" r="4.2"/><circle cx="34" cy="41" r="4.2"/><circle cx="14" cy="41" r="4.2"/><circle cx="8" cy="18" r="4.2"/>`),
  globe: line(`<circle cx="24" cy="24" r="17"/><ellipse cx="24" cy="24" rx="7.500" ry="17"/><path d="M7 24h34M10 14h28M10 34h28"/>`, 2.4),
  banner: solid(`<rect x="10" y="4" width="4" height="40" rx="2"/><path d="M14 8h26l-6 9 6 9H14z"/><path d="M19 14h14M19 20h10" stroke="${L}" stroke-width="2.4" fill="none"/>`),
  crown: solid(`<path d="M6 36L4 13l11 10 9-16 9 16 11-10-2 23z"/><circle cx="4" cy="11" r="3"/><circle cx="24" cy="5" r="3"/><circle cx="44" cy="11" r="3"/><rect x="6" y="38" width="36" height="6" rx="2.500"/><circle cx="24" cy="29" r="3.200" fill="${L}" stroke="none"/><circle cx="14" cy="31" r="2.200" fill="${L}" stroke="none"/><circle cx="34" cy="31" r="2.200" fill="${L}" stroke="none"/>`),
};
export const ICON_KEYS = Object.freeze(Object.keys(ICONS));

const LOCKED = { light: "#7b8191", main: "#4a4f5e", dark: "#23262f", glow: "rgba(0,0,0,0)" };
let counter = 0;

function polygon(n, outer, inner, rot = -90) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (rot + (i * 180) / n) * Math.PI / 180;
    pts.push((60 + r * Math.cos(a)).toFixed(1) + "," + (60 + r * Math.sin(a)).toFixed(1));
  }
  return pts.join(" ");
}

// Medallion silhouettes get more ornate with rarity.
function frame(rarity, p, c) {
  const rim = `fill="url(#${p}rim)" stroke="${c.dark}" stroke-width="2.2" stroke-linejoin="round"`;
  const plate = `fill="url(#${p}plate)" stroke="${c.light}" stroke-opacity=".5" stroke-width="1.2"`;
  if (rarity === "bronze") return `<circle cx="60" cy="60" r="52" ${rim}/><circle cx="60" cy="60" r="43" ${plate}/>`;
  if (rarity === "silver") return `<circle cx="60" cy="60" r="53" ${rim}/><circle cx="60" cy="60" r="44" fill="none" stroke="${c.dark}" stroke-width="1.4" stroke-dasharray="2.600 3.400"/><circle cx="60" cy="60" r="40" ${plate}/>`;
  if (rarity === "gold") return `<polygon points="${polygon(14, 56, 51)}" ${rim}/><circle cx="60" cy="60" r="43" ${plate}/><circle cx="60" cy="60" r="46" fill="none" stroke="${c.light}" stroke-opacity=".6" stroke-width="1.2"/>`;
  if (rarity === "platinum") return `<polygon points="${polygon(6, 57, 57, -90)}" ${rim}/><polygon points="${polygon(6, 48, 48, -90)}" ${plate}/>${[0, 1, 2, 3, 4, 5].map((i) => { const a = (-90 + i * 60) * Math.PI / 180; return `<circle cx="${(60 + 57 * Math.cos(a)).toFixed(1)}" cy="${(60 + 57 * Math.sin(a)).toFixed(1)}" r="3.600" fill="url(#${p}emb)" stroke="${c.dark}" stroke-width="1"/>`; }).join("")}`;
  return `<polygon points="${polygon(16, 59, 49)}" ${rim}/><polygon points="${polygon(8, 46, 46, -22.5)}" ${plate}/><polygon points="${polygon(8, 51, 51, -22.5)}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.200"/>`;
}

export function achievementBadgeSvg(def, { size = 96, locked = false, idPrefix = "" } = {}) {
  const rarity = (def && def.rarity) || "bronze";
  const c = locked ? LOCKED : (tierById(rarity) || tierById("bronze")).colors;
  const p = (idPrefix || "ab" + (++counter)) + "-";
  const icon = (ICONS[def && def.icon] || ICONS.star).replaceAll("$F", `url(#${p}emb)`).replaceAll("$S", c.dark).replaceAll("$L", c.light);
  const defs = `<defs>` +
    `<linearGradient id="${p}rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c.light}"/><stop offset=".45" stop-color="${c.main}"/><stop offset=".75" stop-color="${c.dark}"/><stop offset="1" stop-color="${c.main}"/></linearGradient>` +
    `<linearGradient id="${p}plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.main}" stop-opacity=".9"/><stop offset=".6" stop-color="${c.dark}"/><stop offset="1" stop-color="${c.dark}"/></linearGradient>` +
    `<linearGradient id="${p}emb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c.light}"/><stop offset=".55" stop-color="${c.main}"/><stop offset="1" stop-color="${c.light}"/></linearGradient>` +
    `<linearGradient id="${p}shine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${locked ? ".1" : ".5"}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>`;
  const glint = `<path d="M60 14a46 46 0 0 0-40 24c14-8 38-10 80 2A46 46 0 0 0 60 14z" fill="url(#${p}shine)" opacity=".55"/>`;
  const sparkle = !locked && rarity === "diamond"
    ? `<g fill="#fff" class="ab-spark"><path transform="translate(100 18) scale(1.1)" d="M0 -7L1.800 -1.800 7 0 1.800 1.800 0 7 -1.800 1.800 -7 0 -1.800 -1.800z"/><path transform="translate(18 24) scale(.8)" d="M0 -7L1.800 -1.800 7 0 1.800 1.800 0 7 -1.800 1.800 -7 0 -1.800 -1.800z"/></g>`
    : "";
  const lock = locked ? `<g transform="translate(78 82)"><rect x="0" y="8" width="22" height="16" rx="4" fill="#161820" stroke="#7b8191" stroke-width="1.500"/><path d="M4 8V5a7 7 0 0 1 14 0v3" fill="none" stroke="#7b8191" stroke-width="2.200"/></g>` : "";
  const art = `<g opacity="${locked ? ".7" : "1"}">${frame(rarity, p, c)}<g transform="translate(31 31) scale(1.2)">${icon}</g>${glint}</g>${sparkle}${lock}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}" role="img" aria-label="${String(def && def.name || "Achievement").replace(/[<>&"]/g, "")} badge${locked ? " (locked)" : ""}">${defs}${art}</svg>`;
}

export const ACHIEVEMENT_BADGE_CSS = `
.ab{display:inline-flex;line-height:0;flex:0 0 auto;filter:drop-shadow(0 4px 10px rgba(0,0,0,.35))}
.ab svg,.ab img{display:block;width:100%;height:100%;object-fit:contain}
.ab.is-locked{filter:grayscale(.6) brightness(.8)}
.ab.r-gold:not(.is-locked){filter:drop-shadow(0 4px 12px rgba(247,190,30,.4))}
.ab.r-platinum:not(.is-locked){filter:drop-shadow(0 4px 12px rgba(190,235,250,.45))}
.ab.r-diamond:not(.is-locked){filter:drop-shadow(0 0 8px rgba(76,201,255,.65));animation:abPulse 3.2s ease-in-out infinite}
.ab .ab-spark{animation:abTwinkle 2.6s ease-in-out infinite}
@keyframes abPulse{0%,100%{filter:drop-shadow(0 0 5px rgba(76,201,255,.45))}50%{filter:drop-shadow(0 0 13px rgba(76,201,255,.9))}}
@keyframes abTwinkle{0%,100%{opacity:.25}50%{opacity:1}}
@media (prefers-reduced-motion:reduce){.ab.r-diamond,.ab .ab-spark{animation:none}}
`;

export function ensureAchievementBadgeStyle() {
  if (typeof document === "undefined" || document.getElementById("esAchBadgeStyle")) return;
  const s = document.createElement("style");
  s.id = "esAchBadgeStyle";
  s.textContent = ACHIEVEMENT_BADGE_CSS;
  document.head.appendChild(s);
}

const escAttr = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

// Badge markup for pages. Admin-uploaded artwork replaces the built-in icon.
export function achievementBadgeHtml(def, { size = 72, locked = false } = {}) {
  ensureAchievementBadgeStyle();
  const cls = `ab r-${escAttr(def && def.rarity || "bronze")}${locked ? " is-locked" : ""}`;
  if (def && def.badgeUrl && /^\/api\/achievements\/badge\/[A-Za-z0-9_-]+(\?v=\d+)?$/.test(def.badgeUrl)) {
    return `<span class="${cls}" style="width:${size}px;height:${size}px"><img src="${escAttr(def.badgeUrl)}" alt="${escAttr(def.name)} badge" loading="lazy" width="${size}" height="${size}"${locked ? ' style="opacity:.45;filter:grayscale(1)"' : ""}></span>`;
  }
  return `<span class="${cls}" style="width:${size}px;height:${size}px">${achievementBadgeSvg(def, { size, locked })}</span>`;
}

if (typeof window !== "undefined") window.EsAchievementBadge = { achievementBadgeSvg, achievementBadgeHtml, ensureAchievementBadgeStyle };
