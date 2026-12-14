import { badgeSvg, diamondProfileBadgeHtml, ensureRatingBadgeStyle } from "/rating-badges.js";
import { MILESTONE_TIERS, tierProgress, tierIndexForRating, formatRating, PERFECT_TEN_KEY, PERFECT_TEN_COINS } from "/rating-tiers.js";

const STYLE_ID = "esPlayerCardStyle";

const CSS = `
.pc-tap{cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .18s cubic-bezier(.22,1,.36,1),box-shadow .18s}
.pc-tap:active{transform:scale(.93)}
.pc-tap:focus-visible{outline:2px solid var(--accent,#00E0FF);outline-offset:2px}
.pc-ov{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(6,7,14,.5);-webkit-backdrop-filter:blur(10px) saturate(1.2);backdrop-filter:blur(10px) saturate(1.2);opacity:0;transition:opacity .22s ease}
.pc-ov.in{opacity:1}
.pc-card{position:relative;width:100%;max-width:760px;border-radius:24px;padding:24px 24px 20px;text-align:center;color:var(--text,#F3F3FA);font-family:var(--font-body,Inter,-apple-system,sans-serif);background:linear-gradient(150deg,rgba(255,255,255,.17),rgba(255,255,255,.05) 55%,rgba(124,92,255,.10));border:1px solid rgba(255,255,255,.2);box-shadow:0 30px 80px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.28),inset 0 -1px 0 rgba(255,255,255,.05);-webkit-backdrop-filter:blur(34px) saturate(1.7);backdrop-filter:blur(34px) saturate(1.7);transform:translateY(18px) scale(.92);opacity:0;transition:transform .42s cubic-bezier(.22,1,.36,1),opacity .28s ease}
.pc-ov.in .pc-card{transform:none;opacity:1}
.pc-card:focus{outline:none}
:root[data-theme="light"] .pc-card{color:#14141c;background:linear-gradient(150deg,rgba(255,255,255,.78),rgba(255,255,255,.5));border-color:rgba(20,20,40,.1);box-shadow:0 30px 70px rgba(30,30,60,.25),inset 0 1px 0 rgba(255,255,255,.9)}
.pc-x{position:absolute;top:12px;right:12px;width:32px;height:32px;border-radius:50%;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.08);color:inherit;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;outline:none}
.pc-x:focus-visible{box-shadow:0 0 0 2px currentColor}
.pc-x svg{width:14px;height:14px}
.pc-av{width:92px;height:92px;margin:2px auto 12px;border-radius:50%;display:flex;align-items:center;justify-content:center;font:700 2.2rem var(--font-display,'Space Grotesk',Inter,sans-serif);color:#fff;background:linear-gradient(135deg,var(--accent2,#7c5cff),var(--accent,#00E0FF));box-shadow:0 0 0 3px rgba(255,255,255,.16),0 14px 34px rgba(0,0,0,.4);overflow:hidden}
.pc-av img{width:100%;height:100%;object-fit:cover;display:block}
.pc-name{font:700 1.2rem var(--font-display,'Space Grotesk',Inter,sans-serif);letter-spacing:-.01em;word-break:break-word}
.pc-user{margin-top:2px;font-size:.82rem;color:var(--muted,rgba(255,255,255,.55))}
.pc-tag{display:inline-block;margin-top:8px;padding:3px 10px;border-radius:999px;font-size:.68rem;font-weight:600;letter-spacing:.04em;text-transform:uppercase;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.14);color:var(--muted,rgba(255,255,255,.65))}
.pc-rate{display:flex;align-items:center;justify-content:center;gap:8px;margin:16px 0 4px}
.pc-rate svg{width:30px;height:30px;filter:drop-shadow(0 2px 8px rgba(255,190,60,.45))}
.pc-rate b{font:700 2rem var(--font-display,'Space Grotesk',Inter,sans-serif);line-height:1}
.pc-rate span{font-size:.95rem;color:var(--muted,rgba(255,255,255,.55));align-self:flex-end;padding-bottom:4px}
.pc-bar{height:5px;border-radius:999px;background:rgba(255,255,255,.12);margin:8px auto 4px;max-width:200px;overflow:hidden}
.pc-bar i{display:block;height:100%;width:0;border-radius:999px;background:linear-gradient(90deg,#ffb73c,#ffe08a);transition:width .8s cubic-bezier(.22,1,.36,1) .15s}
.pc-note{font-size:.72rem;color:var(--muted,rgba(255,255,255,.5));min-height:1em}
.pc-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:16px}
.pc-breakdown{margin-top:14px;overflow-x:auto;border:1px solid rgba(255,255,255,.1);border-radius:12px;text-align:left}
.pc-card{max-height:calc(100dvh - 32px);overflow-y:auto}
.pc-body{display:block}
.pc-profile-head{display:flex;flex-direction:column;align-items:center}
.pc-profile-meta{display:flex;flex-direction:column;align-items:center}
.pc-breakdown table{width:100%;min-width:286px;border-collapse:collapse;table-layout:fixed;font-variant-numeric:tabular-nums}
.pc-breakdown th,.pc-breakdown td{padding:8px 5px;border-bottom:1px solid rgba(255,255,255,.07);white-space:nowrap}
.pc-breakdown th{font-size:.58rem;letter-spacing:.04em;text-transform:uppercase;color:var(--muted,rgba(255,255,255,.55));font-weight:700;text-align:right}
.pc-breakdown td{font-size:.67rem;text-align:right}
.pc-breakdown th:first-child,.pc-breakdown td:first-child{text-align:left;width:38%;padding-left:9px}
.pc-breakdown td:first-child{font-weight:700}
.pc-breakdown th:last-child,.pc-breakdown td:last-child{padding-right:9px}
.pc-breakdown td:last-child{color:var(--accent,#00E0FF);font-weight:700}
.pc-breakdown tbody tr:last-child td{border-bottom:0}
.pc-cell{padding:10px 4px;border-radius:16px;background:linear-gradient(145deg,rgba(255,255,255,.13),rgba(255,255,255,.045) 58%,rgba(124,92,255,.07));border:1px solid rgba(255,255,255,.16);box-shadow:inset 0 1px 0 rgba(255,255,255,.2),inset 0 -7px 14px rgba(0,0,0,.1),0 5px 14px rgba(0,0,0,.12)}
.pc-cell b{display:block;font:700 1.15rem var(--font-display,'Space Grotesk',Inter,sans-serif)}
.pc-cell small{display:block;margin-top:2px;font-size:.66rem;letter-spacing:.04em;text-transform:uppercase;color:var(--muted,rgba(255,255,255,.5))}
.pc-btn{display:flex;align-items:center;justify-content:center;width:100%;margin-top:16px;padding:13px 16px;border-radius:16px;border:0;cursor:pointer;font:700 .95rem var(--font-body,Inter,sans-serif);color:#04141a;text-decoration:none;background:linear-gradient(135deg,var(--accent,#00E0FF),var(--accent2,#7c5cff));box-shadow:0 10px 26px rgba(0,224,255,.25);transition:transform .15s}
.pc-btn:active{transform:scale(.97)}
.pc-btn.ghost{color:inherit;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.18);box-shadow:none}
.pc-hint{margin-top:8px;font-size:.74rem;color:var(--muted,rgba(255,255,255,.5))}
.pc-skel{display:grid;gap:12px;justify-items:center;padding:6px 0}
.pc-skel i{display:block;border-radius:12px;background:linear-gradient(90deg,rgba(255,255,255,.07),rgba(255,255,255,.16),rgba(255,255,255,.07));background-size:200% 100%;animation:pcShim 1.2s linear infinite}
@keyframes pcShim{to{background-position:-200% 0}}
.pc-toast{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:2147483001;max-width:88vw;padding:11px 16px;border-radius:14px;font:600 .85rem var(--font-body,Inter,sans-serif);color:#fff;background:rgba(20,22,34,.92);border:1px solid rgba(255,255,255,.16);box-shadow:0 14px 40px rgba(0,0,0,.4)}
@media (prefers-reduced-motion:reduce){.pc-ov,.pc-card,.pc-bar i{transition:none}}

@media (min-width:600px) and (orientation:landscape){
  .pc-ov{padding:16px}
  .pc-card{max-height:calc(100dvh - 24px);padding:18px 20px 14px;overflow:hidden;perspective:900px;background:linear-gradient(145deg,rgba(255,255,255,.22),rgba(255,255,255,.065) 38%,rgba(76,201,255,.065) 72%,rgba(124,92,255,.13));border-color:rgba(255,255,255,.28);box-shadow:0 34px 90px rgba(0,0,0,.62),0 8px 24px rgba(0,224,255,.09),inset 0 1px 0 rgba(255,255,255,.42),inset 0 -18px 34px rgba(0,0,0,.12)}
  .pc-card::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:linear-gradient(118deg,rgba(255,255,255,.26),transparent 23%,transparent 68%,rgba(0,224,255,.08));opacity:.7}
  .pc-card::after{content:"";position:absolute;inset:1px;border-radius:inherit;pointer-events:none;box-shadow:inset 0 0 0 1px rgba(255,255,255,.08),inset 0 -10px 22px rgba(5,8,20,.16)}
  .pc-body{position:relative;z-index:1;transform:translateZ(7px)}
  .pc-body{display:grid;grid-template-columns:minmax(250px,.78fr) minmax(360px,1.22fr);grid-template-rows:auto auto auto auto;column-gap:20px;row-gap:8px;align-items:start;text-align:center}
  .pc-body>.pc-profile-head{grid-column:1;grid-row:1;flex-direction:row;justify-content:center;gap:12px;text-align:left}
  .pc-body>.pc-profile-head .pc-av{width:68px;height:68px;flex-basis:68px;font-size:1.7rem}
  .pc-profile-meta{align-items:flex-start}
  .pc-body>.pc-rank{grid-column:1;grid-row:2;margin-top:0;padding:10px 10px 8px}
  .pc-body>.pc-rank .pc-badge .rb svg{width:84px;height:84px}
  .pc-body>.pc-note{grid-column:1;grid-row:3;margin-top:0}
  .pc-body>.pc-grid{grid-column:2;grid-row:1;margin-top:0}
  .pc-body>.pc-breakdown{grid-column:2;grid-row:2;margin-top:0}
  .pc-body>.pc-btn{grid-column:2;grid-row:3;margin-top:0;padding:10px 14px}
  .pc-body>.pc-hint{grid-column:2;grid-row:4;margin-top:0}
  .pc-body>.pc-breakdown th,.pc-body>.pc-breakdown td{padding-top:6px;padding-bottom:6px}
}

@media (max-height:850px){
  .pc-ov{padding:8px}
  .pc-card{max-height:calc(100dvh - 16px);padding:12px 14px 10px;border-radius:22px}
  .pc-av{width:68px;height:68px;margin:0 auto 6px;font-size:1.7rem}
  .pc-name{font-size:1.05rem}
  .pc-user{font-size:.76rem}
  .pc-tag{margin-top:4px;padding:2px 8px;font-size:.62rem}
  .pc-rank{margin:6px 0 0;padding:9px 8px 7px;border-radius:20px}
  .pc-badge .rb svg{width:82px;height:82px}
  .pc-tier-name{margin-top:3px;font-size:.68rem}
  .pc-rating b{font-size:2.2rem}
  .pc-rating span{padding-bottom:4px}
  .pc-rank .pc-bar{height:6px;margin:6px 3px 2px}
  .pc-next{margin-top:2px;font-size:.7rem}
  .pc-bar-ends{font-size:.56rem}
  .pc-ladder{gap:4px;margin-top:7px;padding-top:6px}
  .pc-pip{flex-basis:32px}
  .pc-pip small{font-size:.44rem}
  .pc-grid{gap:5px;margin-top:8px}
  .pc-cell{padding:7px 3px;border-radius:12px}
  .pc-cell b{font-size:1rem}
  .pc-cell small{margin-top:1px;font-size:.58rem}
  .pc-breakdown{margin-top:8px}
  .pc-breakdown th,.pc-breakdown td{padding:5px 4px}
  .pc-breakdown th{font-size:.52rem}
  .pc-breakdown td{font-size:.62rem}
  .pc-btn{margin-top:8px;padding:10px 12px;border-radius:13px;font-size:.86rem}
  .pc-hint{margin-top:5px;font-size:.68rem}
}

.pc-name-row{display:flex;align-items:center;justify-content:center;gap:2px;flex-wrap:wrap}
.pc-rank{position:relative;margin:14px 0 2px;padding:16px 10px 12px;border-radius:24px;overflow:hidden;isolation:isolate;background:linear-gradient(160deg,rgba(255,255,255,.12),rgba(255,255,255,.025) 60%),radial-gradient(120% 90% at 50% 0%,var(--rt-glow),transparent 70%);border:1px solid rgba(255,255,255,.14);box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 10px 30px rgba(0,0,0,.25)}
.pc-badge{display:flex;justify-content:center;animation:pcBadgeIn .75s cubic-bezier(.34,1.56,.64,1) both}
.pc-badge .rb{filter:drop-shadow(0 8px 18px var(--rt-glow))}
.pc-badge .rb-diamond{animation:rbPulse 3.2s ease-in-out infinite}
@keyframes pcBadgeIn{from{transform:scale(.55) translateY(12px);opacity:0}to{transform:none;opacity:1}}
.pc-tier-name{margin-top:6px;font:800 .74rem var(--font-body,Inter,sans-serif);letter-spacing:.26em;text-transform:uppercase;color:var(--rt-main);background:linear-gradient(90deg,var(--rt-main),var(--rt-light),var(--rt-main));background-size:200% 100%;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
.pc-rating{display:flex;align-items:flex-end;justify-content:center;gap:6px;margin:2px 0 0}
.pc-rating b{font:700 2.5rem var(--font-display,'Space Grotesk',Inter,sans-serif);line-height:1.05;font-variant-numeric:tabular-nums;letter-spacing:-.02em;color:var(--rt-main);background:linear-gradient(180deg,var(--rt-light) 0%,var(--rt-main) 72%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;filter:drop-shadow(0 2px 10px var(--rt-glow))}
.pc-rating span{font-size:.95rem;color:var(--muted,rgba(255,255,255,.55));padding-bottom:6px}
:root[data-theme="light"] .pc-rating b,:root[data-theme="light"] .pc-tier-name{background-image:linear-gradient(180deg,var(--rt-main),var(--rt-dark))}
.pc-rank .pc-bar{max-width:none;height:8px;margin:10px 4px 4px;background:rgba(255,255,255,.12);box-shadow:inset 0 1px 2px rgba(0,0,0,.35)}
.pc-rank .pc-bar i{background:linear-gradient(90deg,var(--rt-dark),var(--rt-main) 55%,var(--rt-light));box-shadow:0 0 12px var(--rt-glow)}
.pc-bar-ends{display:flex;justify-content:space-between;margin:0 4px;font-size:.62rem;letter-spacing:.03em;color:var(--muted,rgba(255,255,255,.5));font-variant-numeric:tabular-nums}
.pc-next{margin-top:7px;font-size:.78rem;font-weight:600}
.pc-next em{font-style:normal;color:var(--rt-main)}
.pc-max{margin:8px auto 0;display:inline-flex;align-items:center;gap:6px;padding:6px 13px;border-radius:999px;font:800 .7rem var(--font-body,Inter,sans-serif);letter-spacing:.14em;text-transform:uppercase;color:#04141a;background:linear-gradient(110deg,var(--rt-light),var(--rt-main),var(--rt-light));background-size:200% 100%;box-shadow:0 6px 20px var(--rt-glow);animation:pcSheen 3.4s linear infinite}
.pc-max svg{width:13px;height:13px}
.pc-reward{margin-top:7px;font-size:.72rem;color:var(--muted,rgba(255,255,255,.6))}
.pc-ladder{display:flex;justify-content:center;gap:6px;margin-top:13px;padding-top:11px;border-top:1px solid rgba(255,255,255,.1)}
.pc-pip{position:relative;flex:0 1 38px;min-width:0;display:flex;flex-direction:column;align-items:center;gap:2px;opacity:.38;filter:grayscale(.85)}
.pc-pip.on{opacity:1;filter:none}
.pc-pip.now::after{content:"";position:absolute;left:50%;bottom:-6px;width:5px;height:5px;margin-left:-2.5px;border-radius:50%;background:var(--rt-main);box-shadow:0 0 8px var(--rt-glow)}
.pc-pip .rb{filter:none}
.pc-pip svg{width:100%;height:auto}
.pc-pip small{font-size:.5rem;letter-spacing:.04em;color:var(--muted,rgba(255,255,255,.5));font-variant-numeric:tabular-nums}
.pc-fx .pc-rank::after{content:"";position:absolute;inset:0;border-radius:inherit;padding:1.5px;pointer-events:none;background:linear-gradient(115deg,transparent 36%,rgba(255,255,255,.9) 50%,transparent 64%) 0 0/260% 100%;-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);mask-composite:exclude;animation:pcSweep 4.2s linear infinite;opacity:.55}
.pc-card.pc-diamond{border-color:rgba(150,225,255,.5);box-shadow:0 30px 80px rgba(0,0,0,.55),0 0 0 1px rgba(76,201,255,.22),0 0 52px rgba(76,201,255,.32),inset 0 1px 0 rgba(255,255,255,.4)}
.pc-card.pc-diamond .pc-rank{border-color:rgba(150,225,255,.45)}
.pc-card.pc-diamond.pc-fx .pc-rank::after{opacity:1;animation-duration:2.8s}
.pc-card.pc-gold .pc-rank{box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 10px 34px rgba(247,190,30,.18)}
.pc-spark{position:absolute;width:11px;height:11px;background:#fff;pointer-events:none;clip-path:polygon(50% 0,61% 39%,100% 50%,61% 61%,50% 100%,39% 61%,0 50%,39% 39%);opacity:0;animation:pcTwinkle 2.8s ease-in-out infinite}
@keyframes pcSweep{from{background-position:130% 0}to{background-position:-130% 0}}
@keyframes pcSheen{to{background-position:-200% 0}}
@keyframes pcTwinkle{0%,100%{opacity:0;transform:scale(.4)}50%{opacity:.95;transform:scale(1)}}
@media (max-width:380px){.pc-card{padding:22px 14px 18px;border-radius:26px}.pc-rating b{font-size:2.2rem}.pc-ladder{gap:3px}.pc-pip small{display:none}}
@media (prefers-reduced-motion:reduce){.pc-badge,.pc-max,.pc-spark,.pc-fx .pc-rank::after{animation:none}.pc-spark{opacity:.8}}
.pc-av:has(.esbr-frame){margin-bottom:18px}
.pc-av:has(.esbr-frame) .esbr-frame{width:170%;height:170%}
@media (min-width:600px) and (orientation:landscape){.pc-body>.pc-profile-head .pc-av:has(.esbr-frame){margin:2px 20px 0 0}}
`;

