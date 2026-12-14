import { badgeSvg, ensureRatingBadgeStyle } from "/rating-badges.js";
import { TIER_IDS, tierById, isPerfectTen } from "/rating-tiers.js";
import { auraFor, auraVars, auraClasses, auraHtml, AURA_CSS } from "/profile-aura.js?v=2";

const STYLE_ID = "esBadgeRingStyle";
const RING_CLASS = "esbr";
const BADGE_CACHE_MS = 2 * 60 * 1000;
const POLL_MS = 2 * 60 * 1000;

const SCATTER_SLOTS = [
  { x: -115, y: 10, s: 0.16, o: 0.9, r: -23 },
  { x: -42, y: 5, s: 0.23, o: 0.86, r: 14 },
  { x: -78, y: 49, s: 0.14, o: 0.94, r: -8 },
  { x: -96, y: 87, s: 0.2, o: 0.85, r: 21 },
  { x: 126, y: 11, s: 0.24, o: 1, r: -13 },
  { x: 174, y: 8, s: 0.15, o: 0.96, r: 26 },
  { x: 197, y: 42, s: 0.21, o: 0.9, r: -22 },
  { x: 153, y: 83, s: 0.17, o: 0.88, r: 10 },
];
const TIGHT_SLOTS = [
  { x: -28, y: 8, s: 0.13, o: 0.9, r: -14 },
  { x: -20, y: -15, s: 0.15, o: 0.86, r: 8 },
  { x: 36, y: -25, s: 0.17, o: 1, r: -8 },
  { x: 70, y: -14, s: 0.13, o: 0.88, r: 14 },
  { x: 106, y: 8, s: 0.14, o: 0.98, r: -12 },
  { x: 113, y: 48, s: 0.15, o: 0.9, r: 10 },
  { x: 102, y: 76, s: 0.13, o: 0.82, r: -17 },
  { x: -27, y: 68, s: 0.14, o: 0.92, r: 9 },
];

const round = (n) => Math.round(n * 100) / 100;

// Devices that report very little memory, or have data saver on, get the lighter
// aura (two layers). Core count is not used: some phones under-report it.
const LOW_END = typeof navigator !== "undefined" && !!((navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.connection && navigator.connection.saveData));
const LITE_PX = 34;        // any avatar smaller than this
const LITE_LIST_PX = 64;   // list/leaderboard avatars smaller than this

// Auras that are scrolled out of view are paused, so long leaderboards and
// lists never run dozens of animations at once on a phone.
const auraSeen = typeof IntersectionObserver === "function"
  ? new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => target.classList.toggle("esau-paused", !isIntersecting));
    balanceAuras();
  }, { rootMargin: "80px" })
  : null;

// Frames and floating badges are paused too when their avatar is off screen.
const ringSeen = typeof IntersectionObserver === "function"
  ? new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
    target.classList.toggle("esbr-off", !isIntersecting);
    const svg = target.querySelector(".esbr-frame");
    if (svg && svg.pauseAnimations) { if (isIntersecting) svg.unpauseAnimations(); else svg.pauseAnimations(); }
  }), { rootMargin: "80px" })
  : null;

// While the page scrolls or the tab is hidden every ring animation stands
// still, so scrolling long lists stays smooth.
if (typeof document !== "undefined") {
  const root = document.documentElement;
  let idle = 0;
  addEventListener("scroll", () => {
    root.classList.add("es-scrolling");
    clearTimeout(idle);
    idle = setTimeout(() => root.classList.remove("es-scrolling"), 140);
  }, { passive: true, capture: true });
  document.addEventListener("visibilitychange", () => root.classList.toggle("es-scrolling", document.hidden));
}

// On touch devices only the first few visible auras run every layer; the rest
// use the lite layers (same colours and tier, fewer moving parts). Desktop
// allows many more. Runs when avatars enter or leave the screen.
const MAX_FULL = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches ? 5 : 12;
let balanceFrame = 0;
function balanceAuras() {
  if (balanceFrame) return;
  balanceFrame = requestAnimationFrame(() => {
    balanceFrame = 0;
    let full = 0;
    document.querySelectorAll(".esau:not(.esau-paused)").forEach((layer) => {
      if (layer.dataset.lite === "1") return;
      layer.classList.toggle("esau-lite", ++full > MAX_FULL);
    });
  });
}

