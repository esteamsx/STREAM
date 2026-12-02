const CROWN_SLIDER_MAX = 50000;
const CSS_ID = "esActivityCrownStyles";
const SVG_NS = "http://www.w3.org/2000/svg";
const scoreCache = new Map();
const pendingScores = new Map();

const CSS = `
.ac-trigger{display:inline-flex;align-items:center;justify-content:center;vertical-align:middle;position:relative;top:-1px;width:20px;height:20px;margin-left:2px;padding:1px;border:0;background:transparent;color:rgba(255,255,255,.38);opacity:.72;cursor:pointer;flex:0 0 auto;transition:color .2s,opacity .2s,transform .2s;}
.ac-trigger:hover,.ac-trigger:focus-visible{opacity:1;transform:translateY(-1px);outline:none}
.ac-trigger svg{display:block;width:16px;height:16px;fill:currentColor}
.ac-trigger.ac-avatar-trigger{position:absolute;right:2px;bottom:2px;width:25px;height:25px;margin:0;padding:3px;border-radius:50%;background:rgba(8,10,18,.68);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.2);z-index:5}
.ac-trigger.ac-hidden,.ac-trigger[hidden]{display:none}
.ac-overlay{position:fixed;inset:0;z-index:2147483100;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(5,7,15,.52);-webkit-backdrop-filter:blur(12px) saturate(1.25);backdrop-filter:blur(12px) saturate(1.25);opacity:0;transition:opacity .22s ease}
.ac-overlay.ac-in{opacity:1}
.ac-card{position:relative;width:min(100%,360px);max-height:calc(100dvh - 40px);overflow:auto;padding:27px 24px 23px;border-radius:30px;color:#f3f3fa;text-align:center;background:linear-gradient(150deg,rgba(255,255,255,.18),rgba(255,255,255,.055) 52%,rgba(124,92,255,.1)),rgba(18,20,32,.6);border:1px solid rgba(255,255,255,.22);box-shadow:0 28px 85px rgba(0,0,0,.58),inset 0 1px 0 rgba(255,255,255,.32),inset 0 -1px 0 rgba(255,255,255,.06);-webkit-backdrop-filter:blur(36px) saturate(1.7);backdrop-filter:blur(36px) saturate(1.7);transform:translateY(16px) scale(.94);opacity:0;transition:transform .34s cubic-bezier(.22,1,.36,1),opacity .24s ease}
.ac-in .ac-card{transform:none;opacity:1}
:root[data-theme="light"] .ac-card{color:#171722;background:linear-gradient(150deg,rgba(255,255,255,.86),rgba(255,255,255,.62)),rgba(255,255,255,.7);border-color:rgba(20,20,40,.13);box-shadow:0 28px 72px rgba(30,30,60,.24),inset 0 1px 0 rgba(255,255,255,.9)}
.ac-close{position:absolute;top:12px;right:12px;width:34px;height:34px;border-radius:50%;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.1);color:inherit;display:flex;align-items:center;justify-content:center;cursor:pointer}
.ac-close svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round}
.ac-hero{display:grid;justify-items:center;padding-top:3px}
.ac-big-crown{width:48px;height:48px;margin:4px auto 11px;fill:rgba(255,255,255,.33);filter:drop-shadow(0 5px 14px rgba(255,255,255,.08))}
.ac-kicker{font:700 .68rem var(--font-body,Inter,sans-serif);letter-spacing:.15em;text-transform:uppercase;color:var(--muted,rgba(255,255,255,.58))}
.ac-score{margin:6px 0 1px;font:700 2rem var(--font-display,'Space Grotesk',Inter,sans-serif);font-variant-numeric:tabular-nums;letter-spacing:-.035em}
.ac-units{font-size:.75rem;color:var(--muted,rgba(255,255,255,.56))}
.ac-range-wrap{position:relative;margin:21px 3px 4px;padding:0 1px}
.ac-range{display:block;width:100%;height:24px;margin:0;background:transparent;appearance:none;-webkit-appearance:none;pointer-events:none}
.ac-range::-webkit-slider-runnable-track{height:7px;border-radius:99px;background:linear-gradient(90deg,rgba(255,255,255,.58) var(--ac-progress,0%),rgba(255,255,255,.18) var(--ac-progress,0%))}
.ac-range::-moz-range-track{height:7px;border-radius:99px;background:linear-gradient(90deg,rgba(255,255,255,.58) var(--ac-progress,0%),rgba(255,255,255,.18) var(--ac-progress,0%))}
.ac-range::-webkit-slider-thumb{width:20px;height:20px;margin-top:-6.5px;border-radius:50%;border:2px solid rgba(255,255,255,.88);background:#d7d9e3;box-shadow:0 2px 12px rgba(255,255,255,.16);appearance:none;-webkit-appearance:none}
.ac-range::-moz-range-thumb{width:16px;height:16px;border-radius:50%;border:2px solid rgba(255,255,255,.88);background:#d7d9e3;box-shadow:0 2px 12px rgba(255,255,255,.16)}
.ac-threshold{position:absolute;left:30%;top:3px;height:7px;width:2px;border-radius:2px;background:rgba(255,255,255,.88);pointer-events:none}
.ac-range-labels{display:flex;justify-content:space-between;color:var(--muted,rgba(255,255,255,.5));font-size:.65rem;margin-top:1px}
.ac-threshold-label{color:var(--muted,rgba(255,255,255,.5))}
.ac-source{margin:12px 0 19px;color:var(--muted,rgba(255,255,255,.54));font-size:.7rem;line-height:1.45}
.ac-game{padding-top:17px;border-top:1px solid rgba(255,255,255,.14)}
.ac-game-title{font:700 .68rem var(--font-body,Inter,sans-serif);letter-spacing:.13em;text-transform:uppercase;color:var(--muted,rgba(255,255,255,.58))}
.ac-game-rating{margin:7px 0 4px;font:700 1.8rem var(--font-display,'Space Grotesk',Inter,sans-serif);font-variant-numeric:tabular-nums}
.ac-game-rating small{font:500 .82rem var(--font-body,Inter,sans-serif);color:var(--muted,rgba(255,255,255,.55))}
.ac-game-record{font-size:.72rem;color:var(--muted,rgba(255,255,255,.56))}
.ac-game-win-rate{margin-top:5px;font-size:.68rem;color:var(--muted,rgba(255,255,255,.48))}
.ac-note{min-height:18px;margin-top:16px;font-size:.77rem;color:var(--muted,rgba(255,255,255,.56))}
@media(prefers-reduced-motion:reduce){.ac-overlay,.ac-card,.ac-trigger{transition:none}}
`;