const NS = "http://www.w3.org/2000/svg";
const VERIFIED_BADGE = '<svg class="pf-verified" viewBox="0 0 24 24" width="18" height="18" aria-label="Verified"><path fill="#00E0FF" d="M12 2l2.2 1.8 2.9-.6.9 2.8 2.8.9-.6 2.9L22 12l-1.8 2.2.6 2.9-2.8.9-.9 2.8-2.9-.6L12 22l-2.2-1.8-2.9.6-.9-2.8-2.8-.9.6-2.9L2 12l1.8-2.2-.6-2.9 2.8-.9.9-2.8 2.9.6z"/><path fill="none" stroke="#04141a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M8.3 12.2l2.4 2.3 4.7-5.1"/></svg>';
const esMark = (svg, u) => (typeof window !== "undefined" && window.EsBadges ? window.EsBadges.mark(svg, u) : svg);

function ensureStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement("style");
  s.id = STYLE_ID;
  s.textContent = CSS;
  document.head.appendChild(s);
}

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

function starSvg() {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const defs = document.createElementNS(NS, "defs");
  const grad = document.createElementNS(NS, "linearGradient");
  grad.setAttribute("id", "pcStarGrad");
  grad.setAttribute("x1", "0");
  grad.setAttribute("y1", "0");
  grad.setAttribute("x2", "1");
  grad.setAttribute("y2", "1");
  for (const [off, color] of [["0", "#ffe08a"], ["1", "#ff9f1c"]]) {
    const stop = document.createElementNS(NS, "stop");
    stop.setAttribute("offset", off);
    stop.setAttribute("stop-color", color);
    grad.appendChild(stop);
  }
  defs.appendChild(grad);
  const path = document.createElementNS(NS, "path");
  path.setAttribute("d", "M12 2.4l2.9 6.2 6.8.9-5 4.7 1.3 6.7L12 17.6l-6 3.3 1.3-6.7-5-4.7 6.8-.9z");
  path.setAttribute("fill", "url(#pcStarGrad)");
  path.setAttribute("stroke", "rgba(255,255,255,.35)");
  path.setAttribute("stroke-width", ".6");
  path.setAttribute("stroke-linejoin", "round");
  svg.appendChild(defs);
  svg.appendChild(path);
  return svg;
}

