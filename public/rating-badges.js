import { RATING_TIERS, tierById } from "./rating-tiers.js";

// Tier badge artwork. Every tier shares one crest silhouette; each higher tier
// adds more detail (chevrons, star, wings, crown gems, a cut diamond) so the
// set reads as one collection that gets more prestigious. The builder returns
// a plain SVG string so the same art is used in the overlay, on profiles, in
// the notification centre and, rasterised by the server, in emails.

let badgeCounter = 0;
const RIM = "M60 8 L102 22 V60 C102 86 84 104 60 114 C36 104 18 86 18 60 V22 Z";
const PLATE = "M60 17 L94 29 V60 C94 81 79 96 60 105 C41 96 26 81 26 60 V29 Z";
const SHINE = "M60 17 L94 29 V50 C80 45 44 51 26 62 V29 Z";
const WING = "M22 44 C8 36 -6 44 -10 58 C-4 56 2 56 6 58 C0 62 -2 70 0 78 C6 72 12 70 18 72 C14 78 16 84 22 88 C22 70 24 56 26 50 Z";
const STAR = "M60 33 L66.2 47.6 L82 49 L70 59.4 L73.6 74.8 L60 66.6 L46.4 74.8 L50 59.4 L38 49 L53.8 47.6 Z";
const SPARK = "M0 -7 L1.8 -1.8 L7 0 L1.8 1.8 L0 7 L-1.8 1.8 L-7 0 L-1.8 -1.8 Z";