function addStyle() {
  if (document.getElementById(CSS_ID)) return;
  const style = document.createElement("style");
  style.id = CSS_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
}

function crownSvg(className = "") {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", className);
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", "M3 18.5 1.8 7.7l5.3 3.3L12 3l4.9 8 5.3-3.3L21 18.5H3Zm1.1 2h15.8v1.7H4.1v-1.7Z");
  svg.appendChild(path);
  return svg;
}

function createButton(uid) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "ac-trigger ac-hidden";
  button.hidden = true;
  button.dataset.activityCrown = uid;
  button.setAttribute("aria-label", "Open activity crown rating");
  button.title = "Activity crown rating";
  button.appendChild(crownSvg());
  return button;
}

function paintButton(button, data) {
  if (!button || !data) return;
  const visible = shouldShowActivityCrown(data, button.dataset.activityCrownOwnerView === "true");
  button.classList.toggle("ac-hidden", !visible);
  button.hidden = !visible;
  button.setAttribute("aria-label", `Open activity crown rating: ${Number(data.score || 0).toLocaleString()} points`);
}

export function shouldShowActivityCrown(data, ownerProfile = false) {
  if (ownerProfile) return true;
  if (!data) return false;
  const threshold = Number(data.threshold) || 15_000;
  return !!data.gold || Number(data.score) >= threshold;
}