function closeSvg() {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2.4");
  svg.setAttribute("stroke-linecap", "round");
  const p = document.createElementNS(NS, "path");
  p.setAttribute("d", "M6 6l12 12M18 6L6 18");
  svg.appendChild(p);
  return svg;
}

function toast(message) {
  ensureStyle();
  const t = el("div", "pc-toast", message);
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 4200);
}

function avatarNode(profile, photoSrc) {
  const box = el("div", "pc-av");
  if (profile && profile.uid && !profile.guest && !String(profile.uid).startsWith("guest_")) box.dataset.esUid = profile.uid;
  const letter = String((profile && (profile.name || profile.username)) || "?").trim().charAt(0).toUpperCase() || "?";
  if (profile && profile.photo) {
    const img = document.createElement("img");
    img.alt = "";
    img.referrerPolicy = "no-referrer";
    img.addEventListener("error", () => { img.remove(); box.textContent = letter; });
    img.src = typeof photoSrc === "function" ? photoSrc(profile.photo) : profile.photo;
    box.appendChild(img);
  } else {
    box.textContent = letter;
  }
  return box;
}

export function openPlayerCard(profile, ctx) {
  ensureStyle();
  const previous = document.querySelector(".pc-ov");
  if (previous) previous.remove();
  const ov = el("div", "pc-ov");
  const card = el("div", "pc-card");
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-modal", "true");
  card.setAttribute("aria-label", "Player profile");
  card.setAttribute("tabindex", "-1");
  const x = el("button", "pc-x");
  x.type = "button";
  x.setAttribute("aria-label", "Close");
  x.appendChild(closeSvg());
  card.appendChild(x);
  const body = el("div", "pc-body");
  card.appendChild(body);
  ov.appendChild(card);
  document.body.appendChild(ov);

  let closed = false;
  const onKey = (e) => { if (e.key === "Escape") close(); };
  function close() {
    if (closed) return;
    closed = true;
    document.removeEventListener("keydown", onKey);
    ov.classList.remove("in");
    setTimeout(() => ov.remove(), 260);
  }
  x.addEventListener("click", close);
  ov.addEventListener("click", (e) => { if (e.target === ov) close(); });
  document.addEventListener("keydown", onKey);
  requestAnimationFrame(() => ov.classList.add("in"));
  card.focus({ preventScroll: true });

  const skel = el("div", "pc-skel");
  for (const [w, h2, r] of [[92, 92, "50%"], [140, 16, "8px"], [100, 12, "8px"], [220, 44, "14px"]]) {
    const i = el("i");
    i.style.width = w + "px";
    i.style.height = h2 + "px";
    i.style.borderRadius = r;
    skel.appendChild(i);
  }
  body.appendChild(skel);

  const url = typeof ctx.url === "function" ? ctx.url(profile) : (ctx.url || (ctx.base + "/profile/" + encodeURIComponent(profile.uid) + (ctx.query || "")));
  fetch(url, { credentials: "same-origin", headers: { Accept: "application/json" } })
    .then(async (res) => {
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not load this profile.");
      return data;
    })
    .then((data) => {
      if (closed) return;
      render(body, data, profile, ctx, close);
    })
    .catch((err) => {
      if (closed) return;
      body.textContent = "";
      body.appendChild(avatarNode(profile, ctx.photoSrc));
      body.appendChild(el("div", "pc-name", profile.name || profile.username || "Player"));
      body.appendChild(el("p", "pc-hint", (err && err.message) || "Could not load this profile."));
    });
  return { close };
}

