import { siteHeadFor, ASSET_VERSION } from "../config/site.js";

export function renderBusinessVerification(cfg) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
${cfg.devToolsBlock || ""}
<script nonce="__CSP_NONCE__">document.documentElement.setAttribute("data-theme", localStorage.getItem("theme")||"dark");</script>
<meta name="viewport" content="width=device-width,initial-scale=1">
${siteHeadFor("businessVerification")}
<script nonce="__CSP_NONCE__">(function(){var m=document.getElementById("themeColorMeta");if(m)m.setAttribute("content",document.documentElement.getAttribute("data-theme")==="light"?"#F5F6FA":"#0A0A0F");})();</script>
<script nonce="__CSP_NONCE__" src="/interactive.js" defer></script>
<script nonce="__CSP_NONCE__" src="/site-ui.js?v=${ASSET_VERSION}" defer></script>
<script nonce="__CSP_NONCE__" src="/ios-motion.js?v=${ASSET_VERSION}" defer></script>
<script nonce="__CSP_NONCE__" src="https://js.paystack.co/v2/inline.js"></script>
<script nonce="__CSP_NONCE__" src="/pay-method.js?v=${ASSET_VERSION}"></script>
<title>Business Verification | ES TEAMS TV</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet">
<style>
${cfg.protectionCSS || ""}
:root{
  --accent:#00E0FF;--accent2:#7c5cff;--green:#12C48B;--amber:#F5A623;--red:#FF3B5C;
  --dark:#0A0A0F;--dark2:#0F0F16;--dark3:#13131C;--card:#15151F;
  --border:rgba(255,255,255,.07);--border-strong:rgba(255,255,255,.13);
  --text:#F3F3FA;--muted:rgba(255,255,255,.42);--nav-bg:rgba(10,10,15,.98);
  --font-display:'Space Grotesk',Inter,-apple-system,sans-serif;--font-body:'Inter',-apple-system,sans-serif;--font-mono:'JetBrains Mono',ui-monospace,monospace;
  --ease:cubic-bezier(.22,1,.36,1);
}
:root[data-theme="light"]{--dark:#F5F6FA;--dark2:#FFFFFF;--dark3:#ECEEF3;--card:#FFFFFF;--border:rgba(0,0,0,.08);--border-strong:rgba(0,0,0,.14);--text:#14141C;--muted:rgba(20,20,28,.6);--nav-bg:rgba(255,255,255,.92)}
*,*::before,*::after{margin:0;padding:0;box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{min-height:100%;max-width:100%;overflow-x:hidden}
body{background:var(--dark);color:var(--text);font-family:var(--font-body);overflow-x:hidden;position:relative;width:100%;}
.aurora{position:fixed;inset:0;overflow:hidden;z-index:0;pointer-events:none}
.blob{position:absolute;border-radius:50%;filter:blur(65px);mix-blend-mode:screen}
.blob-1{width:560px;height:560px;background:radial-gradient(circle,var(--accent),transparent 70%);opacity:.5;top:-160px;left:-140px}
.blob-2{width:500px;height:500px;background:radial-gradient(circle,var(--accent2),transparent 70%);opacity:.45;bottom:-180px;right:-120px}
.blob-3{width:420px;height:420px;background:radial-gradient(circle,#ff5cb8,transparent 70%);opacity:.32;top:38%;left:50%;transform:translate(-50%,-50%)}
:root[data-theme="light"] .blob{filter:blur(70px);mix-blend-mode:normal}
:root[data-theme="light"] .blob-1{background:radial-gradient(circle,rgba(0,224,255,.5),transparent 70%);opacity:1}
:root[data-theme="light"] .blob-2{background:radial-gradient(circle,rgba(124,92,255,.45),transparent 70%);opacity:1}
:root[data-theme="light"] .blob-3{background:radial-gradient(circle,rgba(255,92,184,.35),transparent 70%);opacity:1}
button{font-family:inherit;cursor:pointer}input,select{font-family:inherit}
.bv-nav{position:sticky;top:0;z-index:10;height:58px;display:flex;align-items:center;gap:14px;padding:0 18px;background:var(--nav-bg);border-bottom:1px solid var(--border);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px)}
.bv-back{display:flex;align-items:center;gap:6px;color:var(--muted);font-size:.85rem;font-weight:600;background:transparent;border:none}
.bv-back svg{width:18px;height:18px}
.bv-title{font-family:var(--font-display);font-weight:700;font-size:.95rem}
.bv-view-as-btn{margin-left:auto;background:transparent;border:none;color:var(--muted);width:36px;height:36px;border-radius:8px;display:flex;align-items:center;justify-content:center;transition:all .2s var(--ease)}
.bv-view-as-btn:hover{color:var(--accent);background:rgba(0,224,255,.1)}.bv-view-as-btn svg{width:19px;height:19px}
.viewas-badge{position:absolute;top:14px;left:14px;font-size:.62rem;font-weight:700;letter-spacing:.05em;color:var(--accent);background:rgba(0,224,255,.12);padding:3px 9px;border-radius:20px}
.bv-viewas-overlay{position:fixed;inset:0;display:none;align-items:center;justify-content:center;z-index:100;padding:24px}
.bv-viewas-overlay.show{display:flex}
body:has(.bv-viewas-overlay.show){overflow:hidden}
.bv-viewas-card{width:100%;max-width:340px;max-height:calc(100dvh - 48px);overflow-y:auto;overscroll-behavior:contain;background:linear-gradient(155deg,rgba(255,255,255,.14),rgba(255,255,255,.03) 40%,rgba(255,255,255,.05) 100%),rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.22);border-radius:18px;box-shadow:0 20px 60px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.3);padding:26px 22px;text-align:center}
:root[data-theme="light"] .bv-viewas-card{background:linear-gradient(155deg,rgba(255,255,255,.6),rgba(255,255,255,.2) 40%,rgba(255,255,255,.3) 100%);border:1px solid rgba(255,255,255,.65);box-shadow:0 20px 60px rgba(20,20,28,.16),inset 0 1px 0 rgba(255,255,255,.7)}
.bv-viewas-avatar{width:76px;height:76px;border-radius:50%;background:linear-gradient(135deg,var(--accent),var(--accent2));display:flex;align-items:center;justify-content:center;font-family:var(--font-display);font-weight:700;font-size:1.7rem;color:#04141a;margin:0 auto 12px;background-size:cover;background-position:center}
.bv-viewas-name{font-family:var(--font-display);font-weight:700;font-size:1.05rem}.bv-viewas-username{font-size:.82rem;color:var(--muted);margin-top:2px;margin-bottom:16px}
.bv-viewas-bio{font-size:.85rem;color:var(--text);margin:8px auto 10px;line-height:1.5;max-width:320px;white-space:pre-wrap;overflow-wrap:anywhere}
.bv-viewas-status{font-size:.76rem;color:var(--muted);margin:0 auto 14px;display:flex;align-items:center;justify-content:center;gap:6px}
.bv-viewas-status.active{color:var(--accent)}
.bv-viewas-status-dot{width:7px;height:7px;border-radius:50%;background:var(--accent)}
.bv-viewas-stats{display:flex;justify-content:center;gap:22px;margin-bottom:20px}
.bv-viewas-stat{display:flex;flex-direction:column;align-items:center;gap:2px}
.bv-viewas-stat-num{font-family:var(--font-display);font-weight:700;font-size:1rem}
.bv-viewas-stat-label{font-size:.66rem;color:var(--muted);text-transform:uppercase;letter-spacing:.02em}
.bv-viewas-follow{width:100%;padding:11px;border-radius:10px;border:none;font-weight:700;font-size:.85rem;background:linear-gradient(135deg,var(--accent),var(--accent2));color:#04141a;margin-bottom:8px;opacity:.6;cursor:default}
.bv-viewas-close{background:transparent;border:none;color:var(--muted);font-size:.8rem;text-decoration:underline}
.bv-wrap{position:relative;z-index:1;width:100%;max-width:560px;margin:0 auto;padding:18px 16px 60px;display:flex;flex-direction:column;gap:14px}
.bv-card{width:100%;background:linear-gradient(145deg,rgba(255,255,255,.09),transparent 30%,rgba(255,255,255,.025)),rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.2);border-radius:18px;padding:18px;-webkit-backdrop-filter:blur(6px) saturate(1.08);backdrop-filter:blur(6px) saturate(1.08);box-shadow:inset 0 1px 0 rgba(255,255,255,.16)}
:root[data-theme="light"] .bv-card{background:linear-gradient(145deg,rgba(255,255,255,.42),transparent 30%,rgba(255,255,255,.12)),rgba(255,255,255,.3);border-color:rgba(65,78,105,.2)}
.bv-h{font-family:var(--font-display);font-weight:700;font-size:1.05rem;margin-bottom:4px;display:flex;align-items:center;gap:8px}
.bv-sub{font-size:.8rem;color:var(--muted);line-height:1.5;margin-bottom:12px}
.bv-label{display:flex;align-items:center;gap:8px;font-size:.74rem;font-weight:700;letter-spacing:.4px;text-transform:uppercase;color:var(--muted);margin:14px 0 6px}
.bv-input{width:100%;height:46px;border-radius:12px;border:1px solid var(--border-strong);background:rgba(255,255,255,.06);color:var(--text);padding:0 14px;font-size:.92rem;outline:none}
.bv-input:focus{border-color:var(--accent)}.bv-input[readonly]{opacity:.75}
.bv-btn{width:100%;height:48px;border-radius:13px;border:none;background:var(--accent);color:#04141a;font-weight:800;font-size:.95rem;display:flex;align-items:center;justify-content:center;gap:8px;transition:transform .2s var(--ease),opacity .2s}
.bv-btn:active{transform:scale(.97)}.bv-btn[disabled]{background:rgba(2,13,27,.88);color:rgba(255,255,255,.4);border:1px solid rgba(255,255,255,.14);opacity:1;cursor:not-allowed;box-shadow:none}
.bv-btn.ghost{background:rgba(255,255,255,.08);color:var(--text);border:1px solid var(--border-strong)}
.bv-msg{min-height:18px;font-size:.78rem;margin-top:8px}.bv-msg.err{color:var(--red)}.bv-msg.ok{color:var(--green)}
.bv-note{display:flex;gap:10px;padding:12px;border-radius:12px;font-size:.8rem;line-height:1.5;background:rgba(245,166,35,.1);border:1px solid rgba(245,166,35,.35);margin-bottom:6px}
.bv-note a{color:var(--accent);font-weight:700;text-decoration:underline}
.bv-chip{display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:999px;font-size:.74rem;font-weight:700;background:rgba(18,196,139,.14);color:var(--green);border:1px solid rgba(18,196,139,.4)}
.bv-loc{margin-top:10px;font-family:var(--font-mono);font-size:.78rem;line-height:1.6;word-break:break-all}
.bv-loc a{color:var(--accent)}
.bv-face{display:flex;align-items:center;gap:14px;margin-top:12px}
.bv-face img{width:92px;height:92px;border-radius:14px;object-fit:cover;border:1px solid var(--border-strong)}
.bv-trash{width:40px;height:40px;border-radius:12px;border:1px solid rgba(255,59,92,.4);background:rgba(255,59,92,.12);color:var(--red);display:flex;align-items:center;justify-content:center}
.bv-trash svg{width:20px;height:20px}
.bv-pills{display:flex;gap:8px}
.bv-pill{flex:1;height:44px;border-radius:12px;border:1px solid var(--border-strong);background:rgba(255,255,255,.035);color:var(--text);font-weight:700;font-size:.82rem;display:flex;align-items:center;justify-content:center;gap:7px;transition:transform .2s var(--ease),border-color .2s var(--ease),background .2s var(--ease)}
.bv-pill svg{width:18px;height:18px;flex-shrink:0}.bv-pill.on{border-color:var(--accent);background:rgba(0,224,255,.14);color:var(--accent)}
.bv-pill:active{transform:scale(.97)}
.bv-info{position:relative;display:inline-flex}
.bv-info-btn{width:22px;height:22px;border-radius:50%;border:1px solid var(--border-strong);background:rgba(255,255,255,.08);color:var(--muted);font-weight:800;font-size:.72rem;display:flex;align-items:center;justify-content:center}
.bv-info-pop{position:absolute;top:30px;left:0;z-index:20;width:min(300px,78vw);padding:12px 14px;border-radius:14px;font-size:.78rem;line-height:1.5;text-transform:none;letter-spacing:0;font-weight:500;color:var(--text);background:rgba(20,20,30,.82);border:1px solid rgba(255,255,255,.16);-webkit-backdrop-filter:blur(18px) saturate(1.18);backdrop-filter:blur(18px) saturate(1.18);opacity:0;transform:translateY(-6px) scale(.97);pointer-events:none;transition:opacity .22s var(--ease),transform .22s var(--ease)}
.bv-info-pop.show{opacity:1;transform:none;pointer-events:auto}
.bv-ov{position:fixed;inset:0;z-index:50;display:flex;align-items:flex-end;justify-content:center;opacity:0;pointer-events:none;transition:opacity .25s}
.bv-ov.show{opacity:1;pointer-events:auto}
.bv-sheet{width:100%;max-width:520px;max-height:90vh;overflow-y:auto;border-radius:22px 22px 0 0;padding:20px 18px calc(22px + env(safe-area-inset-bottom));transform:translateY(40px);transition:transform .35s var(--ease);background:linear-gradient(145deg,rgba(255,255,255,.11),rgba(255,255,255,.018) 26%,rgba(255,255,255,.012) 78%,rgba(255,255,255,.035)),rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.25);-webkit-backdrop-filter:blur(6px) saturate(1.08);backdrop-filter:blur(6px) saturate(1.08)}
.bv-ov.show .bv-sheet{transform:none}
.bv-opt{width:100%;display:flex;align-items:center;gap:12px;text-align:left;padding:14px;border-radius:14px;border:1px solid var(--border-strong);background:rgba(255,255,255,.06);color:var(--text);margin-top:10px}
.bv-opt b{display:block;font-size:.95rem}.bv-opt span{font-size:.76rem;color:var(--muted)}
.bv-row{display:flex;justify-content:space-between;gap:10px;font-size:.82rem;padding:7px 0;border-bottom:1px solid var(--border)}
.bv-row:last-child{border:none}.bv-row b{font-family:var(--font-mono);font-size:.78rem;word-break:break-all;text-align:right}
.bv-spin{width:16px;height:16px;border-radius:50%;border:2px solid rgba(4,20,26,.3);border-top-color:#04141a;animation:bvspin .7s linear infinite}
@keyframes bvspin{to{transform:rotate(360deg)}}
.bv-done{text-align:center;padding:10px 4px}.bv-done h2{font-family:var(--font-display);margin:8px 0}
.bv-list{margin:8px 0 0 18px;font-size:.82rem;line-height:1.7;color:var(--muted)}
</style>
</head>
<body>
<div class="aurora"><div class="blob blob-1"></div><div class="blob blob-2"></div><div class="blob blob-3"></div></div>
<div class="bv-nav">
  <button class="bv-back" id="bvBack" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M15 18l-6-6 6-6"/></svg>Back</button>
  <div class="bv-title">Business Verification</div>
  <button type="button" class="bv-view-as-btn" id="bvViewAsBtn" aria-label="View as others see your profile" title="View as others see your profile"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.5"/></svg></button>
</div>

<div class="bv-wrap" id="bvWrap">
  <div class="bv-card" id="bvIntro">
    <div class="bv-h">Apply for Business Verification</div>
    <div class="bv-sub">Business Premium is <b>&#8358;10,900</b> per month (renews at &#8358;8,700) and lasts 31 days. An administrator reviews every application by hand.</div><div class="bv-note" style="margin-top:10px">⚠ Ensure your account has an active, valid email address linked.</div>
  </div>

  <div class="bv-card" id="bvBlocked" style="display:none"></div>

  <form class="bv-card" id="bvForm" autocomplete="off" novalidate>
    <div class="bv-h">Your application
      <span class="bv-info"><button type="button" class="bv-info-btn" id="bvInfoBtn" aria-label="About this application">i</button>
        <span class="bv-info-pop" id="bvInfoPop" role="tooltip">If the information provided does not match our verification requirements, your application will be declined and you will receive a refund within 2\u20133 working days.</span></span>
    </div>

    <div class="bv-label">Full name</div>
    <input class="bv-input" id="bvName" readonly placeholder="Loading...">

    <div class="bv-label">Business location</div>
    <button type="button" class="bv-btn ghost" id="bvLocBtn">Share my exact location</button>
    <div class="bv-loc" id="bvLoc"></div>

    <div class="bv-label">Face ID verification (required)</div>
    <div id="bvFaceBox"></div>

    <div class="bv-label">Business website</div>
    <input class="bv-input" id="bvSite" type="url" inputmode="url" maxlength="300" placeholder="https://yourbusiness.com">
    <div class="bv-msg" id="bvSiteMsg"></div>

    <div class="bv-label">Social media (choose one)</div>
    <div class="bv-pills" id="bvPills">
      <button type="button" class="bv-pill" data-p="whatsapp"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12.04 2.02a9.9 9.9 0 0 0-8.62 14.76L2.05 22l5.33-1.4a9.9 9.9 0 1 0 4.66-18.58Zm0 1.8a8.1 8.1 0 0 1 6.2 13.3 8.1 8.1 0 0 1-9.6 2.06l-.3-.18-3.06.8.82-3-.19-.31a8.1 8.1 0 0 1 6.13-12.67Zm-2.7 3.54c-.18-.4-.36-.41-.53-.42h-.45c-.16 0-.41.06-.63.3-.21.24-.82.8-.82 1.96s.84 2.27.96 2.43c.12.16 1.63 2.6 4 3.55 1.97.78 2.38.63 2.81.59.43-.04 1.38-.56 1.58-1.11.19-.55.19-1.02.14-1.12-.06-.1-.22-.16-.45-.28-.24-.12-1.38-.68-1.6-.76-.21-.08-.37-.12-.53.12-.15.24-.6.76-.74.92-.13.16-.27.18-.51.06-.23-.12-.98-.36-1.87-1.15-.69-.62-1.16-1.38-1.29-1.61-.14-.24-.02-.36.1-.48.11-.11.24-.28.35-.42.12-.14.16-.24.24-.4.08-.16.04-.36-.02-.42-.12-.12-.52-1.28-.74-1.76Z"/></svg>WhatsApp</button>
      <button type="button" class="bv-pill" data-p="telegram"><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="24" fill="#229ED9"/><path d="M35 14 12 23.5c-1.3.5-1.3 1.3-.2 1.6l5.9 1.8 2.3 7c.3.7.6 1 1.2 1 .5 0 .8-.2 1.1-.5l3.1-3 6.1 4.5c1.1.6 1.9.3 2.2-1l4-18.8c.4-1.6-.5-2.3-1.7-1.7Z" fill="#fff"/></svg>Telegram</button>
      <button type="button" class="bv-pill" data-p="youtube"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#FF0033" d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8Z"/><path fill="#fff" d="m9.6 15.7 6.2-3.7-6.2-3.7v7.4Z"/></svg>YouTube</button>
    </div>
    <input class="bv-input" id="bvSocial" type="url" inputmode="url" maxlength="300" placeholder="Select a platform first" style="margin-top:8px" disabled>

    <div class="bv-msg" id="bvMsg"></div>
    <button type="submit" class="bv-btn" id="bvCheckout" style="margin-top:12px" disabled>Proceed To Check Out</button>
  </form>

  <div class="bv-card bv-done" id="bvDone" style="display:none">
    <h2>Application submitted</h2>
    <div class="bv-sub">Our team is currently reviewing the details you provided. This process may take up to 1\u20133 days. You will be notified here and by email.</div>
    <button class="bv-btn" id="bvDoneBtn" type="button">View my status</button>
  </div>
</div>

<div class="bv-ov" id="bvOv"><div class="bv-sheet bv-card" id="bvSheet"></div></div>

<div class="page-overlay bv-viewas-overlay" id="bvViewAsOverlay">
  <div class="bv-viewas-card" style="position:relative">
    <div class="viewas-badge">VIEW AS</div>
    <div class="bv-viewas-avatar" id="bvVaAvatar">-</div>
    <div class="bv-viewas-name" id="bvVaName">-</div>
    <div class="bv-viewas-username" id="bvVaUsername">-</div>
    <div class="bv-viewas-bio" id="bvVaBio" style="display:none"></div>
    <div class="bv-viewas-status" id="bvVaStatus" style="display:none"></div>
    <div class="bv-viewas-stats">
      <div class="bv-viewas-stat"><div class="bv-viewas-stat-num" id="bvVaFollowers">0</div><div class="bv-viewas-stat-label">Followers</div></div>
      <div class="bv-viewas-stat"><div class="bv-viewas-stat-num" id="bvVaFollowing">0</div><div class="bv-viewas-stat-label">Following</div></div>
      <div class="bv-viewas-stat"><div class="bv-viewas-stat-num" id="bvVaLikes">0</div><div class="bv-viewas-stat-label">Likes</div></div>
    </div>
    <button type="button" class="bv-viewas-follow" disabled>Follow</button>
    <button type="button" class="bv-viewas-close" id="bvVaClose">Close</button>
  </div>
</div>

<script nonce="__CSP_NONCE__">
(function(){
  var S = { name: '', loc: null, samples: null, preview: '', platform: '', status: null, busy: false };
  var previewProfile = null;
  var previewStatsPromise = null;
  var $ = function(id){ return document.getElementById(id); };
  function esc(v){ return String(v == null ? '' : v).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function api(url, body, method){
    var opts = { method: method || (body ? 'POST' : 'GET'), headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin' };
    if (body) opts.body = JSON.stringify(body);
    return fetch(url, opts).then(function(r){ return r.json().catch(function(){ return {}; }).then(function(d){ if (!r.ok) { var e = new Error(d.error || 'Something went wrong.'); e.code = d.code; throw e; } return d; }); });
  }
  function msg(text, ok){ var el = $('bvMsg'); el.textContent = text || ''; el.className = 'bv-msg' + (text ? (ok ? ' ok' : ' err') : ''); }
  function updateCheckoutState(){
    var ready = !!(S.status && S.status.hasFaceId && S.loc && S.samples && S.preview && $('bvSite').value.trim() && S.platform && $('bvSocial').value.trim());
    $('bvCheckout').disabled = !ready || S.busy;
  }
  function back(){ if (history.length > 1) history.back(); else location.href = '/account'; }
  $('bvBack').addEventListener('click', back);
  function formatPreviewCount(n){
    n = Number(n) || 0;
    var units = [{ v: 1e9, s: 'B' }, { v: 1e6, s: 'm' }, { v: 1e3, s: 'k' }];
    for (var i = 0; i < units.length; i++) {
      if (n >= units[i].v) {
        var value = Math.floor((n / units[i].v) * 10) / 10;
        return (value % 1 === 0 ? value.toFixed(0) : value.toFixed(1)) + units[i].s;
      }
    }
    return String(n);
  }
  function setPreviewStats(stats){
    if (!stats) return;
    $('bvVaFollowers').textContent = formatPreviewCount(stats.followers);
    $('bvVaFollowing').textContent = formatPreviewCount(stats.following);
    $('bvVaLikes').textContent = formatPreviewCount(stats.likes);
  }
  function formatPreviewRelativeTime(ts){
    var mins = Math.floor((Date.now() - ts) / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return mins + (mins === 1 ? ' min ago' : ' mins ago');
    var hours = Math.floor(mins / 60);
    if (hours < 24) return hours + (hours === 1 ? ' hour ago' : ' hours ago');
    var days = Math.floor(hours / 24);
    if (days < 7) return days + (days === 1 ? ' day ago' : ' days ago');
    return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }
  $('bvViewAsBtn').addEventListener('click', function(){
    if (!previewProfile) return;
    var avatar = $('bvVaAvatar');
    if (previewProfile.photoURL) { avatar.style.backgroundImage = 'url(' + previewProfile.photoURL + ')'; avatar.textContent = ''; }
    else { avatar.style.backgroundImage = ''; avatar.textContent = (((previewProfile.firstName || '')[0] || '') + ((previewProfile.lastName || '')[0] || '')) || 'U'; }
    var businessBadge = '<svg viewBox="0 0 24 24" width="18" height="18" aria-label="Business verified badge" style="vertical-align:-2px;margin-left:5px"><defs><linearGradient id="bvPreviewPlatinum" x1="3" y1="2" x2="21" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#1F2937"/><stop offset=".18" stop-color="#CBD5E1"/><stop offset=".42" stop-color="#6B7280"/><stop offset=".58" stop-color="#E5E7EB"/><stop offset=".82" stop-color="#64748B"/><stop offset="1" stop-color="#111827"/></linearGradient></defs><path fill="url(#bvPreviewPlatinum)" d="M12 2l2.2 1.8 2.9-.6.9 2.8 2.8.9-.6 2.9L22 12l-1.8 2.2.6 2.9-2.8.9-.9 2.8-2.9-.6L12 22l-2.2-1.8-2.9.6-.9-2.8-2.8-.9.6-2.9L2 12l1.8-2.2-.6-2.9 2.8-.9.9-2.8 2.9.6z"/><path fill="none" stroke="#000" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M8.3 12.2l2.4 2.3 4.7-5.1"/></svg>';
    var crown = previewProfile.uid && !String(previewProfile.uid).startsWith('guest_') ? '<button type="button" class="ac-trigger" data-activity-crown="' + esc(previewProfile.uid) + '" data-activity-crown-owner-view="true" aria-label="Open activity crown rating" title="Activity crown rating"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18.5 1.8 7.7l5.3 3.3L12 3l4.9 8 5.3-3.3L21 18.5H3Zm1.1 2h15.8v1.7H4.1v-1.7Z"/></svg></button>' : '';
    $('bvVaName').innerHTML = esc([previewProfile.firstName, previewProfile.lastName].filter(Boolean).join(' ') || ('@' + (previewProfile.username || 'user'))) + businessBadge + crown;
    $('bvVaUsername').textContent = previewProfile.username ? '@' + previewProfile.username : '';

    var bio = $('bvVaBio');
    if (previewProfile.bio) { bio.textContent = previewProfile.bio; bio.style.display = 'block'; }
    else { bio.style.display = 'none'; }

    var status = $('bvVaStatus');
    var showActive = previewProfile.showActiveStatus !== false;
    var showLast = previewProfile.showLastSeen !== false;
    var lastActiveAt = Number(previewProfile.lastActiveAt);
    status.classList.remove('active');
    if (!showActive && !showLast) {
      status.style.display = 'none';
    } else if (lastActiveAt > 0) {
      var isActiveNow = showActive && Date.now() - lastActiveAt < 5 * 60 * 1000;
      if (isActiveNow) {
        status.innerHTML = '<span class="bv-viewas-status-dot"></span>Active now';
        status.classList.add('active');
      } else if (!showLast) {
        status.textContent = 'Last seen recently';
      } else {
        status.textContent = 'Last seen ' + formatPreviewRelativeTime(lastActiveAt);
      }
      status.style.display = 'flex';
    } else {
      status.style.display = 'none';
    }

    $('bvVaFollowers').textContent = formatPreviewCount(previewProfile.followers);
    $('bvVaFollowing').textContent = formatPreviewCount(previewProfile.following);
    $('bvVaLikes').textContent = formatPreviewCount(previewProfile.likes);
    $('bvViewAsOverlay').classList.add('show');
    if (!previewStatsPromise) previewStatsPromise = api('/api/follow/stats').catch(function(){ return null; });
    previewStatsPromise.then(setPreviewStats);
  });
  $('bvVaClose').addEventListener('click', function(){ $('bvViewAsOverlay').classList.remove('show'); });
  $('bvViewAsOverlay').addEventListener('click', function(e){ if (e.target.id === 'bvViewAsOverlay') $('bvViewAsOverlay').classList.remove('show'); });

  $('bvInfoBtn').addEventListener('click', function(e){ e.stopPropagation(); $('bvInfoPop').classList.toggle('show'); });
  document.addEventListener('click', function(){ $('bvInfoPop').classList.remove('show'); });

  function renderBlocked(){
    var st = S.status; var app = st.application; var box = $('bvBlocked');
    if (app && app.status === 'pending') { box.style.display = 'block'; $('bvForm').style.display = 'none'; box.innerHTML = '<div class="bv-h">Application under review</div><div class="bv-sub">Our team is currently reviewing the details you provided. This process may take up to 1\u20133 days.</div><a class="bv-btn" href="/account?business=1" style="text-decoration:none">View my status</a>'; return true; }
    if (app && app.status === 'approved' && st.subscription && st.subscription.active) { box.style.display = 'block'; $('bvForm').style.display = 'none'; box.innerHTML = '<div class="bv-h">You are Business Verified</div><div class="bv-sub">Manage your subscription from your account page.</div><a class="bv-btn" href="/account?business=1" style="text-decoration:none">Open status</a>'; return true; }
    return false;
  }

  function renderFace(){
    var box = $('bvFaceBox');
    if (!S.status.hasFaceId) {
      box.innerHTML = '<div class="bv-note"><div>Face ID enrollment is required before you can apply. Enroll once on your account, then come back to finish. <a href="/account?faceid=1">Enroll Face ID</a></div></div>';
      return;
    }
    if (S.preview) {
      box.innerHTML = '<span class="bv-chip">Face ID verified</span><div class="bv-face"><img alt="Your captured face" src="' + S.preview + '"><button type="button" class="bv-trash" id="bvFaceDel" aria-label="Delete and retake"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg></button></div>';
      $('bvFaceDel').addEventListener('click', function(){ S.preview = ''; S.samples = null; renderFace(); updateCheckoutState(); });
      return;
    }
    box.innerHTML = '<button type="button" class="bv-btn ghost" id="bvFaceBtn">Verify with Face ID</button>';
    $('bvFaceBtn').addEventListener('click', captureFace);
  }

  function toPng(dataUrl){
    return new Promise(function(resolve, reject){
      var img = new Image();
      img.onload = function(){
        var c = document.createElement('canvas');
        c.width = img.naturalWidth; c.height = img.naturalHeight;
        c.getContext('2d').drawImage(img, 0, 0);
        resolve(c.toDataURL('image/png'));
      };
      img.onerror = function(){ reject(new Error('Could not read the captured image.')); };
      img.src = dataUrl;
    });
  }

  function captureFace(){
    var btn = $('bvFaceBtn'); btn.disabled = true; btn.textContent = 'Opening camera...'; msg('');
    import('/face-scan.js').catch(function(){ return import('/face-scan.js?r=' + Date.now()); })
      .then(function(m){ return m.captureFaceDescriptor({
        requireLiveness: false,
        showCamera: false,
        voice: false,
        samples: 1,
        returnSamples: true,
        // Slow phones can spend over a minute finishing the descriptor while showing Hold still.
        // Keep the scanner alive instead of reporting a false stall during that in-progress capture.
        timeoutMs: 180000,
        verify: function(descriptor, captured, snapshot){
          var samples = (captured && captured.length) ? captured.map(function(v){ return { v: v }; }) : [{ v: descriptor }];
          if (!snapshot) return Promise.reject(new Error('Face ID did not return a captured image. Please try again.'));
          return toPng(snapshot).then(function(png){
            return api('/api/business/face-check', { faceSamples: samples, facePreview: png }).then(function(){
              S.samples = samples;
              S.preview = png;
              return { ok: true };
            });
          });
        }
      }); })
      .then(function(){
        if (!S.samples || !S.preview) throw new Error('Face ID did not return a captured image. Please try again.');
        renderFace(); updateCheckoutState();
      })
      .catch(function(err){ msg(err && err.message ? err.message : 'Face ID check failed.'); renderFace(); updateCheckoutState(); });
  }

  function requestLocation(){
    if (!navigator.geolocation) { msg('This device does not support location sharing.'); return; }
    var btn = $('bvLocBtn'); btn.disabled = true; btn.textContent = 'Getting your location...'; msg('');
    // Calling getCurrentPosition directly from this user action lets the browser show its native prompt.
    navigator.geolocation.getCurrentPosition(function(pos){
      S.loc = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy };
      btn.disabled = false; btn.textContent = 'Update my location';
      updateCheckoutState();
      $('bvLoc').innerHTML = 'Latitude ' + esc(S.loc.lat.toFixed(6)) + '<br>Longitude ' + esc(S.loc.lng.toFixed(6)) + '<br>Accuracy about ' + Math.round(S.loc.accuracy) + ' m<br><a target="_blank" rel="noopener" href="https://www.google.com/maps?q=' + S.loc.lat + ',' + S.loc.lng + '">Open in Maps</a>';
    }, function(err){
      btn.disabled = false; btn.textContent = 'Share my exact location';
      msg(err && err.code === 1 ? 'Location access was not granted. Tap Share my exact location to retry. If your browser remembers a blocked choice, allow Location for this site in its address-bar settings.' : 'We could not get your location. Tap Share my exact location to retry.');
      updateCheckoutState();
    }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
  }
  $('bvLocBtn').addEventListener('click', requestLocation);

  var siteTimer = 0;
  $('bvSite').addEventListener('input', updateCheckoutState);
  $('bvSite').addEventListener('change', function(){
    var v = $('bvSite').value.trim(); var el = $('bvSiteMsg');
    if (!v) { el.textContent = ''; return; }
    el.className = 'bv-msg'; el.textContent = 'Checking website...';
    api('/api/business/website-check', { website: v }).then(function(){ el.className = 'bv-msg ok'; el.textContent = 'Website is reachable.'; updateCheckoutState(); })
      .catch(function(err){ el.className = 'bv-msg err'; el.textContent = err.message; updateCheckoutState(); });
  });

  var placeholders = { whatsapp: 'https://wa.me/2348012345678', telegram: 'https://t.me/yourchannel', youtube: 'https://www.youtube.com/@yourchannel' };
  $('bvSocial').addEventListener('input', updateCheckoutState);
  $('bvPills').addEventListener('click', function(e){
    var b = e.target.closest('.bv-pill'); if (!b) return;
    S.platform = b.getAttribute('data-p');
    Array.prototype.forEach.call($('bvPills').children, function(x){ x.classList.toggle('on', x === b); });
    var inp = $('bvSocial'); inp.disabled = false; inp.placeholder = placeholders[S.platform]; inp.focus(); updateCheckoutState();
  });

  var ov = $('bvOv'), sheet = $('bvSheet');
  function openSheet(html){ sheet.innerHTML = html; ov.classList.add('show'); }
  function closeSheet(){ ov.classList.remove('show'); }
  ov.addEventListener('click', function(e){ if (e.target === ov) closeSheet(); });

  function done(){
    closeSheet(); $('bvForm').style.display = 'none'; $('bvIntro').style.display = 'none'; $('bvDone').style.display = 'block';
    try { sessionStorage.removeItem('bvCryptoPay'); } catch (e) {}
  }
  $('bvDoneBtn').addEventListener('click', function(){ location.href = '/account?business=1'; });

  $('bvForm').addEventListener('submit', function(e){
    e.preventDefault();
    if (S.busy) return;
    msg('');
    if (!S.status.hasFaceId) return msg('Enroll Face ID on your account first.');
    if (!S.loc) return msg('Share your business location to continue.');
    if (!S.samples || !S.preview) return msg('Complete the Face ID verification to continue.');
    var site = $('bvSite').value.trim(); if (!site) return msg('Enter your business website.');
    if (!S.platform) return msg('Choose one social media platform.');
    var link = $('bvSocial').value.trim(); if (!link) return msg('Enter your ' + S.platform + ' link.');
    S.busy = true; var btn = $('bvCheckout'); btn.disabled = true; btn.innerHTML = '<span class="bv-spin"></span>Checking your details...';
    api('/api/business/draft', { location: S.loc, website: site, socialPlatform: S.platform, socialLink: link, faceSamples: S.samples, facePreview: S.preview })
      .then(function(){ S.busy = false; btn.textContent = 'Proceed To Check Out'; updateCheckoutState(); openCheckout(); })
      .catch(function(err){ S.busy = false; btn.textContent = 'Proceed To Check Out'; updateCheckoutState(); msg(err.message); });
  });

  function openCheckout(){
    var p = S.status.prices;
    openSheet('<div class="bv-h">Checkout</div><div class="bv-sub">Choose how you want to pay for Business Premium.</div>' +
      '<button class="bv-opt" id="bvPayPaystack" type="button"><div><b>Pay with Paystack</b><span>&#8358;' + p.checkoutNgn.toLocaleString('en-NG') + ' &middot; card, bank or transfer</span></div></button>' +
      '<button class="bv-opt" id="bvPayCrypto" type="button"><div><b>Pay with Crypto</b><span>$' + Number(p.cryptoUsd).toFixed(2) + ' &middot; USDT, BTC and more</span></div></button>' +
      '<div class="bv-msg" id="bvPayMsg"></div><button class="bv-btn ghost" id="bvPayCancel" type="button" style="margin-top:8px">Cancel</button>');
    $('bvPayCancel').addEventListener('click', closeSheet);
    $('bvPayPaystack').addEventListener('click', payPaystack);
    $('bvPayCrypto').addEventListener('click', cryptoStart);
  }
  function payMsg(text, ok){ var el = $('bvPayMsg'); if (el) { el.textContent = text || ''; el.className = 'bv-msg' + (text ? (ok ? ' ok' : ' err') : ''); } }

  function payPaystack(){
    if (typeof PaystackPop === 'undefined') return payMsg('Payments are temporarily unavailable. Please try again later.');
    payMsg('Starting payment...', true);
    api('/api/business/pay/paystack', { method: 'paystack' }).then(function(data){
      payMsg('');
      window.esPay.open(data, {
        onSuccess: function(reference){ payMsg('Confirming your payment...', true); api('/api/business/pay/paystack/confirm', { reference: reference }).then(done).catch(function(err){ payMsg(err.message); }); },
        onError: function(err){ payMsg((err && err.message) || 'Could not open payment.'); }
      });
    }).catch(function(err){ payMsg(err.message); });
  }

  function cryptoStart(){
    payMsg('');
    api('/api/business/crypto/networks').then(function(d){
      var html = '<div class="bv-h">Pay with Crypto</div><div class="bv-sub">Pay exactly $' + Number(S.status.prices.cryptoUsd).toFixed(2) + ' (about &#8358;' + S.status.prices.cryptoNgnEquivalent.toLocaleString('en-NG') + ' at our rate). Pick a network.</div>';
      d.networks.forEach(function(n){ html += '<button class="bv-opt" type="button" data-n="' + esc(n.id) + '"><div><b>' + esc(n.label) + '</b><span>' + esc(n.asset) + ' on ' + esc(n.network) + '</span></div></button>'; });
      html += '<div class="bv-msg" id="bvPayMsg"></div><button class="bv-btn ghost" id="bvPayCancel" type="button" style="margin-top:8px">Cancel</button>';
      openSheet(html);
      $('bvPayCancel').addEventListener('click', closeSheet);
      Array.prototype.forEach.call(sheet.querySelectorAll('[data-n]'), function(b){ b.addEventListener('click', function(){ cryptoCreate(b.getAttribute('data-n')); }); });
    }).catch(function(err){ payMsg(err.message); });
  }
  function cryptoCreate(id){
    payMsg('Preparing your payment...', true);
    api('/api/business/crypto', { networkId: id }).then(function(d){ try { sessionStorage.setItem('bvCryptoPay', d.payment.id); } catch (e) {} cryptoView(d.payment); }).catch(function(err){ payMsg(err.message); });
  }
  function cryptoView(p){
    var html = '<div class="bv-h">Send ' + esc(p.asset) + ' on ' + esc(p.network) + '</div><div class="bv-sub">Send exactly this amount to the address below, then paste your transaction hash.</div>' +
      '<div class="bv-row"><span>Amount</span><b id="bvAmt">' + esc(p.cryptoAmount) + ' ' + esc(p.asset) + '</b></div>' +
      '<div class="bv-row"><span>Address</span><b id="bvAddr">' + esc(p.address) + '</b></div>' +
      '<div class="bv-row"><span>Status</span><b>' + esc(p.status) + '</b></div>' +
      '<button class="bv-btn ghost" id="bvCopyAddr" type="button" style="margin-top:10px">Copy address</button>' +
      '<div class="bv-label">Transaction hash</div><input class="bv-input" id="bvHash" maxlength="180" placeholder="Paste your transaction hash" value="' + esc(p.txHash || '') + '">' +
      '<div class="bv-msg" id="bvPayMsg">' + esc(p.message || '') + '</div>' +
      '<button class="bv-btn" id="bvVerify" type="button" style="margin-top:10px">Verify payment</button>' +
      '<button class="bv-btn ghost" id="bvPayCancel" type="button" style="margin-top:8px">Close</button>';
    openSheet(html);
    $('bvPayCancel').addEventListener('click', closeSheet);
    $('bvCopyAddr').addEventListener('click', function(){ if (navigator.clipboard) navigator.clipboard.writeText(p.address).then(function(){ payMsg('Address copied.', true); }); });
    $('bvVerify').addEventListener('click', function(){
      var hash = $('bvHash').value.trim(); var btn = $('bvVerify');
      if (!hash && !p.txHash) return payMsg('Paste your transaction hash first.');
      btn.disabled = true; btn.innerHTML = '<span class="bv-spin"></span>Verifying...';
      var step = (!p.txHash || (hash && hash !== p.txHash)) ? api('/api/business/crypto/' + encodeURIComponent(p.id) + '/hash', { txHash: hash }) : Promise.resolve({ payment: p });
      step.then(function(r){ p = r.payment; return api('/api/business/crypto/' + encodeURIComponent(p.id) + '/verify', {}); })
        .then(function(r){ btn.disabled = false; btn.textContent = 'Verify payment'; if (r.payment.status === 'successful' && r.payment.applicationSubmitted) return done(); if (r.missingDraft) return payMsg('Payment received but your application data expired. Contact customer care for a refund.'); p = r.payment; payMsg(p.message || 'Not confirmed yet. Try again in a few minutes.'); })
        .catch(function(err){ btn.disabled = false; btn.textContent = 'Verify payment'; payMsg(err.message); });
    });
  }

  Promise.all([api('/api/profile'), api('/api/business/status')]).then(function(r){
    var p = r[0]; previewProfile = p; S.status = r[1];
    S.name = [p.firstName, p.lastName].filter(Boolean).join(' ');
    $('bvName').value = S.name;
    if (renderBlocked()) return;
    renderFace();
    updateCheckoutState();
    var q = new URLSearchParams(location.search);
    if (q.get('renew')) { location.replace('/account?business=1&renew=1'); }
  }).catch(function(err){ msg(err.message || 'Could not load this page.'); });
})();
</script>
</body>
</html>`;
}