function loadBadge(button) {
  const uid = button && button.dataset.activityCrown;
  if (!uid || button.dataset.activityCrownLoaded) return;
  button.dataset.activityCrownLoaded = "1";
  fetchCrown(uid).then((data) => paintButton(button, data)).catch(() => { button.dataset.activityCrownLoaded = ""; });
}

function watchButtons(root = document) {
  const buttons = [];
  if (root.matches && root.matches("[data-activity-crown]")) buttons.push(root);
  if (root.querySelectorAll) buttons.push(...root.querySelectorAll("[data-activity-crown]"));
  for (const button of buttons) {
    if (button.hidden || button.classList.contains("ac-hidden")) loadBadge(button);
    else if (typeof IntersectionObserver === "function") crownObserver.observe(button);
    else loadBadge(button);
  }
}

const crownObserver = typeof IntersectionObserver === "function"
  ? new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        crownObserver.unobserve(entry.target);
        loadBadge(entry.target);
      }
    }, { rootMargin: "180px" })
  : null;

async function fetchCrown(uid, force = false, includeStats = false) {
  const cached = scoreCache.get(uid);
  if (!force && cached && Date.now() - cached.at < 60_000) return cached.data;
  if (!force && pendingScores.has(uid)) return pendingScores.get(uid);
  const request = (async () => {
  const response = await fetch("/api/profile/crown/" + encodeURIComponent(uid) + (includeStats ? "" : "?badge=1"), {
    credentials: "same-origin",
    headers: { Accept: "application/json" },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Could not load activity rating.");
  scoreCache.set(uid, { at: Date.now(), data });
  return data;
  })();
  if (!force) pendingScores.set(uid, request);
  try { return await request; } finally { if (pendingScores.get(uid) === request) pendingScores.delete(uid); }
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function closeOverlay(overlay) {
  if (!overlay || overlay.dataset.closing) return;
  overlay.dataset.closing = "1";
  overlay.classList.remove("ac-in");
  document.body.style.overflow = "";
  document.removeEventListener("keydown", overlay._onKey);
  setTimeout(() => overlay.remove(), 260);
}

function renderOverlay(overlay, data, error = "") {
  const card = overlay.querySelector(".ac-card");
  card.querySelectorAll(".ac-content").forEach((node) => node.remove());
  const content = el("div", "ac-content");
  const score = Math.max(0, Math.floor(Number(data && data.score) || 0));
  const stats = data && data.stats || {};
  const rating = Number(stats.rating);
  const hero = el("div", "ac-hero");
  const crown = crownSvg("ac-big-crown");
  hero.appendChild(crown);
  hero.appendChild(el("div", "ac-kicker", "Crown rating"));
  hero.appendChild(el("div", "ac-score", score.toLocaleString()));
  hero.appendChild(el("div", "ac-units", "activity points"));

  const rangeWrap = el("div", "ac-range-wrap");
  const range = el("input", "ac-range");
  range.type = "range";
  range.min = "0";
  range.max = String(CROWN_SLIDER_MAX);
  range.value = String(Math.min(score, CROWN_SLIDER_MAX));
  range.disabled = true;
  range.setAttribute("aria-label", "Activity rating progress");
  range.style.setProperty("--ac-progress", (Math.min(score, CROWN_SLIDER_MAX) / CROWN_SLIDER_MAX * 100) + "%");
  rangeWrap.appendChild(range);
  rangeWrap.appendChild(el("span", "ac-threshold"));
  const labels = el("div", "ac-range-labels");
  labels.appendChild(el("span", "", "0"));
  labels.appendChild(el("span", "ac-threshold-label", "15k milestone"));
  labels.appendChild(el("span", "", "50k"));
  rangeWrap.appendChild(labels);
  hero.appendChild(rangeWrap);
  hero.appendChild(el("div", "ac-source", "Earned through validated, active time on the site. The public crown milestone is 15,000 points."));
  content.appendChild(hero);

  const game = el("section", "ac-game");
  game.appendChild(el("div", "ac-game-title", "Overall game rating"));
  const ratingNode = el("div", "ac-game-rating");
  ratingNode.appendChild(document.createTextNode(Number.isFinite(rating) ? rating.toFixed(1) : "5.0"));
  ratingNode.appendChild(el("small", "", " / 10"));
  game.appendChild(ratingNode);
  const played = Math.max(0, Number(stats.played) || 0);
  const wins = Math.max(0, Number(stats.wins) || 0);
  const winRate = played > 0 ? (wins / played) * 100 : 0;
  game.appendChild(el("div", "ac-game-record", `${played} games · ${wins} wins · ${Math.max(0, Number(stats.draws) || 0)} draws · ${Math.max(0, Number(stats.losses) || 0)} losses`));
  game.appendChild(el("div", "ac-game-win-rate", `${winRate.toFixed(1)}% win rate`));
  content.appendChild(game);
  content.appendChild(el("div", "ac-note", error || (data && data.viewerIsOwner && !data.gold ? "Only you can see this." : "")));
  card.appendChild(content);
}

async function openActivityCrown(uid) {
  if (!uid) return;
  addStyle();
  const previous = document.querySelector(".ac-overlay");
  if (previous) closeOverlay(previous);
  const overlay = el("div", "ac-overlay");
  const card = el("section", "ac-card");
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-modal", "true");
  card.setAttribute("aria-label", "Activity crown and game rating");
  const close = el("button", "ac-close");
  close.type = "button";
  close.setAttribute("aria-label", "Close rating");
  const closeSvg = document.createElementNS(SVG_NS, "svg");
  closeSvg.setAttribute("viewBox", "0 0 24 24");
  const closePath = document.createElementNS(SVG_NS, "path");
  closePath.setAttribute("d", "M6 6l12 12M18 6 6 18");
  closeSvg.appendChild(closePath);
  close.appendChild(closeSvg);
  card.appendChild(close);
  overlay.appendChild(card);
  document.body.appendChild(overlay);
  document.body.style.overflow = "hidden";
  const finish = () => closeOverlay(overlay);
  close.addEventListener("click", finish);
  overlay.addEventListener("click", (event) => { if (event.target === overlay) finish(); });
  overlay._onKey = (event) => { if (event.key === "Escape") finish(); };
  document.addEventListener("keydown", overlay._onKey);
  requestAnimationFrame(() => overlay.classList.add("ac-in"));
  renderOverlay(overlay, { score: 0, stats: {} });
  try {
    const data = await fetchCrown(uid, true, true);
    if (!overlay.dataset.closing) renderOverlay(overlay, data);
    document.querySelectorAll("[data-activity-crown]").forEach((button) => { if (button.dataset.activityCrown === uid) paintButton(button, data); });
  } catch (error) {
    if (!overlay.dataset.closing) renderOverlay(overlay, { score: 0, stats: {} }, error.message || "Could not load this rating.");
  }
}

export function createActivityCrownBadge(uid, options = {}) {
  const safeUid = String(uid || "").trim();
  if (!safeUid || safeUid.startsWith("guest_")) return null;
  addStyle();
  const button = createButton(safeUid);
  if (options.ownerProfile) button.dataset.activityCrownOwnerView = "true";
  if (crownObserver) crownObserver.observe(button);
  else loadBadge(button);
  return button;
}

if (typeof document !== "undefined") {
  addStyle();
  document.addEventListener("click", (event) => {
    const button = event.target && event.target.closest && event.target.closest("[data-activity-crown]");
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    openActivityCrown(button.dataset.activityCrown);
  }, true);
  watchButtons();
  if (typeof MutationObserver === "function" && document.body) {
    new MutationObserver((records) => records.forEach((record) => record.addedNodes.forEach((node) => {
      if (node.nodeType === 1) watchButtons(node);
    }))).observe(document.body, { childList: true, subtree: true });
  }
}