const CSS = `
.esbr{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3;overflow:visible}
.esbr-b{appearance:none;position:absolute;left:var(--x);top:var(--y);width:var(--s);padding:0;border:0;background:transparent;transform:translate(-50%,-50%) rotate(var(--r));opacity:var(--o);pointer-events:auto;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.esbr-b:focus-visible{outline:2px solid var(--accent,#00E0FF);outline-offset:2px;border-radius:50%}
.esbr-b:active .esbr-in{transform:scale(.9)}
.esbr-in{position:relative;display:block;line-height:0;animation:esbrPop .6s cubic-bezier(.2,.9,.3,1.25) both,esbrFloat var(--fd) ease-in-out infinite}
.esbr-in::before{content:"";position:absolute;inset:-8%;border-radius:50%;background:radial-gradient(circle at 34% 24%,rgba(255,255,255,.24),rgba(255,255,255,.06) 55%,rgba(255,255,255,0) 74%);border:1px solid rgba(255,255,255,.16);box-shadow:inset 0 1px 0 rgba(255,255,255,.25)}
:root[data-theme="light"] .esbr-in::before{background:radial-gradient(circle at 34% 24%,rgba(255,255,255,.75),rgba(255,255,255,.3) 58%,rgba(255,255,255,0) 76%);border-color:rgba(255,255,255,.7)}
.esbr-in svg{position:relative;display:block;width:100%;height:auto;filter:drop-shadow(0 2px 5px var(--rt-glow,rgba(0,0,0,.35)))}
.esbr-diamond .rb-sparkle{animation:rbTwinkle 2.6s ease-in-out infinite;transform-origin:center}
@keyframes esbrPop{from{opacity:0;transform:translateY(8px) scale(.4) rotate(-40deg)}to{opacity:1;transform:translateY(0) scale(1) rotate(0)}}
@keyframes esbrFloat{0%,100%{transform:translateY(0) rotate(0)}50%{transform:translateY(-3px) rotate(4deg)}}
.esbr-frame{position:absolute;left:50%;top:50%;width:210%;height:210%;max-width:none;transform:translate(-50%,-50%);pointer-events:none;overflow:visible;filter:drop-shadow(0 0 5px var(--rt-glow))}
.esbr-compact .esbr-frame{width:170%;height:170%}
.cx-leader-av:has(.esbr-frame){margin:6px 10px}
.esbr-level{position:absolute;left:50%;top:103%;width:max(16px,46%);line-height:0;transform:translate(-50%,-50%);z-index:1;pointer-events:auto;filter:drop-shadow(0 2px 4px rgba(0,0,0,.6))}
.esbr-level svg{display:block;width:100%;height:auto}
.esbr-passive .esbr-level{pointer-events:none}
.mpv-avatar:has(.esbr-frame){margin-top:22px!important;margin-bottom:30px!important}
.esbr-off .esbr-in,.es-scrolling .esbr-in{animation-play-state:paused}
@media (prefers-reduced-motion:reduce){.esbr-in{animation:none}.esbr-diamond .rb-sparkle{animation:none}}
`;

function ensureStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement("style");
  s.id = STYLE_ID;
  s.textContent = CSS + AURA_CSS;
  document.head.appendChild(s);
}

const METALS = [["#d6ffe9", "#22b978", "#064a32"], ["#d9ecff", "#2f7df0", "#0b2a6b"], ["#f0ddff", "#9446e8", "#33106b"], ["#ffd9df", "#e02f4f", "#5e0718"], ["#fff3b0", "#f0a500", "#6b2d00"]];
const WING = "M24 40 L2 22 L10 42 L0 46 L14 58 L8 68 L30 72 Z";
let levelArtId = 0;

const stops = (id, a, b, c) => `<linearGradient id="${id}" gradientUnits="objectBoundingBox" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".18" stop-color="${a}"/><stop offset=".45" stop-color="${b}"/><stop offset=".62" stop-color="${c}"/><stop offset=".8" stop-color="${b}"/><stop offset="1" stop-color="${a}"/></linearGradient>`;
const gem = (x, y, s, fill) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 -11 L9 0 L0 11 L-9 0 Z" fill="${fill}" stroke="#fff" stroke-width="1.4"/><path d="M0 -11 L0 0 L-9 0 Z" fill="#fff" opacity=".75"/><path d="M0 0 L9 0 L0 11 Z" fill="#000" opacity=".3"/></g>`;

