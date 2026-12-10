import { siteHeadFor } from "../config/site.js";

export function renderChess(cfg) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
${cfg.devToolsBlock || ""}
<script nonce="__CSP_NONCE__">document.documentElement.setAttribute("data-theme", localStorage.getItem("theme")||"dark");</script>
<meta name="viewport" content="width=device-width,initial-scale=1">
${siteHeadFor("chess")}
<script nonce="__CSP_NONCE__">(function(){var m=document.getElementById("themeColorMeta");if(m)m.setAttribute("content",document.documentElement.getAttribute("data-theme")==="light"?"#F5F6FA":"#0A0A0F");})();</script>
<title>Chess | ES TEAMS TV</title>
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
<script nonce="__CSP_NONCE__" src="/interactive.js" defer></script>
</head>
<body>
<div class="aurora"><div class="blob blob-1"></div><div class="blob blob-2"></div><div class="blob blob-3"></div></div>
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs id="cxSymbols"></defs></svg>

<nav class="cx-nav">
  <a class="cx-back" href="/" id="cxBack">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M15 18l-6-6 6-6"/></svg>
    Back
  </a>
  <div class="cx-nav-title cx-wordmark" aria-label="Chess"><svg class="cx-wm-pawn" viewBox="9 5 27 35" aria-hidden="true" focusable="false"><defs><linearGradient id="cxWmGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#00E0FF"/><stop offset="1" stop-color="#7C5CFF"/></linearGradient></defs><circle cx="22.5" cy="12.5" r="5.2" fill="url(#cxWmGrad)"/><path d="M16.5 33.5c0-6.5 2.4-10 6-12.2 3.6 2.2 6 5.7 6 12.2z" fill="url(#cxWmGrad)"/><rect x="11.5" y="33.5" width="22" height="4.6" rx="2" fill="url(#cxWmGrad)"/></svg><span class="cx-wm-c" aria-hidden="true">C</span><span class="cx-wm-rest" aria-hidden="true">hess</span></div>
  <button class="cx-nav-icon" id="cxLeaderboard" type="button" aria-label="Open Chess leaderboard" title="Leaderboard"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0V4z"/><path d="M17 5h3v2a3 3 0 01-3 3M7 5H4v2a3 3 0 003 3"/></svg></button>
  <a class="cx-nav-icon" href="/game-history?kind=chess" aria-label="Open Chess saved games" title="Game history"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 109-9 9.7 9.7 0 00-6.7 2.8L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/></svg></a>
  <div class="cx-cog" id="cxCog" tabindex="0" aria-label="Board settings"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 01-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 01-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 01-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 010-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 012.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 014 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 012.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 010 4h-.1a1.7 1.7 0 00-1.5 1z"/></svg></div>
  <div class="cx-sound" id="cxSound" tabindex="0" aria-label="Sound on or off" aria-pressed="true"></div>
  <div class="cx-conn" id="cxConn"><i></i><span id="cxConnText">Connecting</span></div>
</nav>

<main class="cx-wrap">
  <section id="cxMenu" class="cx-menu"></section>
  <section id="cxGuest" class="cx-menu" hidden></section>

  <section id="cxGame" class="cx-game" hidden>
    <div class="cx-boardcol">
      <div id="cxTop"></div>
      <div class="cx-boardwrap">
        <div class="cx-board" id="cxBoard"></div>
        <div class="cx-think" id="cxThink" hidden><span class="cx-dots"><span></span><span></span><span></span></span>Computer is thinking</div>
      </div>
      <div id="cxBottom"></div>
      <div class="cx-card cx-info">
        <div class="cx-status" id="cxStatus"></div>
        <div class="cx-note" id="cxNote" hidden></div>
        <div class="cx-moves" id="cxMoves"></div>
      </div>
      <div class="cx-controls" id="cxControls"></div>
      <div class="cx-vdock" id="cxVoiceDock" hidden></div>
      <section id="cxPostGame" class="cx-card cx-postgame" aria-live="polite" hidden></section>
    </div>
  </section>
</main>

<script nonce="__CSP_NONCE__" src="/active-link-countdown.js" defer></script>
<script nonce="__CSP_NONCE__" type="module" src="/chess/chess-page.js"></script>
</body>
</html>`;
}
