import { badgeSvg, ensureRatingBadgeStyle } from "/rating-badges.js";
import { TIER_IDS, tierById } from "/rating-tiers.js";

const STYLE_ID = "esBadgeRingStyle";
const RING_CLASS = "esbr";
const BADGE_CACHE_MS = 2 * 60 * 1000;
const POLL_MS = 2 * 60 * 1000;

const CSS = `
.esbr{position:absolute;inset:0;pointer-events:none;z-index:3;overflow:visible}
.esbr-b{appearance:none;position:absolute;padding:0;border:0;background:none;line-height:0;transform:translate(-50%,-50%);pointer-events:auto;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.esbr-level{left:4%;top:88%;width:max(14px,42%)}
.esbr-rank{left:96%;top:14%;width:max(14px,44%)}
.esbr-b svg{display:block;width:100%;height:auto;filter:drop-shadow(0 2px 3px rgba(0,0,0,.55)) drop-shadow(0 0 6px var(--rt-glow,rgba(0,0,0,.2)))}
.esbr-b:focus-visible{outline:2px solid var(--accent,#00E0FF);border-radius:8px}
.esbr-b:active{transform:translate(-50%,-50%) scale(.92)}
.esbr .rb-sparkle{animation:rbTwinkle 2.6s ease-in-out infinite}
.esbr-passive .esbr-b{pointer-events:none}
@media (prefers-reduced-motion:reduce){.esbr .rb-sparkle{animation:none}}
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

function buildRing(state) {
  const ring = document.createElement("span");
  ring.className = RING_CLASS + (state.passive ? " esbr-passive" : "");
  ring.setAttribute("role", "group");
  const who = state.playerName || "player";
  ring.setAttribute("aria-label", who + "'s badges");
  const add = (kind, html, label) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "esbr-b esbr-" + kind + (kind === "rank" ? " rt-" + state.tier : "");
    button.setAttribute("aria-label", "View " + who + "'s game ratings. " + label);
    button.title = label;
    button.innerHTML = html;
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      const detail = { uid: state.uid, tier: state.tier, level: state.level };
      if (state.onBadgeTap) state.onBadgeTap(event, detail);
      else state.host.dispatchEvent(new CustomEvent("es-rating-badge-tap", { bubbles: true, detail }));
    });
    ring.appendChild(button);
  };
  if (state.level) add("level", levelBadgeSvg(state.level), "Achievement level " + state.level);
  if (state.tier) add("rank", badgeSvg(state.tier, { size: 48 }), tierById(state.tier).name + " rating");
  return ring;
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
  loadBadges(state.uid, force).then((found) => {
    const tier = TIER_IDS.includes(found.tier) ? found.tier : null;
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