// Rating of a single game: it is not the global rating, so it keeps its
// original gold-star look and is deliberately not tier coloured.
function appendGameRating(body, stats) {
  const rate = el("div", "pc-rate");
  rate.appendChild(starSvg());
  const value = Number(stats.rating);
  rate.appendChild(el("b", "", Number.isFinite(value) ? value.toFixed(1) : "5.0"));
  rate.appendChild(el("span", "", "/ 10"));
  body.appendChild(rate);
  const bar = el("div", "pc-bar");
  const fill = el("i");
  bar.appendChild(fill);
  body.appendChild(bar);
  const unratedNote = Number(stats.played) > 0 ? "Unrated matches count toward your record, not your rating" : "New player, rating starts at 5.0";
  body.appendChild(el("div", "pc-note", stats.byGame ? (stats.rated ? "Overall rating across games" : unratedNote) : (stats.rated ? "Player rating" : unratedNote)));
  requestAnimationFrame(() => { fill.style.width = Math.max(0, Math.min(100, (Number.isFinite(value) ? value : 5) * 10)) + "%"; });
}

function checkSvg() {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "3");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  const path = document.createElementNS(NS, "path");
  path.setAttribute("d", "M5 12.5l4.5 4.5L19 7.5");
  svg.appendChild(path);
  return svg;
}

