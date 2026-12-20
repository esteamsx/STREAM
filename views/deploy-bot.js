import { siteHeadFor } from "../config/site.js";

export function renderDeployBot(cfg) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
${cfg.devToolsBlock || ""}
<script nonce="__CSP_NONCE__">document.documentElement.setAttribute("data-theme", localStorage.getItem("theme")||"dark");</script>
<meta name="viewport" content="width=device-width,initial-scale=1">
${siteHeadFor("deployBot")}
<script nonce="__CSP_NONCE__">(function(){var m=document.getElementById("themeColorMeta");if(m)m.setAttribute("content",document.documentElement.getAttribute("data-theme")==="light"?"#F5F6FA":"#0A0A0F");})();</script>
<script nonce="__CSP_NONCE__" src="/interactive.js" defer></script>
<title>ES TEAMS TV</title>
<script nonce="__CSP_NONCE__" async defer src="https://cdn.jsdelivr.net/npm/altcha/dist/altcha.min.js" type="module"></script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet">
<style>
${cfg.protectionCSS || ""}
:root{
  --red:#FF3B5C;--accent:#00E0FF;--accent2:#7c5cff;--green:#12C48B;--amber:#F5A623;
  --dark:#0A0A0F;--dark2:#0F0F16;--dark3:#13131C;
  --card:#15151F;--card2:#1B1B27;
  --border:rgba(255,255,255,.07);--border-strong:rgba(255,255,255,.13);
  --text:#F3F3FA;--muted:rgba(255,255,255,.42);--muted2:rgba(255,255,255,.22);
  --nav-bg:rgba(10,10,15,.98);
  --font-display:'Space Grotesk',Inter,-apple-system,sans-serif;
  --font-body:'Inter',-apple-system,sans-serif;
  --font-mono:'JetBrains Mono',ui-monospace,monospace;
  --ease:cubic-bezier(.22,1,.36,1);
}
:root[data-theme="light"]{
  --dark:#F5F6FA;--dark2:#FFFFFF;--dark3:#ECEEF3;
  --card:#FFFFFF;--card2:#F0F1F5;
  --border:rgba(0,0,0,.08);--border-strong:rgba(0,0,0,.14);
  --text:#14141C;--muted:rgba(20,20,28,.55);--muted2:rgba(20,20,28,.3);
  --nav-bg:rgba(255,255,255,.92);
}
*,*::before,*::after{margin:0;padding:0;box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{min-height:100%}
body{
  background:var(--dark);color:var(--text);font-family:var(--font-body);min-height:100%;
  overflow-x:hidden;position:relative;
}
.aurora{position:fixed;inset:0;overflow:hidden;z-index:0;pointer-events:none}
.blob{position:absolute;border-radius:50%;filter:blur(65px);mix-blend-mode:screen}
.blob-1{width:560px;height:560px;background:radial-gradient(circle,var(--accent),transparent 70%);opacity:.5;top:-160px;left:-140px}
.blob-2{width:500px;height:500px;background:radial-gradient(circle,var(--accent2),transparent 70%);opacity:.45;bottom:-180px;right:-120px}
.blob-3{width:420px;height:420px;background:radial-gradient(circle,#ff5cb8,transparent 70%);opacity:.32;top:38%;left:50%;transform:translate(-50%,-50%)}
:root[data-theme="light"] .blob{filter:blur(70px);mix-blend-mode:normal}
:root[data-theme="light"] .blob-1{background:radial-gradient(circle,rgba(0,224,255,.5),transparent 70%);opacity:1}
:root[data-theme="light"] .blob-2{background:radial-gradient(circle,rgba(124,92,255,.45),transparent 70%);opacity:1}
:root[data-theme="light"] .blob-3{background:radial-gradient(circle,rgba(255,92,184,.35),transparent 70%);opacity:1}
button{font-family:inherit;cursor:pointer}
input{font-family:inherit}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:4px}

.db-nav{
  position:sticky;top:0;z-index:10;height:58px;display:flex;align-items:center;gap:14px;padding:0 18px;
  background:var(--nav-bg);border-bottom:1px solid var(--border);backdrop-filter:blur(20px);
}
.db-back{
  display:flex;align-items:center;gap:6px;color:var(--muted);text-decoration:none;font-size:.85rem;font-weight:600;
  background:transparent;border:none;cursor:pointer;font-family:inherit;padding:0;
}
.db-back:hover{color:var(--accent)}
.db-back svg{width:18px;height:18px}
.db-nav-title{font-family:var(--font-display);font-weight:700;font-size:.95rem;flex:1}
.db-cap{font-size:.72rem;color:var(--muted);font-weight:600;font-family:var(--font-mono)}

.db-wrap{max-width:760px;margin:0 auto;padding:20px 16px 60px;position:relative;z-index:1}

.db-card{
  background:linear-gradient(155deg,rgba(255,255,255,.1),rgba(255,255,255,.02) 40%,rgba(255,255,255,.04) 100%),rgba(255,255,255,.045);
  border:1px solid rgba(255,255,255,.16);
  box-shadow:0 16px 40px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.12);
  border-radius:16px;padding:18px;margin-bottom:18px;
}
:root[data-theme="light"] .db-card{
  background:linear-gradient(155deg,rgba(255,255,255,.5),rgba(255,255,255,.16) 40%,rgba(255,255,255,.24) 100%);
  border:1px solid rgba(255,255,255,.55);
  box-shadow:0 16px 40px rgba(20,20,28,.1),inset 0 1px 0 rgba(255,255,255,.6);
}
.db-card-title{font-family:var(--font-display);font-weight:700;font-size:1rem;margin-bottom:4px}
.db-card-sub{font-size:.8rem;color:var(--muted);margin-bottom:14px}
.db-link-card{
  display:flex;align-items:center;gap:14px;text-decoration:none;color:inherit;
  transition:border-color .2s var(--ease),transform .2s var(--ease);
}
.db-link-card:hover{border-color:rgba(0,224,255,.42);transform:translateY(-1px)}
.db-link-card .db-card-sub{margin-bottom:0}
.db-link-body{flex:1;min-width:0}
.db-link-go{
  width:34px;height:34px;border-radius:50%;flex-shrink:0;display:flex;align-items:center;justify-content:center;
  background:rgba(0,224,255,.12);border:1px solid rgba(0,224,255,.3);color:var(--accent);
}
.db-link-go svg{width:16px;height:16px}

.db-field{margin-bottom:12px}
.db-plan-select{width:100%;appearance:none;background:var(--card2);border:1px solid var(--border-strong);border-radius:11px;color:var(--text);padding:12px 38px 12px 13px;font:600 .86rem var(--font-body);background-image:linear-gradient(45deg,transparent 50%,var(--accent) 50%),linear-gradient(135deg,var(--accent) 50%,transparent 50%);background-position:calc(100% - 18px) 17px,calc(100% - 13px) 17px;background-size:5px 5px,5px 5px;background-repeat:no-repeat}
.db-plan-select:focus{border-color:var(--accent);outline:none}.db-plan-panel{border:1px solid var(--border);border-radius:12px;background:linear-gradient(145deg,rgba(0,224,255,.08),rgba(124,92,255,.07)),var(--card2);padding:13px;margin-top:10px}.db-plan-title{font-weight:800;font-size:.92rem}.db-plan-sub{font-size:.73rem;color:var(--muted);margin-top:4px;line-height:1.4}.db-plan-specs{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:11px}.db-plan-spec{font-size:.67rem;color:var(--muted)}.db-plan-spec b{display:block;color:var(--text);font-size:.76rem;margin-top:2px}.db-plan-cost{margin-top:11px;color:var(--accent);font-size:.78rem;font-weight:800}.db-selection-note{font-size:.74rem;color:var(--muted);margin:9px 0 0;line-height:1.4}
.db-label{display:block;font-size:.76rem;font-weight:600;color:var(--muted);margin-bottom:6px}
.db-input{
  width:100%;background:var(--card2);border:1px solid var(--border);border-radius:10px;color:var(--text);
  padding:11px 14px;font-size:.9rem;transition:border-color .2s var(--ease);
}
.db-input:focus{border-color:var(--accent)}
.db-hint{font-size:.72rem;color:var(--muted2);margin-top:5px}

.db-btn{
  width:100%;background:var(--accent);color:#04141a;border:none;border-radius:10px;padding:12px;
  font-size:.88rem;font-weight:700;display:flex;align-items:center;justify-content:center;gap:8px;
  transition:filter .2s var(--ease);
}
.db-btn:hover{filter:brightness(1.08)}
.db-btn:disabled{opacity:.5;cursor:not-allowed}
.db-btn-dead{opacity:.4;filter:grayscale(.5)}
.db-btn-danger{background:var(--red);color:#fff}
.db-btn-ghost{background:var(--card2);color:var(--text);border:1px solid var(--border)}
.db-btn-lock{background:var(--card2);color:var(--muted);border:1px solid var(--border-strong)}
.db-btn-lock:hover{filter:none;color:var(--text)}
.db-btn-lock svg{width:18px;height:18px}
.db-err{color:var(--red);font-size:.8rem;margin-top:8px;display:none}
.db-err.show{display:block}

.db-toast{
  position:fixed;left:50%;bottom:28px;transform:translate(-50%,12px);opacity:0;z-index:400;
  background:var(--card2);border:1px solid var(--border-strong);border-radius:12px;padding:11px 16px;
  font-size:.82rem;color:var(--text);box-shadow:0 12px 32px rgba(0,0,0,.5);transition:all .3s var(--ease);
  max-width:88vw;text-align:center;pointer-events:none;
}
.db-toast.show{transform:translate(-50%,0);opacity:1}

.db-mini-spinner{width:14px;height:14px;border-radius:50%;border:2px solid rgba(0,0,0,.25);border-top-color:#04141a;animation:db-spin .7s linear infinite}
@keyframes db-spin{to{transform:rotate(360deg)}}

.db-empty{color:var(--muted);font-size:.85rem;text-align:center;padding:24px 0}

.db-bot{border:1px solid var(--border);border-radius:14px;padding:14px;margin-bottom:12px;background:var(--card2)}
.db-bot-head{display:flex;align-items:center;gap:10px;margin-bottom:8px}
.db-bot-name{font-weight:700;font-size:.92rem;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.db-status{
  font-size:.68rem;font-weight:800;letter-spacing:.04em;text-transform:uppercase;padding:3px 9px;border-radius:20px;
  flex-shrink:0;white-space:nowrap;
}
.db-status-starting,.db-status-installing{background:rgba(245,166,35,.15);color:var(--amber)}
.db-status-pairing{background:rgba(0,224,255,.15);color:var(--accent)}
.db-status-connected{background:rgba(18,196,139,.15);color:var(--green)}
.db-status-reconnecting{background:rgba(245,166,35,.15);color:var(--amber)}
.db-status-stopped{background:rgba(255,255,255,.08);color:var(--muted)}
.db-status-crashed,.db-status-needs_repair,.db-status-disconnected{background:rgba(255,59,92,.15);color:var(--red)}

.db-pairing-row{display:flex;align-items:stretch;gap:8px;margin:8px 0}
.db-pairing-code{
  flex:1;min-width:0;font-family:var(--font-mono);font-size:1.2rem;font-weight:700;letter-spacing:.08em;color:var(--accent);
  background:var(--dark3);border:1px dashed var(--border-strong);border-radius:10px;padding:10px 12px;
  text-align:center;overflow-x:auto;white-space:nowrap;
}
.db-copy-btn{
  flex-shrink:0;background:var(--card2);border:1px solid var(--border);color:var(--text);border-radius:10px;
  padding:0 14px;font-size:.76rem;font-weight:700;display:flex;align-items:center;gap:5px;transition:all .2s var(--ease);
}
.db-copy-btn svg{width:14px;height:14px}
.db-copy-btn.copied{background:rgba(18,196,139,.15);color:var(--green);border-color:var(--green)}
.db-pairing-help{font-size:.74rem;color:var(--muted);text-align:center;margin-bottom:10px}

.db-progress{margin:10px 0}
.db-progress-track{height:6px;border-radius:6px;background:var(--dark3);overflow:hidden;margin-bottom:7px;position:relative}
.db-progress-fill{
  height:100%;background:linear-gradient(90deg,var(--accent),var(--accent2));border-radius:6px;
  transition:width .5s var(--ease);position:relative;overflow:hidden;
}
.db-progress-fill::after{
  content:"";position:absolute;inset:0;
  background:linear-gradient(90deg,transparent,rgba(255,255,255,.35),transparent);
  width:40%;animation:db-progress-shimmer 1.3s linear infinite;
}
@keyframes db-progress-shimmer{from{transform:translateX(-100%)}to{transform:translateX(250%)}}
.db-progress-labels{display:flex;justify-content:space-between;font-size:.64rem;color:var(--muted2);font-weight:700}
.db-progress-labels span.done{color:var(--muted)}
.db-progress-labels span.active{color:var(--accent)}

.db-bot-meta{font-size:.74rem;color:var(--muted);margin-bottom:6px}
.db-bot-err{color:var(--red);margin-bottom:10px}

.db-logs{
  background:var(--dark3);border:1px solid var(--border);border-radius:10px;padding:10px;
  font-family:var(--font-mono);font-size:.72rem;color:var(--muted);max-height:160px;overflow-y:auto;
  white-space:pre-wrap;word-break:break-all;margin-bottom:10px;display:none;
}
.db-logs.show{display:block}
.db-log-err{color:var(--red);background:rgba(255,59,92,.08);margin:0 -10px;padding:1px 10px}
.db-toggle-logs{font-size:.74rem;color:var(--accent);background:none;border:none;padding:0;margin-bottom:8px;font-weight:600}

.db-bot-actions{display:flex;gap:8px}
.db-bot-actions button{flex:1;padding:8px;font-size:.78rem;border-radius:8px}

.db-overlay{
  position:fixed;inset:0;z-index:300;display:flex;align-items:center;justify-content:center;padding:20px;
  background:rgba(0,0,0,.6);backdrop-filter:blur(4px);opacity:0;pointer-events:none;transition:opacity .2s var(--ease);
}
.db-overlay.show{opacity:1;pointer-events:auto}
.db-overlay-card{
  background:linear-gradient(155deg,rgba(255,255,255,.14),rgba(255,255,255,.03) 40%,rgba(255,255,255,.05) 100%),rgba(255,255,255,.06);
  border:1px solid rgba(255,255,255,.22);border-radius:16px;padding:22px;
  max-width:340px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.3);
}
:root[data-theme="light"] .db-overlay-card{
  background:linear-gradient(155deg,rgba(255,255,255,.6),rgba(255,255,255,.2) 40%,rgba(255,255,255,.3) 100%);
  border:1px solid rgba(255,255,255,.65);
  box-shadow:0 20px 60px rgba(20,20,28,.16),inset 0 1px 0 rgba(255,255,255,.7);
}
.db-overlay-title{font-family:var(--font-display);font-weight:700;font-size:1.05rem;margin-bottom:8px}
.db-overlay-sub{font-size:.85rem;color:var(--muted);margin-bottom:18px;line-height:1.4}
.db-overlay-actions{display:flex;gap:10px}
.db-overlay-actions .db-btn{width:auto;flex:1;padding:11px}

/* ---- hosting control panel ---- */
.db-view[hidden]{display:none}
.db-plan-row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.db-chip{font-size:.66rem;font-weight:800;letter-spacing:.04em;text-transform:uppercase;padding:3px 9px;border-radius:20px;background:rgba(0,224,255,.12);color:var(--accent);white-space:nowrap}
.db-chip-free{background:rgba(255,255,255,.08);color:var(--muted)}
.db-chip-premium,.db-chip-business{background:rgba(124,92,255,.18);color:#b9a6ff}
.db-chip-admin{background:rgba(18,196,139,.15);color:var(--green)}
.db-server{display:block;width:100%;text-align:left;color:inherit;border:1px solid var(--border);border-radius:14px;padding:14px;margin-bottom:12px;background:var(--card2);cursor:pointer;transition:border-color .2s var(--ease),transform .2s var(--ease)}
.db-server:hover{border-color:rgba(0,224,255,.42);transform:translateY(-1px)}
.db-server-meta{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:.74rem;color:var(--muted);margin-top:6px}
.db-server-meta b{color:var(--text);font-weight:600}
.db-mono{font-family:var(--font-mono)}
.db-status-deploying,.db-status-downloading,.db-status-extracting{background:rgba(245,166,35,.15);color:var(--amber)}
.db-status-expired{background:rgba(255,59,92,.15);color:var(--red)}
.db-exp{display:inline-block;font-size:.72rem;font-weight:700;padding:3px 9px;border-radius:8px;margin-top:8px}
.db-exp-none{background:rgba(255,255,255,.06);color:var(--muted)}
.db-exp-amber{background:rgba(245,166,35,.14);color:var(--amber)}
.db-exp-strong{background:rgba(255,140,40,.2);color:#ff9a3c;border:1px solid rgba(255,140,40,.45)}
.db-exp-red,.db-exp-urgent,.db-exp-expired{background:rgba(255,59,92,.15);color:var(--red)}
.db-exp-urgent,.db-exp-expired{border:1px solid rgba(255,59,92,.55);font-weight:800}
.db-banner{border-radius:12px;padding:12px 14px;font-size:.82rem;line-height:1.45;margin-bottom:14px;display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap}
.db-banner button{width:auto;padding:8px 14px;font-size:.78rem;border-radius:8px}
.db-tabs{display:flex;gap:4px;overflow-x:auto;margin-bottom:16px;padding-bottom:2px;border-bottom:1px solid var(--border)}
.db-tab{background:none;border:none;color:var(--muted);font-size:.82rem;font-weight:700;padding:10px 12px;border-bottom:2px solid transparent;white-space:nowrap}
.db-tab.active{color:var(--accent);border-bottom-color:var(--accent)}
.db-kv{display:grid;grid-template-columns:140px 1fr;gap:8px 12px;font-size:.84rem}
.db-kv dt{color:var(--muted)}
.db-kv dd{min-width:0;word-break:break-word}
.db-console{background:var(--dark3);border:1px solid var(--border);border-radius:10px;padding:10px;font-family:var(--font-mono);font-size:.74rem;color:var(--muted);height:340px;overflow-y:auto;white-space:pre-wrap;word-break:break-all}
.db-power{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
.db-power-item small{display:block;font-size:.7rem;color:var(--muted);margin-top:5px;min-height:1em}
.db-toggle-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid var(--border);font-size:.85rem}
.db-toggle-row input{width:18px;height:18px;accent-color:var(--accent)}
.db-activity{list-style:none}
.db-activity li{padding:9px 0;border-bottom:1px solid var(--border);font-size:.82rem;display:flex;justify-content:space-between;gap:12px}
.db-activity time{color:var(--muted);font-size:.72rem;white-space:nowrap}
.db-skel{height:72px;border-radius:14px;background:var(--card2);margin-bottom:12px;opacity:.6}
.db-overlay-card.wide{max-width:400px}
.db-overlay-card altcha-widget{display:block;margin:0 0 14px}

</style>
</head>
<body>

<div class="aurora">
  <div class="blob blob-1"></div>
  <div class="blob blob-2"></div>
  <div class="blob blob-3"></div>
</div>

<div class="db-nav">
  <button class="db-back" id="dbBackBtn">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M15 18l-6-6 6-6"/></svg>
    Back
  </button>
  <div class="db-nav-title" id="dbNavTitle">Bot Hosting</div>
  <div class="db-cap" id="capLabel">…</div>
</div>

<div class="db-wrap">

  <!-- Dashboard -->
  <div class="db-view" id="viewDash">
    <div class="db-card">
      <div class="db-plan-row">
        <div>
          <div class="db-card-title">Your servers</div>
          <div class="db-card-sub" id="planLine" style="margin-bottom:0">Loading your plan…</div>
        </div>
        <span class="db-chip" id="planChip" hidden></span>
      </div>
    </div>

    <div class="db-card">
      <div class="db-card-title">Create a server</div>
      <div class="db-card-sub">Choose how long you want the server to run. Premium servers stop when their term ends and never renew automatically.</div>
      <form id="deployForm">
        <div class="db-field">
          <label class="db-label" for="planSelect">Server duration</label>
          <select class="db-plan-select" id="planSelect"><option value="">Loading plans…</option></select>
          <div class="db-plan-panel" id="planPanel"></div>
          <div class="db-selection-note" id="planNote">Loading verified provider plans…</div>
        </div>
        <div class="db-field">
          <label class="db-label" for="botLabel">Server label</label>
          <input class="db-input" id="botLabel" maxlength="60" placeholder="e.g. My WhatsApp bot" autocomplete="off">
        </div>
        <div class="db-field">
          <label class="db-label" for="botNumber">WhatsApp number</label>
          <input class="db-input" id="botNumber" placeholder="e.g. 2348012345678" autocomplete="off" inputmode="numeric">
          <div class="db-hint">Digits only, with country code, no + or spaces. You'll get a pairing code to enter in WhatsApp → Linked Devices → Link with phone number.</div>
        </div>
        <button type="submit" class="db-btn" id="deployBtn">Create server</button>
        <div class="db-hint" id="deployReason" style="margin-top:8px"></div>
        <div class="db-err" id="deployErr"></div>
      </form>
    </div>

    <div id="botsList"><div class="db-skel"></div><div class="db-skel"></div></div>

    <a class="db-card db-link-card" href="/channel-react">
      <div class="db-link-body">
        <div class="db-card-title">Channel Reaction</div>
        <div class="db-card-sub">Paste a WhatsApp channel post link and your connected bot runs the reaction for you.</div>
      </div>
      <span class="db-link-go">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
      </span>
    </a>
  </div>

  <!-- Server page -->
  <div class="db-view" id="viewServer" hidden>
    <div class="db-card" style="margin-bottom:12px">
      <div class="db-bot-head" style="margin-bottom:0">
        <div class="db-bot-name" id="srvName"></div>
        <div class="db-status" id="srvStatus"></div>
      </div>
      <div class="db-bot-meta db-mono" id="srvId" style="margin:6px 0 0"></div>
    </div>
    <div id="srvBanner"></div>
    <div class="db-tabs" id="srvTabs" role="tablist">
      <button class="db-tab" data-tab="overview" type="button">Overview</button>
      <button class="db-tab" data-tab="console" type="button">Console</button>
      <button class="db-tab" data-tab="power" type="button">Power</button>
      <button class="db-tab" data-tab="settings" type="button">Settings</button>
      <button class="db-tab" data-tab="activity" type="button">Activity</button>
    </div>
    <div id="srvPanel"></div>
  </div>

</div>

<div class="db-overlay" id="confirmOverlay">
  <div class="db-overlay-card">
    <div class="db-overlay-title" id="confirmTitle">Are you sure?</div>
    <div class="db-overlay-sub" id="confirmSub"></div>
    <div class="db-overlay-actions">
      <button type="button" class="db-btn db-btn-ghost" id="confirmCancelBtn">Cancel</button>
      <button type="button" class="db-btn db-btn-danger" id="confirmOkBtn">Confirm</button>
    </div>
  </div>
</div>

<div class="db-overlay" id="rolloverOverlay">
  <div class="db-overlay-card wide">
    <div class="db-overlay-title">Roll over this server</div>
    <div class="db-overlay-sub">Verify you're human to keep this free server for 5 more days from now.</div>
    <altcha-widget id="rolloverAltcha" workers="4"></altcha-widget>
    <div class="db-err" id="rolloverErr"></div>
    <div class="db-overlay-actions">
      <button type="button" class="db-btn db-btn-ghost" id="rolloverCancel">Cancel</button>
      <button type="button" class="db-btn" id="rolloverOk" disabled>Roll over</button>
    </div>
  </div>
</div>

<script nonce="__CSP_NONCE__">
(function(){
  var STATUS_LABELS = {
    downloading:'Preparing', extracting:'Preparing', starting:'Starting', installing:'Deploying', pairing:'Awaiting pairing',
    connected:'Running', reconnecting:'Reconnecting', stopped:'Stopped', crashed:'Failed', needs_repair:'Needs re-pair',
    disconnected:'Disconnected', expired:'Expired'
  };
  var DEPLOYING = ['downloading','extracting','installing','starting','reconnecting'];
  var ACTIVE = ['downloading','extracting','installing','starting','pairing','connected','reconnecting'];
  var STAGES = [['downloading','Prepare'],['installing','Deploy'],['starting','Start'],['pairing','Pair']];
  var DAY = 86400000, HOUR = 3600000;

  var state = { bots: [], cap: null, current: null, tab: 'overview', logTimer: null, tickTimer: null, listTimer: null, rolloverBot: null, catalog: null, entitlements: {}, planId: null };

  function $(id){ return document.getElementById(id); }
  function el(tag, cls, text){ var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function api(method, url, body){
    var opt = { method: method, headers: {} };
    if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
    return fetch(url, opt).then(function(r){ return r.json().catch(function(){ return {}; }).then(function(d){ if (!r.ok) throw new Error(d.error || 'Request failed'); return d; }); });
  }
  function toast(message){
    var t = el('div', 'db-toast', message); document.body.appendChild(t);
    requestAnimationFrame(function(){ requestAnimationFrame(function(){ t.classList.add('show'); }); });
    setTimeout(function(){ t.classList.remove('show'); setTimeout(function(){ t.remove(); }, 400); }, 2400);
  }
  function confirmAction(title, sub, onConfirm, okLabel){
    var o = $('confirmOverlay'); $('confirmTitle').textContent = title; $('confirmSub').textContent = sub; o.classList.add('show');
    var ok = $('confirmOkBtn'), cancel = $('confirmCancelBtn');
    var nok = ok.cloneNode(true), ncancel = cancel.cloneNode(true); ok.replaceWith(nok); cancel.replaceWith(ncancel);
    nok.textContent = okLabel || 'Confirm';
    function close(){ o.classList.remove('show'); }
    ncancel.addEventListener('click', close);
    o.addEventListener('click', function(e){ if (e.target === o) close(); }, { once: true });
    nok.addEventListener('click', function(){ close(); onConfirm(); });
  }
  function maskNumber(n){ n = String(n || ''); return n.length <= 6 ? n : n.slice(0, 3) + '••••' + n.slice(-3); }
  function fmtDateTime(ms){ return new Date(ms).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }); }
  function fmtUptime(ms){
    var m = Math.floor(ms / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24);
    return d > 0 ? d + 'd ' + (h % 24) + 'h' : h > 0 ? h + 'h ' + (m % 60) + 'm' : Math.max(m, 0) + 'm';
  }
  function modeOf(b){ return b.expiry && b.expiry.state === 'expired' ? 'expired' : b.status; }

  function renderCatalog(){
    if (!state.catalog) return;
    var plans = state.catalog.plans || [];
    var select = $('planSelect'); select.innerHTML = '';
    plans.filter(function(p){ return p.available; }).forEach(function(p){ var o = document.createElement('option'); o.value = p.id; o.textContent = p.tier === 'free' ? 'Free server' : p.durationDays + ' days · ' + (p.coinCost ? p.coinCost + ' coins' : (state.entitlements.isBusiness ? 'Free for Business Premium' : 'Free for Premium')) + (p.coinCost && p.baseCoinCost !== p.coinCost ? ' (normally ' + p.baseCoinCost + ')' : ''); select.appendChild(o); });
    if (!state.planId || !plans.some(function(p){ return p.id === state.planId && p.available; })) state.planId = plans.find(function(p){ return p.available; })?.id || null;
    select.value = state.planId || '';
    select.onchange = function(){ state.planId = select.value; renderCatalog(); };
    var selected = plans.find(function(p){ return p.id === state.planId; });
    var panel = $('planPanel'); panel.innerHTML = '';
    if (selected) {
      panel.appendChild(el('div','db-plan-title',selected.name)); panel.appendChild(el('div','db-plan-sub',selected.description));
      var specs = el('div','db-plan-specs'); [['Term',selected.durationDays + ' days'],['RAM',selected.ram],['Storage',selected.storage],['CPU',selected.cpu]].forEach(function(x){ var s=el('div','db-plan-spec',x[0]); s.appendChild(el('b',null,x[1])); specs.appendChild(s); }); panel.appendChild(specs);
      var discounted = selected.tier !== 'free' && !selected.coinCost;
      var costText = selected.tier === 'free' ? 'Free · no coins' : discounted ? (state.entitlements.isBusiness ? 'Free for Business Premium' : 'Free for Premium') + ' (normally ' + selected.baseCoinCost + ' coins) · no automatic renewal' : selected.coinCost + ' coins · no automatic renewal';
      panel.appendChild(el('div','db-plan-cost',costText)); }
    $('planNote').textContent = selected ? (selected.tier !== 'free' ? 'Coins are charged once when applicable. Renew manually with a new claim before the term ends if you want to keep the server.' : 'This free claim does not spend coins.') : 'Select an available plan to continue.';
    var btn = $('deployBtn'); btn.disabled = !selected || !selected.available;
  }
  function loadCatalog(){ return api('GET','/api/server-plans').then(function(d){ state.catalog=d; state.entitlements=d.entitlements || {}; renderCatalog(); }).catch(function(){ $('planNote').textContent='Server plans are unavailable right now.'; $('deployBtn').disabled=true; }); }

  /* The countdown is computed in the browser from the server's UTC expiry timestamp; it never changes the expiry itself. */
  function expiryView(b){
    var e = b.expiry || {};
    if (e.state === 'exempt') return null;
    if (e.state === 'pending') return { level: 'none', text: b.durationDays ? b.durationDays + '-day term starts when it goes live' : 'Free server · 5-day timer starts when it goes live' };
    if (!b.expiresAt) return null;
    var rem = b.expiresAt - Date.now();
    if (rem <= 0) return { level: 'expired', text: 'Expired ' + fmtDateTime(b.expiresAt), expired: true };
    var days = Math.ceil(rem / DAY), level = 'none', text;
    if (rem < DAY) { level = 'urgent'; text = Math.floor(rem / HOUR) + 'h ' + Math.floor((rem % HOUR) / 60000) + 'm remaining'; }
    else { text = days + ' day' + (days === 1 ? '' : 's') + ' remaining'; level = days <= 1 ? 'red' : days === 2 ? 'strong' : days === 3 ? 'amber' : 'none'; }
    return { level: level, text: text, rollover: rem <= 3 * DAY };
  }

  /* ------------------------------------------------------------ dashboard */
  function statusBadge(b){
    var m = modeOf(b); var s = el('span', 'db-status db-status-' + m, STATUS_LABELS[m] || m); return s;
  }
  function serverCard(b){
    var card = el('button', 'db-server'); card.type = 'button';
    var head = el('div', 'db-bot-head'); head.style.marginBottom = '0';
    head.appendChild(el('div', 'db-bot-name', b.label)); head.appendChild(statusBadge(b)); card.appendChild(head);
    var meta = el('div', 'db-server-meta');
    function kv(k, v){ var s = el('span'); s.appendChild(document.createTextNode(k + ' ')); s.appendChild(el('b', null, v)); meta.appendChild(s); }
    kv('ID', b.id.slice(0, 8)); kv('Number', maskNumber(b.phoneNumber)); kv('Plan', b.planLabel || 'Free');
    if (b.status === 'connected' && b.connectedAt && modeOf(b) !== 'expired') kv('Uptime', fmtUptime(Date.now() - b.connectedAt));
    card.appendChild(meta);
    var ev = expiryView(b);
    if (ev) { var chip = el('div', 'db-exp db-exp-' + ev.level, ev.text); chip.dataset.expFor = b.id; card.appendChild(chip); }
    card.addEventListener('click', function(){ location.hash = '#/server/' + b.id; });
    return card;
  }
  function renderList(){
    var list = $('botsList'); list.innerHTML = '';
    if (!state.bots.length) { list.appendChild(el('div', 'db-card db-empty', 'No servers yet. Create your first one above.')); return; }
    state.bots.forEach(function(b){ list.appendChild(serverCard(b)); });
  }
  function renderPlan(){
    var c = state.cap; if (!c) return;
    var limit = c.maxMine == null ? 'unlimited' : c.maxMine;
    $('planLine').textContent = c.planLabel + ' plan · ' + c.mine + ' of ' + limit + ' server' + (limit === 1 ? '' : 's') + ' used';
    var chip = $('planChip'); chip.hidden = false; chip.className = 'db-chip db-chip-' + c.plan; chip.textContent = c.planLabel;
    $('capLabel').textContent = c.mine + '/' + limit;
    var atCap = c.maxMine != null && c.mine >= c.maxMine;
    var btn = $('deployBtn'); btn.disabled = atCap; btn.classList.toggle('db-btn-dead', atCap);
    $('deployReason').textContent = atCap ? 'Your ' + c.planLabel + ' plan allows ' + c.maxMine + ' server' + (c.maxMine === 1 ? '' : 's') + '. Delete one' + (c.plan === 'free' ? ', or upgrade to Premium (5 servers) or Business Premium (15 servers).' : ' to add another.') : (c.plan === 'free' ? 'Free servers run for 5 days and can be rolled over when 3 days or less remain. Premium servers never expire.' : '');
  }
  function loadDash(){
    return Promise.all([api('GET', '/api/bots'), api('GET', '/api/bots/cap')]).then(function(r){
      state.bots = r[0].bots || []; state.cap = r[1]; renderList(); renderPlan(); scheduleList();
    }).catch(function(){ scheduleList(true); });
  }
  function scheduleList(failed){
    clearTimeout(state.listTimer);
    if (document.hidden) return;
    var busy = failed || state.bots.some(function(b){ return DEPLOYING.indexOf(b.status) !== -1 || b.status === 'pairing'; });
    state.listTimer = setTimeout(function(){ if (state.current) loadServer(state.current, true); else loadDash(); }, busy ? 10000 : 5 * 60 * 1000);
  }
  $('deployForm').addEventListener('submit', function(e){
    e.preventDefault();
    var btn = $('deployBtn'), err = $('deployErr'); err.classList.remove('show');
    var selected = state.catalog && state.catalog.plans && state.catalog.plans.find(function(p){ return p.id === state.planId; });
    if (!selected || !selected.available) { err.textContent = 'Select an available provider plan first.'; err.classList.add('show'); return; }
    btn.disabled = true; var original = btn.textContent; btn.innerHTML = '<span class="db-mini-spinner"></span> Claiming…';
    var request = api('POST', '/api/server-claims', { planId: selected.id, label: $('botLabel').value, phoneNumber: $('botNumber').value });
    var timeout = new Promise(function(_, reject){ setTimeout(function(){ reject(new Error('Deployment could not be started. Please try again shortly. Any coins charged will be refunded.')); }, 20000); });
    Promise.race([request, timeout]).then(function(d){
      $('deployForm').reset(); location.hash = '#/server/' + ((d.claim && d.claim.deploymentId) || d.id);
    }).catch(function(x){ err.textContent = x.message || 'Deployment could not be started. Any coins charged were refunded.'; err.classList.add('show'); }).then(function(){ btn.textContent = original; renderCatalog(); renderPlan(); });
  });

  loadCatalog();

  /* ------------------------------------------------------------ server page */
  function loadServer(id, quiet){
    return api('GET', '/api/bots/' + id + '/status').then(function(b){
      if (state.current !== id) return;
      state.server = b; renderServer(quiet); scheduleList(false);
    }).catch(function(e){
      if (!quiet) { toast(e.message); location.hash = '#/'; }
    });
  }
  function renderServer(quiet){
    var b = state.server;
    $('srvName').textContent = b.label; $('srvId').textContent = 'Server ID ' + b.id;
    var s = $('srvStatus'); var m = modeOf(b); s.className = 'db-status db-status-' + m; s.textContent = STATUS_LABELS[m] || m;
    renderBanner(); renderTab(quiet);
  }
  function renderBanner(){
    var b = state.server, box = $('srvBanner'); box.innerHTML = '';
    var ev = expiryView(b); if (!ev || ev.level === 'none') return;
    var cls = ev.level === 'amber' ? 'amber' : ev.level === 'strong' ? 'strong' : 'red';
    var d = el('div', 'db-banner db-exp-' + (ev.expired ? 'expired' : ev.level));
    var paid = Number(b.durationDays) > 0;
    var msg = ev.expired ? (paid ? 'This paid server term expired and the deployment was stopped. Create a new claim to renew it.' : 'This free server expired and was stopped. Roll it over to bring it back.') : ev.level === 'urgent' ? 'Urgent: this server expires in ' + ev.text.replace(' remaining', '') + '.' : 'This server has ' + ev.text + '.';
    d.appendChild(el('span', null, msg));
    if (!paid && b.expiry && b.expiry.rolloverEligible) { var r = el('button', 'db-btn', ev.expired ? 'Reactivate' : 'Roll over'); r.type = 'button'; r.addEventListener('click', openRollover); d.appendChild(r); }
    box.appendChild(d);
  }
  function kvList(rows){
    var dl = el('dl', 'db-kv');
    rows.forEach(function(r){ dl.appendChild(el('dt', null, r[0])); var dd = el('dd'); if (r[1] instanceof Node) dd.appendChild(r[1]); else dd.textContent = r[1]; dl.appendChild(dd); });
    return dl;
  }
  function stopTimers(){ clearInterval(state.logTimer); state.logTimer = null; }
  function renderTab(quiet){
    stopTimers();
    document.querySelectorAll('#srvTabs .db-tab').forEach(function(t){ t.classList.toggle('active', t.dataset.tab === state.tab); });
    var p = $('srvPanel'); var b = state.server;
    if (state.tab === 'console' && quiet && p.dataset.tab === 'console') { startConsole(); return; }
    if (quiet && p.dataset.tab === state.tab && state.tab !== 'overview') return;
    p.innerHTML = ''; p.dataset.tab = state.tab;
    var card = el('div', 'db-card'); p.appendChild(card);
    if (state.tab === 'overview') overviewTab(card, b);
    else if (state.tab === 'console') consoleTab(card);
    else if (state.tab === 'power') powerTab(card, b);
    else if (state.tab === 'settings') settingsTab(card, b);
    else activityTab(card);
  }

  function overviewTab(card, b){
    card.appendChild(el('div', 'db-card-title', 'Overview'));
    var idx = -1; STAGES.forEach(function(s, i){ if (s[0] === b.status || (b.status === 'extracting' && i === 0)) idx = i; });
    if (idx !== -1 && modeOf(b) !== 'expired') {
      var pr = el('div', 'db-progress'); var tr = el('div', 'db-progress-track'); var fill = el('div', 'db-progress-fill'); fill.style.width = Math.round((idx + 1) / STAGES.length * 100) + '%'; tr.appendChild(fill); pr.appendChild(tr);
      var lb = el('div', 'db-progress-labels'); STAGES.forEach(function(s, i){ lb.appendChild(el('span', i < idx ? 'done' : i === idx ? 'active' : '', s[1])); }); pr.appendChild(lb); card.appendChild(pr);
    }
    if (b.status === 'pairing' && b.pairingCode) {
      var row = el('div', 'db-pairing-row'); row.appendChild(el('div', 'db-pairing-code', b.pairingCode));
      var cp = el('button', 'db-copy-btn', 'Copy'); cp.type = 'button'; cp.addEventListener('click', function(){ copyText(b.pairingCode, cp); }); row.appendChild(cp); card.appendChild(row);
      card.appendChild(el('div', 'db-pairing-help', 'Enter this in WhatsApp → Linked Devices → Link with phone number'));
    }
    if (b.lastError) { var er = el('div', 'db-bot-meta db-bot-err', b.lastError); card.appendChild(er); }
    var exp = el('span'); exp.id = 'ovExpiry';
    var rows = [
      ['Server name', b.label], ['Server ID', b.id], ['WhatsApp number', b.phoneNumber],
      ['Status', STATUS_LABELS[modeOf(b)] || modeOf(b)], ['Plan', b.planLabel || 'Free'],
      ['Bot version', b.sourceVersion ? 'v' + b.sourceVersion : 'Not deployed yet'], ['Created', fmtDateTime(b.createdAt)]
    ];
    if (b.status === 'connected' && b.connectedAt && modeOf(b) !== 'expired') rows.push(['Uptime', fmtUptime(Date.now() - b.connectedAt)]);
    var e = b.expiry || {};
    if (e.state === 'exempt') rows.push(['Expiry', 'Never (' + (b.planLabel || 'Premium') + ')']);
    else if (e.state === 'pending') rows.push(['Expiry', 'Starts when the server goes live (5 days)']);
    else if (b.expiresAt) { rows.push(['Expires', fmtDateTime(b.expiresAt)]); rows.push(['Time left', exp]); }
    card.appendChild(kvList(rows));
    var ev = expiryView(b); if (ev) { exp.className = 'db-exp db-exp-' + ev.level; exp.textContent = ev.text; }
    if (!b.durationDays && b.expiry && b.expiry.rolloverEligible && e.state !== 'exempt') {
      var rb = el('button', 'db-btn', e.state === 'expired' ? 'Reactivate for 5 days' : 'Roll over for 5 days'); rb.type = 'button'; rb.style.marginTop = '16px'; rb.addEventListener('click', openRollover); card.appendChild(rb);
    } else if (e.state === 'active') {
      card.appendChild(el('div', 'db-hint', 'Rollover opens when 3 days or less remain.'));
    }
  }

  function copyText(text, btn){
    var done = function(){ var o = btn.textContent; btn.textContent = 'Copied!'; setTimeout(function(){ btn.textContent = o; }, 1500); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, done); else done();
  }

  function consoleTab(card){
    card.appendChild(el('div', 'db-card-title', 'Console'));
    card.appendChild(el('div', 'db-card-sub', 'Recent output from your bot. Platform details are hidden.'));
    var c = el('div', 'db-console'); c.id = 'consoleBox'; c.textContent = 'Loading…'; card.appendChild(c); startConsole();
  }
  function paintConsole(lines){
    var c = $('consoleBox'); if (!c) return;
    var atBottom = c.scrollTop + c.clientHeight >= c.scrollHeight - 6; c.innerHTML = '';
    if (!lines || !lines.length) { c.textContent = 'No output yet.'; return; }
    lines.forEach(function(l){ var r = el('div', l.t === 'err' ? 'db-log-err' : null, l.l); c.appendChild(r); });
    if (atBottom) c.scrollTop = c.scrollHeight;
  }
  function startConsole(){
    var id = state.current;
    function pull(){
      if (document.hidden || state.tab !== 'console') return;
      api('GET', '/api/bots/' + id + '/status').then(function(b){ if (state.current !== id) return; state.server = b; paintConsole(b.logs); }).catch(function(){});
    }
    pull();
    // 10s while the server is deploying/pairing, 30s once it is settled; nothing while the tab is hidden.
    var fast = DEPLOYING.indexOf(state.server.status) !== -1 || state.server.status === 'pairing';
    state.logTimer = setInterval(pull, fast ? 10000 : 30000);
  }

  function powerTab(card, b){
    card.appendChild(el('div', 'db-card-title', 'Power'));
    card.appendChild(el('div', 'db-card-sub', 'Start, stop or rebuild this server.'));
    var running = ACTIVE.indexOf(b.status) !== -1 && b.phase !== 'stopped';
    var expired = modeOf(b) === 'expired';
    var busy = DEPLOYING.indexOf(b.status) !== -1;
    var grid = el('div', 'db-power'); card.appendChild(grid);
    function item(label, cls, act, disabledWhy, confirm){
      var w = el('div', 'db-power-item'); var btn = el('button', 'db-btn ' + cls, label); btn.type = 'button';
      if (disabledWhy) { btn.disabled = true; w.appendChild(btn); w.appendChild(el('small', null, disabledWhy)); }
      else { w.appendChild(btn); w.appendChild(el('small')); btn.addEventListener('click', function(){ confirmAction(confirm[0], confirm[1], function(){ doPower(act, btn); }, label); }); }
      grid.appendChild(w);
    }
    var whyExpired = expired ? 'Expired: roll it over first.' : null;
    item('Start', '', 'start', whyExpired || (running ? 'Already running.' : null), ['Start this server?', 'It reconnects using its saved WhatsApp session.']);
    item('Stop', 'db-btn-ghost', 'stop', !running ? 'Not running.' : null, ['Stop this server?', 'It stays saved, and you can start it again without re-pairing.']);
    item('Restart', 'db-btn-ghost', 'restart', whyExpired || (busy ? 'Wait for the current step to finish.' : null), ['Restart this server?', 'It reconnects using its saved session. No new pairing code unless the session is no longer valid.']);
    item('Redeploy', 'db-btn-ghost', 'redeploy', whyExpired || (busy ? 'Wait for the current step to finish.' : null), ['Redeploy this server?', 'This rebuilds it from the latest bot version. Your WhatsApp session is kept.']);
  }
  function doPower(act, btn){
    btn.disabled = true;
    api('POST', '/api/bots/' + state.current + '/' + act).then(function(){ toast('Done'); return loadServer(state.current, true); })
      .catch(function(e){ toast(e.message); }).then(function(){ renderTab(false); });
  }

  function settingsTab(card, b){
    card.appendChild(el('div', 'db-card-title', 'Settings'));
    var f = el('div'); card.appendChild(f);
    var nameWrap = el('div', 'db-field'); nameWrap.appendChild(el('label', 'db-label', 'Server name'));
    var name = el('input', 'db-input'); name.maxLength = 60; name.value = b.label; nameWrap.appendChild(name); f.appendChild(nameWrap);
    var cfg = el('div'); cfg.appendChild(el('div', 'db-hint', 'Loading options…')); f.appendChild(cfg);
    var save = el('button', 'db-btn', 'Save changes'); save.type = 'button'; save.style.marginTop = '14px'; f.appendChild(save);
    f.appendChild(el('div', 'db-hint', 'Option changes apply the next time the server restarts.'));
    var inputs = {};
    api('GET', '/api/bots/' + b.id + '/settings').then(function(d){
      cfg.innerHTML = ''; var c = d.config || {};
      [['MARK_ONLINE', 'Show as online on WhatsApp'], ['AUTO_FOLLOW_CHANNELS', 'Auto-follow channels']].forEach(function(o){
        var row = el('label', 'db-toggle-row'); row.appendChild(el('span', null, o[1])); var cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = c[o[0]] === true; row.appendChild(cb); cfg.appendChild(row); inputs[o[0]] = cb;
      });
      var pw = el('div', 'db-field'); pw.style.marginTop = '12px'; pw.appendChild(el('label', 'db-label', 'WhatsApp profile name (optional)'));
      var pn = el('input', 'db-input'); pn.maxLength = 40; pn.value = c.SET_PROFILE_NAME || ''; pw.appendChild(pn); cfg.appendChild(pw); inputs.SET_PROFILE_NAME = pn;
    }).catch(function(){ cfg.textContent = 'Could not load options.'; });
    save.addEventListener('click', function(){
      var config = {}; Object.keys(inputs).forEach(function(k){ config[k] = inputs[k].type === 'checkbox' ? inputs[k].checked : inputs[k].value.trim(); });
      save.disabled = true;
      api('POST', '/api/bots/' + b.id + '/settings', { label: name.value, config: config }).then(function(){ toast('Saved'); return loadServer(b.id, true); }).catch(function(e){ toast(e.message); }).then(function(){ save.disabled = false; });
    });
    var danger = el('div', 'db-card'); danger.style.marginTop = '18px'; danger.style.borderColor = 'rgba(255,59,92,.4)';
    danger.appendChild(el('div', 'db-card-title', 'Delete server'));
    danger.appendChild(el('div', 'db-card-sub', 'Stops the bot and permanently removes it and its saved WhatsApp session.'));
    var del = el('button', 'db-btn db-btn-danger', 'Delete server'); del.type = 'button'; danger.appendChild(del);
    del.addEventListener('click', function(){
      confirmAction('Delete this server?', 'This permanently removes it and cannot be undone. Its slot becomes free.', function(){
        api('DELETE', '/api/bots/' + b.id).then(function(){ toast('Server deleted'); location.hash = '#/'; }).catch(function(e){ toast(e.message); });
      }, 'Delete');
    });
    card.appendChild(danger);
  }

  function activityTab(card){
    card.appendChild(el('div', 'db-card-title', 'Activity')); var ul = el('ul', 'db-activity'); card.appendChild(ul); ul.appendChild(el('li', null, 'Loading…'));
    api('GET', '/api/bots/' + state.current + '/activity').then(function(d){
      ul.innerHTML = ''; var ev = d.events || [];
      if (!ev.length) { ul.appendChild(el('li', null, 'No activity yet.')); return; }
      ev.forEach(function(x){ var li = el('li'); li.appendChild(el('span', null, x.title)); li.appendChild(el('time', null, fmtDateTime(x.at))); ul.appendChild(li); });
    }).catch(function(){ ul.innerHTML = ''; ul.appendChild(el('li', null, 'Could not load activity.')); });
  }

  /* ------------------------------------------------------------ rollover (existing ALTCHA widget, verified again on the server) */
  var rolloverPayload = '';
  function openRollover(){
    var w = $('rolloverAltcha'); rolloverPayload = ''; $('rolloverOk').disabled = true; $('rolloverErr').classList.remove('show');
    w.setAttribute('challengeurl', '/api/bots/' + state.current + '/rollover/challenge');
    try { if (typeof w.reset === 'function') w.reset(); } catch (e) {}
    $('rolloverOverlay').classList.add('show');
  }
  $('rolloverAltcha').addEventListener('statechange', function(ev){
    var ok = ev.detail && ev.detail.state === 'verified'; rolloverPayload = ok ? ev.detail.payload : ''; $('rolloverOk').disabled = !ok;
  });
  $('rolloverCancel').addEventListener('click', function(){ $('rolloverOverlay').classList.remove('show'); });
  $('rolloverOk').addEventListener('click', function(){
    var btn = $('rolloverOk'), err = $('rolloverErr'); btn.disabled = true; err.classList.remove('show');
    api('POST', '/api/bots/' + state.current + '/rollover', { altcha: rolloverPayload }).then(function(d){
      $('rolloverOverlay').classList.remove('show'); toast(d.reactivated ? 'Server reactivated for 5 days' : 'Rolled over for 5 more days'); return loadServer(state.current, true);
    }).catch(function(e){
      err.textContent = e.message; err.classList.add('show');
      try { var w = $('rolloverAltcha'); if (typeof w.reset === 'function') w.reset(); } catch (x) {}
    });
  });

  /* ------------------------------------------------------------ routing + live countdown */
  function route(){
    clearTimeout(state.listTimer); stopTimers();
    var parts = location.hash.split('/'); // #/server/<id>/<tab>
    var m = parts[0] === '#' && parts[1] === 'server' && parts[2] && parts[2].length <= 64 && /^[A-Za-z0-9_-]+$/.test(parts[2]) ? [null, parts[2], parts[3]] : null;
    if (m) {
      state.current = m[1]; state.tab = ['overview','console','power','settings','activity'].indexOf(m[2]) !== -1 ? m[2] : 'overview';
      $('viewDash').hidden = true; $('viewServer').hidden = false; $('dbNavTitle').textContent = 'Server';
      $('srvPanel').dataset.tab = ''; loadServer(state.current, false);
    } else {
      state.current = null; $('viewServer').hidden = true; $('viewDash').hidden = false; $('dbNavTitle').textContent = 'Bot Hosting'; loadDash();
    }
  }
  window.addEventListener('hashchange', route);
  $('dbBackBtn').addEventListener('click', function(){ if (state.current) location.hash = '#/'; else location.href = '/'; });
  $('srvTabs').addEventListener('click', function(e){
    var t = e.target.closest('.db-tab'); if (!t) return; location.hash = '#/server/' + state.current + '/' + t.dataset.tab;
  });

  var wasExpired = {};
  setInterval(function(){
    if (document.hidden) return;
    state.bots.forEach(function(b){
      var ev = expiryView(b); var chip = document.querySelector('[data-exp-for="' + b.id + '"]');
      if (ev && chip) { chip.className = 'db-exp db-exp-' + ev.level; chip.textContent = ev.text; }
      if (ev && ev.expired && !wasExpired[b.id] && b.expiry && b.expiry.state === 'active') { wasExpired[b.id] = true; if (!state.current) loadDash(); }
    });
    var s = state.server;
    if (state.current && s) {
      var ev2 = expiryView(s); var o = $('ovExpiry'); if (ev2 && o) { o.className = 'db-exp db-exp-' + ev2.level; o.textContent = ev2.text; }
      if (ev2 && ev2.expired && s.expiry && s.expiry.state === 'active' && !wasExpired[s.id]) { wasExpired[s.id] = true; loadServer(state.current, true); }
    }
  }, 1000);

  document.addEventListener('visibilitychange', function(){ if (!document.hidden) route(); else { clearTimeout(state.listTimer); stopTimers(); } });
  route();
})();
</script>
</body>
</html>`;
}
