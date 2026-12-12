import { badgeSvg, ensureRatingBadgeStyle } from "/rating-badges.js";
import { TIER_IDS } from "/rating-tiers.js";

// Telegram-style decorative ring of floating rating badges around an avatar.
//
// Nothing here creates artwork or computes a rating. The badge drawn is the
// existing tier crest from rating-badges.js, and the tier comes from the
// existing /api/profile/game-stats endpoints (the same data the rating overlay
// shows), so the ring can never disagree with the player's real rating.
//
// The ring is absolutely positioned, ignores pointer events and is sized in
// percentages of the avatar, so it never shifts layout, never blocks taps and
// scales with whatever avatar size the page already uses.

const STYLE_ID = "esBadgeRingStyle";
const RING_CLASS = "esbr";
const CACHE_MS = 20 * 1000;
const POLL_MS = 45 * 1000;

// Players below this tier get no ring, in case a quieter look is wanted for
// them. An empty list means every rated player gets the ring.
const HIDE_TIERS = [];

// Positions follow the loose, uneven scatter around the Telegram profile photo.
// angle: degrees clockwise from straight up, r: distance from the avatar centre
// and s: badge width, both as a fraction of the avatar width. The arc stays on
// the top and sides so it never crowds the name below or the corner controls
// (edit pencil, activity crown) at the bottom right of the avatar.
const SLOTS = [
  { a: -100, r: 0.7, s: 0.205, o: 0.82 },
  { a: -72, r: 0.74, s: 0.245, o: 1 },
  { a: -44, r: 0.68, s: 0.195, o: 0.9 },
  { a: -16, r: 0.73, s: 0.235, o: 1 },
  { a: 16, r: 0.72, s: 0.205, o: 0.95 },
  { a: 44, r: 0.69, s: 0.245, o: 1 },
  { a: 72, r: 0.74, s: 0.195, o: 0.86 },
  { a: 100, r: 0.7, s: 0.225, o: 1 },
];
// Used where the avatar sits in a tight row (account header): the ring hugs the
// avatar so it stays inside the gap before the name.
const TIGHT_SLOTS = SLOTS.map((slot) => ({ a: slot.a, r: 0.64, s: Math.min(slot.s, 0.25) - 0.035, o: slot.o }));

const CSS = `
.esbr{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:0;overflow:visible}
.esbr-b{position:absolute;left:var(--x);top:var(--y);width:var(--s);transform:translate(-50%,-50%);opacity:var(--o)}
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

function buildRing(tierId, tight) {
  const ring = document.createElement("span");
  ring.className = RING_CLASS;
  ring.setAttribute("aria-hidden", "true");
  ring.dataset.tier = tierId;
  const slots = tight ? TIGHT_SLOTS : SLOTS;
  let html = "";
  slots.forEach((slot, i) => {
    const rad = (slot.a * Math.PI) / 180;
    const x = round(50 + slot.r * 100 * Math.sin(rad));
    const y = round(50 - slot.r * 100 * Math.cos(rad));
    const style =
      "--x:" + x + "%;--y:" + y + "%;--s:" + round(slot.s * 100) + "%;--o:" + slot.o +
      ";--fd:" + round(3.2 + (i % 4) * 0.55) + "s";
    html +=
      '<span class="esbr-b rt-' + tierId + '" style="' + style + '">' +
      '<span class="esbr-in' + (tierId === "diamond" ? " esbr-diamond" : "") + '" style="animation-delay:' + round(0.05 * i) + "s," + round(0.65 + 0.05 * i + (i % 3) * 0.4) + 's">' +
      badgeSvg(tierId, { size: 48 }) +
      "</span></span>";
  });
  ring.innerHTML = html;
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
    host.appendChild(buildRing(tier, state.tight));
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

// host: the avatar element. opts.uid: whose rating to show (omit for the
// signed-in user). opts.tight: smaller, closer ring for avatars that sit in a
// row beside text.
export function attachBadgeRing(host, opts = {}) {
  if (!host || typeof document === "undefined") return;
  clearBadgeRing(host);
  const state = { uid: opts.uid ? String(opts.uid) : "", tight: !!opts.tight, tier: null, token: 1, observer: null, mutating: false };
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