// Global rating: tier badge, tier-coloured rating, progress to the next
// milestone and the ladder of tiers the player has unlocked.
function appendRankSection(body, stats) {
  ensureRatingBadgeStyle();
  const raw = Number(stats.ratingExact);
  const exact = Number.isFinite(raw) ? raw : (Number.isFinite(Number(stats.rating)) ? Number(stats.rating) : 5);
  const prog = tierProgress(exact);
  const tier = prog.tier;
  const card = body.parentElement;
  if (card) {
    card.classList.add("pc-tier", "rt-" + tier.id, "pc-" + tier.id);
    if (tier.id === "diamond" || tier.id === "platinum") card.classList.add("pc-fx");
  }

  const rank = el("section", "pc-rank rt-" + tier.id);
  rank.setAttribute("aria-label", tier.name + " tier, rating " + formatRating(exact) + " out of 10");
  const badge = el("div", "pc-badge");
  const art = el("span", "rb rb-" + tier.id + " rt-" + tier.id);
  art.innerHTML = badgeSvg(tier.id, { size: 104 });
  badge.appendChild(art);
  rank.appendChild(badge);
  rank.appendChild(el("div", "pc-tier-name", tier.name));

  const rating = el("div", "pc-rating");
  rating.appendChild(el("b", "", formatRating(exact)));
  rating.appendChild(el("span", "", "/ 10"));
  rank.appendChild(rating);

  const bar = el("div", "pc-bar");
  bar.setAttribute("role", "progressbar");
  bar.setAttribute("aria-valuemin", "0");
  bar.setAttribute("aria-valuemax", "100");
  bar.setAttribute("aria-valuenow", String(Math.round(prog.percent)));
  bar.setAttribute("aria-label", prog.maxRank ? "Maximum rank reached" : "Progress to " + prog.next.name);
  const fill = el("i");
  bar.appendChild(fill);
  rank.appendChild(bar);

  if (prog.maxRank) {
    const max = el("div", "pc-max");
    max.appendChild(checkSvg());
    max.appendChild(document.createTextNode("Max rank"));
    rank.appendChild(max);
    const claimed = Array.isArray(stats.milestones) && stats.milestones.includes(PERFECT_TEN_KEY);
    rank.appendChild(el("div", "pc-reward", claimed ? "Perfect 10 reward claimed: " + PERFECT_TEN_COINS + " free coins" : "Perfect 10: " + PERFECT_TEN_COINS + " free coins"));
  } else {
    const ends = el("div", "pc-bar-ends");
    ends.appendChild(el("span", "", tier.id === "at_risk" ? "0.00" : tier.name + " " + formatRating(tier.min)));
    ends.appendChild(el("span", "", prog.next.name + " " + formatRating(prog.next.rating)));
    rank.appendChild(ends);
    const next = el("div", "pc-next");
    next.appendChild(el("em", "", prog.remaining.toFixed(2)));
    next.appendChild(document.createTextNode(" rating points to " + prog.next.name + (prog.next.coins ? " (+" + prog.next.coins + " coins)" : "")));
    rank.appendChild(next);
  }

  const unlocked = new Set(Array.isArray(stats.milestones) ? stats.milestones : []);
  const currentIndex = tierIndexForRating(exact);
  const ladder = el("div", "pc-ladder");
  ladder.setAttribute("role", "list");
  MILESTONE_TIERS.forEach((t) => {
    const index = tierIndexForRating(t.min);
    const on = unlocked.has(t.id) || index <= currentIndex;
    const pip = el("div", "pc-pip rt-" + t.id + (on ? " on" : "") + (t.id === tier.id ? " now" : ""));
    pip.setAttribute("role", "listitem");
    pip.title = t.name + " " + formatRating(t.min) + (on ? " (unlocked)" : " (locked)");
    const icon = el("span", "rb");
    icon.innerHTML = badgeSvg(t.id, { size: 38 });
    pip.appendChild(icon);
    pip.appendChild(el("small", "", t.min.toFixed(2)));
    ladder.appendChild(pip);
  });
  rank.appendChild(ladder);

  if (tier.id === "diamond") {
    for (const [left, top, delay] of [[12, 16, 0], [84, 12, .7], [22, 52, 1.4], [78, 60, 2.1]]) {
      const spark = el("i", "pc-spark");
      spark.style.left = left + "%";
      spark.style.top = top + "%";
      spark.style.animationDelay = delay + "s";
      rank.appendChild(spark);
    }
  }
  body.appendChild(rank);
  const unratedNote = Number(stats.played) > 0 ? "Unrated matches count toward your record, not your rating" : "New player, rating starts at 5.0";
  body.appendChild(el("div", "pc-note", stats.rated ? "Overall rating across games" : unratedNote));
  requestAnimationFrame(() => { fill.style.width = prog.percent + "%"; });
}

