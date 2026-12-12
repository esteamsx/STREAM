import { siteHeadFor } from "../config/site.js";

export function renderGameHistory(cfg = {}) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
${cfg.devToolsBlock || ""}
<script nonce="__CSP_NONCE__">document.documentElement.setAttribute("data-theme",localStorage.getItem("theme")||"dark");</script>
<meta name="viewport" content="width=device-width,initial-scale=1">
${siteHeadFor("chess")}
<title>Saved Game History | ES TEAMS TV</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet">
<script nonce="__CSP_NONCE__">(function(){var m=document.getElementById("themeColorMeta");if(m)m.setAttribute("content",document.documentElement.getAttribute("data-theme")==="light"?"#F5F6FA":"#0A0A0F");})();</script>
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
<link rel="stylesheet" href="/game-history.css">
<script nonce="__CSP_NONCE__" src="/interactive.js" defer></script>
</head>
<body class="gh-page">
<div class="aurora"><div class="blob blob-1"></div><div class="blob blob-2"></div><div class="blob blob-3"></div></div>
<nav class="cx-nav">
  <a class="cx-back" href="/chess" id="ghBack"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M15 18l-6-6 6-6"/></svg>Back</a>
  <div class="cx-nav-title">Game history</div>
</nav>
<main class="cx-wrap gh-wrap" id="gameHistory">
  <header class="gh-head"><h1>Game history</h1><p>Open a saved match to review it move by move. Player photos, badges and ratings are available from each profile.</p></header>
  <div class="gh-tabs" role="tablist" aria-label="Choose a game">
    <button class="gh-tab" type="button" role="tab" data-kind="chess">Chess</button><button class="gh-tab" type="button" role="tab" data-kind="ludo">Ludo</button><button class="gh-tab" type="button" role="tab" data-kind="snakes">Snakes and Ladders</button><button class="gh-tab" type="button" role="tab" data-kind="ttt">Tic-Tac-Toe</button><button class="gh-tab" type="button" role="tab" data-kind="whot">Whot</button>
  </div>
  <div class="gh-grid" id="ghGrid">
    <section class="cx-card gh-panel" aria-label="Saved games"><div class="gh-panel-head"><h2 id="ghListTitle">Matches</h2><span class="gh-count" id="ghCount"></span></div><div class="gh-message" id="ghMessage" role="status">Loading saved games…</div><div class="gh-list" id="ghGames"></div></section>
    <section class="cx-card gh-panel" id="ghViewer" aria-label="Replay viewer" hidden><div class="gh-empty-view" id="ghEmpty"><div><strong>Choose a match to review</strong>Step through each saved position with the arrows, or press Play.</div></div><div class="gh-replay" id="ghReplay" hidden><div class="gh-replay-top"><div><h2 id="ghMatchTitle">Replay</h2><div class="gh-sub" id="ghMatchMeta"></div></div><div class="gh-status" id="ghMoveStatus"></div></div><div class="gh-replay-players" id="ghReplayPlayers" aria-label="Players"></div><div class="gh-stage" id="ghStage" aria-live="polite"></div><div class="gh-event" id="ghEvent"></div><div class="gh-controls"><button class="gh-control" id="ghPrev" type="button" aria-label="Previous move" title="Previous move">‹</button><button class="gh-control play" id="ghPlay" type="button" aria-label="Play replay">Play</button><button class="gh-control" id="ghNext" type="button" aria-label="Next move" title="Next move">›</button></div><div class="gh-progress"><span id="ghProgressLabel">Move 1 of 1</span><input id="ghSeek" type="range" min="0" max="0" value="0" aria-label="Replay move"></div><a class="gh-back-game" id="ghBackGame" href="/chess">← Back to Chess</a></div></section>
  </div>
</main>
<script nonce="__CSP_NONCE__" type="module" src="/game-history.js"></script>
</body>
</html>`;
}