export function levelBadgeSvg(level) {
  const band = Math.floor((level - 1) / 5);
  const [light, main, dark] = METALS[Math.min(band, METALS.length - 1)];
  const id = "eslv" + (++levelArtId);
  const wing = `<path d="M34 36 C22 34 10 28 0 14 C4 28 8 34 14 38 L4 37 C10 47 16 51 24 52 L14 55 C22 63 30 64 40 60 Z" fill="url(#${id})" stroke="${dark}" stroke-width="1.5"/><path d="M32 42 C22 40 14 36 8 28 M34 50 C28 51 22 49 18 45" fill="none" stroke="#fff" stroke-width="1.2" opacity=".65"/>`;
  const crown = band > 1 ? `<path d="M34 18 L36 2 L46 11 L60 -6 L74 11 L84 2 L86 18 Z" fill="url(#${id})" stroke="${dark}" stroke-width="1.5"/>` : "";
  const pips = (level - 1) % 5 + 1;
  let pip = "";
  for (let i = 0; i < pips; i++) pip += gem(60 + (i - (pips - 1) / 2) * 9, 87, 0.42, light);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -10 124 112" role="img" aria-label="Achievement level ${level}">` +
    `<defs>${stops(id, light, main, dark)}${stops(id + "n", "#fff6c2", "#ffd34d", "#e08a00")}</defs>` +
    wing + `<g transform="matrix(-1 0 0 1 120 0)">${wing}</g>` + crown +
    `<path d="M60 8 L92 22 L88 64 Q80 86 60 99 Q40 86 32 64 L28 22 Z" fill="url(#${id})" stroke="${dark}" stroke-width="2.5"/>` +
    `<path d="M60 17 L83 27 L80 62 Q74 78 60 88 Q46 78 40 62 L37 27 Z" fill="${dark}" stroke="#fff" stroke-width="1.4"/>` +
    `<path d="M60 19 L81 28 L80 44 Q62 40 39 52 L39 28 Z" fill="#fff" opacity=".16"/>` +
    `<text x="60" y="65" text-anchor="middle" font-family="Georgia,'Times New Roman',serif" font-style="italic" font-weight="900" font-size="${level > 99 ? 27 : level > 9 ? 36 : 44}" fill="url(#${id}n)" stroke="#1a0b00" stroke-width="5" paint-order="stroke" stroke-linejoin="round">${level}</text>` +
    pip + `</svg>`;
}


let frameArtId = 0;