function render(body, data, fallback, ctx, close) {
  body.textContent = "";
  const p = { ...fallback, ...(data.profile || {}) };
  const stats = data.stats || {};
  const profileHead = el("div", "pc-profile-head");
  profileHead.appendChild(avatarNode(p, ctx.photoSrc));
  const profileMeta = el("div", "pc-profile-meta");
  const nameRow = el("div", "pc-name-row");
  nameRow.appendChild(el("div", "pc-name", p.name || p.username || "Player"));
  if (p.verified) {
    const verified = el("span");
    verified.style.display = "inline-flex";
    verified.innerHTML = esMark(VERIFIED_BADGE, p);
    nameRow.appendChild(verified);
  }
  if (stats.byGame && stats.diamond) {
    const gem = el("span");
    gem.innerHTML = diamondProfileBadgeHtml(22);
    if (gem.firstElementChild) nameRow.appendChild(gem.firstElementChild);
  }
  profileMeta.appendChild(nameRow);
  if (p.username) profileMeta.appendChild(el("div", "pc-user", "@" + p.username));
  else if (p.guest) profileMeta.appendChild(el("div", "pc-user", "Playing as a guest"));
  if (data.self) profileMeta.appendChild(el("span", "pc-tag", "You"));
  profileHead.appendChild(profileMeta);
  body.appendChild(profileHead);

  if (stats.byGame) appendRankSection(body, stats);
  else appendGameRating(body, stats);

  const grid = el("div", "pc-grid");
  for (const [label, key] of [["Games", "played"], ["Wins", "wins"], ["Losses", "losses"], ["Draws", "draws"]]) {
    const cell = el("div", "pc-cell");
    cell.appendChild(el("b", "", String(Number(stats[key]) || 0)));
    cell.appendChild(el("small", "", label));
    grid.appendChild(cell);
  }
  body.appendChild(grid);

  if (stats.byGame) {
    const names = { chess: "Chess", ttt: "Tic-tac-toe", whot: "Whot", ludo: "Ludo", snakes: "Snakes and Ladders" };
    const breakdown = el("div", "pc-breakdown");
    const table = el("table");
    const head = el("thead");
    const header = el("tr");
    for (const label of ["Game", "P", "W", "D", "L", "R"]) {
      const th = el("th", "", label);
      th.scope = "col";
      header.appendChild(th);
    }
    head.appendChild(header);
    table.appendChild(head);
    const rows = el("tbody");
    for (const [key, name] of Object.entries(names)) {
      const game = stats.byGame[key] || {};
      const row = el("tr");
      const gameCell = el("th", "", name);
      gameCell.scope = "row";
      row.appendChild(gameCell);
      for (const value of [game.played, game.wins, game.draws, game.losses]) {
        row.appendChild(el("td", "", String(Number(value) || 0)));
      }
      const gameRating = Number(game.rating);
      row.appendChild(el("td", "", Number.isFinite(gameRating) ? gameRating.toFixed(1) : "5.0"));
      rows.appendChild(row);
    }
    table.appendChild(rows);
    breakdown.appendChild(table);
    body.appendChild(breakdown);
  }

  if (data.self && data.viewerIsGuest) {
    const btn = el("button", "pc-btn", "Sign Up");
    btn.type = "button";
    btn.addEventListener("click", () => {
      window.addEventListener("beforeunload", (e) => e.stopImmediatePropagation(), true);
      const next = ctx.signupNext || location.pathname;
      location.href = "/login?next=" + encodeURIComponent(next);
    });
    body.appendChild(btn);
    body.appendChild(el("div", "pc-hint", "Create an account to keep your stats and rating. You come straight back to this game."));
  } else if (data.self) {
    const edit = el("a", "pc-btn ghost", "Edit profile");
    edit.href = ctx.editUrl || "/account";
    edit.addEventListener("click", () => { window.addEventListener("beforeunload", (e) => e.stopImmediatePropagation(), true); });
    body.appendChild(edit);
  }
}

