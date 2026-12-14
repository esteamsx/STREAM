import { siteHeadFor } from "../config/site.js";

export function renderAchievements(cfg) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
${cfg.devToolsBlock || ""}
<script nonce="__CSP_NONCE__">document.documentElement.setAttribute("data-theme", localStorage.getItem("theme")||"dark");</script>
<meta name="viewport" content="width=device-width,initial-scale=1">
${siteHeadFor("achievements")}
<title>Achievements | ES TEAMS TV</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet">
<style>
${cfg.protectionCSS || ""}
:root{
  --red:#FF3B5C;--green:#12C48B;--accent:#00E0FF;--accent2:#7c5cff;
  --dark:#0A0A0F;--dark3:#13131C;--card:#15151F;--card2:#1B1B27;
  --border:rgba(255,255,255,.07);--border-strong:rgba(255,255,255,.13);
  --text:#F3F3FA;--muted:rgba(255,255,255,.5);--muted2:rgba(255,255,255,.26);
  --nav-bg:rgba(10,10,15,.98);
  --font-display:'Space Grotesk',Inter,-apple-system,sans-serif;
  --font-body:'Inter',-apple-system,sans-serif;
  --font-mono:'JetBrains Mono',ui-monospace,monospace;
  --ease:cubic-bezier(.22,1,.36,1);
}
:root[data-theme="light"]{
  --dark:#F5F6FA;--dark3:#ECEEF3;--card:#FFFFFF;--card2:#F0F1F5;
  --border:rgba(0,0,0,.08);--border-strong:rgba(0,0,0,.15);
  --text:#14141C;--muted:rgba(20,20,28,.6);--muted2:rgba(20,20,28,.32);
  --nav-bg:rgba(255,255,255,.92);
}
*,*::before,*::after{margin:0;padding:0;box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{min-height:100%}
body{background:var(--dark);color:var(--text);font-family:var(--font-body);overflow-x:hidden;position:relative}
button,input,select,textarea{font-family:inherit;color:inherit}
button{cursor:pointer}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:4px}
.aurora{position:fixed;inset:0;overflow:hidden;z-index:0;pointer-events:none}
.blob{position:absolute;border-radius:50%;filter:blur(65px);mix-blend-mode:screen}
.blob-1{width:560px;height:560px;background:radial-gradient(circle,var(--accent),transparent 70%);opacity:.5;top:-160px;left:-140px}
.blob-2{width:500px;height:500px;background:radial-gradient(circle,var(--accent2),transparent 70%);opacity:.45;bottom:-180px;right:-120px}
.blob-3{width:420px;height:420px;background:radial-gradient(circle,#ff5cb8,transparent 70%);opacity:.32;top:38%;left:50%;transform:translate(-50%,-50%)}
.gv-nav{position:sticky;top:0;z-index:10;height:58px;display:flex;align-items:center;gap:14px;padding:0 18px;background:var(--nav-bg);border-bottom:1px solid var(--border);backdrop-filter:blur(20px)}
.gv-back{display:flex;align-items:center;gap:6px;color:var(--muted);text-decoration:none;font-size:.85rem;font-weight:600}
.gv-back:hover{color:var(--accent)}
.gv-back svg{width:18px;height:18px}
.gv-nav-title{font-family:var(--font-display);font-weight:700;font-size:.95rem;flex:1}
.ac-wrap{position:relative;z-index:1;max-width:980px;margin:0 auto;padding:18px 16px 90px}
.ac-glass{background:linear-gradient(155deg,rgba(255,255,255,.12),rgba(255,255,255,.03) 45%,rgba(255,255,255,.06)),var(--card);border:1px solid var(--border-strong);border-radius:24px;box-shadow:0 16px 50px rgba(0,0,0,.28),inset 0 1px 0 rgba(255,255,255,.18);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px)}
:root[data-theme="light"] .ac-glass{background:linear-gradient(155deg,rgba(255,255,255,.85),rgba(255,255,255,.5)),#fff;box-shadow:0 14px 40px rgba(20,20,28,.1),inset 0 1px 0 #fff}
.ac-hero{padding:22px 20px;display:grid;gap:16px;animation:acIn .6s var(--ease) both}
.ac-lv{display:flex;align-items:center;gap:16px}
.ac-ring{position:relative;flex:0 0 84px;width:84px;height:84px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:conic-gradient(var(--accent) calc(var(--p,0)*1%),rgba(255,255,255,.1) 0);box-shadow:0 0 28px rgba(0,224,255,.25)}
.ac-ring::before{content:"";position:absolute;inset:7px;border-radius:50%;background:var(--card)}
.ac-ring b{position:relative;font:700 1.7rem var(--font-display);line-height:1}
.ac-ring small{position:absolute;bottom:15px;font-size:.5rem;letter-spacing:.14em;color:var(--muted);font-weight:700}
.ac-lv h1{font:700 1.35rem var(--font-display);letter-spacing:-.02em}
.ac-lv p{margin-top:3px;font-size:.82rem;color:var(--muted)}
.ac-bar{height:10px;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden;box-shadow:inset 0 1px 3px rgba(0,0,0,.35)}
.ac-bar i{display:block;height:100%;width:0;border-radius:inherit;background:linear-gradient(90deg,var(--accent2),var(--accent));box-shadow:0 0 14px rgba(0,224,255,.45);transition:width 1s var(--ease)}
.ac-bar-l{display:flex;justify-content:space-between;margin-top:6px;font:600 .7rem var(--font-mono);color:var(--muted)}
.ac-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.ac-stat{padding:11px 6px;text-align:center;border-radius:16px;background:rgba(255,255,255,.05);border:1px solid var(--border)}
.ac-stat b{display:block;font:700 1.15rem var(--font-display)}
.ac-stat span{font-size:.62rem;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);font-weight:600}
.ac-tabs{display:flex;gap:6px;margin:18px 0 12px;padding:4px;border-radius:16px;background:rgba(255,255,255,.06);border:1px solid var(--border)}
.ac-tab{flex:1;padding:10px;border:0;border-radius:12px;background:transparent;font-weight:700;font-size:.85rem;color:var(--muted);transition:all .25s var(--ease)}
.ac-tab[aria-selected="true"]{background:linear-gradient(90deg,var(--accent),var(--accent2));color:#04141a;box-shadow:0 6px 18px rgba(0,224,255,.25)}
.ac-tools{display:grid;grid-template-columns:minmax(180px,1.5fr) repeat(3,minmax(120px,1fr));align-items:end;gap:10px;margin-bottom:14px}
.ac-search{width:100%;padding:12px 14px;border-radius:14px;border:1px solid var(--border-strong);background:rgba(255,255,255,.05);font-size:.9rem;outline:none}
.ac-search:focus{border-color:var(--accent);box-shadow:0 0 0 3px rgba(0,224,255,.15)}
.ac-filter{display:grid;gap:5px;min-width:0;color:var(--muted);font-size:.64rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase}
.ac-filter select{width:100%;min-width:0;padding:10px 12px;border:1px solid var(--border-strong);border-radius:12px;background:linear-gradient(155deg,rgba(255,255,255,.11),rgba(255,255,255,.025)),rgba(255,255,255,.035);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);color:var(--text);font:600 .78rem var(--font-body);outline:none}
.ac-filter .custom-select-btn{padding:10px 12px;border-radius:12px;background:linear-gradient(155deg,rgba(255,255,255,.11),rgba(255,255,255,.025)),rgba(255,255,255,.035);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);font-size:.78rem;font-weight:600}
.ac-filter select:focus{border-color:var(--accent);box-shadow:0 0 0 2px rgba(0,224,255,.14)}
.ac-filter option{background:#171922;color:#f4f6fb}
.ac-seg .ac-chip{flex:0 0 auto;padding:7px 13px;border-radius:99px;border:1px solid var(--border-strong);background:rgba(255,255,255,.04);font-size:.76rem;font-weight:600;color:var(--muted);transition:all .2s var(--ease)}
.ac-seg .ac-chip[aria-pressed="true"]{background:rgba(0,224,255,.14);border-color:var(--accent);color:var(--accent)}
.ac-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:12px}
.ac-card{position:relative;display:flex;gap:13px;padding:14px;text-align:left;width:100%;border-radius:20px;border:1px solid var(--border);background:linear-gradient(155deg,rgba(255,255,255,.08),rgba(255,255,255,.02)),var(--card);transition:transform .3s var(--ease),border-color .3s;animation:acIn .5s var(--ease) both}
.ac-card:hover{transform:translateY(-2px);border-color:var(--border-strong)}
.ac-card.locked .ac-name,.ac-card.locked .ac-desc{opacity:.72}
.ac-card .ab{width:68px;height:68px}
.ac-info{min-width:0;flex:1}
.ac-name{font:700 .95rem var(--font-display);display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.ac-r{font:700 .58rem var(--font-body);letter-spacing:.1em;text-transform:uppercase;padding:2px 7px;border-radius:99px;border:1px solid currentColor}
.r-bronze{color:#e0975f}.r-silver{color:#cfd5e1}.r-gold{color:#f6c331}.r-platinum{color:#bfe8f3}.r-diamond{color:#4cc9ff}
.ac-desc{margin-top:3px;font-size:.78rem;color:var(--muted);line-height:1.4}
.ac-prog{margin-top:9px}
.ac-prog .ac-bar{height:6px}
.ac-meta{display:flex;justify-content:space-between;gap:8px;margin-top:6px;font-size:.68rem;color:var(--muted);font-weight:600}
.ac-rew{display:flex;gap:8px;color:var(--text)}
.ac-feat{position:absolute;top:10px;right:12px;font-size:.58rem;font-weight:800;letter-spacing:.1em;color:#04141a;background:linear-gradient(90deg,var(--accent),var(--accent2));padding:3px 8px;border-radius:99px}
.ac-empty,.ac-err{padding:40px 16px;text-align:center;color:var(--muted);font-size:.9rem}
.ac-err button{margin-top:12px;padding:10px 18px;border:0;border-radius:12px;font-weight:700;color:#04141a;background:linear-gradient(90deg,var(--accent),var(--accent2))}
.ac-skel{height:96px;border-radius:20px;background:linear-gradient(100deg,rgba(255,255,255,.04) 30%,rgba(255,255,255,.1) 50%,rgba(255,255,255,.04) 70%) 0 0/300% 100%;animation:acSk 1.4s linear infinite}
.ac-seg{display:flex;gap:6px;margin-bottom:12px;overflow-x:auto;scrollbar-width:none}
.ac-seg::-webkit-scrollbar{display:none}
.ac-rows{display:grid;gap:8px}
.ac-row{display:flex;align-items:center;gap:11px;padding:10px 12px;border-radius:18px;border:1px solid var(--border);background:rgba(255,255,255,.04);text-decoration:none;color:inherit}
.ac-row.me{border-color:var(--accent);background:rgba(0,224,255,.08)}
.ac-rk{flex:0 0 28px;text-align:center;font:700 .95rem var(--font-mono);color:var(--muted)}
.ac-row:nth-child(-n+3) .ac-rk{color:#f6c331}
.ac-avw{position:relative;flex:0 0 40px;width:40px;height:40px;border-radius:50%}
.ac-avw .ac-av{width:100%;height:100%}
.ac-av{flex:0 0 40px;width:40px;height:40px;border-radius:50%;object-fit:cover;background:linear-gradient(135deg,var(--accent2),var(--accent));display:flex;align-items:center;justify-content:center;font-weight:700;color:#04141a}
.ac-who{flex:1;min-width:0}
.ac-who b{display:flex;align-items:center;gap:6px;font-size:.88rem;white-space:nowrap}
.ac-who b span{overflow:hidden;text-overflow:ellipsis}
.ac-who b>svg.es-vb{margin-left:-2px;position:relative;top:0}
.ac-who small{color:var(--muted);font-size:.7rem}
.ac-xp{text-align:right;font:700 .95rem var(--font-mono)}
.ac-xp small{display:block;font:600 .6rem var(--font-body);color:var(--muted);letter-spacing:.08em}
.ac-ov{position:fixed;inset:0;z-index:9000;display:none;align-items:center;justify-content:center;padding:18px;background:rgba(10,10,15,.72);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
.ac-ov.open{display:flex}
.ac-modal{position:relative;width:100%;max-width:360px;max-height:92vh;overflow:auto;padding:26px 20px 20px;text-align:center;animation:acPop .45s cubic-bezier(.34,1.56,.64,1) both}
.ac-modal .ab{display:flex;width:132px;height:132px;margin:0 auto 6px}
.ac-modal h2{font:700 1.2rem var(--font-display);margin-top:6px}
.ac-modal p{margin-top:6px;font-size:.84rem;color:var(--muted);line-height:1.5}
.ac-x{position:absolute;top:10px;right:12px;width:34px;height:34px;border-radius:50%;border:1px solid var(--border-strong);background:rgba(255,255,255,.06);font-size:1.1rem}
.ac-btn{width:100%;margin-top:14px;padding:13px;border:0;border-radius:14px;font-weight:700;font-size:.9rem;color:#04141a;background:linear-gradient(90deg,var(--accent),var(--accent2))}
.ac-btn.alt{color:var(--text);background:rgba(255,255,255,.08);border:1px solid var(--border-strong)}
.ac-btn:disabled{opacity:.5}
.ac-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:9500;padding:11px 18px;border-radius:14px;background:var(--card2);border:1px solid var(--border-strong);font-size:.84rem;font-weight:600;box-shadow:0 12px 30px rgba(0,0,0,.4)}
@keyframes acIn{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes acPop{from{opacity:0;transform:scale(.88)}to{opacity:1;transform:none}}
@keyframes acSk{to{background-position:-300% 0}}
@media (max-width:680px){.ac-tools{grid-template-columns:repeat(2,minmax(0,1fr))}.ac-search{grid-column:1/-1}}
@media (max-width:520px){.ac-stats{grid-template-columns:repeat(2,1fr)}.ac-grid{grid-template-columns:1fr}.ac-ring{flex-basis:72px;width:72px;height:72px}}
:root[data-theme="light"] .ac-ring::before{background:#fff}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style>
</head>
<body>
<div class="aurora"><div class="blob blob-1"></div><div class="blob blob-2"></div><div class="blob blob-3"></div></div>
<nav class="gv-nav">
  <a class="gv-back" href="/">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M15 18l-6-6 6-6"/></svg>
    Back
  </a>
  <div class="gv-nav-title">Achievements</div>
</nav>
<main class="ac-wrap">
  <section class="ac-hero ac-glass" aria-live="polite">
    <div class="ac-lv">
      <div class="ac-ring" id="acRing" style="--p:0"><b id="acLevel">1</b><small>LEVEL</small></div>
      <div><h1 id="acTitle">Your progress</h1><p id="acSub">Loading your XP...</p></div>
    </div>
    <div><div class="ac-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" id="acBarWrap"><i id="acBar"></i></div>
      <div class="ac-bar-l"><span id="acXpL">0 XP</span><span id="acXpR">100 XP</span></div></div>
    <div class="ac-stats">
      <div class="ac-stat"><b id="acXp">0</b><span>Total XP</span></div>
      <div class="ac-stat"><b id="acUnlocked">0</b><span>Unlocked</span></div>
      <div class="ac-stat"><b id="acRemaining">0</b><span>Remaining</span></div>
      <div class="ac-stat"><b id="acWeek">0</b><span>XP this week</span></div>
    </div>
  </section>
  <div class="ac-tabs" role="tablist">
    <button class="ac-tab" role="tab" id="tabA" aria-selected="true" data-tab="ach">Achievements</button>
    <button class="ac-tab" role="tab" id="tabB" aria-selected="false" data-tab="board">XP Leaderboard</button>
  </div>
  <section id="paneAch">
    <div class="ac-tools">
      <input class="ac-search" id="acSearch" type="search" placeholder="Search achievements" aria-label="Search achievements" autocomplete="off" maxlength="40">
      <label class="ac-filter">Status<select id="acStatus" aria-label="Filter achievements by status"></select></label>
      <label class="ac-filter">Category<select id="acCats" aria-label="Filter achievements by category"></select></label>
      <label class="ac-filter">Rarity<select id="acRar" aria-label="Filter achievements by rarity"></select></label>
    </div>
    <div class="ac-grid" id="acGrid"></div>
  </section>
  <section id="paneBoard" hidden>
    <div class="ac-seg" id="acBoardSeg"></div>
    <div class="ac-rows" id="acRows"></div>
  </section>
</main>
<div class="ac-ov" id="acOv" role="dialog" aria-modal="true" aria-label="Achievement details"><div class="ac-modal ac-glass" id="acModal"></div></div>
<script nonce="__CSP_NONCE__" src="/interactive.js" defer></script>
<script nonce="__CSP_NONCE__" type="module">
import { achievementBadgeHtml, ensureAchievementBadgeStyle } from "/achievement-badges.js";
import { RARITY_LABELS, RARITY_ORDER } from "/achievements-defs.js";
ensureAchievementBadgeStyle();

var $ = function (id) { return document.getElementById(id); };
var state = { data: null, status: "all", cat: "all", rar: "all", q: "", board: "global" };

function h(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function badgeNode(def, size, locked) { var s = h("span"); s.innerHTML = achievementBadgeHtml(def, { size: size, locked: locked }); return s.firstElementChild; }
function toast(msg) { var t = h("div", "ac-toast", msg); t.setAttribute("role", "status"); document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2600); }
function fmtDate(ms) { try { return new Date(ms).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }); } catch (e) { return ""; } }
function api(path, opts) {
  return fetch(path, Object.assign({ credentials: "same-origin", headers: { "Content-Type": "application/json" } }, opts || {})).then(function (r) {
    return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || "Something went wrong."); return j; });
  });
}

function renderSummary(d) {
  var lv = d.level;
  $("acLevel").textContent = lv.level;
  $("acRing").style.setProperty("--p", Math.round(lv.percent));
  $("acTitle").textContent = "Level " + lv.level;
  $("acSub").textContent = lv.needed + " XP to reach level " + (lv.level + 1);
  $("acBar").style.width = lv.percent + "%";
  $("acBarWrap").setAttribute("aria-valuenow", String(Math.round(lv.percent)));
  $("acXpL").textContent = lv.floorXP + " XP";
  $("acXpR").textContent = lv.nextLevelXP + " XP";
  $("acXp").textContent = lv.totalXP.toLocaleString();
  $("acUnlocked").textContent = d.unlockedCount;
  $("acRemaining").textContent = Math.max(0, d.totalCount - d.achievements.filter(function (a) { return a.unlockedAt && !a.disabled; }).length);
  $("acWeek").textContent = (d.weekXP || 0).toLocaleString();
}

function options(el, items, key) {
  el.textContent = "";
  items.forEach(function (it) {
    var o = document.createElement("option"); o.value = it[0]; o.textContent = it[1];
    el.appendChild(o);
  });
  el.value = state[key];
  el.onchange = function () { state[key] = el.value; renderGrid(); };
}
function renderFilters() {
  var d = state.data; if (!d) return;
  options($("acStatus"), [["all", "All achievements"], ["unlocked", "Unlocked"], ["locked", "Locked"]], "status");
  var cats = [["all", "All categories"]]; Object.keys(d.categories).forEach(function (k) { cats.push([k, d.categories[k]]); });
  options($("acCats"), cats, "cat");
  var rars = [["all", "All rarities"]]; RARITY_ORDER.forEach(function (k) { rars.push([k, RARITY_LABELS[k]]); });
  options($("acRar"), rars, "rar");
}

function renderGrid() {
  var d = state.data, grid = $("acGrid"); grid.textContent = "";
  if (!d) return;
  var q = state.q.trim().toLowerCase();
  var list = d.achievements.filter(function (a) {
    if (state.status === "unlocked" && !a.unlockedAt) return false;
    if (state.status === "locked" && a.unlockedAt) return false;
    if (state.cat !== "all" && a.category !== state.cat) return false;
    if (state.rar !== "all" && a.rarity !== state.rar) return false;
    if (q && (a.name + " " + a.description).toLowerCase().indexOf(q) === -1) return false;
    return true;
  });
  if (!list.length) { grid.appendChild(h("div", "ac-empty", "No achievements match these filters.")); return; }
  list.forEach(function (a, i) {
    var locked = !a.unlockedAt;
    var card = h("button", "ac-card" + (locked ? " locked" : "")); card.type = "button";
    card.style.animationDelay = Math.min(i, 12) * 30 + "ms";
    card.appendChild(badgeNode(a, 68, locked));
    var info = h("div", "ac-info");
    var name = h("div", "ac-name"); name.appendChild(h("span", "", a.name)); name.appendChild(h("span", "ac-r r-" + a.rarity, RARITY_LABELS[a.rarity]));
    info.appendChild(name); info.appendChild(h("div", "ac-desc", a.description));
    if (locked) {
      var pg = h("div", "ac-prog"), bar = h("div", "ac-bar"), fill = h("i"); fill.style.width = Math.min(100, a.value / a.requirement.target * 100) + "%"; bar.appendChild(fill); pg.appendChild(bar); info.appendChild(pg);
    }
    var meta = h("div", "ac-meta");
    meta.appendChild(h("span", "", locked ? a.value.toLocaleString() + " / " + a.requirement.target.toLocaleString() : "Unlocked " + fmtDate(a.unlockedAt)));
    var rew = h("span", "ac-rew", "+" + a.xpReward + " XP" + (a.coinReward ? "  +" + a.coinReward + " coins" : ""));
    meta.appendChild(rew); info.appendChild(meta); card.appendChild(info);
    if (d.featuredBadgeId === a.id) card.appendChild(h("span", "ac-feat", "FEATURED"));
    card.addEventListener("click", function () { openDetail(a); });
    grid.appendChild(card);
  });
}

function closeModal() { $("acOv").classList.remove("open"); }
function openDetail(a) {
  var locked = !a.unlockedAt, m = $("acModal"); m.textContent = "";
  var x = h("button", "ac-x", "\u00d7"); x.type = "button"; x.setAttribute("aria-label", "Close"); x.addEventListener("click", closeModal); m.appendChild(x);
  m.appendChild(badgeNode(a, 132, locked));
  m.appendChild(h("span", "ac-r r-" + a.rarity, RARITY_LABELS[a.rarity]));
  m.appendChild(h("h2", "", a.name)); m.appendChild(h("p", "", a.description));
  m.appendChild(h("p", "", locked ? "Progress: " + a.value.toLocaleString() + " / " + a.requirement.target.toLocaleString() : "Unlocked on " + fmtDate(a.unlockedAt)));
  m.appendChild(h("p", "", "Reward: +" + a.xpReward + " XP" + (a.coinReward ? " and " + a.coinReward + " coins" : "")));
  if (a.disabled) m.appendChild(h("p", "", "This achievement is no longer available to new players."));
  if (!locked) {
    var featured = state.data.featuredBadgeId === a.id;
    var b = h("button", "ac-btn" + (featured ? " alt" : ""), featured ? "Remove as featured badge" : "Feature on my profile"); b.type = "button";
    b.addEventListener("click", function () {
      b.disabled = true;
      api("/api/achievements/featured", { method: "POST", body: JSON.stringify({ id: featured ? null : a.id }) }).then(function (r) {
        state.data.featuredBadgeId = r.featuredBadgeId; renderGrid(); closeModal(); toast(featured ? "Featured badge removed" : "Featured badge updated");
      }).catch(function (e) { b.disabled = false; toast(e.message); });
    });
    m.appendChild(b);
  }
  $("acOv").classList.add("open"); x.focus();
}
$("acOv").addEventListener("click", function (e) { if (e.target === $("acOv")) closeModal(); });
document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeModal(); });

function skeleton(el, n) { el.textContent = ""; for (var i = 0; i < n; i++) el.appendChild(h("div", "ac-skel")); }
function failure(el, retry, msg) {
  el.textContent = ""; var box = h("div", "ac-err", msg || "Could not load this right now."); var b = h("button", "", "Try again"); b.type = "button"; b.addEventListener("click", retry); box.appendChild(b); el.appendChild(box);
}

function load() {
  skeleton($("acGrid"), 6);
  api("/api/achievements").then(function (d) { state.data = d; renderSummary(d); renderFilters(); renderGrid(); })
    .catch(function (e) { failure($("acGrid"), load, e.message); });
}
var searchTimer;
$("acSearch").addEventListener("input", function (e) { clearTimeout(searchTimer); var v = e.target.value; searchTimer = setTimeout(function () { state.q = v; renderGrid(); }, 150); });

var BOARDS = [["global", "All time"], ["weekly", "This week"], ["monthly", "This month"], ["count", "Most badges"]];
function loadBoard() {
  var seg = $("acBoardSeg"); seg.textContent = "";
  BOARDS.forEach(function (b) {
    var c = h("button", "ac-chip", b[1]); c.type = "button"; c.setAttribute("aria-pressed", String(state.board === b[0]));
    c.addEventListener("click", function () { state.board = b[0]; loadBoard(); }); seg.appendChild(c);
  });
  var rows = $("acRows"); skeleton(rows, 6);
  api("/api/achievements/leaderboard?type=" + state.board + "&limit=50").then(function (r) {
    rows.textContent = "";
    if (!r.entries.length) { rows.appendChild(h("div", "ac-empty", "No one is ranked yet. Unlock an achievement to get on the board.")); return; }
    r.entries.forEach(function (e, i) {
      var row = h(e.username ? "a" : "div", "ac-row" + (e.isSelf ? " me" : "")); if (e.username) row.href = "/u/" + encodeURIComponent(e.username);
      row.appendChild(h("div", "ac-rk", String(e.rank)));
      var avw = h("div", "ac-avw"); avw.dataset.esUid = e.uid || "";
      if (e.photo) { var im = h("img", "ac-av"); im.src = e.photo; im.alt = ""; im.loading = "lazy"; avw.appendChild(im); }
      else avw.appendChild(h("div", "ac-av", (e.username || e.name || "?").charAt(0).toUpperCase()));
      row.appendChild(avw);
      var who = h("div", "ac-who"), nm = h("b"); nm.appendChild(h("span", "", e.username ? "@" + e.username : (e.name || "Player")));
      if (e.verified && window.EsBadges) { var vbw = document.createElement("span"); vbw.innerHTML = window.EsBadges.html({ username: e.username, verified: true }, 15); if (vbw.firstElementChild) nm.appendChild(vbw.firstElementChild); }
      if (e.featured) { var f = badgeNode(e.featured, 22, false); f.title = e.featured.name + " (" + RARITY_LABELS[e.featured.rarity] + ")"; nm.appendChild(f); }
      who.appendChild(nm); who.appendChild(h("small", "", "Level " + e.level + " \u00b7 " + e.unlockedCount + " badges")); row.appendChild(who);
      var xp = h("div", "ac-xp", (state.board === "count" ? e.unlockedCount : (e.periodXP != null ? e.periodXP : e.totalXP)).toLocaleString());
      xp.appendChild(h("small", "", state.board === "count" ? "BADGES" : "XP")); row.appendChild(xp);
      rows.appendChild(row);
    });
  }).catch(function (e) { failure(rows, loadBoard, e.message); });
}

document.querySelectorAll(".ac-tab").forEach(function (t) {
  t.addEventListener("click", function () {
    var board = t.dataset.tab === "board";
    $("tabA").setAttribute("aria-selected", String(!board)); $("tabB").setAttribute("aria-selected", String(board));
    $("paneAch").hidden = board; $("paneBoard").hidden = !board;
    if (board) loadBoard();
  });
});
load();
</script>
<script nonce="__CSP_NONCE__" src="/select-overlay.js" defer></script>
</body>
</html>`;
}