export function frameSvg(tierId, animate = true) {
  const tier = tierById(tierId);
  const rank = TIER_IDS.indexOf(tierId);
  const { light, main, dark } = tier.colors;
  const id = "esfr" + (++frameArtId);
  const url = `url(#${id})`;
  const m = `fill="${url}" stroke="${dark}" stroke-width=".8" stroke-linejoin="round"`;
  const anim = (type, values, dur, extra = "") => animate ? `<animateTransform attributeName="transform" type="${type}" values="${values}" dur="${dur}s" repeatCount="indefinite" ${extra}/>` : "";
  const blink = (values, dur) => animate ? `<animate attributeName="opacity" values="${values}" dur="${dur}s" repeatCount="indefinite"/>` : "";
  const ring = (n, draw) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${round(i * 360 / n)})">${draw(i)}</g>`).join("");
  const mirror = (art) => `<g>${art}</g><g transform="scale(-1 1)">${art}</g>`;

  const rays = `<g opacity="${rank >= 4 ? ".7" : ".4"}">${ring(rank >= 4 ? 24 : 12, (i) => `<path d="M52 -3 L${i % 2 ? 68 : 76} 0 L52 3 Z" fill="url(#${id}r)"/>`)}${anim("rotate", "0;360", 40)}</g>`;

  const feather = (angle, len, w, fill) => `<g transform="rotate(${angle})"><path d="M54 ${w} C${len * 0.65} ${w + 7} ${len - 8} 2 ${len} -20 C${len - 14} -9 ${len * 0.68} ${-w} 54 ${-w} Z" fill="${fill}" stroke="${dark}" stroke-width=".8"/><path d="M57 1 C${len * 0.66} 3 ${len - 14} -5 ${len - 4} -16" fill="none" stroke="#fff" stroke-width=".9" opacity=".8"/></g>`;
  const count = [3, 4, 5, 6, 7, 8, 9][rank];
  let back = "", front = "";
  for (let i = 0; i < count; i++) {
    const angle = round(30 - i * (84 / count));
    const len = round(72 + i * (rank + 2) * 0.12 + rank);
    back += feather(angle - 5, len + 4, 7, `url(#${id}b)`);
    front += feather(angle, len - 5, 5, url);
  }
  const wings = mirror(`<g>${back}${front}${anim("rotate", "0;-4;0", 3.6)}</g>`);

  const flame = (angle, h, dur) => `<g transform="rotate(${angle}) translate(0 -52)"><g><path d="M-9 4 C-13 -10 2 -13 -3 ${-h} C10 -${h - 10} 3 -12 11 -9 C13 -4 12 1 9 4 Z" fill="url(#${id}f)"/>${anim("scale", "1 1;.85 1.3;1.1 .9;1 1", dur, 'additive="sum"')}</g></g>`;
  let fire = "";
  if (rank >= 3) for (let i = 0; i < 9; i++) fire += flame(-112 + i * 28, 8 + (i % 3) * 3 + rank, 0.9 + (i % 4) * 0.17);

  const bolt = (angle, dur) => `<g transform="rotate(${angle})"><path d="M60 -4 L74 3 L71 -5 L92 2" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="bevel" style="filter:drop-shadow(0 0 3px ${main})">${blink("0;0;1;0;1;0;0", dur)}</path></g>`;
  const bolts = rank >= 5 ? bolt(34, 2.3) + bolt(146, 3.1) + bolt(-160, 2.7) + (rank === 6 ? bolt(-20, 1.9) + bolt(112, 2.1) : "") : "";

  const horns = rank >= 2 ? mirror(`<path d="M14 -53 C30 -58 42 -70 40 -92 C54 -76 52 -54 36 -42 Z" ${m}/><path d="M22 -54 C34 -60 43 -70 42 -83" fill="none" stroke="#fff" stroke-width="1" opacity=".8"/>`) : "";
  const crown = `<path d="M-26 -50 L-32 -74 L-16 -65 L-12 -84 L0 -70 L12 -84 L16 -65 L32 -74 L26 -50 Q0 -62 -26 -50 Z" ${m}/>` + gem(0, -65, 1.25, main) + (rank >= 4 ? gem(-20, -59, 0.65, light) + gem(20, -59, 0.65, light) : "");
  const halo = rank >= 6 ? `<g><ellipse cy="-94" rx="24" ry="6" fill="none" stroke="#fff" stroke-width="3" style="filter:drop-shadow(0 0 5px ${main})"/>${anim("translate", "0 0;0 -4;0 0", 2.8)}</g>` : "";
  const bottom = mirror(`<path d="M0 82 L12 68 C28 72 46 62 54 42 C54 66 40 76 24 78 C34 80 42 78 50 72 C40 90 18 90 0 82 Z" ${m}/>`);

  const band = `<circle r="55" fill="none" stroke="${url}" stroke-width="11"/><circle r="49.4" fill="none" stroke="#fff" stroke-width="1.3"/><circle r="61" fill="none" stroke="${dark}" stroke-width="1.8"/><circle r="62.6" fill="none" stroke="${light}" stroke-width=".8"/>` +
    `<g><circle r="55" fill="none" stroke="#fff" stroke-width="3.6" stroke-dasharray="1 5 4 3 2 8" opacity=".55"/>${anim("rotate", "360;0", 18)}</g>` +
    `<g><circle r="55" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-dasharray="38 135"/>${anim("rotate", "0;360", 4.6 - rank * 0.4)}</g>` +
    ring(4, () => gem(55, 0, 0.75, main));

  const orbit = `<g fill="#fff" style="filter:drop-shadow(0 0 3px ${main})">${ring(rank + 3, (i) => `<circle cx="${65 + (i % 3) * 4}" r="${1.2 + (i % 2)}">${blink("1;.15;1", 1.2 + (i % 4) * 0.4)}</circle>`)}${anim("rotate", "0;360", 11)}</g>`;
  const crack = rank === 0 ? `<path d="M24 -50 L38 -38 L29 -33 L46 -22" fill="none" stroke="#1a0000" stroke-width="3.4"/>` : "";

  return `<svg class="esbr-frame rt-${tierId}" viewBox="-105 -105 210 210" overflow="visible" role="img" aria-label="${tier.name} frame">` +
    `<defs>${stops(id, light, main, dark)}${stops(id + "b", main, dark, dark)}` +
    `<radialGradient id="${id}a"><stop offset=".65" stop-color="${main}" stop-opacity="0"/><stop offset=".76" stop-color="${main}" stop-opacity=".7"/><stop offset="1" stop-color="${main}" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="${id}r" gradientUnits="userSpaceOnUse" r="78"><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="${main}" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="${id}f" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="${light}"/><stop offset=".65" stop-color="${main}"/><stop offset="1" stop-color="${main}" stop-opacity="0"/></linearGradient></defs>` +
    `<g><circle r="76" fill="url(#${id}a)"/>${blink(".65;1;.65", 2.4)}</g>` +
    rays + wings + fire + `<g transform="translate(0 -55) scale(.62) translate(0 55)">${horns}</g>` + `<g transform="translate(0 55) scale(.62) translate(0 -55)">${bottom}</g>` + band + `<g transform="translate(0 -55) scale(.62) translate(0 55)">${crown + halo}</g>` + crack + `<g transform="scale(.8)">${bolts}</g>` + orbit + `</svg>`;
}