export function attachPlayerCard(box, profile, ctx) {
  if (!box || !profile || !profile.uid || profile.bot) return box;
  box.classList.add("pc-tap");
  box.setAttribute("role", "button");
  box.setAttribute("tabindex", "0");
  box.setAttribute("aria-label", "View " + (profile.name || profile.username || "player") + " profile");
  const open = (e) => { e.stopPropagation(); e.preventDefault(); openPlayerCard(profile, typeof ctx === "function" ? ctx() : ctx); };
  box.addEventListener("click", open);
  box.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") open(e); });
  return box;
}

export async function claimGuestIfRequested({ base, query = "" }) {
  let wanted = false;
  try { wanted = new URLSearchParams(location.search).get("claim") === "1"; } catch { wanted = false; }
  if (!wanted) return false;
  const strip = () => {
    try {
      const u = new URL(location.href);
      u.searchParams.delete("claim");
      u.searchParams.delete("welcome");
      history.replaceState(null, "", u.pathname + (u.search || "") + u.hash);
    } catch { /* keep the url as it is */ }
  };
  try {
    const res = await fetch(base + "/claim" + query, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: "{}" });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ok) {
      location.replace(data.next || "/");
      return true;
    }
    strip();
    toast((data && data.error) || "Could not move your game to your account.");
    return false;
  } catch {
    strip();
    toast("Could not move your game to your account.");
    return false;
  }
}
