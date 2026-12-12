import { badgeSvg, ensureRatingBadgeStyle } from "/rating-badges.js";
import { TIER_IDS } from "/rating-tiers.js";

// Floating rating badges use the existing tier artwork and game-stats data.
// Positions are intentionally irregular rather than arranged on a circle.
const STYLE_ID = "esBadgeRingStyle";
const RING_CLASS = "esbr";
const CACHE_MS = 20 * 1000;
const POLL_MS = 45 * 1000;
const HIDE_TIERS = [];

// Coordinates and sizes are percentages of the avatar box, so the scatter scales
// naturally on small and large avatars. The standard profile scatter deliberately
// reaches well into the open space at either side instead of forming a close halo.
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
@media (prefers-reduced-motion:reduce){.esbr-in{animation:none}.esbr-diamond .rb-sparkle{animation:none}}
`;

function ensureStyle() {
  if (typeof document === "undefined" || document.getElementById(STYLE_ID)) return;
  const s = document.createElement("style");
  s.id = STYLE_ID;
  s.textContent = CSS;
  document.head.appendChild(s);
}

const round = (n) => Math.round(n * 100) / 100;

function buildRing(tierId, state) {
  const ring = document.createElement("span");
  ring.className = RING_CLASS;
  ring.dataset.tier = tierId;
  ring.setAttribute("role", "group");
  ring.setAttribute("aria-label", (state.playerName ? state.playerName + "'s" : "Player") + " rating badges");
  const slots = state.tight ? TIGHT_SLOTS : SCATTER_SLOTS;

  slots.forEach((slot, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "esbr-b rt-" + tierId;
    button.setAttribute("aria-label", "View " + (state.playerName || "player") + "'s game ratings");
    button.title = "View " + (state.playerName || "player") + "'s game ratings";
    button.style.cssText =
      "--x:" + slot.x + "%;--y:" + slot.y + "%;--s:" + round(slot.s * 100) + "%;--o:" + slot.o +
      ";--r:" + slot.r + "deg;--fd:" + round(3.2 + (i % 4) * 0.55) + "s";

    const inner = document.createElement("span");
    inner.className = "esbr-in" + (tierId === "diamond" ? " esbr-diamond" : "");
    inner.style.animationDelay = round(0.05 * i) + "s," + round(0.65 + 0.05 * i + (i % 3) * 0.4) + "s";
    inner.innerHTML = badgeSvg(tierId, { size: 48 });
    button.appendChild(inner);
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (typeof state.onBadgeTap === "function") {
        state.onBadgeTap(event, { uid: state.uid, tier: tierId });
      } else {
        state.host.dispatchEvent(new CustomEvent("es-rating-badge-tap", {
          bubbles: true,
          detail: { uid: state.uid, tier: tierId },
        }));
      }
    });
    ring.appendChild(button);
  });
  return ring;
}

// ---- tier lookup (existing endpoints, short cache, one request per uid) ----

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

// ---- attaching to avatars ----

const attached = new Map(); // host -> { uid, tight, tier, token, observer }
let pollTimer = 0;

function removeRing(host) {
  host.querySelectorAll(":scope > ." + RING_CLASS).forEach((node) => node.remove());
}

function showTier(host, state, tier) {
  if (state.tier === tier && host.querySelector(":scope > ." + RING_CLASS)) return;
  state.tier = tier;
  state.mutating = true;
  removeRing(host);
  if (tier && !HIDE_TIERS.includes(tier)) {
    ensureRatingBadgeStyle();
    ensureStyle();
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
    state.host = host;
    host.appendChild(buildRing(tier, state));
  }
  state.mutating = false;
}

function watchHost(host, state) {
  // Pages rewrite avatar text and images with textContent, which would wipe the
  // ring. Put it back whenever that happens.
  state.observer = new MutationObserver(() => {
    if (state.mutating || !state.tier) return;
    if (!host.querySelector(":scope > ." + RING_CLASS)) {
      const tier = state.tier;
      state.tier = null;
      showTier(host, state, tier);
    }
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
    tight: !!opts.tight,
    playerName: opts.playerName ? String(opts.playerName) : "",
    onBadgeTap: typeof opts.onBadgeTap === "function" ? opts.onBadgeTap : null,
    tier: null,
    token: 1,
    observer: null,
    mutating: false,
    host,
  };
  attached.set(host, state);
  watchHost(host, state);
  const token = state.token;
  loadTier(state.uid).then((tier) => {
    if (attached.get(host) !== state || state.token !== token) return;
    showTier(host, state, tier);
  });
  startPolling();
}

function refreshAll(force) {
  attached.forEach((state, host) => {
    if (!host.isConnected) {
      clearBadgeRing(host);
      return;
    }
    if (host.offsetParent === null && getComputedStyle(host).position !== "fixed") return;
    const token = state.token;
    loadTier(state.uid, { force }).then((tier) => {
      if (attached.get(host) !== state || state.token !== token) return;
      showTier(host, state, tier);
    });
  });
}

function startPolling() {
  if (pollTimer || typeof document === "undefined") return;
  pollTimer = window.setInterval(() => {
    if (document.visibilityState === "visible") refreshAll(false);
  }, POLL_MS);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") refreshAll(true);
  });
  window.addEventListener("pageshow", () => refreshAll(true));
}

if (typeof window !== "undefined") {
  window.EsBadgeRing = { attachBadgeRing, clearBadgeRing };
}