function buildRing(state) {
  const ring = document.createElement("span");
  ring.className = RING_CLASS + (state.passive ? " esbr-passive" : "") + (state.passive && state.size > 0 && state.size < 48 ? " esbr-compact" : "");
  ring.setAttribute("role", "group");
  const who = state.playerName || "player";
  ring.setAttribute("aria-label", who + "'s badges");
  const tap = (event) => {
    event.preventDefault();
    event.stopPropagation();
    const detail = { uid: state.uid, tier: state.tier, level: state.level };
    if (state.onBadgeTap) state.onBadgeTap(event, detail);
    else state.host.dispatchEvent(new CustomEvent("es-rating-badge-tap", { bubbles: true, detail }));
  };
  const aura = auraFor({ tier: state.tier, level: state.level, perfect: state.perfect });
  if (aura) {
    const layer = document.createElement("span");
    const lite = LOW_END || (state.size > 0 && state.size < (state.passive ? LITE_LIST_PX : LITE_PX));
    layer.className = auraClasses(aura, { lite });
    if (lite) layer.dataset.lite = "1";
    layer.style.cssText = auraVars(aura) + ";--au-r:" + (state.radius || "50%");
    layer.setAttribute("aria-hidden", "true");
    layer.dataset.aura = aura.id;
    layer.innerHTML = auraHtml();
    ring.appendChild(layer);
    if (auraSeen) auraSeen.observe(layer);
  }
  if (state.tier) ring.insertAdjacentHTML("beforeend", frameSvg(state.tier, !state.passive && !window.matchMedia("(prefers-reduced-motion: reduce)").matches));
  if (state.level) {
    const emblem = document.createElement("span");
    emblem.className = "esbr-level";
    emblem.title = "Achievement level " + state.level;
    emblem.innerHTML = levelBadgeSvg(state.level);
    if (!state.passive) emblem.addEventListener("click", tap);
    ring.appendChild(emblem);
  }
  const slots = state.passive || !state.tier ? [] : state.tight ? TIGHT_SLOTS : SCATTER_SLOTS;
  slots.forEach((slot, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "esbr-b rt-" + state.tier;
    button.setAttribute("aria-label", "View " + who + "'s game ratings");
    button.title = "View " + who + "'s game ratings";
    button.style.cssText = "--x:" + slot.x + "%;--y:" + slot.y + "%;--s:" + round(slot.s * 100) + "%;--o:" + slot.o + ";--r:" + slot.r + "deg;--fd:" + round(3.2 + (i % 4) * 0.55) + "s";
    const inner = document.createElement("span");
    inner.className = "esbr-in" + (state.tier === "diamond" ? " esbr-diamond" : "");
    inner.style.animationDelay = round(0.05 * i) + "s," + round(0.65 + 0.05 * i + (i % 3) * 0.4) + "s";
    inner.innerHTML = badgeSvg(state.tier, { size: 48 });
    button.appendChild(inner);
    button.addEventListener("click", tap);
    ring.appendChild(button);
  });
  if (ringSeen) ringSeen.observe(ring);
  return ring;
}