function chevrons(count, y0, step, stroke, half = 22, width = 6) {
  let out = "";
  for (let i = 0; i < count; i++) {
    const y = y0 + i * step;
    out += `<path d="M${60 - half} ${y} L60 ${y - 13} L${60 + half} ${y}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  return out;
}

function wings(fill, stroke) {
  const one = `<path d="${WING}" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>`;
  return one + `<g transform="translate(120 0) scale(-1 1)">${one}</g>`;
}

function gems(fill, stroke, large) {
  const centre = large ? "60,-8 67,5 60,13 53,5" : "60,-3 65,5 60,11 55,5";
  let out = `<polygon points="${centre}" fill="${fill}" stroke="${stroke}" stroke-width="1.2" stroke-linejoin="round"/>`;
  if (large) {
    out += `<polygon points="42,0 47,8 42,15 37,8" fill="${fill}" stroke="${stroke}" stroke-width="1.2" stroke-linejoin="round"/>`;
    out += `<polygon points="78,0 83,8 78,15 73,8" fill="${fill}" stroke="${stroke}" stroke-width="1.2" stroke-linejoin="round"/>`;
  }
  return out;
}

export function badgeSvg(tierId, { size = 96, idPrefix = "" } = {}) {
  const tier = tierById(tierId) || RATING_TIERS[1];
  const c = tier.colors;
  const p = (idPrefix || "rb" + (++badgeCounter)) + "-";
  const id = tier.id;
  const defs =
    `<defs>` +
    `<linearGradient id="${p}rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c.light}"/><stop offset=".42" stop-color="${c.main}"/><stop offset=".72" stop-color="${c.dark}"/><stop offset="1" stop-color="${c.main}"/></linearGradient>` +
    `<linearGradient id="${p}plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.main}" stop-opacity=".92"/><stop offset=".55" stop-color="${c.dark}"/><stop offset="1" stop-color="${c.dark}" stop-opacity=".95"/></linearGradient>` +
    `<linearGradient id="${p}emb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c.light}"/><stop offset=".55" stop-color="${c.main}"/><stop offset="1" stop-color="${c.light}"/></linearGradient>` +
    `<linearGradient id="${p}shine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>` +
    `</defs>`;
  const emb = `url(#${p}emb)`;
  let art = "";
  if (id === "gold" || id === "platinum" || id === "diamond") art += wings(`url(#${p}rim)`, c.dark);
  if (id === "platinum") art += gems(`url(#${p}emb)`, c.dark, false);
  if (id === "diamond") art += gems(`url(#${p}emb)`, c.dark, true);
  art += `<path d="${RIM}" fill="url(#${p}rim)" stroke="${c.dark}" stroke-width="2" stroke-linejoin="round"/>`;
  art += `<path d="${PLATE}" fill="url(#${p}plate)" stroke="${c.light}" stroke-opacity=".55" stroke-width="1.2" stroke-linejoin="round"/>`;
  if (id === "at_risk") {
    art += `<rect x="55.5" y="38" width="9" height="30" rx="4.5" fill="${emb}"/><circle cx="60" cy="80" r="5.5" fill="${emb}"/>`;
    art += `<path d="M80 24 L72 40 L80 50 L73 62" fill="none" stroke="${c.dark}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>`;
  } else if (id === "iron") art += chevrons(1, 68, 0, emb);
  else if (id === "bronze") art += chevrons(2, 60, 14, emb);
  else if (id === "silver") art += chevrons(3, 52, 14, emb);
  else if (id === "gold") art += `<path d="${STAR}" fill="${emb}" stroke="${c.dark}" stroke-width="1.4" stroke-linejoin="round"/>` + chevrons(1, 92, 0, emb, 15, 5);
  else if (id === "platinum") art += `<path d="${STAR}" fill="${emb}" stroke="${c.dark}" stroke-width="1.4" stroke-linejoin="round"/><circle cx="60" cy="58" r="5" fill="${c.dark}" opacity=".35"/>` + chevrons(1, 92, 0, emb, 15, 5);
  else if (id === "diamond") {
    art += `<polygon points="44,44 76,44 88,59 32,59" fill="${c.light}" stroke="#fff" stroke-opacity=".8" stroke-width="1.4" stroke-linejoin="round"/>`;
    art += `<polygon points="32,59 60,59 60,94" fill="${c.main}" stroke="#fff" stroke-opacity=".7" stroke-width="1.2" stroke-linejoin="round"/>`;
    art += `<polygon points="88,59 60,59 60,94" fill="${c.dark}" stroke="#fff" stroke-opacity=".6" stroke-width="1.2" stroke-linejoin="round"/>`;
    art += `<path d="M52 44 L46 59 L60 94 M68 44 L74 59 L60 94 M44 44 L52 59 L60 44 L68 59 L76 44" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1" stroke-linejoin="round"/>`;
    art += `<g fill="#fff" class="rb-sparkle"><path transform="translate(96 22) scale(1.3)" d="${SPARK}"/><path transform="translate(24 30) scale(.9)" d="${SPARK}"/><path transform="translate(60 112) scale(.8)" d="${SPARK}" opacity=".0"/></g>`;
  }
  art += `<path d="${SHINE}" fill="url(#${p}shine)" opacity="${id === "diamond" || id === "platinum" ? ".55" : ".4"}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-14 -10 148 134" width="${size}" height="${Math.round(size * 134 / 148)}" role="img" aria-label="${tier.name} tier badge">${defs}${art}</svg>`;
}

const tierThemeCss = RATING_TIERS.map((tier) =>
  `.rt-${tier.id}{--rt-light:${tier.colors.light};--rt-main:${tier.colors.main};--rt-dark:${tier.colors.dark};--rt-glow:${tier.colors.glow}}`).join("");

export const RATING_BADGE_CSS = tierThemeCss + `
.rb{display:inline-flex;align-items:center;justify-content:center;vertical-align:middle;line-height:0;flex:0 0 auto;filter:drop-shadow(0 3px 8px var(--rt-glow,rgba(0,0,0,.35)))}
.rb svg{display:block;max-width:100%;height:auto}
.rb-diamond{filter:drop-shadow(0 0 7px var(--rt-glow)) drop-shadow(0 4px 14px rgba(76,201,255,.55));animation:rbPulse 3.2s ease-in-out infinite}
.rb-diamond .rb-sparkle{animation:rbTwinkle 2.6s ease-in-out infinite;transform-origin:center}
.rb-platinum{filter:drop-shadow(0 0 6px var(--rt-glow)) drop-shadow(0 3px 10px rgba(150,230,245,.35))}
@keyframes rbPulse{0%,100%{filter:drop-shadow(0 0 5px var(--rt-glow)) drop-shadow(0 4px 12px rgba(76,201,255,.4))}50%{filter:drop-shadow(0 0 11px var(--rt-glow)) drop-shadow(0 4px 20px rgba(76,201,255,.75))}}
@keyframes rbTwinkle{0%,100%{opacity:.25}50%{opacity:1}}
.rb-profile{display:inline-flex;align-items:center;justify-content:center;vertical-align:middle;position:relative;top:-1px;margin-left:5px;width:22px;height:22px;line-height:0;cursor:default}
.rb-profile svg{width:100%;height:100%}
.rb-profile.rb-diamond{border-radius:50%}
.rb-profile.rb-diamond::after{content:"";position:absolute;inset:-2px;border-radius:50%;background:conic-gradient(from 0deg,transparent 0 62%,rgba(255,255,255,.75) 72%,transparent 82% 100%);-webkit-mask:radial-gradient(circle,transparent 58%,#000 60%);mask:radial-gradient(circle,transparent 58%,#000 60%);animation:rbSpin 3.4s linear infinite;pointer-events:none}
@keyframes rbSpin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.rb-diamond,.rb-diamond .rb-sparkle,.rb-profile.rb-diamond::after{animation:none}}
`;

const STYLE_ID = "esRatingBadgeStyle";
export function ensureRatingBadgeStyle() {
  if (typeof document === "undefined" || document.getElementById(STYLE_ID)) return;
  const s = document.createElement("style");
  s.id = STYLE_ID;
  s.textContent = RATING_BADGE_CSS;
  document.head.appendChild(s);
}

export function ratingBadgeHtml(tierId, size = 64) {
  ensureRatingBadgeStyle();
  return `<span class="rb rb-${tierId} rt-${tierId}">${badgeSvg(tierId, { size })}</span>`;
}

// The permanent profile badge shown beside a username or avatar once a player
// has reached Diamond. It is a compact cut gem inside a spinning highlight ring,
// deliberately unlike the round check mark of the Verified badge.
export function diamondProfileBadgeHtml(size = 22) {
  ensureRatingBadgeStyle();
  return `<span class="rb-profile rb-diamond rt-diamond" style="width:${size}px;height:${size}px" role="img" aria-label="Diamond rated player" title="Diamond rated player">${badgeSvg("diamond", { size: size + 8 })}</span>`;
}

if (typeof window !== "undefined") {
  window.EsRatingBadge = { badgeSvg, ratingBadgeHtml, diamondProfileBadgeHtml, ensureRatingBadgeStyle };
}
