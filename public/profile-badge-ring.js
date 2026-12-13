import { badgeSvg, ensureRatingBadgeStyle } from "/rating-badges.js";
import { TIER_IDS, tierById } from "/rating-tiers.js";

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
.esbr-frame{position:absolute;left:50%;top:50%;width:144%;height:144%;max-width:none;transform:translate(-50%,-50%);pointer-events:none;overflow:visible;filter:drop-shadow(0 0 5px var(--rt-glow))}
.esbr-level{position:absolute;left:50%;top:99%;width:max(16px,48%);line-height:0;transform:translate(-50%,-50%);z-index:1;pointer-events:auto;filter:drop-shadow(0 2px 4px rgba(0,0,0,.6))}
.esbr-level svg{display:block;width:100%;height:auto}
.esbr-passive .esbr-level{pointer-events:none}
@media (prefers-reduced-motion:reduce){.esbr-in{animation:none}.esbr-diamond .rb-sparkle{animation:none}}
`;

function ensureStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement("style");
  s.id = STYLE_ID;
  s.textContent = CSS;
  document.head.appendChild(s);
}

const METALS = [["#d6ffe9", "#22b978", "#064a32"], ["#d9ecff", "#2f7df0", "#0b2a6b"], ["#f0ddff", "#9446e8", "#33106b"], ["#ffd9df", "#e02f4f", "#5e0718"], ["#fff3b0", "#f0a500", "#6b2d00"]];
const WING = "M24 40 L2 22 L10 42 L0 46 L14 58 L8 68 L30 72 Z";
let levelArtId = 0;

export function levelBadgeSvg(level) {
  const band = Math.floor((level - 1) / 5);
  const [light, main, dark] = METALS[Math.min(band, METALS.length - 1)];
  const id = "eslv" + (++levelArtId);
  const wings = band > 0 ? `<path id="${id}w" d="${WING}" fill="url(#${id})" stroke="${light}"/><use href="#${id}w" transform="matrix(-1 0 0 1 100 0)"/>` : "";
  const crown = band > 2 ? `<path d="M32 16 L38 1 L44 10 L50 -4 L56 10 L62 1 L68 16 Z" fill="url(#${id})" stroke="${light}"/>` : "";
  const pips = (level - 1) % 5 + 1;
  let gems = "";
  for (let i = 0; i < pips; i++) gems += `<path d="M${50 + (i - (pips - 1) / 2) * 10} 76 l4 5 -4 5 -4 -5 Z" fill="${light}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -6 104 108" role="img" aria-label="Achievement level ${level}">` +
    `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${light}"/><stop offset=".45" stop-color="${main}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>` +
    wings + crown +
    `<path d="M50 10 L80 28 V68 L50 98 L20 68 V28 Z" fill="url(#${id})" stroke="${light}" stroke-width="3"/>` +
    `<path d="M50 20 L71 33 V64 L50 85 L29 64 V33 Z" fill="${dark}" stroke="${main}" stroke-width="2"/>` +
    `<text x="50" y="64" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="${level > 99 ? 22 : 34}" fill="#fff">${level}</text>` +
    gems + `</svg>`;
}

let frameArtId = 0;

export function frameSvg(tierId) {
  const tier = tierById(tierId);
  const rank = TIER_IDS.indexOf(tierId);
  const { light, main, dark } = tier.colors;
  const id = "esfr" + (++frameArtId);
  const paint = `fill="url(#${id})" stroke="${light}" stroke-width=".8" stroke-linejoin="round"`;
  let side = "";
  if (rank >= 2) side += `<path d="M-49 -16 L-66 -24 L-58 -6 L-68 4 L-55 10 L-60 24 L-46 22 Z" ${paint}/>`;
  if (rank >= 3) [[-70, -44, 1], [-71, -30, .85], [-69, -17, .7]].forEach(([x, y, o]) => { side += `<path d="M-48 ${y + 16} Q-58 ${y - 4} ${x} ${y} Q-62 ${y + 14} -47 ${y + 26} Z" opacity="${o}" ${paint}/>`; });
  if (rank >= 3) side += `<path d="M-44 -28 C-58 -36 -66 -48 -62 -62 C-56 -50 -46 -48 -38 -44 C-46 -42 -48 -36 -44 -28 Z" ${paint}/>`;
  if (rank >= 4) side += `<path d="M-42 32 C-64 34 -72 18 -68 0 C-64 14 -58 16 -54 18 C-64 24 -56 34 -38 44 C-52 46 -58 54 -56 62 C-48 50 -36 56 -24 50 Z" ${paint}/>`;
  if (rank >= 5) side += `<path d="M-34 -42 L-40 -66 L-24 -50 Z M-53 -8 L-71 -12 L-56 4 Z" ${paint}/>`;
  let top = "";
  if (rank >= 4) top = `<path d="M-18 -51 L-22 -68 L-9 -59 L0 -72 L9 -59 L22 -68 L18 -51 Z" ${paint}/><circle cy="-58" r="3.5" fill="${light}"/>`;
  else if (rank >= 2) top = `<path d="M0 -66 L8 -54 L0 -46 L-8 -54 Z" ${paint}/>`;
  let extra = "";
  if (rank === 0) extra = `<path d="M28 -46 L36 -36 L31 -31 L42 -22" fill="none" stroke="${dark}" stroke-width="2.5"/>`;
  if (rank === 1) extra = `<g fill="${light}"><circle cx="37.5" cy="37.5" r="2.6"/><circle cx="-37.5" cy="37.5" r="2.6"/><circle cx="-37.5" cy="-37.5" r="2.6"/><circle cx="37.5" cy="-37.5" r="2.6"/></g>`;
  if (rank === 6) extra = `<g class="rb-sparkle" fill="#fff"><path d="M54 -54 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2 Z"/><path d="M-62 36 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5 Z"/></g>`;
  return `<svg class="esbr-frame rt-${tierId}" viewBox="-72 -72 144 144" role="img" aria-label="${tier.name} frame">` +
    `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="-60" y1="-60" x2="60" y2="60"><stop offset="0" stop-color="${light}"/><stop offset=".45" stop-color="${main}"/><stop offset=".75" stop-color="${dark}"/><stop offset="1" stop-color="${main}"/></linearGradient></defs>` +
    `<g>${side}</g><g transform="scale(-1 1)">${side}</g>` +
    `<circle r="53" fill="none" stroke="url(#${id})" stroke-width="7"/>` +
    `<circle r="49.6" fill="none" stroke="${light}" stroke-width=".9"/><circle r="56.6" fill="none" stroke="${dark}" stroke-width="1.2"/>` +
    top + (rank >= 2 ? `<path d="M0 -61 l7 8 -7 8 -7 -8 Z" fill="${main}" stroke="#fff" stroke-width="1.2"/><path d="M0 -59 l4 6 -4 2 -4 -2 Z" fill="#fff" opacity=".8"/>` : "") + extra + `</svg>`;
}

function buildRing(state) {
  const ring = document.createElement("span");
  ring.className = RING_CLASS + (state.passive ? " esbr-passive" : "");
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
  if (state.tier) ring.insertAdjacentHTML("beforeend", frameSvg(state.tier));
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
  return ring;
}

const CACHE_MS = 20 * 1000;
const tierCache = new Map();
const inflight = new Map();

function tierUrl(uid) {
  return uid ? "/api/profile/game-stats/" + encodeURIComponent(uid) : "/api/profile/game-stats";
}

function loadTier(uid, { force = false } = {}) {
  const key = uid || "self";
  const hit = tierCache.get(key);
  if (!force && hit && Date.now() - hit.at < CACHE_MS) return Promise.resolve(hit.tier);
  if (inflight.has(key)) return inflight.get(key);
  const p = fetch(tierUrl(uid), { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } })
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      const stats = data && data.stats;
      const tier = stats && stats.rated && TIER_IDS.includes(stats.tier) ? stats.tier : null;
      tierCache.set(key, { at: Date.now(), tier });
      return tier;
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
  host.querySelectorAll(":scope > ." + RING_CLASS).forEach((node) => node.remove());
}

function render(host, state) {
  state.mutating = true;
  removeRing(host);
  if (state.tier || state.level) {
    ensureRatingBadgeStyle();
    ensureStyle();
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
  const rating = state.passive ? batch.then((found) => found.tier) : loadTier(state.uid, { force });
  Promise.all([rating, batch]).then(([rated, found]) => {
    const tier = TIER_IDS.includes(rated) ? rated : null;
    const level = found.level >= 1 ? Math.floor(found.level) : null;
    if (attached.get(host) !== state || state.token !== token) return;
    if (state.tier === tier && state.level === level && host.querySelector(":scope > ." + RING_CLASS)) return;
    state.tier = tier;
    state.level = level;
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
    token: 1,
    observer: null,
    mutating: false,
    host,
  };
  attached.set(host, state);
  watchHost(host, state);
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
  window.EsBadgeRing = { attachBadgeRing, clearBadgeRing };
}

const seen = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
  if (!isIntersecting) return;
  seen.unobserve(target);
  const uid = target.dataset.esUid;
  if (uid && !uid.startsWith("guest_") && !attached.has(target)) attachBadgeRing(target, { uid: uid === "me" ? "" : uid, passive: true });
}));

function scan(root) {
  if (root.matches && root.matches("[data-es-uid]")) seen.observe(root);
  if (root.querySelectorAll) root.querySelectorAll("[data-es-uid]").forEach((node) => seen.observe(node));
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