// Last known tier/level per player. Game screens rebuild their avatars on every
// update; drawing from this straight away means the frame never blinks out.
const resolved = new Map();
const RESOLVED_MS = 2 * 60 * 1000;
const CACHE_MS = 20 * 1000;
const tierCache = new Map();
const inflight = new Map();

function tierUrl(uid) {
  return uid ? "/api/profile/game-stats/" + encodeURIComponent(uid) : "/api/profile/game-stats";
}

function loadTier(uid, { force = false } = {}) {
  const key = uid || "self";
  const hit = tierCache.get(key);
  if (!force && hit && Date.now() - hit.at < CACHE_MS) return Promise.resolve(hit.value);
  if (inflight.has(key)) return inflight.get(key);
  const p = fetch(tierUrl(uid), { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } })
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      const stats = data && data.stats;
      const tier = stats && stats.rated && TIER_IDS.includes(stats.tier) ? stats.tier : null;
      const value = { tier, perfect: !!tier && isPerfectTen(stats.ratingExact) };
      tierCache.set(key, { at: Date.now(), value });
      return value;
    })
    .catch(() => null)
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

const badgeCache = new Map();
let queue = new Map();

function loadBadges(uid, force) {
  const key = uid || "me";
  const hit = badgeCache.get(key);
  if (hit && !force && Date.now() - hit.at < BADGE_CACHE_MS) return hit.value;
  if (!queue.size) setTimeout(flush, 60);
  if (!queue.has(key)) {
    let resolve;
    const value = new Promise((done) => { resolve = done; });
    queue.set(key, { value, resolve });
  }
  const { value } = queue.get(key);
  badgeCache.set(key, { at: Date.now(), value });
  return value;
}

