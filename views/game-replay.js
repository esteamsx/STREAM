import { siteHeadFor, ASSET_VERSION } from "../config/site.js";

// One saved game on its own link (/game-history/<game>/:gameId) for Whot, Ludo, Snakes and Ladders and Tic-Tac-Toe.
// Each game gets its own page, board styles and script; Chess keeps its own replay page (views/chess-replay.js).
export const REPLAY_GAMES = {
  whot: { label: "Whot", head: "whot", css: "/whot/whot.css", script: "/whot/whot-replay.js" },
  ludo: { label: "Ludo", head: "ludo", css: "/ludo/ludo.css", script: "/ludo/ludo-replay.js" },
  snakes: { label: "Snakes and Ladders", head: "snakes", css: "/snakes/snakes.css", script: "/snakes/snakes-replay.js" },
  ttt: { label: "Tic-Tac-Toe", head: "tictactoe", css: "/tictactoe/ttt.css", script: "/tictactoe/ttt-replay.js" },
};

export function renderGameReplay(kind, cfg = {}) {
  const game = REPLAY_GAMES[kind];
  if (!game) throw new Error("No replay page for " + kind);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
${cfg.devToolsBlock || ""}
<script nonce="__CSP_NONCE__">document.documentElement.setAttribute("data-theme", localStorage.getItem("theme")||"dark");</script>
<meta name="viewport" content="width=device-width,initial-scale=1">
${siteHeadFor(game.head)}
<script nonce="__CSP_NONCE__">(function(){var m=document.getElementById("themeColorMeta");if(m)m.setAttribute("content",document.documentElement.getAttribute("data-theme")==="light"?"#F5F6FA":"#0A0A0F");})();</script>
<title>${game.label} Replay | ES TEAMS TV</title>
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
:root[data-theme="light"] .blob{filter:blur(70px);mix-blend-mode:normal}
:root[data-theme="light"] .blob-1{background:radial-gradient(circle,rgba(0,224,255,.5),transparent 70%);opacity:1}
:root[data-theme="light"] .blob-2{background:radial-gradient(circle,rgba(124,92,255,.45),transparent 70%);opacity:1}
:root[data-theme="light"] .blob-3{background:radial-gradient(circle,rgba(255,92,184,.35),transparent 70%);opacity:1}
</style>
<link rel="stylesheet" href="/chess/chess.css">
<link rel="stylesheet" href="${game.css}?v=${ASSET_VERSION}">
<link rel="stylesheet" href="/game-replay.css?v=${ASSET_VERSION}">
<script nonce="__CSP_NONCE__" src="/interactive.js" defer></script>
</head>
<body class="gr-page" data-game="${kind}">
<div class="aurora"><div class="blob blob-1"></div><div class="blob blob-2"></div><div class="blob blob-3"></div></div>
<nav class="cx-nav">
  <a class="cx-back" href="/game-history?kind=${kind}" id="grBack">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M15 18l-6-6 6-6"/></svg>
    Back
  </a>
  <div class="cx-nav-title">${game.label} replay</div>
</nav>
<main class="gr-wrap">
  <div class="gr-state" id="grState" role="status">Loading saved game…</div>
  <section id="grGame" hidden>
    <div class="gr-head"><h1>${game.label} replay</h1><p id="grMeta"></p></div>
    <div class="gr-players" id="grPlayers" aria-label="Players"></div>
    <div class="gr-stage" id="grStage" aria-live="polite"></div>
    <div class="cx-card gr-info">
      <div class="gr-status"><span id="grStatus"></span><span class="gr-count" id="grCount"></span></div>
      <div class="gr-log" id="grLog"></div>
      <div class="gr-result" id="grResult"></div>
    </div>
    <div class="gr-controls" role="group" aria-label="Replay controls">
      <button class="gr-btn" id="grPrev" type="button" aria-label="Previous move" title="Previous move"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button>
      <button class="gr-btn play" id="grPlay" type="button" aria-label="Play replay" title="Play"></button>
      <button class="gr-btn" id="grNext" type="button" aria-label="Next move" title="Next move"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg></button>
    </div>
    <input class="gr-seek" id="grSeek" type="range" min="0" max="0" value="0" aria-label="Replay step">
  </section>
</main>
<script nonce="__CSP_NONCE__" type="module" src="${game.script}?v=${ASSET_VERSION}"></script>
</body>
</html>`;
}