function flush() {
  const entries = [...queue];
  queue = new Map();
  for (let i = 0; i < entries.length; i += 50) {
    const part = entries.slice(i, i + 50);
    fetch("/api/profile-badges?ids=" + part.map(([id]) => encodeURIComponent(id)).join(","), { credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null)
      .then((data) => part.forEach(([id, job]) => {
        const found = data && data.badges && data.badges[id];
        if (!found) badgeCache.delete(id);
        job.resolve(found || {});
      }));
  }
}

// ---- attaching to avatars ----

const attached = new Map(); // host -> { uid, tight, tier, token, observer }
let pollTimer = 0;

function removeRing(host) {
  host.querySelectorAll(":scope > ." + RING_CLASS).forEach((node) => {
    if (auraSeen) node.querySelectorAll(".esau").forEach((layer) => auraSeen.unobserve(layer));
    if (ringSeen) ringSeen.unobserve(node);
    node.remove();
  });
}

// The aura follows the avatar's own corner shape (circle, squircle, ...).
function avatarRadius(host) {
  const read = (el) => { const r = getComputedStyle(el).borderRadius; return r && r !== "0px" ? r : ""; };
  const img = host.querySelector(":scope > img");
  return read(host) || (img && read(img)) || "50%";
}

function render(host, state) {
  state.mutating = true;
  removeRing(host);
  if (state.tier || state.level) {
    ensureRatingBadgeStyle();
    ensureStyle();
    state.radius = avatarRadius(host);
    state.size = host.getBoundingClientRect().width;
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
    if (getComputedStyle(host).overflow !== "visible") {
      host.style.overflow = "visible";
      host.querySelectorAll(":scope > img").forEach((img) => { img.style.borderRadius = "inherit"; });
    }
    host.appendChild(buildRing(state));
  }
  if (state.observer) state.observer.takeRecords();
  state.mutating = false;
}

function update(host, state, force) {
  const token = state.token;
  const batch = loadBadges(state.uid, force);
  const rating = state.passive ? batch.then((found) => ({ tier: found.tier, perfect: !!found.perfect })) : loadTier(state.uid, { force });
  Promise.all([rating, batch]).then(([rated, found]) => {
    const tier = rated && TIER_IDS.includes(rated.tier) ? rated.tier : null;
    const perfect = !!tier && !!rated.perfect;
    const level = found.level >= 1 ? Math.floor(found.level) : null;
    if (attached.get(host) !== state || state.token !== token) return;
    // The aura is recomputed from the current tier, level and perfect-10 flag
    // every time, so a lost rank or lost XP level removes or lowers it here.
    const aura = auraFor({ tier, level, perfect });
    const auraId = aura ? aura.id : "";
    if (state.tier === tier && state.level === level && state.perfect === perfect && state.auraId === auraId && host.querySelector(":scope > ." + RING_CLASS)) return;
    resolved.set(state.uid || "me", { at: Date.now(), tier, level, perfect });
    state.tier = tier;
    state.level = level;
    state.perfect = perfect;
    state.auraId = auraId;
    render(host, state);
  });
}

function watchHost(host, state) {
  // Pages rewrite avatar text and images with textContent, which would wipe the
  // ring. Put it back whenever that happens.
  state.observer = new MutationObserver(() => {
    if (state.mutating || !(state.tier || state.level)) return;
    if (!host.querySelector(":scope > ." + RING_CLASS)) render(host, state);
  });
  state.observer.observe(host, { childList: true });
}

export function clearBadgeRing(host) {
  if (!host) return;
  const state = attached.get(host);
  if (state) {
    state.token++;
    if (state.observer) state.observer.disconnect();
    attached.delete(host);
  }
  removeRing(host);
}

// host: avatar element; uid is optional for the signed-in user. onBadgeTap
// opens the same ratings card used by the avatar tap handler on that surface.
export function attachBadgeRing(host, opts = {}) {
  if (!host || typeof document === "undefined") return;
  clearBadgeRing(host);
  const state = {
    uid: opts.uid ? String(opts.uid) : "",
    playerName: opts.playerName ? String(opts.playerName) : "",
    passive: !!opts.passive,
    tight: !!opts.tight,
    onBadgeTap: typeof opts.onBadgeTap === "function" ? opts.onBadgeTap : null,
    tier: null,
    level: null,
    perfect: false,
    auraId: "",
    size: 0,
    radius: "",
    token: 1,
    observer: null,
    mutating: false,
    host,
  };
  attached.set(host, state);
  watchHost(host, state);
  const known = resolved.get(state.uid || "me");
  if (known && Date.now() - known.at < RESOLVED_MS && (known.tier || known.level)) {
    state.tier = known.tier; state.level = known.level; state.perfect = known.perfect;
    const aura = auraFor(known);
    state.auraId = aura ? aura.id : "";
    render(host, state);
  }
  update(host, state, false);
  startPolling();
}

function refreshAll(force) {
  attached.forEach((state, host) => {
    if (!host.isConnected) {
      clearBadgeRing(host);
      return;
    }
    if (host.offsetParent === null && getComputedStyle(host).position !== "fixed") return;
    update(host, state, force);
  });
}

function startPolling() {
  if (pollTimer || typeof document === "undefined") return;
  pollTimer = window.setInterval(() => {
    if (document.visibilityState === "visible") refreshAll(false);
  }, POLL_MS);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") refreshAll(false);
  });
  window.addEventListener("pageshow", () => refreshAll(false));
}

if (typeof window !== "undefined") {
  window.EsBadgeRing = { attachBadgeRing, clearBadgeRing, refresh: () => refreshAll(true) };
  // Any page can ask for an immediate re-check after a game or an XP award.
  window.addEventListener("es-profile-badges-refresh", () => refreshAll(true));
}

const seen = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
  if (!isIntersecting) return;
  seen.unobserve(target);
  const uid = target.dataset.esUid;
  if (uid && !uid.startsWith("guest_") && !attached.has(target)) attachBadgeRing(target, { uid: uid === "me" ? "" : uid, passive: true });
}));

function watch(node) {
  const uid = node.dataset.esUid;
  const known = uid && resolved.get(uid === "me" ? "me" : uid);
  if (known && Date.now() - known.at < RESOLVED_MS && !uid.startsWith("guest_") && !attached.has(node)) {
    attachBadgeRing(node, { uid: uid === "me" ? "" : uid, passive: true });
    return;
  }
  seen.observe(node);
}

function scan(root) {
  if (root.matches && root.matches("[data-es-uid]")) watch(root);
  if (root.querySelectorAll) root.querySelectorAll("[data-es-uid]").forEach(watch);
}

if (typeof document !== "undefined") {
  new MutationObserver((records) => records.forEach((record) => {
    if (record.type === "attributes") {
      clearBadgeRing(record.target);
      seen.unobserve(record.target);
      scan(record.target);
    } else record.addedNodes.forEach(scan);
  })).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-es-uid"] });
  scan(document.documentElement);
}
