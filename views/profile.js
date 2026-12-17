const BUILD = Date.now().toString(36);
import { siteHeadFor } from "../config/site.js";

export function renderProfile(cfg) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
${cfg.devToolsBlock || ""}
<script nonce="__CSP_NONCE__">document.documentElement.setAttribute("data-theme", localStorage.getItem("theme")||"dark");</script>
<meta name="viewport" content="width=device-width,initial-scale=1">
${siteHeadFor("profile")}
<script nonce="__CSP_NONCE__">(function(){var m=document.getElementById("themeColorMeta");if(m)m.setAttribute("content",document.documentElement.getAttribute("data-theme")==="light"?"#F5F6FA":"#0A0A0F");})();</script>
<script nonce="__CSP_NONCE__" src="/interactive.js" defer></script>
<script nonce="__CSP_NONCE__" src="/guest-gate.js" defer></script>
<script nonce="__CSP_NONCE__" src="/status-ui.js?v=${BUILD}" defer></script>
<script type="module" src="/activity-crown.js"></script>
<script type="module" src="/rating-badges.js"></script>
<title>ES TEAMS TV</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet">
<style>
${cfg.protectionCSS || ""}
:root{
  --red:#FF3B5C;--accent:#00E0FF;--accent2:#7c5cff;
  --dark:#0A0A0F;--dark3:#13131C;--card:#15151F;--card2:#1B1B27;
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
html,body{height:100%}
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

.pf-nav{
  position:sticky;top:0;z-index:10;height:58px;display:flex;align-items:center;gap:14px;padding:0 18px;
  background:var(--nav-bg);border-bottom:1px solid var(--border);backdrop-filter:blur(20px);
}
.pf-back{display:flex;align-items:center;gap:6px;color:var(--muted);text-decoration:none;font-size:.85rem;font-weight:600;background:transparent;border:none;cursor:pointer;font-family:inherit;padding:0}
.pf-back:hover{color:var(--accent)}
.pf-back svg{width:18px;height:18px}
.pf-nav-title{font-family:var(--font-display);font-weight:700;font-size:.95rem}
.pf-view-as-btn{
  margin-left:auto;background:transparent;border:none;color:var(--muted);width:36px;height:36px;
  border-radius:8px;display:flex;align-items:center;justify-content:center;transition:all .2s var(--ease);
}
.pf-view-as-btn:hover{color:var(--accent);background:rgba(0,224,255,.1)}
.pf-view-as-btn svg{width:19px;height:19px}
.viewas-badge{
  position:absolute;top:14px;left:14px;font-size:.62rem;font-weight:700;letter-spacing:.05em;
  color:var(--accent);background:rgba(0,224,255,.12);padding:3px 9px;border-radius:20px;
}

.pf-wrap{max-width:520px;margin:0 auto;padding:28px 18px 60px;position:relative;z-index:1}
.pf-hero{display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px;margin-bottom:22px}

.pf-avatar-wrap{position:relative;width:88px;height:88px}
.pf-avatar-wrap.editable{cursor:pointer}
.pf-avatar-wrap::after{
  content:'';position:absolute;inset:-4px;border-radius:50%;border:3px solid transparent;
  border-top-color:var(--accent);opacity:0;animation:pfSpin .8s linear infinite;pointer-events:none;
}
.pf-avatar-wrap.uploading::after{opacity:1}
.pf-avatar-wrap.uploading .pf-avatar{opacity:.5}
@keyframes pfSpin{to{transform:rotate(360deg)}}
.pf-avatar{
  width:88px;height:88px;border-radius:50%;background:linear-gradient(135deg,var(--accent),var(--accent2));
  display:flex;align-items:center;justify-content:center;font-family:var(--font-display);font-weight:700;
  font-size:1.9rem;color:#04141a;background-size:cover;background-position:center;transition:opacity .2s var(--ease);
}
.pf-avatar.stats-tappable{cursor:pointer}
.pf-avatar-stats-hitarea{position:absolute;inset:0;z-index:1;border:0;border-radius:50%;padding:0;background:transparent;cursor:pointer}
.pf-avatar-check{
  position:absolute;inset:0;border-radius:50%;background:rgba(10,10,15,.6);
  display:flex;align-items:center;justify-content:center;opacity:0;transform:scale(.7);
  transition:opacity .25s var(--ease),transform .25s var(--ease);pointer-events:none;
}
.pf-avatar-wrap.uploaded .pf-avatar-check{opacity:1;transform:scale(1)}
.pf-avatar-check svg{width:34px;height:34px;color:#3DDC84}
.pf-avatar-edit-badge{
  position:absolute;bottom:-1px;right:-1px;width:26px;height:26px;border-radius:50%;
  z-index:6;background:var(--accent);display:flex;align-items:center;justify-content:center;
  border:2px solid var(--dark);color:#04141a;
}
.pf-avatar-edit-badge svg{width:13px;height:13px}
.pf-avatar-wrap:has(.esbr-frame){margin:18px 22px}
.pf-avatar-wrap:has(.esbr-frame) .pf-avatar-edit-badge{right:-20px;bottom:-8px}

.pf-loader{
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;
  min-height:70vh;position:relative;z-index:1;
}
.pf-loader-ring{
  position:relative;width:28px;height:28px;border-radius:50%;flex-shrink:0;margin:20px 0;
  background:url(/favicon.svg) center/cover no-repeat;
  box-shadow:0 0 14px var(--accent);
}
.pf-loader-ring::before,.pf-loader-ring::after{
  content:"";position:absolute;border-radius:50%;box-sizing:border-box;
  border:2.5px solid transparent;
}
.pf-loader-ring::before{
  inset:-20px;border-top-color:var(--accent);border-right-color:var(--accent);
  animation:pfSpin 1.1s linear infinite;
}
.pf-loader-ring::after{
  inset:-9px;border-width:2px;border-bottom-color:var(--accent);border-left-color:var(--accent);opacity:.75;
  animation:ssRevPf .85s linear infinite;
}
@keyframes ssRevPf{to{transform:rotate(-360deg)}}
.pf-loader-text{color:var(--muted);font-size:.82rem}
@keyframes pfSpin{to{transform:rotate(360deg)}}

.pf-name{font-family:var(--font-display);font-weight:700;font-size:1.2rem}
.pf-username-row{display:flex;align-items:center;justify-content:center;gap:2px}
.pf-username{font-size:.85rem;color:var(--muted)}
.pf-alt-toggle{width:20px;height:20px;border:none;background:transparent;color:var(--muted);display:none;align-items:center;justify-content:center;padding:0;flex-shrink:0}
.pf-alt-toggle svg{width:14px;height:14px;transition:transform .25s var(--ease)}
.pf-alt-toggle.open svg{transform:rotate(180deg)}
.pf-alt-list{display:none;flex-wrap:wrap;gap:6px;justify-content:center;margin:8px auto 0;max-width:280px}
.pf-alt-list.open{display:flex}
.pf-alt-pill{background:var(--dark3);border:1px solid var(--border-strong);color:var(--muted);font-size:.78rem;font-weight:600;padding:5px 12px;border-radius:20px}
.pf-bio{font-size:.85rem;color:var(--text);margin-top:8px;line-height:1.5;max-width:320px;white-space:pre-wrap}
.pf-bio-textarea{
  width:100%;max-width:320px;resize:vertical;background:var(--dark3);border:1px solid var(--border-strong);
  border-radius:10px;padding:9px 10px;color:var(--text);font-family:inherit;font-size:.85rem;min-height:70px;
}
.pf-bio-row{display:flex;align-items:center;justify-content:space-between;max-width:320px;margin-top:6px;gap:10px}
.pf-bio-count{font-size:.68rem;color:var(--muted)}
.pf-bio-save{
  background:var(--accent);color:#00161c;font-weight:700;font-size:.76rem;
  padding:7px 14px;border-radius:8px;border:none;flex-shrink:0;
}
.pf-bio-save:disabled{opacity:.4;cursor:not-allowed}
.pf-status{font-size:.76rem;color:var(--muted);margin-top:6px;display:flex;align-items:center;gap:6px}
.pf-status.active{color:var(--accent)}
.pf-status-dot{width:7px;height:7px;border-radius:50%;background:var(--accent)}

.tfa-card{
  background:linear-gradient(155deg,rgba(255,255,255,.1),rgba(255,255,255,.02) 40%,rgba(255,255,255,.04) 100%),rgba(255,255,255,.045);
  border:1px solid rgba(255,255,255,.16);border-radius:16px;margin-bottom:18px;overflow:hidden;
  box-shadow:0 16px 40px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.12);
}
:root[data-theme="light"] .tfa-card{
  background:linear-gradient(155deg,rgba(255,255,255,.5),rgba(255,255,255,.16) 40%,rgba(255,255,255,.24) 100%);
  border:1px solid rgba(255,255,255,.55);
  box-shadow:0 16px 40px rgba(20,20,28,.1),inset 0 1px 0 rgba(255,255,255,.6);
}
.tfa-header{
  display:flex;align-items:center;gap:10px;padding:16px 18px;cursor:pointer;user-select:none;
}
.tfa-header svg.tfa-icon{width:18px;height:18px;color:var(--accent);flex-shrink:0}
.tfa-header-title{font-family:var(--font-display);font-weight:700;font-size:.9rem;flex:1}
.tfa-chevron{width:16px;height:16px;color:var(--muted);transition:transform .25s var(--ease);flex-shrink:0}
.tfa-card.open .tfa-chevron{transform:rotate(180deg)}
.tfa-body{max-height:0;overflow:hidden;transition:max-height .3s var(--ease)}
.tfa-card.open .tfa-body{max-height:500px}
.tfa-body-inner{padding:0 18px 18px}

.pf-locked-card{
  background:linear-gradient(155deg,rgba(255,255,255,.1),rgba(255,255,255,.02) 40%,rgba(255,255,255,.04) 100%),rgba(255,255,255,.045);
  border:1px solid rgba(255,255,255,.16);border-radius:16px;padding:28px 20px;
  box-shadow:0 16px 40px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.12);
  text-align:center;color:var(--muted);font-size:.85rem;margin-top:14px;
}
:root[data-theme="light"] .pf-locked-card{
  background:linear-gradient(155deg,rgba(255,255,255,.5),rgba(255,255,255,.16) 40%,rgba(255,255,255,.24) 100%);
  border:1px solid rgba(255,255,255,.55);
  box-shadow:0 16px 40px rgba(20,20,28,.1),inset 0 1px 0 rgba(255,255,255,.6);
}
.pf-locked-card svg{width:26px;height:26px;color:var(--muted);margin-bottom:10px}
.pf-locked-card b{color:var(--text)}

.pf-stats{
  display:flex;
  background:linear-gradient(155deg,rgba(255,255,255,.1),rgba(255,255,255,.02) 40%,rgba(255,255,255,.04) 100%),rgba(255,255,255,.045);
  border:1px solid rgba(255,255,255,.16);border-radius:16px;
  box-shadow:0 16px 40px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.12);
  margin-bottom:18px;overflow:hidden;
}
:root[data-theme="light"] .pf-stats{
  background:linear-gradient(155deg,rgba(255,255,255,.5),rgba(255,255,255,.16) 40%,rgba(255,255,255,.24) 100%);
  border:1px solid rgba(255,255,255,.55);
  box-shadow:0 16px 40px rgba(20,20,28,.1),inset 0 1px 0 rgba(255,255,255,.6);
}
.pf-stat{
  flex:1;display:flex;flex-direction:column;align-items:center;gap:2px;padding:16px 8px;
  background:transparent;border:none;color:inherit;font-family:inherit;
}
.pf-stat.tappable{cursor:pointer;transition:background .2s var(--ease)}
.pf-stat.tappable:hover{background:rgba(0,224,255,.06)}
.pf-stat + .pf-stat{border-left:1px solid var(--border)}
.pf-stat-num{font-family:var(--font-display);font-weight:700;font-size:1.15rem}
.pf-stat-label{font-size:.7rem;color:var(--muted);font-weight:600;letter-spacing:.02em;text-transform:uppercase}

.acc-card{
  background:linear-gradient(155deg,rgba(255,255,255,.1),rgba(255,255,255,.02) 40%,rgba(255,255,255,.04) 100%),rgba(255,255,255,.045);
  border:1px solid rgba(255,255,255,.16);border-radius:16px;padding:22px 20px;margin-bottom:18px;
  box-shadow:0 16px 40px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.12);
}
:root[data-theme="light"] .acc-card{
  background:linear-gradient(155deg,rgba(255,255,255,.5),rgba(255,255,255,.16) 40%,rgba(255,255,255,.24) 100%);
  border:1px solid rgba(255,255,255,.55);
  box-shadow:0 16px 40px rgba(20,20,28,.1),inset 0 1px 0 rgba(255,255,255,.6);
}
.acc-card-title{font-family:var(--font-display);font-weight:700;font-size:.95rem;margin-bottom:16px;display:flex;align-items:center;gap:8px}
.acc-card-title svg{width:17px;height:17px;color:var(--accent)}
.acc-card-title .pf-lock{margin-left:auto;width:14px;height:14px;color:var(--muted)}
.field{display:flex;flex-direction:column;gap:6px}
.field label{font-size:.72rem;font-weight:600;color:var(--muted);letter-spacing:.02em}
.field-row{display:flex;gap:10px}
.field + .field{margin-top:14px}
.field-row .field{flex:1;margin-top:0}
.field input{
  width:100%;background:var(--dark3);border:1px solid var(--border-strong);border-radius:10px;
  padding:11px 13px;color:var(--text);font-size:.9rem;
}
.pf-info-card input{background:rgba(0,0,0,.28);color:var(--muted);cursor:not-allowed}
:root[data-theme="light"] .pf-info-card input{background:rgba(0,0,0,.06)}
.acc-inline-link{
  display:inline-block;background:transparent;border:none;color:var(--muted);font-size:.72rem;font-weight:600;
  text-decoration:underline;margin-top:6px;cursor:pointer;padding:0;
}
.acc-inline-link:hover{color:var(--accent)}

.pf-card{
  background:linear-gradient(155deg,rgba(255,255,255,.1),rgba(255,255,255,.02) 40%,rgba(255,255,255,.04) 100%),rgba(255,255,255,.045);
  border:1px solid rgba(255,255,255,.16);border-radius:16px;padding:26px 20px;
  box-shadow:0 16px 40px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.12);
  text-align:center;color:var(--muted);font-size:.85rem;line-height:1.6;
}
:root[data-theme="light"] .pf-card{
  background:linear-gradient(155deg,rgba(255,255,255,.5),rgba(255,255,255,.16) 40%,rgba(255,255,255,.24) 100%);
  border:1px solid rgba(255,255,255,.55);
  box-shadow:0 16px 40px rgba(20,20,28,.1),inset 0 1px 0 rgba(255,255,255,.6);
}
.pf-card svg{width:30px;height:30px;color:var(--accent);margin-bottom:10px}

.pf-verified{display:inline-flex;vertical-align:middle;margin-left:5px;position:relative;top:-1px}
.pf-edit-hint{font-size:.82rem;color:var(--muted);text-align:center;margin:-6px 0 18px}
.pf-edit-link{color:var(--accent);font-weight:700;text-decoration:underline;cursor:pointer}
.pf-verify-btn{
  display:flex;align-items:center;justify-content:center;gap:7px;width:100%;padding:11px 14px;margin-bottom:18px;
  border:1px solid rgba(0,224,255,.42);border-radius:12px;background:rgba(0,224,255,.08);color:var(--accent);
  font-weight:700;font-size:.84rem;transition:background .2s var(--ease),border-color .2s var(--ease),transform .2s var(--ease)
}
.pf-verify-btn:hover{background:rgba(0,224,255,.14);border-color:var(--accent);transform:translateY(-1px)}
.pf-verify-btn:active{transform:translateY(0)}
.pf-verify-btn svg{width:18px;height:18px;flex-shrink:0}
:root[data-theme="light"] .pf-verify-btn{background:rgba(0,145,170,.08);border-color:rgba(0,145,170,.35);color:#007b91}
.pf-follow-btn{
  display:flex;align-items:center;justify-content:center;gap:6px;width:100%;padding:12px;
  border-radius:12px;border:none;font-weight:700;font-size:.88rem;margin-bottom:18px;
  background:linear-gradient(135deg,var(--accent),var(--accent2));color:#04141a;
}
.pf-follow-btn.following{background:transparent;border:1px solid var(--border-strong);color:var(--text)}
.pf-follow-btn:disabled{opacity:.6}
.pf-follow-btn svg{width:18px;height:18px;flex-shrink:0}
.pf-follow-btn.friends{border-color:rgba(0,224,255,.45);color:var(--accent)}
#pfActionSlot.pf-has-chat{display:flex;gap:10px;align-items:flex-start}
#pfActionSlot.pf-has-chat .pf-follow-btn{flex:1;width:auto;min-width:0}
.pf-chat-btn{flex:none;width:46px;height:44px;margin-bottom:18px;border-radius:12px;display:flex;align-items:center;justify-content:center;color:var(--accent);cursor:pointer;
  background:linear-gradient(155deg,rgba(255,255,255,.14),rgba(255,255,255,.03) 40%,rgba(255,255,255,.05) 100%),rgba(255,255,255,.06);
  border:1px solid rgba(0,224,255,.45);box-shadow:inset 0 1px 0 rgba(255,255,255,.25);-webkit-backdrop-filter:blur(18px) saturate(1.18);backdrop-filter:blur(18px) saturate(1.18);transition:transform .2s var(--ease)}
.pf-chat-btn:active{transform:scale(.92)}
.pf-chat-btn svg{width:20px;height:20px}
.pf-chat-btn[hidden]{display:none}

.page-overlay{
  position:fixed;inset:0;background:rgba(10,10,15,.75);backdrop-filter:blur(8px);
  display:none;align-items:center;justify-content:center;z-index:100;padding:24px;
}
.page-overlay.show{display:flex}
body:has(.page-overlay.show){overflow:hidden}
#postOptionsOverlay, #postVisibilityOverlay, #postDeleteOverlay, #postSettingsOverlay{ z-index:150; }
#commentsOverlay{ z-index:120; }
.flist-card{
  width:100%;max-width:400px;max-height:78vh;
  background:linear-gradient(155deg,rgba(255,255,255,.14),rgba(255,255,255,.03) 40%,rgba(255,255,255,.05) 100%),rgba(255,255,255,.06);
  border:1px solid rgba(255,255,255,.22);
  border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.3);display:flex;flex-direction:column;overflow:hidden;
}
:root[data-theme="light"] .flist-card{
  background:linear-gradient(155deg,rgba(255,255,255,.6),rgba(255,255,255,.2) 40%,rgba(255,255,255,.3) 100%);
  border:1px solid rgba(255,255,255,.65);
  box-shadow:0 20px 60px rgba(20,20,28,.16),inset 0 1px 0 rgba(255,255,255,.7);
}
.flist-header{display:flex;align-items:center;justify-content:space-between;padding:18px 18px 0}
.flist-title{font-family:var(--font-display);font-weight:700;font-size:1.02rem}
.flist-titlewrap{display:flex;align-items:center;gap:12px;min-width:0}
.flist-followall{position:relative;display:inline-flex;align-items:center;gap:7px;padding:6px 12px;border-radius:999px;border:1px solid var(--accent);background:rgba(0,224,255,.12);color:var(--accent);font-family:inherit;font-size:.74rem;font-weight:700;cursor:pointer;white-space:nowrap;box-shadow:0 0 14px rgba(0,224,255,.18);text-shadow:0 0 10px rgba(0,224,255,.45);transition:background .2s}
.flist-followall[hidden]{display:none}
.flist-followall:hover{background:rgba(0,224,255,.2)}
.flist-followall .fa-ring{display:none;width:13px;height:13px;border-radius:50%;border:2px solid rgba(0,224,255,.3);border-top-color:var(--accent);animation:faSpin .6s linear infinite;box-sizing:border-box}
.flist-followall.busy{pointer-events:none}
.flist-followall.busy .fa-ring{display:inline-block}
@keyframes faSpin{to{transform:rotate(360deg)}}
.flist-close{
  background:transparent;border:none;color:var(--muted);width:32px;height:32px;border-radius:8px;
  display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:all .2s var(--ease);
}
.flist-close:hover{color:var(--accent);background:rgba(0,224,255,.1)}
.flist-close svg{width:18px;height:18px}
.flist-search-wrap{padding:14px 18px}
.flist-search{
  width:100%;background:var(--dark3);border:1px solid var(--border-strong);border-radius:10px;
  padding:10px 12px;color:var(--text);font-size:.86rem;
}
.flist-search:focus{border-color:var(--accent)}
.flist-list{overflow-y:auto;padding:0 10px 14px;flex:1}
.flist-row{display:flex;align-items:center;gap:10px;padding:9px 8px;border-radius:10px;cursor:pointer}
.flist-avatar{
  width:40px;height:40px;border-radius:50%;background:linear-gradient(135deg,var(--accent),var(--accent2));
  display:flex;align-items:center;justify-content:center;font-family:var(--font-display);font-weight:700;
  font-size:.9rem;color:#04141a;flex-shrink:0;background-size:cover;background-position:center;
}
.flist-info{flex:1;min-width:0}
.flist-name{font-size:.85rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.flist-username{font-size:.74rem;color:var(--muted)}
.flist-empty{padding:30px 10px;text-align:center;color:var(--muted);font-size:.84rem}

.mpv-card{
  width:100%;max-width:340px;
  background:linear-gradient(155deg,rgba(255,255,255,.14),rgba(255,255,255,.03) 40%,rgba(255,255,255,.05) 100%),rgba(255,255,255,.06);
  border:1px solid rgba(255,255,255,.22);
  border-radius:18px;box-shadow:0 20px 60px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.3);padding:26px 22px;text-align:center;
}
:root[data-theme="light"] .mpv-card{
  background:linear-gradient(155deg,rgba(255,255,255,.6),rgba(255,255,255,.2) 40%,rgba(255,255,255,.3) 100%);
  border:1px solid rgba(255,255,255,.65);
  box-shadow:0 20px 60px rgba(20,20,28,.16),inset 0 1px 0 rgba(255,255,255,.7);
}
.mpv-avatar{
  width:76px;height:76px;border-radius:50%;background:linear-gradient(135deg,var(--accent),var(--accent2));
  position:relative;display:flex;align-items:center;justify-content:center;font-family:var(--font-display);font-weight:700;
  font-size:1.7rem;color:#04141a;margin:0 auto 12px;background-size:cover;background-position:center;
}
.mpv-avatar-stats-hitarea{position:absolute;inset:0;z-index:1;border:0;border-radius:50%;padding:0;background:transparent;cursor:pointer}
.mpv-name{font-family:var(--font-display);font-weight:700;font-size:1.05rem}
.mpv-username{font-size:.82rem;color:var(--muted);margin-top:2px;margin-bottom:16px}
.mpv-stats{display:flex;justify-content:center;gap:22px;margin-bottom:20px}
.mpv-stat{display:flex;flex-direction:column;align-items:center;gap:2px}
.mpv-stat-num{font-family:var(--font-display);font-weight:700;font-size:1rem}
.mpv-stat-label{font-size:.66rem;color:var(--muted);text-transform:uppercase;letter-spacing:.02em}
.mpv-view-btn{
  width:100%;padding:11px;border-radius:10px;border:none;font-weight:700;font-size:.85rem;
  background:linear-gradient(135deg,var(--accent),var(--accent2));color:#04141a;margin-bottom:8px;
}
.mpv-close-text{background:transparent;border:none;color:var(--muted);font-size:.8rem;text-decoration:underline}

.pf-toast{
  position:fixed;left:50%;bottom:28px;transform:translate(-50%,12px);opacity:0;z-index:400;
  background:var(--card2);border:1px solid var(--border-strong);border-radius:12px;padding:11px 16px;
  font-size:.82rem;color:var(--text);box-shadow:0 12px 32px rgba(0,0,0,.5);transition:all .3s var(--ease);
  max-width:88vw;text-align:center;
}
.pf-toast.show{transform:translate(-50%,0);opacity:1}

@keyframes flashHighlight{
  0%,100%{background:transparent;box-shadow:none}
  50%{background:rgba(0,224,255,.14);box-shadow:0 0 0 1px rgba(0,224,255,.4)}
}
.flash-highlight{border-radius:14px;animation:flashHighlight .55s ease-in-out 3}

.pf-composer{margin-bottom:16px}
.pf-composer-row{display:flex;align-items:center;gap:8px}
.tag-highlight-wrap{position:relative;flex:1;min-width:0}
.tag-highlight-backdrop{
  position:absolute;top:0;left:0;right:0;bottom:0;pointer-events:none;overflow:hidden;
  box-sizing:border-box;word-wrap:break-word;
}
.tag-highlight-backdrop mark{background:transparent;color:var(--accent)}
.tag-highlight-backdrop .md-bold{color:var(--text)}
.tag-highlight-backdrop .md-italic{color:var(--text);opacity:.92}
.pf-composer-input{
  flex:1;background:var(--dark3);border:1px solid var(--border-strong);border-radius:22px;
  padding:11px 16px;color:var(--text);font-size:.88rem;
}
.pf-composer-input-wrap{position:relative;flex:1;min-width:0}
.pf-composer-input-wrap .pf-composer-input{padding-right:34px}
.pf-composer-expand-btn{
  position:absolute;right:6px;top:50%;transform:translateY(-50%);z-index:3;
  width:22px;height:22px;border-radius:50%;background:transparent;border:none;
  color:var(--muted);display:flex;align-items:center;justify-content:center;opacity:.65;transition:all .2s var(--ease);
}
.pf-composer-expand-btn:hover{opacity:1;color:var(--accent)}
.pf-composer-expand-btn svg{width:13px;height:13px}
.pf-composer-icon-btn{
  flex-shrink:0;width:38px;height:38px;border-radius:50%;background:var(--dark3);border:1px solid var(--border-strong);
  color:var(--muted);display:flex;align-items:center;justify-content:center;transition:all .2s var(--ease);
}
.pf-composer-icon-btn:hover{color:var(--accent);border-color:var(--accent)}
.pf-composer-icon-btn svg{width:17px;height:17px}
.pf-composer-send-btn{
  flex-shrink:0;width:38px;height:38px;border-radius:50%;border:none;
  background:linear-gradient(135deg,var(--accent),var(--accent2));color:#04141a;
  display:flex;align-items:center;justify-content:center;transition:opacity .2s var(--ease);
}
.pf-composer-send-btn svg{width:16px;height:16px;transform:translateX(-1px)}
.pf-composer-send-btn:disabled{opacity:.4;cursor:default}


.opt-tick{position:relative;display:inline-block;width:11px;height:6px;margin-left:7px;vertical-align:2px;
  border-left:1.8px solid currentColor;border-bottom:1.8px solid currentColor;transform:rotate(-45deg)}
.pf-post{padding:16px 0;border-top:1px solid var(--border)}
.pf-post:first-child{border-top:none;padding-top:0}
.pf-post-text{font-size:.88rem;color:var(--text);line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-word }
.pf-post-text a{color:var(--accent);text-decoration:none;font-weight:600}
.pf-post-image{width:100%;max-height:340px;object-fit:cover;border-radius:12px;margin-top:8px;display:block;cursor:zoom-in}
.img-lightbox-overlay{background:rgba(0,0,0,.92);flex-direction:column;gap:16px;z-index:400}
.img-lightbox-overlay img{max-width:92vw;max-height:74vh;border-radius:10px;object-fit:contain}
.lightbox-close{
  position:absolute;top:18px;right:18px;width:38px;height:38px;border-radius:50%;
  background:rgba(255,255,255,.12);border:none;color:#fff;display:flex;align-items:center;justify-content:center;
  transition:transform .15s var(--ease);
}
.lightbox-close:active{transform:scale(.9)}
.lightbox-close svg{width:18px;height:18px}
.lightbox-download{
  display:flex;align-items:center;gap:7px;padding:10px 20px;border-radius:24px;
  background:linear-gradient(135deg,var(--accent),var(--accent2));color:#04141a;font-size:.85rem;font-weight:700;
  text-decoration:none;transition:transform .15s var(--ease),opacity .2s var(--ease);
}
.lightbox-download:active{transform:scale(.95)}
.lightbox-download.downloading{opacity:.85}
.lb-dl-icon{position:relative;width:16px;height:16px;flex-shrink:0}
.lb-dl-icon svg{position:absolute;inset:0;width:16px;height:16px}
.lb-dl-spinner{
  display:none;position:absolute;inset:0;width:16px;height:16px;box-sizing:border-box;border-radius:50%;
  border:2px solid rgba(4,20,26,.3);border-top-color:#04141a;animation:lbDlSpin .7s linear infinite;
}
@keyframes lbDlSpin{to{transform:rotate(360deg)}}
.lb-dl-check{display:none}
.lightbox-download.downloading .lb-dl-arrow{display:none}
.lightbox-download.downloading .lb-dl-spinner{display:block}
.lightbox-download.done .lb-dl-arrow{display:none}
.lightbox-download.done .lb-dl-check{display:block}
.pf-post-footer{display:flex;align-items:center;gap:6px;margin-top:10px}
.pf-post-heart{background:transparent;border:none;color:var(--muted);display:flex;align-items:center;padding:2px}
.pf-post-heart svg{width:21px;height:21px;transition:transform .15s var(--ease)}
.pf-post-heart:active svg{transform:scale(1.2)}
.pf-post-heart.liked{color:#FF3B5C}
.pf-post-heart.liked svg{fill:#FF3B5C}
.pf-post-like-count{font-size:.78rem;color:var(--muted);font-weight:600;margin-right:14px}
.pf-post-comment-btn{background:transparent;border:none;color:var(--muted);display:flex;align-items:center;padding:2px}
.pf-post-comment-btn svg{width:20px;height:20px}
.pf-post-comment-count{font-size:.78rem;color:var(--muted);font-weight:600;margin-right:14px}
.pf-post-reshare-btn{background:transparent;border:none;color:var(--muted);display:flex;align-items:center;padding:2px}
.pf-post-reshare-btn svg{width:19px;height:19px}
.pf-post-reshare-btn.reshared{color:var(--accent)}
.pf-post-reshare-count{font-size:.78rem;color:var(--muted);font-weight:600}
.pf-post-comment-btn.disabled,
.pf-post-reshare-btn.disabled{opacity:.32;cursor:not-allowed}
.pf-post-time{font-size:.7rem;color:var(--muted);margin-top:6px}
.pf-post-empty{color:var(--muted);font-size:.83rem;text-align:center;padding:14px 0}

.comments-overlay{align-items:flex-end}
.comments-card{
  width:100%;max-width:480px;height:82vh;
  background:linear-gradient(155deg,rgba(255,255,255,.14),rgba(255,255,255,.03) 40%,rgba(255,255,255,.05) 100%),rgba(255,255,255,.06);
  border:1px solid rgba(255,255,255,.22);
  border-radius:20px 20px 0 0;box-shadow:0 -10px 40px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.3);display:flex;flex-direction:column;overflow:hidden;
}
:root[data-theme="light"] .comments-card{
  background:linear-gradient(155deg,rgba(255,255,255,.6),rgba(255,255,255,.2) 40%,rgba(255,255,255,.3) 100%);
  border:1px solid rgba(255,255,255,.65);
  box-shadow:0 -10px 40px rgba(20,20,28,.16),inset 0 1px 0 rgba(255,255,255,.7);
}
.comments-header{display:flex;align-items:center;justify-content:space-between;padding:16px 18px;border-bottom:1px solid var(--border);flex-shrink:0}
.comments-title{font-family:var(--font-display);font-weight:700;font-size:.95rem}
.comments-list{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:6px 16px;-webkit-overflow-scrolling:touch}
.comment-reply-preview{
  display:flex;align-items:center;gap:8px;padding:8px 16px;background:var(--dark3);
  border-top:1px solid var(--border);
}
.comment-reply-preview-bar{width:3px;align-self:stretch;border-radius:2px;background:var(--accent);flex-shrink:0}
.comment-reply-preview-body{flex:1;min-width:0}
.comment-reply-preview-name{font-size:.76rem;font-weight:700;color:var(--accent)}
.comment-reply-preview-text{font-size:.78rem;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.comment-reply-preview-close{background:transparent;border:none;color:var(--muted);width:26px;height:26px;border-radius:8px;display:flex;align-items:center;justify-content:center;flex-shrink:0}
.comment-reply-preview-close svg{width:15px;height:15px}
.comment-quote{
  display:flex;flex-direction:column;gap:1px;border-left:3px solid var(--accent);
  padding:4px 8px;margin-bottom:4px;background:rgba(0,224,255,.06);border-radius:4px;max-width:100%;
}
.comment-quote-name{font-size:.7rem;font-weight:700;color:var(--accent)}
.comment-quote-text{font-size:.72rem;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:220px}
.comment-row{display:flex;gap:10px;padding:12px 0;border-bottom:1px solid var(--border);position:relative;touch-action:pan-y;transition:transform .18s var(--ease)}
.comment-row:last-child{border-bottom:none}
.comment-row.own{flex-direction:row-reverse;text-align:right}
.comment-row.own .comment-name-row{justify-content:flex-end}
.comment-row.own .comment-meta{justify-content:flex-end}
.comment-row.own .comment-text{
  background:linear-gradient(135deg,rgba(0,224,255,.14),rgba(124,92,255,.14));
  border-radius:14px 14px 2px 14px;padding:7px 12px;display:inline-block;text-align:left;
}
.comment-row:not(.own) .comment-text{
  background:var(--dark3);border-radius:14px 14px 14px 2px;padding:7px 12px;display:inline-block;
}
.comment-row .comment-body{display:flex;flex-direction:column}
.comment-row.own .comment-body{align-items:flex-end}
.comment-reply-hint{
  position:absolute;left:0;top:0;bottom:0;display:flex;align-items:center;gap:6px;
  color:var(--accent);font-size:.72rem;font-weight:700;opacity:0;transition:opacity .15s var(--ease);
  pointer-events:none;
}
.comment-reply-hint svg{width:16px;height:16px}
.comment-row.own .comment-reply-hint{left:auto;right:0}
.comment-avatar{
  width:34px;height:34px;border-radius:50%;background:linear-gradient(135deg,var(--accent),var(--accent2));
  display:flex;align-items:center;justify-content:center;font-size:.72rem;font-weight:700;color:#04141a;
  flex-shrink:0;background-size:cover;background-position:center;
}
.comment-body{flex:1;min-width:0}
.comment-name-row{display:flex;align-items:center;gap:6px}
.comment-name{font-size:.82rem;font-weight:700}
.comment-pin-badge{display:inline-flex;align-items:center;gap:3px;font-size:.66rem;color:var(--accent);font-weight:700}
.comment-pin-badge svg{width:11px;height:11px}
.comment-text{font-size:.85rem;color:var(--text);line-height:1.45;margin-top:2px;white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-word }
.comment-text a{color:var(--accent);font-weight:600;text-decoration:none}
.comment-text a:hover{text-decoration:underline}
.es-emoji{display:inline-block;font-family:"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif;font-size:1.18em;line-height:1;vertical-align:-.14em;font-style:normal;font-weight:400;letter-spacing:0;margin:0 .04em;filter:drop-shadow(0 1px 1.5px rgba(0,0,0,.3));transition:transform .15s}
.es-emoji:hover{transform:scale(1.25)}
.es-emoji-xl{font-size:2.6em;margin:.05em .08em}
.comment-meta{display:flex;align-items:center;gap:14px;margin-top:6px}
.comment-time{font-size:.68rem;color:var(--muted)}
.comment-like-btn{background:transparent;border:none;color:var(--muted);display:flex;align-items:center;gap:5px;font-size:.7rem;font-weight:600}
.comment-like-btn svg{width:15px;height:15px}
.comment-like-btn.liked{color:#FF3B5C}
.comment-like-btn.liked svg{fill:#FF3B5C}
.comment-row.is-hidden .comment-text{opacity:.35}
.comment-row.is-hidden .comment-avatar{opacity:.4}
.comment-hidden-warning{color:var(--red);font-size:.76rem;font-weight:600;margin-top:2px;opacity:.75}
.comment-hidden-owner-tag{font-size:.66rem;color:var(--muted);font-style:italic;margin-top:2px}
.comments-empty{color:var(--muted);font-size:.83rem;text-align:center;padding:30px 0}
.comments-composer{
  display:flex;align-items:center;gap:8px;padding:12px 16px;border-top:1px solid var(--border);flex-shrink:0;
  background:var(--card);
}

.pf-mini-spinner{
  display:inline-block;width:13px;height:13px;border:2px solid rgba(4,20,26,.3);border-top-color:#04141a;
  border-radius:50%;animation:pfSpin .6s linear infinite;vertical-align:middle;
}
@keyframes spin{to{transform:rotate(360deg)}}
.btn-spinner{width:14px;height:14px;border:2px solid rgba(4,20,26,.35);border-top-color:#04141a;border-radius:50%;display:inline-block;vertical-align:-2px;margin-right:7px;animation:spin .6s linear infinite}
.btn-spinner-light{width:14px;height:14px;border:2px solid rgba(255,255,255,.35);border-top-color:#fff;border-radius:50%;display:inline-block;vertical-align:-2px;margin-right:7px;animation:spin .6s linear infinite}
.pf-posts-loading{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:26px 0}
.pf-posts-loading .pf-loader-ring{width:22px;height:22px;margin:16px 0}
.pf-posts-loading .pf-loader-ring::before{inset:-15px}
.pf-posts-loading .pf-loader-ring::after{inset:-7px}

.pf-feed-fab{
  position:fixed;right:20px;bottom:20px;z-index:90;width:52px;height:52px;border-radius:50%;
  background:linear-gradient(135deg,var(--accent),var(--accent2));border:none;color:#04141a;
  display:flex;align-items:center;justify-content:center;box-shadow:0 10px 30px rgba(0,0,0,.4);
  cursor:pointer;transition:transform .15s var(--ease);
}
.pf-feed-fab:active{transform:scale(.94)}
.pf-feed-fab svg{width:23px;height:23px}
.pf-feed-fab-badge{
  position:absolute;top:-3px;right:-3px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;
  background:var(--red);color:#fff;font-size:.68rem;font-weight:700;display:none;align-items:center;justify-content:center;
  border:2px solid var(--dark);box-sizing:border-box;
}
.pf-feed-fab-badge.show{display:flex}

.feed-post{display:flex;gap:10px;padding:14px 0;border-top:1px solid var(--border)}
.feed-post:first-child{border-top:none;padding-top:0}
.feed-post-avatar{
  width:36px;height:36px;border-radius:50%;background:linear-gradient(135deg,var(--accent),var(--accent2));
  display:flex;align-items:center;justify-content:center;font-family:var(--font-display);font-weight:700;
  font-size:.82rem;color:#04141a;flex-shrink:0;background-size:cover;background-position:center;cursor:pointer;
}
.feed-post-body{flex:1;min-width:0}
.feed-post-name{font-size:.83rem;font-weight:600;cursor:pointer;display:inline}
.feed-post-time{font-size:.7rem;color:var(--muted);margin-top:1px}
.feed-post-text{font-size:.85rem;color:var(--text);line-height:1.45;white-space:pre-wrap;margin-top:4px;overflow-wrap:anywhere;word-break:break-word }
.feed-post-image{width:100%;max-height:260px;object-fit:cover;border-radius:10px;margin-top:8px;display:block}
.feed-post-footer{display:flex;align-items:center;gap:6px;margin-top:8px}
.feed-empty{color:var(--muted);font-size:.83rem;text-align:center;padding:30px 0}

.post-link{color:var(--accent);text-decoration:underline;text-underline-offset:2px}
.tag-highlight-backdrop .link-span{color:var(--accent);text-decoration:underline;text-underline-offset:2px}
.insert-link-btn{
  position:absolute;bottom:-40px;right:0;z-index:5;padding:6px 12px;border-radius:8px;
  background:var(--accent);color:#04141a;font-size:.74rem;font-weight:700;border:none;
  box-shadow:0 6px 16px rgba(0,0,0,.35);display:none;align-items:center;gap:5px;
}
.insert-link-btn.show{display:flex}
.insert-link-btn svg{width:13px;height:13px}

.pf-post-more-btn{position:absolute;top:0;right:0;background:transparent;border:none;color:var(--muted);width:30px;height:30px;border-radius:8px;display:flex;align-items:center;justify-content:center}
.pf-post-more-btn:hover{color:var(--accent);background:rgba(0,224,255,.1)}
.pf-post-more-btn svg{width:18px;height:18px}
.pf-post-reshare-label{display:flex;align-items:center;gap:6px;font-size:.76rem;color:var(--accent);font-weight:700;margin-bottom:8px;cursor:pointer}
.pf-post-reshare-label svg{width:14px;height:14px}
.pf-post-pinned-label{display:flex;align-items:center;gap:6px;font-size:.76rem;color:#F5B700;font-weight:700;margin-bottom:8px}
.pf-post-pinned-label svg{width:14px;height:14px}
.pf-post.is-pinned{border:1px solid rgba(245,183,0,.35);background:linear-gradient(180deg,rgba(245,183,0,.06),transparent 60%)}
.pf-post-edited{font-size:.68rem;color:var(--muted)}
.pf-post-restricted{position:relative;margin:0 0 10px;padding:9px 38px 9px 11px;border:1px solid rgba(245,183,0,.42);border-radius:10px;background:rgba(245,183,0,.08);color:var(--text);font-size:.76rem;line-height:1.45}
.pf-post-restricted summary{color:#ffd166;text-decoration:underline;text-underline-offset:3px;font-weight:700;cursor:pointer}
.pf-post-restricted-copy{margin-top:6px;color:var(--muted)}
.pf-post-restricted-flag{position:absolute;top:9px;right:10px;color:#ff3b5c;font-size:1.05rem;line-height:1}
.pf-post-restricted-copy a{color:#ffd166;text-decoration:underline;text-underline-offset:2px;font-weight:700}
.post-opt-btn{
  display:flex;align-items:center;gap:12px;width:100%;padding:12px 10px;background:transparent;border:none;
  color:var(--text);font-size:.86rem;font-weight:600;border-radius:10px;text-align:left;
}
.post-opt-btn:hover{background:var(--card2)}
.post-opt-btn.disabled{opacity:.4;cursor:default;pointer-events:none}
.post-opt-btn.danger{color:var(--red)}
.post-opt-btn svg{width:18px;height:18px;flex-shrink:0}
.post-opt-sub{font-size:.7rem;color:var(--muted);margin-left:auto;font-weight:600}

.tfa-toggle-row{display:flex;align-items:center;justify-content:space-between}
.tfa-toggle-label{font-size:.85rem;color:var(--text);font-weight:600}
.tfa-toggle-sub{font-size:.72rem;color:var(--muted);margin-top:2px}
.tfa-switch{
  position:relative;width:46px;height:26px;border-radius:20px;background:var(--dark3);
  border:1px solid var(--border-strong);cursor:pointer;flex-shrink:0;transition:background .2s var(--ease);
}
.tfa-switch.on{background:linear-gradient(90deg,var(--accent),var(--accent2));border-color:transparent}
.tfa-switch-dot{
  position:absolute;top:2px;left:2px;width:20px;height:20px;border-radius:50%;background:#fff;
  transition:transform .2s var(--ease);box-shadow:0 1px 3px rgba(0,0,0,.3);
}
.tfa-switch.on .tfa-switch-dot{transform:translateX(20px)}
.acc-msg{font-size:.78rem;padding:9px 12px;border-radius:8px;margin-top:12px;display:none}
.acc-msg.show{display:block}
.acc-msg.ok{background:rgba(0,224,255,.1);border:1px solid rgba(0,224,255,.3);color:var(--accent)}
.acc-msg.err{background:rgba(255,59,92,.1);border:1px solid rgba(255,59,92,.3);color:var(--red)}
.pf-ach{margin:14px 0 4px;padding:14px;border-radius:22px;border:1px solid var(--border-strong);background:linear-gradient(155deg,rgba(255,255,255,.12),rgba(255,255,255,.025) 48%,rgba(255,255,255,.055)),rgba(18,20,30,.34);box-shadow:0 12px 34px rgba(0,0,0,.16),inset 0 1px 0 rgba(255,255,255,.2);backdrop-filter:blur(18px) saturate(145%);-webkit-backdrop-filter:blur(18px) saturate(145%);animation:pfAchIn .5s var(--ease) both}
:root[data-theme="light"] .pf-ach{background:linear-gradient(155deg,rgba(255,255,255,.8),rgba(255,255,255,.36) 48%,rgba(255,255,255,.58)),rgba(245,247,252,.48);box-shadow:0 12px 32px rgba(20,20,28,.09),inset 0 1px 0 rgba(255,255,255,.8)}
.pf-ach-top{display:flex;align-items:center;gap:12px}
.pf-ach-lv{flex:0 0 auto;padding:6px 11px;border-radius:99px;font:800 .72rem var(--font-body);letter-spacing:.08em;color:#04141a;background:linear-gradient(90deg,var(--accent),var(--accent2))}
.pf-ach-xp{flex:1;min-width:0;padding:9px 12px;border:1px solid var(--border);border-radius:14px;background:linear-gradient(145deg,rgba(255,255,255,.09),rgba(255,255,255,.025));box-shadow:inset 0 1px 0 rgba(255,255,255,.1);font-variant-numeric:tabular-nums}
.pf-ach-xp-head{display:flex;align-items:baseline;justify-content:space-between;gap:10px;min-width:0}
.pf-ach-xp-total{font:700 .92rem var(--font-display);white-space:nowrap}
.pf-ach-xp small{display:block;font:600 .68rem var(--font-body);color:var(--muted)}
.pf-ach-count{font:600 .67rem var(--font-body);color:var(--muted);white-space:nowrap}
.pf-ach-bar{height:5px;margin-top:10px;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden}
.pf-ach-bar i{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,var(--accent2),var(--accent))}
.pf-ach-feat{display:flex;align-items:center;gap:14px;margin-top:13px;padding:12px;border-radius:18px;background:rgba(255,255,255,.05);border:1px solid var(--border)}
.pf-ach-feat .ab{width:84px;height:84px}
.pf-ach-feat small{display:block;font:800 .58rem var(--font-body);letter-spacing:.14em;color:var(--accent)}
.pf-ach-feat b{display:block;margin-top:2px;font:700 1rem var(--font-display)}
.pf-ach-feat span{font-size:.74rem;color:var(--muted)}
.pf-ach-grid{display:flex;flex-wrap:nowrap;gap:8px;margin-top:12px;overflow-x:auto;overflow-y:hidden;padding:2px 2px 7px;scrollbar-width:thin;scroll-snap-type:x proximity;-webkit-overflow-scrolling:touch}
.pf-ach-grid::-webkit-scrollbar{height:5px}
.pf-ach-grid::-webkit-scrollbar-track{background:rgba(255,255,255,.06);border-radius:99px}
.pf-ach-grid::-webkit-scrollbar-thumb{background:rgba(255,255,255,.24);border-radius:99px}
.pf-ach-grid button{flex:0 0 auto;padding:0;border:0;background:none;border-radius:50%;line-height:0;cursor:pointer;scroll-snap-align:start;transition:transform .18s var(--ease),filter .18s var(--ease)}
.pf-ach-grid button:hover{transform:translateY(-2px);filter:brightness(1.12)}
.pf-ach-grid button:active{transform:scale(.94)}
.pf-ach-grid .ab{width:46px;height:46px}
.pf-ach-cap{display:none}
.pf-ach-cap.pf-ach-empty{display:block}
.pf-ach-link{display:inline-block;margin-top:8px;font-size:.78rem;font-weight:700;color:var(--accent);text-decoration:none}
.pf-ach-overlay{z-index:520;background:rgba(10,10,15,.34);backdrop-filter:blur(14px) saturate(145%);-webkit-backdrop-filter:blur(14px) saturate(145%)}
.pf-ach-modal{position:relative;width:min(360px,100%);max-height:88vh;overflow:auto;padding:28px 22px 22px;text-align:center;color:var(--text);background:linear-gradient(155deg,rgba(255,255,255,.18),rgba(255,255,255,.045) 46%,rgba(255,255,255,.09)),rgba(255,255,255,.075);border:1px solid rgba(255,255,255,.28);border-radius:24px;box-shadow:0 20px 60px rgba(0,0,0,.32),inset 0 1px 0 rgba(255,255,255,.35);backdrop-filter:blur(24px) saturate(155%);-webkit-backdrop-filter:blur(24px) saturate(155%);animation:pfAchPop .35s var(--ease) both}
.pf-ach-modal .ab{display:flex;width:132px;height:132px;margin:0 auto 8px}
.pf-ach-modal .pf-ach-rarity{display:inline-flex;margin-top:2px;padding:4px 10px;border-radius:99px;border:1px solid currentColor;font-size:.62rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase}
.pf-ach-modal h2{margin-top:10px;font:700 1.2rem var(--font-display);color:var(--text)}
.pf-ach-modal p{margin-top:7px;font-size:.84rem;color:var(--muted);line-height:1.5}
.pf-ach-modal .pf-ach-close{position:absolute;top:10px;right:12px;width:34px;height:34px;border-radius:50%;border:1px solid rgba(255,255,255,.24);background:rgba(255,255,255,.1);color:var(--text);font-size:1.15rem;line-height:1}
.pf-ach-modal .pf-ach-close:hover{background:rgba(255,255,255,.18);color:var(--accent)}
:root[data-theme="light"] .pf-ach-modal{background:linear-gradient(155deg,rgba(255,255,255,.78),rgba(255,255,255,.42) 46%,rgba(255,255,255,.62));border-color:rgba(255,255,255,.8);box-shadow:0 20px 60px rgba(20,20,28,.16),inset 0 1px 0 rgba(255,255,255,.9)}
:root[data-theme="light"] .pf-ach-modal .pf-ach-close{border-color:rgba(20,20,28,.14);background:rgba(255,255,255,.42)}
@keyframes pfAchPop{from{opacity:0;transform:translateY(8px) scale(.94)}to{opacity:1;transform:none}}
@media(max-width:480px){.pf-ach{padding:12px}.pf-ach-top{gap:8px;flex-wrap:wrap}.pf-ach-lv{font-size:.65rem}.pf-ach-xp{flex-basis:calc(100% - 86px);padding:8px 10px}.pf-ach-xp-head{gap:6px}.pf-ach-count{font-size:.62rem}}
@keyframes pfAchIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
</style>
</head>
<body>

<div class="aurora">
  <div class="blob blob-1"></div>
  <div class="blob blob-2"></div>
  <div class="blob blob-3"></div>
</div>

<div class="pf-nav">
  <button type="button" class="pf-back" id="pfBackBtn">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M15 18l-6-6 6-6"/></svg>
    Back
  </button>
  <div class="pf-nav-title">Profile</div>
  <button type="button" class="pf-view-as-btn" id="pfViewAsBtn" aria-label="View as others see your profile" style="display:none">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>
  </button>
</div>

<div class="pf-wrap" id="pfLoader" aria-hidden="true">
  <div class="pf-hero">
    <div class="sk-avatar-xl" style="width:88px;height:88px"></div>
    <div class="sk-line" style="width:46%;height:17px"></div>
    <div class="sk-line" style="width:30%;height:11px"></div>
  </div>

  <div class="pf-stats">
    <div class="pf-stat"><div class="sk-line" style="width:38px;height:16px"></div><div class="sk-line" style="width:56px;height:9px;margin-top:6px"></div></div>
    <div class="pf-stat"><div class="sk-line" style="width:38px;height:16px"></div><div class="sk-line" style="width:56px;height:9px;margin-top:6px"></div></div>
    <div class="pf-stat"><div class="sk-line" style="width:38px;height:16px"></div><div class="sk-line" style="width:56px;height:9px;margin-top:6px"></div></div>
  </div>

  <div class="acc-card" style="margin-top:18px">
    <div class="sk-line" style="width:24%;height:13px;margin-bottom:18px"></div>
    <div class="sk-stack">
      <div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w45"></div><div class="sk-line w30"></div></div></div>
      <div class="sk-thumb"></div>
      <div class="sk-line w80"></div>
      <div class="sk-line w45"></div>
    </div>
  </div>
</div>

<div class="pf-wrap" id="pfWrap" style="display:none">
  <div class="pf-hero">
    <div class="pf-avatar-wrap" id="pfAvatarWrap">
      <div class="pf-avatar" id="pfAvatar">-</div>
      <div class="pf-avatar-check">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>
      </div>
    </div>
    <div class="pf-name" id="pfName">-</div>
    <div class="pf-username-row">
      <div class="pf-username" id="pfUsername">-</div>
      <button type="button" class="pf-alt-toggle" id="pfAltToggle" aria-label="Show other usernames">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
      </button>
    </div>
    <div class="pf-alt-list" id="pfAltList"></div>
    <div class="pf-bio" id="pfBio" style="display:none"></div>
    <div class="pf-status" id="pfStatus" style="display:none"></div>
  </div>

  <div id="pfActionSlot"></div>

  <div class="pf-stats">
    <button type="button" class="pf-stat" id="pfFollowingBtn">
      <div class="pf-stat-num" id="pfFollowing">0</div>
      <div class="pf-stat-label">Following</div>
    </button>
    <button type="button" class="pf-stat" id="pfFollowersBtn">
      <div class="pf-stat-num" id="pfFollowers">0</div>
      <div class="pf-stat-label">Followers</div>
    </button>
    <button type="button" class="pf-stat" id="pfLikesBtn">
      <div class="pf-stat-num" id="pfLikes">0</div>
      <div class="pf-stat-label">Likes</div>
    </button>
  </div>

  <div id="pfInfoSlot"></div>

  <div id="pfBioSlot"></div>

  <div class="acc-card" id="postsCard" style="display:none">
    <div class="acc-card-title">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 15l5-5 4 4 5-6 4 4" stroke-linecap="round" stroke-linejoin="round"/></svg>
      Posts
    </div>
    <div id="postComposerSlot"></div>
    <div id="postsList"></div>
  </div>
</div>

<input type="file" id="pfAvatarInput" accept="image/*" style="display:none">
<input type="file" id="pfPostImageInput" accept="image/*" style="display:none">

<div class="page-overlay" id="postComposeOverlay">
  <div class="flist-card" style="max-width:380px">
    <div class="flist-header">
      <div class="flist-title">New Post</div>
      <button type="button" class="flist-close" id="postComposeCloseBtn" aria-label="Close">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" d="M18 6L6 18M6 6l12 12"/></svg>
      </button>
    </div>
    <div style="padding:0 18px 18px">
      <img id="postComposeImage" style="width:100%;max-height:280px;object-fit:cover;border-radius:12px;margin-bottom:12px">
      <textarea id="postComposeCaption" class="pf-bio-textarea" rows="3" maxlength="2000" placeholder="Write a caption... use @ to tag someone"></textarea>
      <button type="button" class="pf-follow-btn" id="postComposeSubmitBtn" style="margin-top:12px;margin-bottom:0">Post</button>
    </div>
  </div>
</div>

<div class="page-overlay" id="textComposeOverlay">
  <div class="flist-card" style="max-width:380px">
    <div class="flist-header">
      <div class="flist-title">New Post</div>
      <button type="button" class="flist-close" id="textComposeCloseBtn" aria-label="Close">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" d="M18 6L6 18M6 6l12 12"/></svg>
      </button>
    </div>
    <div style="padding:0 18px 18px">
      <textarea id="textComposeInput" class="pf-bio-textarea" rows="8" maxlength="2000" placeholder="Share something... use *bold*, _italic_, @ to tag someone"></textarea>
      <button type="button" class="pf-follow-btn" id="textComposeSubmitBtn" style="margin-top:12px;margin-bottom:0" disabled>Post</button>
    </div>
  </div>
</div>

<div class="page-overlay" id="postOptionsOverlay">
  <div class="flist-card" style="max-width:320px">
    <div class="flist-header">
      <div class="flist-title">Post Options</div>
      <button type="button" class="flist-close" id="postOptionsCloseBtn" aria-label="Close">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" d="M18 6L6 18M6 6l12 12"/></svg>
      </button>
    </div>
    <div style="padding:4px 10px 16px" id="postOptionsBody"></div>
  </div>
</div>

<div class="page-overlay img-lightbox-overlay" id="imgLightboxOverlay">
  <button type="button" class="lightbox-close" id="lightboxCloseBtn" aria-label="Close">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" d="M18 6L6 18M6 6l12 12"/></svg>
  </button>
  <img id="lightboxImg" alt="">
  <a class="lightbox-download" id="lightboxDownloadBtn" download="photo.jpg">
    <span class="lb-dl-icon">
      <svg class="lb-dl-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 19h16"/></svg>
      <span class="lb-dl-spinner"></span>
      <svg class="lb-dl-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>
    </span>
    <span class="lb-dl-label">Download</span>
  </a>
</div>

<div class="page-overlay" id="postSettingsOverlay">
  <div class="flist-card" style="max-width:340px">
    <div class="flist-header">
      <div class="flist-title">Post Settings</div>
      <button type="button" class="flist-close" id="postSettingsCloseBtn" aria-label="Close">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" d="M18 6L6 18M6 6l12 12"/></svg>
      </button>
    </div>
    <div style="padding:4px 18px 18px" id="postSettingsBody"></div>
    <div class="acc-msg" id="postSettingsMsg" style="margin:0 18px 16px"></div>
  </div>
</div>

<div class="page-overlay" id="postVisibilityOverlay">
  <div class="flist-card" style="max-width:300px">
    <div class="flist-header">
      <div class="flist-title">Who Can View</div>
      <button type="button" class="flist-close" id="postVisCloseBtn" aria-label="Close">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" d="M18 6L6 18M6 6l12 12"/></svg>
      </button>
    </div>
    <div style="padding:4px 10px 16px" id="postVisBody"></div>
  </div>
</div>

<div class="page-overlay" id="postDeleteOverlay">
  <div class="flist-card" style="max-width:300px;padding:26px 22px;text-align:center">
    <div style="font-weight:700;font-family:var(--font-display);margin-bottom:8px">Delete Post?</div>
    <div style="color:var(--muted);font-size:.85rem;margin-bottom:20px">Are you sure you want to delete this post?</div>
    <button type="button" class="pf-follow-btn" id="postDeleteConfirmBtn" style="background:var(--red);margin-bottom:10px">Delete</button>
    <button type="button" class="mpv-close-text" id="postDeleteCancelBtn">Cancel</button>
  </div>
</div>

<div class="page-overlay comments-overlay" id="commentsOverlay">
  <div class="comments-card">
    <div class="comments-header">
      <div class="comments-title">Comments</div>
      <button type="button" class="flist-close" id="commentsCloseBtn" aria-label="Close">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" d="M18 6L6 18M6 6l12 12"/></svg>
      </button>
    </div>
    <div class="comments-list" id="commentsList"></div>
    <div class="comment-reply-preview" id="commentReplyPreview" style="display:none">
      <div class="comment-reply-preview-bar"></div>
      <div class="comment-reply-preview-body">
        <div class="comment-reply-preview-name" id="commentReplyPreviewName"></div>
        <div class="comment-reply-preview-text" id="commentReplyPreviewText"></div>
      </div>
      <button type="button" class="comment-reply-preview-close" id="commentReplyPreviewClose" aria-label="Cancel reply">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path stroke-linecap="round" d="M18 6L6 18M6 6l12 12"/></svg>
      </button>
    </div>
    <div class="comments-composer">
      <input type="text" id="commentInput" class="pf-composer-input" maxlength="500" placeholder="Add a comment...">
      <button type="button" class="pf-composer-send-btn" id="commentSendBtn" aria-label="Send" disabled></button>
    </div>
  </div>
</div>

<div class="page-overlay" id="tagSearchOverlay">
  <div class="flist-card">
    <div class="flist-header">
      <div class="flist-title">Tag Someone</div>
      <button type="button" class="flist-close" id="tagSearchCloseBtn" aria-label="Close">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" d="M18 6L6 18M6 6l12 12"/></svg>
      </button>
    </div>
    <div class="flist-search-wrap" id="tagSearchBox">
      <input type="text" class="flist-search" id="tagSearchInput" placeholder="Search by username">
    </div>
    <div class="flist-list" id="tagSearchResults"></div>
  </div>
</div>

<div class="page-overlay" id="flistOverlay">
  <div class="flist-card">
    <div class="flist-header">
      <div class="flist-titlewrap">
        <div class="flist-title" id="flistTitle">Followers</div>
        <button type="button" class="flist-followall" id="flistFollowAll" hidden><span class="fa-ring"></span><span class="fa-t">Follow All</span></button>
      </div>
      <button type="button" class="flist-close" id="flistCloseBtn" aria-label="Close">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" d="M18 6L6 18M6 6l12 12"/></svg>
      </button>
    </div>
    <div class="flist-search-wrap">
      <input type="text" class="flist-search" id="flistSearch" placeholder="Search by username">
    </div>
    <div class="flist-list" id="flistList"></div>
  </div>
</div>

<div class="page-overlay" id="mpvOverlay">
  <div class="mpv-card">
    <div class="mpv-avatar" id="mpvAvatar">-</div>
    <div class="mpv-name" id="mpvName">-</div>
    <div class="mpv-username" id="mpvUsername">-</div>
    <div class="mpv-stats">
      <div class="mpv-stat"><div class="mpv-stat-num" id="mpvFollowers">0</div><div class="mpv-stat-label">Followers</div></div>
      <div class="mpv-stat"><div class="mpv-stat-num" id="mpvFollowing">0</div><div class="mpv-stat-label">Following</div></div>
      <div class="mpv-stat"><div class="mpv-stat-num" id="mpvLikes">0</div><div class="mpv-stat-label">Likes</div></div>
    </div>
    <button type="button" class="mpv-view-btn" id="mpvViewBtn">View Profile</button>
    <button type="button" class="mpv-close-text" id="mpvCloseBtn">Close</button>
  </div>
</div>

<div class="page-overlay" id="viewAsOverlay">
  <div class="mpv-card" style="position:relative">
    <div class="viewas-badge">VIEW AS</div>
    <div class="mpv-avatar" id="vaAvatar">-</div>
    <div class="mpv-name" id="vaName">-</div>
    <div class="mpv-username" id="vaUsername">-</div>
    <div class="pf-bio" id="vaBio" style="display:none;max-width:none;margin-bottom:10px"></div>
    <div class="pf-status" id="vaStatus" style="display:none;justify-content:center;margin-bottom:14px"></div>
    <div class="mpv-stats">
      <div class="mpv-stat"><div class="mpv-stat-num" id="vaFollowers">0</div><div class="mpv-stat-label">Followers</div></div>
      <div class="mpv-stat"><div class="mpv-stat-num" id="vaFollowing">0</div><div class="mpv-stat-label">Following</div></div>
      <div class="mpv-stat"><div class="mpv-stat-num" id="vaLikes">0</div><div class="mpv-stat-label">Likes</div></div>
    </div>
    <button type="button" class="mpv-view-btn" disabled style="opacity:.6;cursor:default">Follow</button>
    <button type="button" class="mpv-close-text" id="vaCloseBtn">Close</button>
  </div>
</div>

<div class="page-overlay pf-ach-overlay" id="pfAchOverlay" role="dialog" aria-modal="true" aria-labelledby="pfAchModalTitle" aria-hidden="true">
  <section class="pf-ach-modal" id="pfAchModal">
    <button type="button" class="pf-ach-close" aria-label="Close achievement details">&times;</button>
  </section>
</div>

<button type="button" class="pf-feed-fab" id="feedFabBtn" style="display:none" aria-label="Posts from people you follow">
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z"/></svg>
  <span class="pf-feed-fab-badge" id="feedFabBadge"></span>
</button>

<div class="page-overlay comments-overlay" id="followingFeedOverlay">
  <div class="comments-card">
    <div class="comments-header">
      <div class="comments-title">POSTS</div>
      <button type="button" class="flist-close" id="followingFeedCloseBtn" aria-label="Close">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" d="M18 6L6 18M6 6l12 12"/></svg>
      </button>
    </div>
    <div class="comments-list" id="followingFeedList"></div>
  </div>
</div>

<div class="page-overlay" id="linkInsertOverlay">
  <div class="flist-card" style="max-height:none">
    <div class="flist-header">
      <div class="flist-title">Insert Link</div>
      <button type="button" class="flist-close" id="linkInsertCloseBtn" aria-label="Close">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" d="M18 6L6 18M6 6l12 12"/></svg>
      </button>
    </div>
    <div class="flist-search-wrap" style="padding-bottom:4px">
      <div class="pf-status" id="linkInsertSelectedWord" style="margin-bottom:10px;font-size:.8rem;color:var(--muted)"></div>
      <input type="text" class="flist-search" id="linkInsertUrlInput" placeholder="https://example.com" inputmode="url">
    </div>
    <div style="padding:6px 18px 18px">
      <button type="button" class="mpv-view-btn" id="linkInsertSaveBtn">Save</button>
      <button type="button" class="mpv-close-text" id="linkInsertCancelBtn" style="display:block;margin:0 auto">Cancel</button>
    </div>
  </div>
</div>


<script nonce="__CSP_NONCE__">
document.getElementById('pfBackBtn').addEventListener('click', () => {
  if (window.history.length > 1) window.history.back();
  else window.location.href = '/';
});
async function getJSON(url){
  const res = await fetch(url);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}
async function postJSON(url, body){
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}
const VERIFIED_BADGE = '<svg class="pf-verified" viewBox="0 0 24 24" width="18" height="18" aria-label="Verified"><path fill="#00E0FF" d="M12 2l2.2 1.8 2.9-.6.9 2.8 2.8.9-.6 2.9L22 12l-1.8 2.2.6 2.9-2.8.9-.9 2.8-2.9-.6L12 22l-2.2-1.8-2.9.6-.9-2.8-2.8-.9.6-2.9L2 12l1.8-2.2-.6-2.9 2.8-.9.9-2.8 2.9.6z"/><path fill="none" stroke="#04141a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M8.3 12.2l2.4 2.3 4.7-5.1"/></svg>';
function esVbMark(svg, u){ return (typeof window !== 'undefined' && window.EsBadges) ? window.EsBadges.mark(svg, u) : svg; }

function diamondBadgeMarkup(flag){
  // Permanent Diamond rating badge. Empty until the badge module has loaded.
  return flag && window.EsRatingBadge ? window.EsRatingBadge.diamondProfileBadgeHtml(22) : '';
}

function renderAchievementsSection(uid, isSelf){
  if (!uid) return;
  var stats = document.getElementById('pfFollowing');
  stats = stats && stats.closest('.pf-stats');
  if (!stats) return;
  fetch('/api/achievements/user/' + encodeURIComponent(uid), { credentials: 'same-origin' })
    .then(function(r){ return r.ok ? r.json() : null; })
    .then(function(d){
      if (!d || (!d.unlockedCount && !isSelf)) return;
      return import('/achievement-badges.js').then(function(m){
        var old = document.getElementById('pfAch'); if (old) old.remove();
        var RL = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', platinum: 'Platinum', diamond: 'Diamond' };
        function mk(tag, cls, text){ var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
        function badge(def, size){ var h = mk('span'); h.innerHTML = m.achievementBadgeHtml(def, { size: size }); return h.firstElementChild; }
        var sec = mk('section', 'pf-ach'); sec.id = 'pfAch'; sec.setAttribute('aria-label', 'Achievements');
        var top = mk('div', 'pf-ach-top');
        top.appendChild(mk('div', 'pf-ach-lv', 'LEVEL ' + d.level));
        var xp = mk('div', 'pf-ach-xp'), xpHead = mk('div', 'pf-ach-xp-head');
        xpHead.appendChild(mk('strong', 'pf-ach-xp-total', d.totalXP.toLocaleString() + ' XP'));
        xpHead.appendChild(mk('span', 'pf-ach-count', d.unlockedCount + ' / ' + d.totalCount + ' badges'));
        xp.appendChild(xpHead); xp.appendChild(mk('small', '', 'Next level at ' + d.nextLevelXP.toLocaleString() + ' XP')); top.appendChild(xp);
        sec.appendChild(top);
        var bar = mk('div', 'pf-ach-bar'), fill = mk('i'); fill.style.width = Math.round(d.percent) + '%'; bar.appendChild(fill); sec.appendChild(bar);
        if (d.featured) {
          var f = mk('div', 'pf-ach-feat'); f.appendChild(badge(d.featured, 84));
          var t = mk('div'); t.appendChild(mk('small', '', 'FEATURED BADGE')); t.appendChild(mk('b', '', d.featured.name)); t.appendChild(mk('span', '', (RL[d.featured.rarity] || '') + ' \u00b7 ' + d.featured.description));
          f.appendChild(t); sec.appendChild(f);
        }
        var cap = mk('div', 'pf-ach-cap');
        var achOverlay = document.getElementById('pfAchOverlay');
        var achModal = document.getElementById('pfAchModal');
        function closeAchievementDetail(){
          if (!achOverlay) return;
          achOverlay.classList.remove('show');
          achOverlay.setAttribute('aria-hidden', 'true');
        }
        function openAchievementDetail(b){
          if (!achOverlay || !achModal) return;
          achModal.textContent = '';
          var close = mk('button', 'pf-ach-close', '\u00d7');
          close.type = 'button'; close.setAttribute('aria-label', 'Close achievement details');
          close.addEventListener('click', closeAchievementDetail);
          achModal.appendChild(close);
          achModal.appendChild(badge(b, 132));
          achModal.appendChild(mk('span', 'pf-ach-rarity r-' + b.rarity, RL[b.rarity] || ''));
          var title = mk('h2', '', b.name); title.id = 'pfAchModalTitle'; achModal.appendChild(title);
          achModal.appendChild(mk('p', '', b.description));
          achOverlay.classList.add('show');
          achOverlay.setAttribute('aria-hidden', 'false');
          close.focus();
        }
        if (achOverlay && !achOverlay.dataset.bound) {
          achOverlay.dataset.bound = '1';
          achOverlay.addEventListener('click', function(e){ if (e.target === achOverlay) closeAchievementDetail(); });
          document.addEventListener('keydown', function(e){ if (e.key === 'Escape') closeAchievementDetail(); });
        }
        if (d.badges.length) {
          var grid = mk('div', 'pf-ach-grid');
          grid.setAttribute("data-no-status-swipe", "");
          d.badges.forEach(function(b){
            var btn = mk('button'); btn.type = 'button'; btn.setAttribute('aria-label', b.name + ', ' + (RL[b.rarity] || ''));
            btn.title = b.name + ' (' + (RL[b.rarity] || '') + ')';
            btn.appendChild(badge(b, 46));
            btn.addEventListener('click', function(){ openAchievementDetail(b); });
            grid.appendChild(btn);
          });
          sec.appendChild(grid); sec.appendChild(cap);
        } else {
          sec.appendChild(mk('div', 'pf-ach-cap pf-ach-empty', 'No badges yet. Play games and stay active to unlock your first one.'));
        }
        if (isSelf) { var a = mk('a', 'pf-ach-link', 'View all achievements \u203a'); a.href = '/achievements'; sec.appendChild(a); }
        stats.insertAdjacentElement('afterend', sec);
      });
    }).catch(function(){});
}

function activityCrownMarkup(uid, ownerProfile = false, avatarBadge = false){
  if (!uid || String(uid).startsWith('guest_')) return '';
  return '<button type="button" class="ac-trigger' + (avatarBadge ? ' ac-avatar-trigger' : '') + (ownerProfile ? '' : ' ac-hidden') + '"' + (ownerProfile ? '' : ' hidden') + ' data-activity-crown="' + esc(uid) + '"' + (ownerProfile ? ' data-activity-crown-owner-view="true"' : '') + ' aria-label="Open activity crown rating" title="Activity crown rating"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18.5 1.8 7.7l5.3 3.3L12 3l4.9 8 5.3-3.3L21 18.5H3Zm1.1 2h15.8v1.7H4.1v-1.7Z"/></svg></button>';
}
function setProfileAvatarCrown(uid, ownerProfile){
  const wrap = document.getElementById('pfAvatarWrap');
  wrap.querySelectorAll('.ac-avatar-trigger').forEach(node => node.remove());
  const markup = activityCrownMarkup(uid, ownerProfile, true);
  if (markup) wrap.insertAdjacentHTML('beforeend', markup);
}
const VERIFY_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 2l2.2 1.8 2.9-.6.9 2.8 2.8.9-.6 2.9L22 12l-1.8 2.2.6 2.9-2.8.9-.9 2.8-2.9-.6L12 22l-2.2-1.8-2.9.6-.9-2.8-2.8-.9.6-2.9L2 12l1.8-2.2-.6-2.9 2.8-.9.9-2.8 2.9.6z"/><path stroke-linecap="round" stroke-linejoin="round" d="M8.3 12.2l2.4 2.3 4.7-5.1"/></svg>';
function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]; }); }

function setupAltUsernames(altUsernames){
  const toggle = document.getElementById('pfAltToggle');
  const list = document.getElementById('pfAltList');
  list.innerHTML = '';
  toggle.classList.remove('open');
  list.classList.remove('open');
  if (!altUsernames || !altUsernames.length) {
    toggle.style.display = 'none';
    return;
  }
  altUsernames.forEach((name) => {
    const pill = document.createElement('span');
    pill.className = 'pf-alt-pill';
    pill.textContent = '@' + name;
    list.appendChild(pill);
  });
  toggle.style.display = 'flex';
  toggle.onclick = () => {
    const isOpen = toggle.classList.toggle('open');
    list.classList.toggle('open', isOpen);
  };
}

function formatCount(n){
  n = Number(n) || 0;
  const units = [{ v: 1e9, s: 'B' }, { v: 1e6, s: 'm' }, { v: 1e3, s: 'k' }];
  for (const u of units) {
    if (n >= u.v) {
      const val = Math.floor((n / u.v) * 10) / 10;
      return (val % 1 === 0 ? val.toFixed(0) : val.toFixed(1)) + u.s;
    }
  }
  return String(n);
}

function formatRelativeTime(ts){
  const diffMs = Date.now() - ts;
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return mins + (mins === 1 ? ' min ago' : ' mins ago');
  const hours = Math.floor(mins / 60);
  if (hours < 24) return hours + (hours === 1 ? ' hour ago' : ' hours ago');
  const days = Math.floor(hours / 24);
  if (days < 7) return days + (days === 1 ? ' day ago' : ' days ago');
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function flashMsg(el, msg, ok){
  if (!el) return;
  el.textContent = msg;
  el.className = 'acc-msg show ' + (ok ? 'ok' : 'err');
  setTimeout(() => el.classList.remove('show'), 3500);
}

function showToast(message){
  const toast = document.createElement('div');
  toast.className = 'pf-toast';
  toast.textContent = message;
  document.body.appendChild(toast);
  requestAnimationFrame(() => requestAnimationFrame(() => toast.classList.add('show')));
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 400);
  }, 2800);
}

function setAvatar(u){
  const initials = ((u.firstName || '')[0] || '') + ((u.lastName || '')[0] || '');
  const avatar = document.getElementById('pfAvatar');
  if (u.photoURL) {
    avatar.style.backgroundImage = 'url(' + u.photoURL + ')';
    avatar.textContent = '';
  } else {
    avatar.style.backgroundImage = '';
    avatar.textContent = initials || 'U';
  }
}

const FRIENDS_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M16 11.5l2 2 4-4.2"/></svg>';

function setFollowBtn(btn, following, followsYou){
  btn.classList.toggle('following', !!following);
  btn.classList.toggle('friends', !!(following && followsYou));
  if (following && followsYou) btn.innerHTML = FRIENDS_ICON + 'Friends';
  else if (following) btn.textContent = 'Following';
  else if (followsYou) btn.textContent = 'Follow Back';
  else btn.textContent = 'Follow';
}

function addGetVerifiedButton(user){
  if (!user || !user.isSelf || user.verified || user.isAdmin) return;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'pf-verify-btn';
  btn.innerHTML = VERIFY_ICON + '<span>Get verified</span>';
  btn.addEventListener('click', () => { window.location.href = '/account#verify'; });
  document.getElementById('pfActionSlot').appendChild(btn);
}

async function toggleFollow(uid, btn){
  const isFollowingNow = btn.classList.contains('following');
  btn.disabled = true;
  btn.innerHTML = '<span class="pf-mini-spinner"></span>';
  try {
    const res = await fetch('/api/' + (isFollowingNow ? 'unfollow' : 'follow') + '/' + uid, { method: 'POST' });
    if (!res.ok) throw new Error();
    setFollowBtn(btn, !isFollowingNow, btn._followsYou);
  } catch (err) {
    setFollowBtn(btn, isFollowingNow, btn._followsYou);
  } finally {
    btn.disabled = false;
  }
}

const PLANE_ICON = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 21l21-9L2 3v7l15 2-15 2z"/></svg>';
const CAMERA_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 8a2 2 0 012-2h1.5l1-1.5h7l1 1.5H18a2 2 0 012 2v10a2 2 0 01-2 2H6a2 2 0 01-2-2V8z"/><circle cx="12" cy="13" r="3.5"/></svg>';
const EXPAND_COMPOSER_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 00-2 2v3M16 3h3a2 2 0 012 2v3M8 21H5a2 2 0 01-2-2v-3M16 21h3a2 2 0 002-2v-3"/></svg>';
const HEART_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 21s-7.2-4.5-9.8-9C.6 8.7 2 5 5.6 4.4 8 4 10.2 5.2 12 7.5 13.8 5.2 16 4 18.4 4.4 22 5 23.4 8.7 21.8 12c-2.6 4.5-9.8 9-9.8 9z"/></svg>';
const RESHARE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M17 2l4 4-4 4"/><path stroke-linecap="round" d="M3 11V9a4 4 0 014-4h14"/><path stroke-linecap="round" stroke-linejoin="round" d="M7 22l-4-4 4-4"/><path stroke-linecap="round" d="M21 13v2a4 4 0 01-4 4H3"/></svg>';
const COMMENT_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z"/></svg>';
const COMMENT_HEART_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 21s-7.2-4.5-9.8-9C.6 8.7 2 5 5.6 4.4 8 4 10.2 5.2 12 7.5 13.8 5.2 16 4 18.4 4.4 22 5 23.4 8.7 21.8 12c-2.6 4.5-9.8 9-9.8 9z"/></svg>';
const REPLY_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 17l-5-5 5-5M4 12h11a5 5 0 015 5v1"/></svg>';
const PIN_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 17v5"/><path d="M8 3h8l-1 6 3 3v2H6v-2l3-3z"/></svg>';
const HIDE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M17.94 17.94A10.94 10.94 0 0112 20c-7 0-11-8-11-8a20.3 20.3 0 015.06-6.06M9.9 4.24A10.94 10.94 0 0112 4c7 0 11 8 11 8a20.3 20.3 0 01-3.22 4.44"/><path d="M14.12 14.12a3 3 0 11-4.24-4.24"/><path d="M1 1l22 22"/></svg>';
const UNHIDE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>';
const TRASH_ICON_SMALL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0l-1 14a2 2 0 01-2 2H7a2 2 0 01-2-2L4 6"/></svg>';

function escapeHtml(s){
  return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
const EMOJI_RE = /(?![\\u00A9\\u00AE\\u2122])(?:\\p{Regional_Indicator}{2}|[#*0-9]\\uFE0F?\\u20E3|\\p{Extended_Pictographic}[\\uFE0F\\uFE0E]?\\p{Emoji_Modifier}?(?:\\u200D\\p{Extended_Pictographic}\\uFE0F?\\p{Emoji_Modifier}?)*)/gu;
function styleEmoji(html){
  const count = (html.replace(/<[^>]*>/g, '').match(EMOJI_RE) || []).length;
  const bare = html.replace(/<[^>]*>/g, '').replace(EMOJI_RE, '').replace(/&[a-z#0-9]+;|\\s/gi, '');
  const big = count > 0 && count <= 3 && bare === '';
  return html.replace(/(<[^>]*>)|([^<]+)/g, function(m, tag, text){
    if (tag) return tag;
    return text.replace(EMOJI_RE, function(e){ return '<span class="es-emoji' + (big ? ' es-emoji-xl' : '') + '">' + e + '</span>'; });
  });
}
function renderPostText(text){
  let html = escapeHtml(text);
  html = html.replace(/\\[([^\\[\\]]+)\\]\\((https?:\\/\\/[^\\s()]+)\\)/g, function(m, label, url){
    return '<a href="' + url.replace(/"/g, '&quot;') + '" target="_blank" rel="noopener noreferrer" class="post-link">' + label + '</a>';
  });
  html = html.replace(/\\*([^\\s*][^*]*?)\\*/g, '<b>$1</b>');
  html = html.replace(/_([^\\s_][^_]*?)_/g, '<i>$1</i>');
  html = html.replace(/@(\\w+)/g, '<a href="/u/$1">@$1</a>');
  return styleEmoji(html);
}
function renderCommentText(text){
  return styleEmoji(escapeHtml(text).replace(/@(\\w+)/g, '<a href="/u/$1">@$1</a>'));
}
function extractTags(text){
  const matches = (text || '').match(/@(\\w+)/g) || [];
  return [...new Set(matches.map(m => m.slice(1).toLowerCase()))];
}

let activeTagInput = null;

function attachTagHighlight(inputEl, opts){
  opts = opts || {};
  if (inputEl.dataset.tagHighlightWired) return;
  inputEl.dataset.tagHighlightWired = '1';

  inputEl.style.webkitAppearance = 'none';
  inputEl.style.appearance = 'none';

  const cs = window.getComputedStyle(inputEl);
  const originalColor = cs.color;
  const isTextarea = inputEl.tagName === 'TEXTAREA';

  const wrap = document.createElement('div');
  wrap.className = 'tag-highlight-wrap';
  inputEl.parentNode.insertBefore(wrap, inputEl);

  const backdrop = document.createElement('div');
  backdrop.className = 'tag-highlight-backdrop';
  wrap.appendChild(backdrop);
  wrap.appendChild(inputEl);

  ['fontFamily','fontSize','fontWeight','fontStyle','fontVariant','letterSpacing','lineHeight',
   'wordSpacing','textIndent','textTransform',
   'paddingTop','paddingRight','paddingBottom','paddingLeft',
   'borderTopWidth','borderRightWidth','borderBottomWidth','borderLeftWidth','textAlign'
  ].forEach(prop => { backdrop.style[prop] = cs[prop]; });
  backdrop.style.borderStyle = 'solid';
  backdrop.style.borderColor = 'transparent';
  backdrop.style.color = originalColor;
  backdrop.style.whiteSpace = isTextarea ? 'pre-wrap' : 'pre';
  backdrop.style.boxSizing = cs.boxSizing;
  backdrop.style.webkitFontSmoothing = cs.webkitFontSmoothing || 'antialiased';
  backdrop.style.textRendering = 'geometricPrecision';

  inputEl.style.position = 'relative';
  inputEl.style.width = '100%';
  inputEl.style.background = 'transparent';
  inputEl.style.color = 'transparent';
  inputEl.style.webkitTextFillColor = 'transparent';
  inputEl.style.caretColor = originalColor;
  inputEl.style.zIndex = '1';
  backdrop.style.webkitAppearance = 'none';
  backdrop.style.appearance = 'none';
  inputEl.style.webkitTextSizeAdjust = '100%';
  inputEl.style.textSizeAdjust = '100%';
  backdrop.style.webkitTextSizeAdjust = '100%';
  backdrop.style.textSizeAdjust = '100%';

  function render(){
    const text = inputEl.value || '';
    let html = escapeHtml(text);
    if (opts.richFormatting) {
      html = html.replace(/\\[([^\\[\\]]+)\\]\\((https?:\\/\\/[^\\s()]+)\\)/g, '<span class="link-span">[$1]($2)</span>');
      html = html.replace(/\\*([^\\s*][^*]*?)\\*/g, '<span class="md-bold">*$1*</span>');
      html = html.replace(/_([^\\s_][^_]*?)_/g, '<span class="md-italic">_$1_</span>');
    }
    html = html.replace(/@(\\w+)/g, '<mark>@$1</mark>');
    backdrop.innerHTML = html + '&#8203;';
    backdrop.scrollLeft = inputEl.scrollLeft;
    backdrop.scrollTop = inputEl.scrollTop;
  }
  inputEl.addEventListener('input', render);
  inputEl.addEventListener('scroll', () => {
    backdrop.scrollLeft = inputEl.scrollLeft;
    backdrop.scrollTop = inputEl.scrollTop;
  });
  render();
}

function wireTagTrigger(inputEl, opts){
  attachTagHighlight(inputEl, opts);
  inputEl.addEventListener('input', () => {
    if (inputEl.value.endsWith('@')) {
      inputEl.value = inputEl.value.slice(0, -1);
      openTagSearch(inputEl);
    }
  });
}

let pendingLinkInput = null;
let pendingLinkRange = null;

const linkSelectionCheckers = new WeakMap();
document.addEventListener('selectionchange', () => {
  const el = document.activeElement;
  if (!el) return;
  const check = linkSelectionCheckers.get(el);
  if (check) check();
});

function setupLinkInsertion(inputEl){
  const container = inputEl.parentNode; 
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'insert-link-btn';
  btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 007.07 0l2.83-2.83a5 5 0 00-7.07-7.07l-1.5 1.5"/><path d="M14 11a5 5 0 00-7.07 0l-2.83 2.83a5 5 0 007.07 7.07l1.5-1.5"/></svg> Insert Link';
  container.appendChild(btn);

  let lastSelection = null;
  function checkSelection(){
    const start = inputEl.selectionStart, end = inputEl.selectionEnd;
    const hasSelection = start !== end;
    if (hasSelection) lastSelection = { start, end, text: inputEl.value.slice(start, end) };
    btn.classList.toggle('show', hasSelection);
  }
  linkSelectionCheckers.set(inputEl, checkSelection);
  inputEl.addEventListener('select', checkSelection);
  inputEl.addEventListener('mouseup', checkSelection);
  inputEl.addEventListener('keyup', checkSelection);
  inputEl.addEventListener('touchend', () => {
    checkSelection();
    setTimeout(checkSelection, 60);
    setTimeout(checkSelection, 300);
  });
  inputEl.addEventListener('blur', () => {
    setTimeout(() => { if (document.activeElement !== btn) btn.classList.remove('show'); }, 150);
  });
  inputEl.addEventListener('input', () => { lastSelection = null; });

  btn.addEventListener('mousedown', (e) => e.preventDefault()); 
  btn.addEventListener('click', () => {
    let range = null;
    if (inputEl.selectionStart !== inputEl.selectionEnd) {
      const start = inputEl.selectionStart, end = inputEl.selectionEnd;
      range = { start, end, text: inputEl.value.slice(start, end) };
    } else if (lastSelection) {
      range = lastSelection;
    }
    if (!range) return;
    pendingLinkInput = inputEl;
    pendingLinkRange = range;
    document.getElementById('linkInsertSelectedWord').textContent = 'Linking: "' + range.text + '"';
    document.getElementById('linkInsertUrlInput').value = '';
    document.getElementById('linkInsertOverlay').classList.add('show');
    document.getElementById('linkInsertUrlInput').focus();
  });
}

function closeLinkInsertOverlay(){
  document.getElementById('linkInsertOverlay').classList.remove('show');
  pendingLinkInput = null;
  pendingLinkRange = null;
}
document.getElementById('linkInsertCloseBtn').addEventListener('click', closeLinkInsertOverlay);
document.getElementById('linkInsertCancelBtn').addEventListener('click', closeLinkInsertOverlay);
document.getElementById('linkInsertSaveBtn').addEventListener('click', () => {
  if (!pendingLinkInput || !pendingLinkRange) { closeLinkInsertOverlay(); return; }
  let url = document.getElementById('linkInsertUrlInput').value.trim();
  if (!url) { showToast('Enter a link first.'); return; }
  if (!/^https?:\\/\\//i.test(url)) url = 'https://' + url;
  const inputEl = pendingLinkInput;
  const { start, end, text } = pendingLinkRange;
  const before = inputEl.value.slice(0, start);
  const after = inputEl.value.slice(end);
  const inserted = '[' + text + '](' + url + ')';
  inputEl.value = before + inserted + after;
  const newCursor = before.length + inserted.length;
  inputEl.focus();
  inputEl.setSelectionRange(newCursor, newCursor);
  inputEl.dispatchEvent(new Event('input'));
  closeLinkInsertOverlay();
});

function openTagSearch(inputEl){
  activeTagInput = inputEl;
  const overlay = document.getElementById('tagSearchOverlay');
  const searchInput = document.getElementById('tagSearchInput');
  const resultsEl = document.getElementById('tagSearchResults');
  searchInput.value = '';
  resultsEl.innerHTML = '';
  overlay.classList.add('show');

  if (ownProfile && ownProfile.lockProfile) {
    document.getElementById('tagSearchBox').style.display = 'none';
    resultsEl.innerHTML = '<div class="flist-empty">This feature is disabled. To enable, go to <a href="/account#lockProfile" class="pf-edit-link">Locked Profile</a>.</div>';
    return;
  }
  document.getElementById('tagSearchBox').style.display = 'block';
  searchInput.focus();
}

function selectTag(username){
  if (activeTagInput) {
    activeTagInput.value = activeTagInput.value.replace(/\\s+$/, '') + (activeTagInput.value.trim() ? ' ' : '') + '@' + username + ' ';
    activeTagInput.dispatchEvent(new Event('input'));
    activeTagInput.focus();
  }
  document.getElementById('tagSearchOverlay').classList.remove('show');
}

async function runTagSearch(q){
  const resultsEl = document.getElementById('tagSearchResults');
  if (!q) { resultsEl.innerHTML = ''; return; }
  resultsEl.innerHTML = '<div class="sk-stack" style="padding:10px 0"><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w45"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div></div>';
  try {
    const data = await getJSON('/api/users/search?q=' + encodeURIComponent(q));
    const list = data.results || [];
    resultsEl.innerHTML = '';
    if (!list.length) { resultsEl.innerHTML = '<div class="flist-empty">No users found.</div>'; return; }
    list.forEach(u => {
      const row = document.createElement('div');
      row.className = 'flist-row';
      row.style.cursor = 'pointer';
      const avatar = document.createElement('div');
      avatar.className = 'flist-avatar';
      avatar.dataset.esUid = (u && u.uid) || '';
      if (u.uid) avatar.setAttribute('data-st-uid', u.uid);
      if (u.photoURL) {
        avatar.style.backgroundImage = 'url(' + u.photoURL + ')';
      } else {
        avatar.textContent = ((u.firstName || '')[0] || (u.username || '?')[0] || '?').toUpperCase();
      }
      const info = document.createElement('div');
      info.className = 'flist-info';
      const name = document.createElement('div');
      name.className = 'flist-name';
      name.innerHTML = esc((u.firstName || u.lastName) ? ((u.firstName || '') + ' ' + (u.lastName || '')).trim() : ('@' + u.username)) + ((u.isAdmin || u.verified) ? esVbMark(VERIFIED_BADGE, u) : '') + activityCrownMarkup(u.uid);
      const uname = document.createElement('div');
      uname.className = 'flist-username';
      uname.textContent = '@' + (u.matchedAltUsername || u.username);
      info.appendChild(name);
      info.appendChild(uname);
      row.appendChild(avatar);
      row.appendChild(info);
      row.addEventListener('click', () => selectTag(u.username));
      resultsEl.appendChild(row);
    });
  } catch (err) {
    resultsEl.innerHTML = '<div class="flist-empty">Search failed. Try again.</div>';
  }
}
document.getElementById('tagSearchInput').addEventListener('input', (e) => runTagSearch(e.target.value.trim()));
document.getElementById('tagSearchCloseBtn').addEventListener('click', () => {
  document.getElementById('tagSearchOverlay').classList.remove('show');
});
document.getElementById('tagSearchOverlay').addEventListener('click', (e) => {
  if (e.target.id === 'tagSearchOverlay') document.getElementById('tagSearchOverlay').classList.remove('show');
});

async function toggleLikePost(postId, btn, countEl){
  if (btn.disabled) return;
  btn.disabled = true;
  const wasLiked = btn.classList.contains('liked');
  try {
    const data = await postJSON('/api/posts/' + postId + '/like', {});
    btn.classList.toggle('liked', data.likedByViewer);
    countEl.textContent = data.likesCount > 0 ? formatCount(data.likesCount) : '';
  } catch (err) {
    btn.classList.toggle('liked', wasLiked);
  } finally {
    btn.disabled = false;
  }
}

function goToProfile(username, postId){
  if (!username) return;
  window.location.href = '/u/' + encodeURIComponent(username) + (postId ? '#post-' + postId : '');
}

function createFeedPostCard(post){
  const author = post.author || {};
  const card = document.createElement('div');
  card.className = 'feed-post';
  card.addEventListener('click', () => goToProfile(author.username, post.id));

  const avatar = document.createElement('div');
  avatar.className = 'feed-post-avatar';
  avatar.dataset.esUid = (author && author.uid) || '';
  if (author.uid) avatar.setAttribute('data-st-uid', author.uid);
  if (author.photoURL) {
    avatar.style.backgroundImage = 'url(' + author.photoURL + ')';
  } else {
    avatar.textContent = ((author.firstName || '')[0] || (author.username || '?')[0] || '?').toUpperCase();
  }
  avatar.addEventListener('click', (e) => { e.stopPropagation(); goToProfile(author.username); });
  card.appendChild(avatar);

  const body = document.createElement('div');
  body.className = 'feed-post-body';

  const nameRow = document.createElement('div');
  const nameEl = document.createElement('span');
  nameEl.className = 'feed-post-name';
  nameEl.innerHTML = esc((author.firstName || author.lastName) ? ((author.firstName || '') + ' ' + (author.lastName || '')).trim() : ('@' + (author.username || ''))) +
    ((author.isAdmin || author.verified) ? esVbMark(VERIFIED_BADGE, author) : '') + activityCrownMarkup(author.uid);
  nameEl.addEventListener('click', (e) => { e.stopPropagation(); goToProfile(author.username); });
  nameRow.appendChild(nameEl);
  body.appendChild(nameRow);

  const timeEl = document.createElement('div');
  timeEl.className = 'feed-post-time';
  timeEl.textContent = formatRelativeTime(post.createdAt);
  body.appendChild(timeEl);

  if (post.text) {
    const textEl = document.createElement('div');
    textEl.className = 'feed-post-text';
    textEl.innerHTML = renderPostText(post.text);
    body.appendChild(textEl);
  }

  if (post.imageDataUrl) {
    const img = document.createElement('img');
    img.className = 'feed-post-image';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.src = post.imageDataUrl;
    body.appendChild(img);
  }

  const footer = document.createElement('div');
  footer.className = 'feed-post-footer';

  const heart = document.createElement('button');
  heart.type = 'button';
  heart.className = 'pf-post-heart' + (post.likedByViewer ? ' liked' : '');
  heart.innerHTML = HEART_ICON;
  const likeCountEl = document.createElement('div');
  likeCountEl.className = 'pf-post-like-count';
  likeCountEl.textContent = post.likesCount > 0 ? formatCount(post.likesCount) : '';
  heart.addEventListener('click', (e) => { e.stopPropagation(); toggleLikePost(post.id, heart, likeCountEl); });
  footer.appendChild(heart);
  footer.appendChild(likeCountEl);

  const commentBtn = document.createElement('button');
  commentBtn.type = 'button';
  commentBtn.className = 'pf-post-comment-btn' + (post.commentsEnabled === false ? ' disabled' : '');
  commentBtn.innerHTML = COMMENT_ICON;
  const commentCountEl = document.createElement('div');
  commentCountEl.className = 'pf-post-comment-count';
  commentCountEl.textContent = post.commentsCount > 0 ? formatCount(post.commentsCount) : '';
  commentBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (post.commentsEnabled === false) { showToast('Comments are turned off for this post.'); return; }
    openComments(post.id, post);
  });
  footer.appendChild(commentBtn);
  footer.appendChild(commentCountEl);

  body.appendChild(footer);
  card.appendChild(body);
  return card;
}

async function loadFollowingFeed(){
  const listEl = document.getElementById('followingFeedList');
  listEl.innerHTML = '<div class="pf-post"><div class="sk-line w80"></div><div class="sk-line w45" style="margin-top:8px"></div><div class="sk-thumb" style="margin-top:10px"></div><div class="sk-inline" style="margin-top:10px"><div class="sk-chip" style="width:52px;height:22px"></div><div class="sk-chip" style="width:52px;height:22px"></div></div></div><div class="pf-post"><div class="sk-line w60"></div><div class="sk-line w80" style="margin-top:8px"></div><div class="sk-inline" style="margin-top:10px"><div class="sk-chip" style="width:52px;height:22px"></div><div class="sk-chip" style="width:52px;height:22px"></div></div></div>';
  try {
    const data = await getJSON('/api/feed/following');
    const posts = data.posts || [];
    listEl.innerHTML = '';
    if (!posts.length) {
      listEl.innerHTML = '<div class="feed-empty">No posts yet from people you follow.</div>';
    } else {
      posts.forEach(p => listEl.appendChild(createFeedPostCard(p)));
    }
  } catch (err) {
    listEl.innerHTML = '<div class="feed-empty">Could not load posts. Try again.</div>';
  }
  refreshFeedBadge(); 
}

let feedBadgeLastAttemptAt = 0;
let feedBadgeRequest = null;
async function refreshFeedBadge(){
  const badge = document.getElementById('feedFabBadge');
  if (!badge) return;
  if (feedBadgeRequest) return feedBadgeRequest;
  if (Date.now() - feedBadgeLastAttemptAt < 120000) return;
  feedBadgeLastAttemptAt = Date.now();
  feedBadgeRequest = getJSON('/api/feed/following/unseen-count').then(data => {
    const count = data.count || 0;
    badge.textContent = count > 0 ? String(count) : '';
    badge.classList.toggle('show', count > 0);
  }).catch(() => {}).finally(() => { feedBadgeRequest = null; });
  return feedBadgeRequest;
}

function initFollowingFeedFab(){
  const fab = document.getElementById('feedFabBtn');
  if (!fab) return;
  fab.style.display = 'flex';
  fab.addEventListener('click', () => {
    document.getElementById('followingFeedOverlay').classList.add('show');
    document.getElementById('feedFabBadge').classList.remove('show'); 
    loadFollowingFeed();
  });
  document.getElementById('followingFeedCloseBtn').addEventListener('click', () => {
    document.getElementById('followingFeedOverlay').classList.remove('show');
  });
  document.getElementById('followingFeedOverlay').addEventListener('click', (e) => {
    if (e.target.id === 'followingFeedOverlay') document.getElementById('followingFeedOverlay').classList.remove('show');
  });
  refreshFeedBadge();
  setInterval(() => { if (!document.hidden) refreshFeedBadge(); }, 120000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshFeedBadge();
  });
}

function createPostCard(post, isOwner){
  const card = document.createElement('div');
  card.className = 'pf-post' + (post.pinnedAt ? ' is-pinned' : '');
  card.id = 'post-' + post.id;
  card.style.position = 'relative';

  if (isOwner && post.promoRestrictedForOwner) {
    const restricted = document.createElement('details');
    restricted.className = 'pf-post-restricted';
    restricted.innerHTML = '<summary>Restricted View</summary><span class="pf-post-restricted-flag" aria-label="Restricted post" title="Restricted post">⚑</span><div class="pf-post-restricted-copy">Users without Premium will never see this post on your profile. <a href="/account#verify">Upgrade to Premium</a> to make it visible to users.</div>';
    card.appendChild(restricted);
  }

  if (post.pinnedAt) {
    const pinnedLabel = document.createElement('div');
    pinnedLabel.className = 'pf-post-pinned-label';
    pinnedLabel.innerHTML = PIN_ICON + '<span>Pinned</span>';
    card.appendChild(pinnedLabel);
  }

  if (post.resharedFrom) {
    const reshareLabel = document.createElement('div');
    reshareLabel.className = 'pf-post-reshare-label';
    reshareLabel.innerHTML = RESHARE_ICON + '<span>Reshared from @' + esc(post.resharedFrom.username) + '</span>';
    reshareLabel.addEventListener('click', () => {
      window.location.href = '/u/' + post.resharedFrom.username + '#post-' + post.resharedFrom.postId;
    });
    card.appendChild(reshareLabel);
  }

  const moreBtn = document.createElement('button');
  moreBtn.type = 'button';
  moreBtn.className = 'pf-post-more-btn';
  moreBtn.setAttribute('aria-label', 'More');
  moreBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>';
  moreBtn.addEventListener('click', () => openPostOptions(post, isOwner, card));
  card.appendChild(moreBtn);

  const textEl = document.createElement('div');
  textEl.className = 'pf-post-text';
  textEl.innerHTML = renderPostText(post.text);
  if (post.text) card.appendChild(textEl);

  if (post.imageDataUrl) {
    const img = document.createElement('img');
    img.className = 'pf-post-image';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.src = post.imageDataUrl;
    img.addEventListener('click', () => openImageLightbox(post.imageDataUrl));
    card.appendChild(img);
  }

  const footer = document.createElement('div');
  footer.className = 'pf-post-footer';
  const heart = document.createElement('button');
  heart.type = 'button';
  heart.className = 'pf-post-heart' + (post.likedByViewer ? ' liked' : '');
  heart.innerHTML = HEART_ICON;
  const countEl = document.createElement('div');
  countEl.className = 'pf-post-like-count';
  countEl.textContent = post.likesCount > 0 ? formatCount(post.likesCount) : '';
  heart.addEventListener('click', () => toggleLikePost(post.id, heart, countEl));
  footer.appendChild(heart);
  footer.appendChild(countEl);

  const commentBtn = document.createElement('button');
  commentBtn.type = 'button';
  commentBtn.className = 'pf-post-comment-btn' + (post.commentsEnabled === false ? ' disabled' : '');
  commentBtn.innerHTML = COMMENT_ICON;
  const commentCountEl = document.createElement('div');
  commentCountEl.className = 'pf-post-comment-count';
  commentCountEl.textContent = post.commentsCount > 0 ? formatCount(post.commentsCount) : '';
  commentCountEl.id = 'commentCount-' + post.id;
  commentCountEl.dataset.raw = post.commentsCount || 0;
  commentBtn.addEventListener('click', () => {
    if (post.commentsEnabled === false) { showToast('Comments are turned off for this post.'); return; }
    openComments(post.id, post);
  });
  footer.appendChild(commentBtn);
  footer.appendChild(commentCountEl);

  if (!post.resharedFrom) {
    const reshareBtn = document.createElement('button');
    reshareBtn.type = 'button';
    const reshareOff = post.reshareEnabled === false;
    reshareBtn.className = 'pf-post-reshare-btn' + (reshareOff ? ' disabled' : '');
    reshareBtn.innerHTML = RESHARE_ICON;
    const reshareCountEl = document.createElement('div');
    reshareCountEl.className = 'pf-post-reshare-count';
    reshareCountEl.textContent = post.reshareCount > 0 ? formatCount(post.reshareCount) : '';
    reshareBtn.addEventListener('click', async () => {
      if (isOwner) { showToast("You can't reshare your own post."); return; }
      if (reshareOff) { showToast('Reshare is turned off for this post.'); return; }
      reshareBtn.disabled = true;
      try {
        await postJSON('/api/posts/' + post.id + '/reshare', {});
        post.reshareCount = (post.reshareCount || 0) + 1;
        reshareCountEl.textContent = formatCount(post.reshareCount);
        reshareBtn.classList.add('reshared');
        showToast('Reshared to your profile.');
      } catch (err) {
        showToast(err.message || 'Could not reshare that post.');
      }
      reshareBtn.disabled = false;
    });
    footer.appendChild(reshareBtn);
    footer.appendChild(reshareCountEl);
  }
  card.appendChild(footer);

  const timeEl = document.createElement('div');
  timeEl.className = 'pf-post-time';
  timeEl.textContent = formatRelativeTime(post.createdAt) + (post.editedAt ? ' · ' : '');
  if (post.editedAt) {
    const editedSpan = document.createElement('span');
    editedSpan.className = 'pf-post-edited';
    editedSpan.textContent = 'Edited';
    timeEl.appendChild(editedSpan);
  }
  card.appendChild(timeEl);

  return card;
}

function visibilityLabel(v){
  return v === 'only_me' ? 'Only Me' : v === 'friends' ? 'Friends' : 'Everyone';
}

function openPostOptions(post, isOwner, cardEl){
  const body = document.getElementById('postOptionsBody');
  body.innerHTML = '';

  if (isOwner) {
    const settingsBtn = document.createElement('button');
    settingsBtn.type = 'button';
    settingsBtn.className = 'post-opt-btn';
    settingsBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06A1.65 1.65 0 004.6 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06A1.65 1.65 0 009 4.6a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg><span>Settings</span>';
    settingsBtn.addEventListener('click', () => openPostSettings(post, cardEl));
    body.appendChild(settingsBtn);

    const visBtn = document.createElement('button');
    visBtn.type = 'button';
    visBtn.className = 'post-opt-btn';
    visBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg><span>Who Can View</span><span class="post-opt-sub">' + visibilityLabel(post.visibility) + '</span>';
    visBtn.addEventListener('click', () => openPostVisibility(post));
    body.appendChild(visBtn);

    const pinBtn = document.createElement('button');
    pinBtn.type = 'button';
    pinBtn.className = 'post-opt-btn';
    pinBtn.innerHTML = PIN_ICON + '<span>' + (post.pinnedAt ? 'Unpin' : 'Pin to Profile') + '</span>';
    pinBtn.addEventListener('click', async () => {
      document.getElementById('postOptionsOverlay').classList.remove('show');
      try {
        const result = await postJSON('/api/posts/' + post.id + '/pin', {});
        showToast(result.pinned ? 'Post pinned.' : 'Post unpinned.');
        if (ownProfile && ownProfile.username) loadPosts(ownProfile.username, true);
      } catch (err) {
        showToast(err.message || 'Could not update that post.');
      }
    });
    body.appendChild(pinBtn);

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'post-opt-btn';
    editBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 013 3L7 19l-4 1 1-4z"/></svg><span>Edit</span>';
    editBtn.addEventListener('click', () => {
      document.getElementById('postOptionsOverlay').classList.remove('show');
      enterEditMode(post, cardEl);
    });
    body.appendChild(editBtn);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'post-opt-btn danger';
    delBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0l-1 14a2 2 0 01-2 2H7a2 2 0 01-2-2L4 6"/></svg><span>Delete</span>';
    delBtn.addEventListener('click', () => {
      document.getElementById('postOptionsOverlay').classList.remove('show');
      openDeleteConfirm(post.id, cardEl);
    });
    body.appendChild(delBtn);
  }

  document.getElementById('postOptionsOverlay').classList.add('show');
}

function openPostSettings(post, cardEl){
  document.getElementById('postOptionsOverlay').classList.remove('show');
  const body = document.getElementById('postSettingsBody');
  body.innerHTML = '';

  function makeToggleRow(label, sub, field, current, onChanged){
    const row = document.createElement('div');
    row.className = 'tfa-toggle-row';
    row.style.marginBottom = '16px';
    const textWrap = document.createElement('div');
    textWrap.innerHTML = '<div class="tfa-toggle-label">' + label + '</div><div class="tfa-toggle-sub">' + sub + '</div>';
    const sw = document.createElement('div');
    sw.className = 'tfa-switch' + (current ? ' on' : '');
    sw.innerHTML = '<div class="tfa-switch-dot"></div>';
    sw.addEventListener('click', async () => {
      const next = !sw.classList.contains('on');
      sw.classList.toggle('on', next);
      textWrap.querySelector('.tfa-toggle-sub').textContent = next ? 'On' : 'Off';
      try {
        await postJSON('/api/posts/' + post.id + '/settings', { [field]: next });
        post[field] = next;
        onChanged(next);
        flashMsg(document.getElementById('postSettingsMsg'), 'Saved.', true);
      } catch (err) {
        sw.classList.toggle('on', !next);
        textWrap.querySelector('.tfa-toggle-sub').textContent = !next ? 'On' : 'Off';
        flashMsg(document.getElementById('postSettingsMsg'), err.message || 'Could not update setting.', false);
      }
    });
    row.appendChild(textWrap);
    row.appendChild(sw);
    body.appendChild(row);
  }

  makeToggleRow(
    'Comments', post.commentsEnabled === false ? 'Off' : 'On', 'commentsEnabled', post.commentsEnabled !== false,
    (next) => {
      const btn = cardEl.querySelector('.pf-post-comment-btn');
      if (btn) btn.classList.toggle('disabled', !next);
    }
  );
  makeToggleRow(
    'Reshare', post.reshareEnabled === false ? 'Off' : 'On', 'reshareEnabled', post.reshareEnabled !== false,
    (next) => {
      const btn = cardEl.querySelector('.pf-post-reshare-btn');
      if (btn) btn.classList.toggle('disabled', !next);
    }
  );

  document.getElementById('postSettingsOverlay').classList.add('show');
}
document.getElementById('postSettingsCloseBtn').addEventListener('click', () => {
  document.getElementById('postSettingsOverlay').classList.remove('show');
});
document.getElementById('postSettingsOverlay').addEventListener('click', (e) => {
  if (e.target.id === 'postSettingsOverlay') document.getElementById('postSettingsOverlay').classList.remove('show');
});

function openPostVisibility(post){
  document.getElementById('postOptionsOverlay').classList.remove('show');
  const body = document.getElementById('postVisBody');
  body.innerHTML = '';
  [['everyone', 'Everyone'], ['friends', 'Friends'], ['only_me', 'Only Me']].forEach(([value, label]) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'post-opt-btn';
    btn.textContent = label;
    if ((post.visibility || 'everyone') === value) {
      const tick = document.createElement('span');
      tick.className = 'opt-tick';
      btn.appendChild(tick);
    }
    btn.addEventListener('click', async () => {
      const original = btn.textContent;
      btn.innerHTML = '<span class="pf-mini-spinner"></span> Saving…';
      try {
        await postJSON('/api/posts/' + post.id + '/visibility', { visibility: value });
        post.visibility = value;
        document.getElementById('postVisibilityOverlay').classList.remove('show');
        showToast('Saved.');
      } catch (err) {
        showToast(err.message || 'Could not update.');
        btn.textContent = original;
      }
    });
    body.appendChild(btn);
  });
  document.getElementById('postVisibilityOverlay').classList.add('show');
}

function openDeleteConfirm(postId, cardEl){
  document.getElementById('postDeleteOverlay').classList.add('show');
  const confirmBtn = document.getElementById('postDeleteConfirmBtn');
  const originalText = confirmBtn.textContent;
  confirmBtn.onclick = async () => {
    confirmBtn.disabled = true;
    confirmBtn.innerHTML = '<span class="btn-spinner-light"></span>Deleting…';
    try {
      await postJSON('/api/posts/' + postId + '/delete', {});
      document.getElementById('postDeleteOverlay').classList.remove('show');
      cardEl.remove();
      if (!document.getElementById('postsList').children.length) {
        document.getElementById('postsList').innerHTML = '<div class="pf-post-empty">No posts yet.</div>';
      }
      showToast('Post deleted.');
    } catch (err) {
      showToast(err.message || 'Could not delete that post.');
    }
    confirmBtn.disabled = false;
    confirmBtn.textContent = originalText;
  };
}
document.getElementById('postOptionsCloseBtn').addEventListener('click', () => {
  document.getElementById('postOptionsOverlay').classList.remove('show');
});
document.getElementById('postOptionsOverlay').addEventListener('click', (e) => {
  if (e.target.id === 'postOptionsOverlay') document.getElementById('postOptionsOverlay').classList.remove('show');
});

function openImageLightbox(src, name){
  document.getElementById('lightboxImg').src = src;
  const dl = document.getElementById('lightboxDownloadBtn');
  dl.href = src;
  dl.download = name || 'photo.jpg';
  document.getElementById('imgLightboxOverlay').classList.add('show');
}
function playDownloadAnimation(btn){
  btn.classList.remove('done');
  btn.classList.add('downloading');
  setTimeout(() => {
    btn.classList.remove('downloading');
    btn.classList.add('done');
    setTimeout(() => btn.classList.remove('done'), 1200);
  }, 600);
}
document.getElementById('lightboxCloseBtn').addEventListener('click', () => {
  document.getElementById('imgLightboxOverlay').classList.remove('show');
});
document.getElementById('imgLightboxOverlay').addEventListener('click', (e) => {
  if (e.target.id === 'imgLightboxOverlay') document.getElementById('imgLightboxOverlay').classList.remove('show');
});
document.getElementById('lightboxDownloadBtn').addEventListener('click', function(){ playDownloadAnimation(this); });
document.getElementById('postVisCloseBtn').addEventListener('click', () => {
  document.getElementById('postVisibilityOverlay').classList.remove('show');
});
document.getElementById('postVisibilityOverlay').addEventListener('click', (e) => {
  if (e.target.id === 'postVisibilityOverlay') document.getElementById('postVisibilityOverlay').classList.remove('show');
});
document.getElementById('postDeleteCancelBtn').addEventListener('click', () => {
  document.getElementById('postDeleteOverlay').classList.remove('show');
});

function enterEditMode(post, cardEl){
  const originalText = post.text || '';
  const originalImage = post.imageDataUrl || null;
  let newImage = originalImage;

  cardEl.innerHTML = '';
  const textarea = document.createElement('textarea');
  textarea.className = 'pf-bio-textarea';
  textarea.rows = 3;
  textarea.maxLength = 2000;
  textarea.value = originalText;
  cardEl.appendChild(textarea);

  let imgPreview = null;
  if (newImage) {
    imgPreview = document.createElement('img');
    imgPreview.className = 'pf-post-image';
    imgPreview.src = newImage;
    cardEl.appendChild(imgPreview);
  }

  const actionsRow = document.createElement('div');
  actionsRow.style.cssText = 'display:flex;align-items:center;gap:8px;margin-top:10px';

  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = 'image/*';
  fileInput.style.display = 'none';

  const photoBtn = document.createElement('button');
  photoBtn.type = 'button';
  photoBtn.className = 'pf-composer-icon-btn';
  photoBtn.innerHTML = CAMERA_ICON;
  photoBtn.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      newImage = await resizeImageFile(file, 900);
      if (!imgPreview) {
        imgPreview = document.createElement('img');
        imgPreview.className = 'pf-post-image';
        cardEl.insertBefore(imgPreview, actionsRow);
      }
      imgPreview.src = newImage;
      checkChanged();
    } catch (err) {
      showToast(err.message || 'Could not read that image.');
    }
  });

  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'pf-composer-send-btn';
  saveBtn.innerHTML = PLANE_ICON;
  saveBtn.disabled = true;

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'mpv-close-text';
  cancelBtn.textContent = 'Cancel';
  cancelBtn.style.marginLeft = '4px';
  cancelBtn.addEventListener('click', () => {
    cardEl.replaceWith(createPostCard(post, true));
  });

  function checkChanged(){
    saveBtn.disabled = textarea.value === originalText && newImage === originalImage;
  }
  textarea.addEventListener('input', checkChanged);
  wireTagTrigger(textarea, { richFormatting: true });
  setupLinkInsertion(textarea);

  saveBtn.addEventListener('click', async () => {
    saveBtn.disabled = true;
    const originalIcon = saveBtn.innerHTML;
    saveBtn.innerHTML = '<span class="pf-mini-spinner"></span>';
    try {
      const payload = { text: textarea.value, taggedUsernames: extractTags(textarea.value) };
      if (newImage !== originalImage) payload.imageDataUrl = newImage;
      const data = await postJSON('/api/posts/' + post.id + '/edit', payload);
      cardEl.replaceWith(createPostCard(data.post, true));
      showToast('Post updated.');
    } catch (err) {
      showToast(err.message || 'Could not save changes.');
      saveBtn.innerHTML = originalIcon;
      saveBtn.disabled = false;
    }
  });

  actionsRow.appendChild(photoBtn);
  actionsRow.appendChild(fileInput);
  actionsRow.appendChild(saveBtn);
  actionsRow.appendChild(cancelBtn);
  cardEl.appendChild(actionsRow);
  textarea.focus();
}

let activeCommentsPostId = null;
let activeCommentsPost = null;
let longPressTimer = null;
let lastLongPressAt = 0;
let replyContext = null;
let loadedCommentsById = {};

function commentAuthorLabel(author){
  if (!author) return 'Someone';
  const name = ((author.firstName || '') + ' ' + (author.lastName || '')).trim();
  return esc(name || ('@' + author.username)) + ((author.isAdmin || author.verified) ? esVbMark(VERIFIED_BADGE, author) : '') + activityCrownMarkup(author.uid);
}

function renderCommentRow(c, postId){
  const row = document.createElement('div');
  row.className = 'comment-row' + (c.hidden ? ' is-hidden' : '') + (c.isOwnComment ? ' own' : '');
  row.dataset.id = c.id;

  const replyMatch = (c.text || '').match(/^\\[\\[reply:([\\w-]+)\\]\\]([\\s\\S]*)$/);
  const replyToId = replyMatch ? replyMatch[1] : null;
  const displayText = replyMatch ? replyMatch[2] : c.text;
  const repliedComment = replyToId ? loadedCommentsById[replyToId] : null;

  const avatar = document.createElement('div');
  avatar.className = 'comment-avatar';
  avatar.dataset.esUid = (c.author && c.author.uid) || '';
  if (c.author && c.author.uid) avatar.setAttribute('data-st-uid', c.author.uid);
  if (c.author && c.author.photoURL) {
    avatar.style.backgroundImage = 'url(' + c.author.photoURL + ')';
  } else {
    avatar.textContent = ((c.author && c.author.firstName && c.author.firstName[0]) || (c.author && c.author.username && c.author.username[0]) || '?').toUpperCase();
  }

  const hasProfile = !!(c.author && c.author.username);
  if (hasProfile) {
    avatar.style.cursor = 'pointer';
    avatar.setAttribute('role', 'link');
    avatar.setAttribute('aria-label', 'Open ' + c.author.username + ' profile');
    avatar.addEventListener('click', (e) => {
      e.stopPropagation();
      if (Date.now() - lastLongPressAt < 800) return;
      goToProfile(c.author.username);
    });
  }

  const body = document.createElement('div');
  body.className = 'comment-body';

  const nameRow = document.createElement('div');
  nameRow.className = 'comment-name-row';
  const nameEl = document.createElement(hasProfile ? 'a' : 'div');
  nameEl.className = 'comment-name';
  nameEl.innerHTML = commentAuthorLabel(c.author);
  if (hasProfile) {
    nameEl.href = '/u/' + encodeURIComponent(c.author.username);
    nameEl.style.cssText = 'cursor:pointer;color:inherit;text-decoration:none;-webkit-tap-highlight-color:transparent';
    nameEl.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (Date.now() - lastLongPressAt < 800) return;
      goToProfile(c.author.username);
    });
  }
  nameRow.appendChild(nameEl);
  if (c.pinned) {
    const pinBadge = document.createElement('span');
    pinBadge.className = 'comment-pin-badge';
    pinBadge.innerHTML = PIN_ICON + '<span>Pinned</span>';
    nameRow.appendChild(pinBadge);
  }
  body.appendChild(nameRow);

  if (repliedComment) {
    const quote = document.createElement('div');
    quote.className = 'comment-quote';
    const quoteName = document.createElement('div');
    quoteName.className = 'comment-quote-name';
    quoteName.textContent = '@' + ((repliedComment.author && repliedComment.author.username) || '');
    const quoteText = document.createElement('div');
    quoteText.className = 'comment-quote-text';
    quoteText.textContent = (repliedComment.text || '').replace(/^\\[\\[reply:[\\w-]+\\]\\]/, '');
    quote.appendChild(quoteName);
    quote.appendChild(quoteText);
    body.appendChild(quote);
  }

  if (c.hidden && (c.isOwnComment || c.canModerate)) {
    const warn = document.createElement('div');
    warn.className = 'comment-hidden-warning';
    warn.textContent = 'This Comment has been Hidden by Owner';
    body.appendChild(warn);
  } else {
    const textEl = document.createElement('div');
    textEl.className = 'comment-text';
    textEl.innerHTML = renderCommentText(displayText);
    body.appendChild(textEl);
  }

  const meta = document.createElement('div');
  meta.className = 'comment-meta';
  const timeEl = document.createElement('div');
  timeEl.className = 'comment-time';
  timeEl.textContent = formatRelativeTime(c.createdAt);
  meta.appendChild(timeEl);

  const likeBtn = document.createElement('button');
  likeBtn.type = 'button';
  likeBtn.className = 'comment-like-btn' + (c.likedByViewer ? ' liked' : '');
  const likeCountSpan = document.createElement('span');
  likeCountSpan.textContent = c.likesCount > 0 ? formatCount(c.likesCount) : '';
  likeBtn.innerHTML = COMMENT_HEART_ICON;
  likeBtn.appendChild(likeCountSpan);
  likeBtn.addEventListener('click', async () => {
    if (likeBtn.disabled) return;
    likeBtn.disabled = true;
    try {
      const data = await postJSON('/api/comments/' + c.id + '/like', {});
      likeBtn.classList.toggle('liked', data.likedByViewer);
      likeCountSpan.textContent = data.likesCount > 0 ? formatCount(data.likesCount) : '';
    } catch (err) {}
    likeBtn.disabled = false;
  });
  meta.appendChild(likeBtn);
  body.appendChild(meta);

  row.appendChild(avatar);
  row.appendChild(body);

  const replyHint = document.createElement('div');
  replyHint.className = 'comment-reply-hint';
  replyHint.innerHTML = REPLY_ICON + '<span>Reply</span>';
  row.appendChild(replyHint);

  wireCommentSwipe(row, c);

  if (c.canModerate) {
    row.style.cursor = 'pointer';
    const startPress = () => {
      longPressTimer = setTimeout(() => { lastLongPressAt = Date.now(); openCommentOptions(c, postId, row); }, 500);
    };
    const cancelPress = () => { clearTimeout(longPressTimer); };
    row.addEventListener('touchstart', startPress, { passive: true });
    row.addEventListener('touchend', cancelPress);
    row.addEventListener('touchmove', cancelPress);
    row.addEventListener('mousedown', startPress);
    row.addEventListener('mouseup', cancelPress);
    row.addEventListener('mouseleave', cancelPress);
  }

  return row;
}

function startReplyToComment(c){
  if (!c.author || !c.author.username) return;
  const input = document.getElementById('commentInput');
  if (!input) return;
  const cleanText = (c.text || '').replace(/^\\[\\[reply:[\\w-]+\\]\\]/, '');
  replyContext = { id: c.id, username: c.author.username, text: cleanText };
  const nameEl = document.getElementById('commentReplyPreviewName');
  const textEl = document.getElementById('commentReplyPreviewText');
  const bar = document.getElementById('commentReplyPreview');
  if (nameEl) nameEl.textContent = 'Replying to @' + c.author.username;
  if (textEl) textEl.textContent = cleanText;
  if (bar) bar.style.display = 'flex';
  input.focus();
}

function cancelReplyToComment(){
  replyContext = null;
  const bar = document.getElementById('commentReplyPreview');
  if (bar) bar.style.display = 'none';
}
document.getElementById('commentReplyPreviewClose').addEventListener('click', cancelReplyToComment);

function wireCommentSwipe(row, c){
  const SWIPE_THRESHOLD = 56;
  const MAX_DRAG = 80;
  let startX = 0, startY = 0, dragX = 0, dragging = false, lockedAxis = null;

  function begin(x, y){
    startX = x; startY = y; dragX = 0; dragging = true; lockedAxis = null;
    row.style.transition = 'none';
  }
  function move(x, y, ev){
    if (!dragging) return;
    const dx = x - startX;
    const dy = y - startY;
    if (!lockedAxis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      lockedAxis = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
      if (lockedAxis === 'v') { dragging = false; return; }
    }
    if (lockedAxis !== 'h') return;
    if (ev && ev.cancelable) ev.preventDefault();
    dragX = Math.max(0, Math.min(MAX_DRAG, dx));
    row.style.transform = 'translateX(' + dragX + 'px)';
    const hint = row.querySelector('.comment-reply-hint');
    if (hint) hint.style.opacity = dragX > 20 ? '1' : '0';
  }
  function end(){
    if (!dragging) { lockedAxis = null; return; }
    dragging = false;
    row.style.transition = 'transform .18s var(--ease)';
    row.style.transform = 'translateX(0)';
    const hint = row.querySelector('.comment-reply-hint');
    if (hint) hint.style.opacity = '0';
    if (dragX >= SWIPE_THRESHOLD) startReplyToComment(c);
    dragX = 0;
    lockedAxis = null;
  }

  row.addEventListener('touchstart', (e) => { const t = e.touches[0]; begin(t.clientX, t.clientY); }, { passive: true });
  row.addEventListener('touchmove', (e) => { const t = e.touches[0]; move(t.clientX, t.clientY, e); }, { passive: false });
  row.addEventListener('touchend', end);
  row.addEventListener('mousedown', (e) => begin(e.clientX, e.clientY));
  row.addEventListener('mousemove', (e) => move(e.clientX, e.clientY, e));
  row.addEventListener('mouseup', end);
  row.addEventListener('mouseleave', () => { if (dragging) end(); });
}

function openCommentOptions(c, postId, rowEl){
  const body = document.getElementById('postOptionsBody');
  body.innerHTML = '';

  const pinBtn = document.createElement('button');
  pinBtn.type = 'button';
  pinBtn.className = 'post-opt-btn';
  pinBtn.innerHTML = PIN_ICON + '<span>' + (c.pinned ? 'Unpin' : 'Pin') + '</span>';
  pinBtn.addEventListener('click', async () => {
    document.getElementById('postOptionsOverlay').classList.remove('show');
    try {
      const result = await postJSON('/api/comments/' + c.id + '/pin', {});
      showToast(result.pinned ? 'Comment pinned.' : 'Comment unpinned.');
      loadComments(postId);
    } catch (err) {
      showToast(err.message || 'Could not update comment.');
    }
  });
  body.appendChild(pinBtn);

  const hideBtn = document.createElement('button');
  hideBtn.type = 'button';
  hideBtn.className = 'post-opt-btn';
  hideBtn.innerHTML = (c.hidden ? UNHIDE_ICON : HIDE_ICON) + '<span>' + (c.hidden ? 'Unhide' : 'Hide') + '</span>';
  hideBtn.addEventListener('click', async () => {
    document.getElementById('postOptionsOverlay').classList.remove('show');
    try {
      const result = await postJSON('/api/comments/' + c.id + '/hide', {});
      showToast(result.hidden ? 'Comment hidden.' : 'Comment unhidden.');
      loadComments(postId);
    } catch (err) {
      showToast(err.message || 'Could not update comment.');
    }
  });
  body.appendChild(hideBtn);

  const delBtn = document.createElement('button');
  delBtn.type = 'button';
  delBtn.className = 'post-opt-btn danger';
  delBtn.innerHTML = TRASH_ICON_SMALL + '<span>Delete</span>';
  delBtn.addEventListener('click', async () => {
    document.getElementById('postOptionsOverlay').classList.remove('show');
    try {
      await postJSON('/api/comments/' + c.id + '/delete', {});
      rowEl.remove();
      const countEl = document.getElementById('commentCount-' + postId);
      if (countEl) {
        const current = Math.max(0, (parseInt(countEl.dataset.raw || '0', 10) || 0) - 1);
        countEl.dataset.raw = current;
        countEl.textContent = current > 0 ? formatCount(current) : '';
      }
      showToast('Comment deleted.');
    } catch (err) {
      showToast(err.message || 'Could not delete comment.');
    }
  });
  body.appendChild(delBtn);

  document.getElementById('postOptionsOverlay').classList.add('show');
}

async function loadComments(postId){
  const listEl = document.getElementById('commentsList');
  listEl.innerHTML = '<div class="pf-post"><div class="sk-line w80"></div><div class="sk-line w45" style="margin-top:8px"></div><div class="sk-thumb" style="margin-top:10px"></div><div class="sk-inline" style="margin-top:10px"><div class="sk-chip" style="width:52px;height:22px"></div><div class="sk-chip" style="width:52px;height:22px"></div></div></div>';
  try {
    const data = await getJSON('/api/posts/' + postId + '/comments');
    const comments = (data.results || []).slice().sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    loadedCommentsById = {};
    comments.forEach(c => { loadedCommentsById[c.id] = c; });
    listEl.innerHTML = '';
    if (!comments.length) {
      listEl.innerHTML = '<div class="comments-empty">No comments yet. Be the first to say something.</div>';
      return;
    }
    comments.forEach(c => listEl.appendChild(renderCommentRow(c, postId)));
    listEl.scrollTop = listEl.scrollHeight;
  } catch (err) {
    listEl.innerHTML = '<div class="comments-empty">Could not load comments.</div>';
  }
}

function openComments(postId, post){
  activeCommentsPostId = postId;
  activeCommentsPost = post || null;
  document.getElementById('commentInput').value = '';
  document.getElementById('commentInput').placeholder = commentInputDefaultPlaceholder;
  document.getElementById('commentSendBtn').disabled = true;
  cancelReplyToComment();
  document.getElementById('commentsOverlay').classList.add('show');
  document.body.style.overflow = 'hidden';
  loadComments(postId);
}
document.getElementById('commentsCloseBtn').addEventListener('click', () => {
  document.getElementById('commentsOverlay').classList.remove('show');
  document.body.style.overflow = '';
  cancelReplyToComment();
});
document.getElementById('commentsOverlay').addEventListener('click', (e) => {
  if (e.target.id === 'commentsOverlay') {
    document.getElementById('commentsOverlay').classList.remove('show');
    document.body.style.overflow = '';
  }
});
const commentInputEl = document.getElementById('commentInput');
const commentSendBtnEl = document.getElementById('commentSendBtn');
const commentInputDefaultPlaceholder = commentInputEl.placeholder;
wireTagTrigger(commentInputEl);
commentSendBtnEl.innerHTML = PLANE_ICON;
commentInputEl.addEventListener('input', () => {
  const text = commentInputEl.value.trim();
  commentSendBtnEl.disabled = !text;
});
commentSendBtnEl.addEventListener('click', async () => {
  const text = commentInputEl.value.trim();
  if (!text || !activeCommentsPostId) return;
  const payloadText = replyContext ? ('[[reply:' + replyContext.id + ']]' + text) : text;
  commentSendBtnEl.disabled = true;
  const originalIcon = commentSendBtnEl.innerHTML;
  commentSendBtnEl.innerHTML = '<span class="pf-mini-spinner"></span>';
  try {
    const data = await postJSON('/api/posts/' + activeCommentsPostId + '/comments', { text: payloadText, taggedUsernames: extractTags(text) });
    commentInputEl.value = '';
    commentInputEl.placeholder = commentInputDefaultPlaceholder;
    cancelReplyToComment();

    if (data.comment) {
      const c = data.comment;
      const normalized = {
        id: c.id, text: c.text, hidden: !!c.hidden, pinned: !!c.pinnedAt, createdAt: c.createdAt,
        isOwnComment: true, likesCount: c.likesCount || 0, likedByViewer: !!c.likedByViewer, author: c.author,
      };
      loadedCommentsById[normalized.id] = normalized;
      const listEl = document.getElementById('commentsList');
      const emptyState = listEl.querySelector('.comments-empty');
      if (emptyState) emptyState.remove();
      listEl.appendChild(renderCommentRow(normalized, activeCommentsPostId));
      listEl.scrollTop = listEl.scrollHeight;
    }

    const countEl = document.getElementById('commentCount-' + activeCommentsPostId);
    if (countEl) {
      const current = (parseInt(countEl.dataset.raw || '0', 10) || 0) + 1;
      countEl.dataset.raw = current;
      countEl.textContent = formatCount(current);
    }
  } catch (err) {
    showToast(err.message || 'Could not add your comment.');
  }
  commentSendBtnEl.innerHTML = originalIcon;
  commentSendBtnEl.disabled = !commentInputEl.value.trim();
});

async function loadPosts(username, isOwner){
  document.getElementById('postsCard').style.display = 'block';
  document.getElementById('postsList').innerHTML = '<div class="pf-post"><div class="sk-line w80"></div><div class="sk-line w45" style="margin-top:8px"></div><div class="sk-thumb" style="margin-top:10px"></div><div class="sk-inline" style="margin-top:10px"><div class="sk-chip" style="width:52px;height:22px"></div><div class="sk-chip" style="width:52px;height:22px"></div></div></div><div class="pf-post"><div class="sk-line w60"></div><div class="sk-line w80" style="margin-top:8px"></div><div class="sk-inline" style="margin-top:10px"><div class="sk-chip" style="width:52px;height:22px"></div><div class="sk-chip" style="width:52px;height:22px"></div></div></div>';
  try {
    const data = await getJSON('/api/posts/user/' + encodeURIComponent(username));
    const posts = data.results || [];
    const listEl = document.getElementById('postsList');
    listEl.innerHTML = '';
    if (!posts.length) {
      listEl.innerHTML = '<div class="pf-post-empty">No posts yet.</div>';
    } else {
      posts.forEach(p => listEl.appendChild(createPostCard(p, isOwner)));
    }
    let cursor = data.nextBefore || null;
    const moreWrap = document.createElement('div');
    moreWrap.style.cssText = 'text-align:center;padding:14px 0';
    listEl.parentNode.querySelectorAll('.pf-loadmore').forEach(n => n.remove());
    if (cursor) {
      const more = document.createElement('button');
      more.type = 'button';
      more.className = 'pf-loadmore';
      more.style.cssText = 'padding:10px 22px;border-radius:999px;border:1px solid var(--accent);background:rgba(0,224,255,.1);color:var(--accent);font-family:inherit;font-weight:700;font-size:.8rem;cursor:pointer;display:inline-flex;align-items:center;gap:8px';
      more.textContent = 'Show more posts';
      more.addEventListener('click', async () => {
        more.disabled = true;
        more.innerHTML = '<span style="width:14px;height:14px;border-radius:50%;border:2px solid rgba(0,224,255,.3);border-top-color:var(--accent);animation:faSpin .6s linear infinite;display:inline-block"></span> Loading';
        try {
          const next = await getJSON('/api/posts/user/' + encodeURIComponent(username) + '?before=' + encodeURIComponent(cursor));
          (next.results || []).forEach(p => listEl.appendChild(createPostCard(p, isOwner)));
          cursor = next.nextBefore || null;
          if (cursor) { more.disabled = false; more.textContent = 'Show more posts'; } else moreWrap.remove();
        } catch (err) {
          more.disabled = false; more.textContent = 'Show more posts';
          showToast(err.message || 'Could not load more posts.');
        }
      });
      moreWrap.appendChild(more);
      listEl.parentNode.insertBefore(moreWrap, listEl.nextSibling);
    }

    const hash = window.location.hash;
    if (hash && hash.startsWith('#post-')) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        setTimeout(() => {
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          target.classList.add('flash-highlight');
          setTimeout(() => target.classList.remove('flash-highlight'), 1800);
        }, 350);
      }
    }
  } catch (err) {
    document.getElementById('postsList').innerHTML = '<div class="pf-post-empty">Could not load posts. Try again.</div>';
  }
}

function setupComposer(){
  const slot = document.getElementById('postComposerSlot');
  const wrap = document.createElement('div');
  wrap.className = 'pf-composer';
  wrap.innerHTML =
    '<div class="pf-composer-row">' +
      '<div class="pf-composer-input-wrap">' +
        '<input type="text" id="pfComposerInput" class="pf-composer-input" maxlength="2000" placeholder="Share something...">' +
        '<button type="button" class="pf-composer-expand-btn" id="pfComposerExpandBtn" aria-label="Open full editor">' + EXPAND_COMPOSER_ICON + '</button>' +
      '</div>' +
      '<button type="button" class="pf-composer-icon-btn" id="pfComposerPhotoBtn" aria-label="Add photo">' + CAMERA_ICON + '</button>' +
      '<button type="button" class="pf-composer-send-btn" id="pfComposerSendBtn" aria-label="Post" disabled>' + PLANE_ICON + '</button>' +
    '</div>';
  slot.appendChild(wrap);

  const input = document.getElementById('pfComposerInput');
  const sendBtn = document.getElementById('pfComposerSendBtn');
  wireTagTrigger(input, { richFormatting: true });
  setupLinkInsertion(input);
  input.addEventListener('input', () => { sendBtn.disabled = !input.value.trim(); });

  async function submitTextPost(text, onDone){
    if (!text.trim()) return;
    onDone.busy(true);
    try {
      const data = await postJSON('/api/posts', { text, taggedUsernames: extractTags(text) });
      input.value = '';
      input.dispatchEvent(new Event('input'));
      textComposeInput.value = '';
      textComposeInput.dispatchEvent(new Event('input'));
      document.getElementById('textComposeOverlay').classList.remove('show');
      document.getElementById('postsList').querySelectorAll('.pf-post-empty').forEach(el => el.remove());
      document.getElementById('postsList').prepend(createPostCard(data.post, true));
    } catch (err) {
      showToast(err.message || 'Could not post that.');
    }
    onDone.busy(false);
  }

  sendBtn.addEventListener('click', async () => {
    const originalIcon = sendBtn.innerHTML;
    await submitTextPost(input.value, {
      busy(v){
        sendBtn.disabled = v;
        sendBtn.innerHTML = v ? '<span class="pf-mini-spinner"></span>' : originalIcon;
        if (!v) sendBtn.disabled = !input.value.trim();
      },
    });
  });

  const expandBtn = document.getElementById('pfComposerExpandBtn');
  const textComposeOverlay = document.getElementById('textComposeOverlay');
  const textComposeInput = document.getElementById('textComposeInput');
  const textComposeSubmitBtn = document.getElementById('textComposeSubmitBtn');
  wireTagTrigger(textComposeInput, { richFormatting: true });
  setupLinkInsertion(textComposeInput);

  function openTextCompose(){
    textComposeInput.value = input.value;
    textComposeInput.dispatchEvent(new Event('input'));
    textComposeSubmitBtn.disabled = !textComposeInput.value.trim();
    textComposeOverlay.classList.add('show');
    setTimeout(() => { textComposeInput.focus(); textComposeInput.setSelectionRange(textComposeInput.value.length, textComposeInput.value.length); }, 50);
  }
  expandBtn.addEventListener('click', openTextCompose);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); openTextCompose(); }
  });

  textComposeInput.addEventListener('input', () => {
    input.value = textComposeInput.value;
    sendBtn.disabled = !input.value.trim();
    textComposeSubmitBtn.disabled = !textComposeInput.value.trim();
  });
  document.getElementById('textComposeCloseBtn').addEventListener('click', () => {
    textComposeOverlay.classList.remove('show');
  });
  textComposeSubmitBtn.addEventListener('click', async () => {
    const originalText = textComposeSubmitBtn.textContent;
    await submitTextPost(textComposeInput.value, {
      busy(v){
        textComposeSubmitBtn.disabled = v;
        textComposeSubmitBtn.innerHTML = v ? '<span class="pf-mini-spinner"></span> Posting…' : originalText;
        if (!v) textComposeSubmitBtn.disabled = !textComposeInput.value.trim();
      },
    });
  });

  const fileInput = document.getElementById('pfPostImageInput');
  document.getElementById('pfComposerPhotoBtn').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await resizeImageFile(file, 900);
      document.getElementById('postComposeImage').src = dataUrl;
      document.getElementById('postComposeImage').dataset.url = dataUrl;
      document.getElementById('postComposeCaption').value = '';
      document.getElementById('postComposeCaption').dispatchEvent(new Event('input'));
      document.getElementById('postComposeOverlay').classList.add('show');
    } catch (err) {
      showToast(err.message || 'Could not read that image.');
    }
  });

  const captionInput = document.getElementById('postComposeCaption');
  wireTagTrigger(captionInput, { richFormatting: true });
  setupLinkInsertion(captionInput);
  document.getElementById('postComposeCloseBtn').addEventListener('click', () => {
    document.getElementById('postComposeOverlay').classList.remove('show');
  });
  document.getElementById('postComposeSubmitBtn').addEventListener('click', async () => {
    const btn = document.getElementById('postComposeSubmitBtn');
    btn.disabled = true;
    const originalText = btn.textContent;
    btn.innerHTML = '<span class="pf-mini-spinner"></span> Posting…';
    try {
      const imageDataUrl = document.getElementById('postComposeImage').dataset.url;
      const caption = captionInput.value;
      const data = await postJSON('/api/posts', { text: caption, imageDataUrl, taggedUsernames: extractTags(caption) });
      document.getElementById('postComposeOverlay').classList.remove('show');
      document.getElementById('postsList').querySelectorAll('.pf-post-empty').forEach(el => el.remove());
      document.getElementById('postsList').prepend(createPostCard(data.post, true));
    } catch (err) {
      showToast(err.message || 'Could not post that.');
    }
    btn.textContent = originalText;
    btn.disabled = false;
  });
}

let flistData = [];
let flistNext = null;
let flistBase = '';
let flistRun = 0;
let flistLoading = null;
function flistLoadMore(){
  if (flistNext === null) return Promise.resolve();
  if (flistLoading) return flistLoading;
  const run = flistRun;
  const job = getJSON(flistBase + '&limit=40&offset=' + flistNext).then((data) => {
    if (run !== flistRun) return;
    flistData = flistData.concat(data.results || []);
    flistNext = data.nextOffset ?? null;
  }).finally(() => { if (flistLoading === job) flistLoading = null; });
  flistLoading = job;
  return job;
}
function flistApplyFilter(){
  const q = document.getElementById('flistSearch').value.trim().toLowerCase();
  flistRender(q ? flistData.filter(u => (u.username || '').toLowerCase().includes(q)) : flistData);
}
function flistRenderRow(u){
  const row = document.createElement('div');
  row.className = 'flist-row';
  const avatar = document.createElement('div');
  avatar.className = 'flist-avatar';
  avatar.dataset.esUid = (u && u.uid) || '';
  if (u.uid) avatar.setAttribute('data-st-uid', u.uid);
  if (u.photoURL) {
    avatar.style.backgroundImage = 'url(' + u.photoURL + ')';
  } else {
    avatar.textContent = ((u.firstName || '')[0] || (u.username || '?')[0] || '?').toUpperCase();
  }
  const info = document.createElement('div');
  info.className = 'flist-info';
  const name = document.createElement('div');
  name.className = 'flist-name';
  name.innerHTML = esc((u.firstName || u.lastName) ? ((u.firstName || '') + ' ' + (u.lastName || '')).trim() : ('@' + u.username)) + ((u.isAdmin || u.verified) ? esVbMark(VERIFIED_BADGE, u) : '') + activityCrownMarkup(u.uid);
  const uname = document.createElement('div');
  uname.className = 'flist-username';
  uname.textContent = '@' + u.username;
  info.appendChild(name);
  info.appendChild(uname);
  row.appendChild(avatar);
  row.appendChild(info);
  row.addEventListener('click', () => openMiniPreview(u.username));
  return row;
}
function flistRender(list){
  const listEl = document.getElementById('flistList');
  listEl.innerHTML = '';
  if (!list.length) listEl.innerHTML = '<div class="flist-empty">Nobody to show here yet.</div>';
  else list.forEach(u => listEl.appendChild(flistRenderRow(u)));
  if (flistNext === null) return;
  const more = document.createElement('button');
  more.type = 'button';
  more.className = 'flist-followall';
  more.style.cssText = 'display:flex;margin:12px auto 0';
  more.textContent = 'Load more';
  more.addEventListener('click', () => {
    more.disabled = true;
    more.textContent = 'Loading...';
    flistLoadMore().then(flistApplyFilter).catch(() => { more.disabled = false; more.textContent = 'Load more'; });
  });
  listEl.appendChild(more);
}
async function openFlist(type, username){
  const overlay = document.getElementById('flistOverlay');
  document.getElementById('flistTitle').textContent = type === 'following' ? 'Following' : 'Followers';
  document.getElementById('flistSearch').value = '';
  document.getElementById('flistList').innerHTML = '<div class="sk-stack"><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div></div>';
  const fa = document.getElementById('flistFollowAll');
  fa.hidden = !(type === 'followers' && !username && ownProfile?.isAdmin);
  fa.querySelector('.fa-t').textContent = 'Follow All';
  overlay.classList.add('show');
  try {
    const url = '/api/follow/list?type=' + type + (username ? '&username=' + encodeURIComponent(username) : '');
    const run = ++flistRun;
    flistLoading = null;
    flistNext = null;
    flistBase = url;
    const data = await getJSON(url + '&limit=40');
    if (run !== flistRun) return;
    flistData = data.results || [];
    flistNext = data.nextOffset ?? null;
    flistRender(flistData);
  } catch (err) {
    if (err.message === 'User restricted view.') {
      overlay.classList.remove('show');
      showToast('User restricted view.');
      return;
    }
    document.getElementById('flistList').innerHTML = '<div class="flist-empty">Could not load the list. Try again.</div>';
  }
}
document.getElementById('flistFollowAll').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  const label = btn.querySelector('.fa-t');
  btn.classList.add('busy');
  let done = 0, total = 0, restart = true;
  try {
    for (;;) {
      const d = await postJSON('/api/follow-all', { restart });
      restart = false;
      total = d.total || total;
      done += d.followed || 0;
      label.textContent = total ? 'Following ' + done + ' of ' + total : 'Follow All';
      if (d.done) break;
    }
    showToast(total ? 'You now follow ' + done + ' more ' + (done === 1 ? 'person' : 'people') + '.' : 'You already follow everyone.');
    try { const st = await getJSON('/api/follow/stats'); const n = st.following ?? st.followingCount; if (n != null) document.getElementById('pfFollowing').textContent = formatCount(n); } catch (err) { /* the number updates next visit */ }
  } catch (err) {
    showToast(err.message || 'Could not follow everyone. Try again.');
  }
  label.textContent = 'Follow All';
  btn.classList.remove('busy');
});
document.getElementById('flistCloseBtn').addEventListener('click', () => {
  document.getElementById('flistOverlay').classList.remove('show');
});
document.getElementById('flistOverlay').addEventListener('click', (e) => {
  if (e.target.id === 'flistOverlay') document.getElementById('flistOverlay').classList.remove('show');
});
document.getElementById('flistSearch').addEventListener('input', async (e) => {
  flistApplyFilter();
  if (!e.target.value.trim()) return;
  const run = flistRun;
  try {
    while (run === flistRun && flistNext !== null && e.target.value.trim()) await flistLoadMore();
  } catch (err) { return; }
  if (run === flistRun) flistApplyFilter();
});

function mpvBadgeRing(user){
  import('/profile-badge-ring.js?v=9').then((m) => {
    const av = document.getElementById('mpvAvatar');
    if (user && user.uid) {
      m.attachBadgeRing(av, {
        uid: user.uid,
        playerName: [user.firstName, user.lastName].filter(Boolean).join(' ') || user.username,
        onBadgeTap: () => openPlayerRatingsCard(user),
      });
    } else {
      m.clearBadgeRing(av);
    }
  }).catch(() => {});
}
async function openMiniPreview(username){
  const overlay = document.getElementById('mpvOverlay');
  mpvBadgeRing(null);
  const previewAvatar = document.getElementById('mpvAvatar');
  const oldStatsHitArea = previewAvatar.querySelector('.mpv-avatar-stats-hitarea');
  if (oldStatsHitArea) oldStatsHitArea.remove();
  previewAvatar.style.cursor = '';
  document.getElementById('mpvName').innerHTML = 'Loading…';
  document.getElementById('mpvUsername').textContent = '';
  previewAvatar.style.backgroundImage = '';
  previewAvatar.textContent = '-';
  document.getElementById('mpvFollowers').textContent = '0';
  document.getElementById('mpvFollowing').textContent = '0';
  document.getElementById('mpvLikes').textContent = '0';
  overlay.classList.add('show');
  try {
    const u = await getJSON('/api/users/' + encodeURIComponent(username) + '/public');
    const avatar = previewAvatar;
    if (u.uid) { avatar.setAttribute('data-st-uid', u.uid); avatar.dataset.esUid = u.uid; }
    if (u.photoURL) {
      avatar.style.backgroundImage = 'url(' + u.photoURL + ')';
      avatar.textContent = '';
    } else {
      avatar.textContent = ((u.firstName || '')[0] || (u.username || '?')[0] || '?').toUpperCase();
    }
    document.getElementById('mpvName').innerHTML = esc((u.firstName || u.lastName) ? ((u.firstName || '') + ' ' + (u.lastName || '')).trim() : ('@' + u.username)) + ((u.isAdmin || u.verified) ? esVbMark(VERIFIED_BADGE, u) : '') + activityCrownMarkup(u.uid);
    document.getElementById('mpvUsername').textContent = '@' + u.username;
    document.getElementById('mpvFollowers').textContent = formatCount(u.followers ?? 0);
    document.getElementById('mpvFollowing').textContent = formatCount(u.following ?? 0);
    document.getElementById('mpvLikes').textContent = formatCount(u.likes ?? 0);
    document.getElementById('mpvViewBtn').onclick = () => { window.location.href = '/u/' + encodeURIComponent(u.username); };
    if (u.isViewerLoggedIn && u.uid) {
      const statsHitArea = document.createElement('button');
      statsHitArea.type = 'button';
      statsHitArea.className = 'mpv-avatar-stats-hitarea';
      statsHitArea.setAttribute('aria-label', 'View ' + (u.username || 'player') + ' game rating breakdown');
      statsHitArea.title = 'Tap to view this player’s game rating breakdown';
      statsHitArea.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        openPlayerRatingsCard(u);
      });
      avatar.appendChild(statsHitArea);
      avatar.style.cursor = 'pointer';
      mpvBadgeRing(u);
    }
  } catch (err) {
    document.getElementById('mpvName').textContent = 'Could not load this profile.';
  }
}
document.getElementById('mpvCloseBtn').addEventListener('click', () => {
  document.getElementById('mpvOverlay').classList.remove('show');
});
document.getElementById('mpvOverlay').addEventListener('click', (e) => {
  if (e.target.id === 'mpvOverlay') document.getElementById('mpvOverlay').classList.remove('show');
});

const PHOTO_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
let ownProfile = null;

async function openPlayerRatingsCard(user, { selfEndpoint = false } = {}){
  if (!user || !user.uid) return;
  const isSelf = !!(user.isSelf || (ownProfile && ownProfile.uid && ownProfile.uid === user.uid));
  try {
    const { openPlayerCard } = await import('/player-card.js');
    openPlayerCard({
      uid: user.uid,
      name: [user.firstName, user.lastName].filter(Boolean).join(' ') || user.username,
      username: user.username,
      photo: user.showProfilePhoto === false ? null : (user.photoURL || user.photo || null),
      verified: !!(user.isAdmin || user.verified),
    }, {
      url: selfEndpoint ? '/api/profile/game-stats' : '/api/profile/game-stats/' + encodeURIComponent(user.uid),
      editUrl: isSelf ? '/account' : undefined,
    });
  } catch (err) {
    showToast(isSelf ? 'Could not open your game stats. Please try again.' : 'Could not open this player’s game stats. Please try again.');
  }
}

function resizeImageFile(file, maxDim){
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > height && width > maxDim) { height = Math.round(height * (maxDim / width)); width = maxDim; }
        else if (height > maxDim) { width = Math.round(width * (maxDim / height)); height = maxDim; }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => reject(new Error('Could not read that image.'));
      img.src = e.target.result;
    };
    reader.onerror = () => reject(new Error('Could not read that image.'));
    reader.readAsDataURL(file);
  });
}

function photoCooldownDaysLeft(){
  if (!ownProfile || !ownProfile.lastPhotoChangeAt) return 0;
  const elapsed = Date.now() - ownProfile.lastPhotoChangeAt;
  return Math.max(0, Math.ceil((PHOTO_COOLDOWN_MS - elapsed) / (24 * 60 * 60 * 1000)));
}

let openOwnGameStats = null;
document.getElementById('pfAvatarWrap').addEventListener('click', (e) => {
  if (!e.target.closest('.pf-avatar-edit-badge') || !ownProfile) return;
  const daysLeft = photoCooldownDaysLeft();
  if (daysLeft > 0) {
    showToast('You can change your profile picture again in ' + daysLeft + ' day' + (daysLeft === 1 ? '' : 's') + '.');
    return;
  }
  document.getElementById('pfAvatarInput').click();
});

document.getElementById('pfAvatarInput').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file || !ownProfile) return;
  const wrap = document.getElementById('pfAvatarWrap');
  wrap.classList.add('uploading');
  try {
    const dataUrl = await resizeImageFile(file, 320);
    const res = await fetch('/api/profile/photo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ photoDataUrl: dataUrl }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Could not update your profile picture.');
    ownProfile.photoURL = dataUrl;
    ownProfile.lastPhotoChangeAt = Date.now();
    setAvatar(ownProfile);
    wrap.classList.remove('uploading');
    wrap.classList.add('uploaded');
    setTimeout(() => wrap.classList.remove('uploaded'), 1500);
  } catch (err) {
    wrap.classList.remove('uploading');
    showToast(err.message || 'Could not update your profile picture.');
  }
});

(async function(){
  const path = window.location.pathname;
  const match = path.startsWith('/u/') ? [null, path.slice(3).split('/')[0]] : null;

  if (match) {
    let user;
    try {
      user = await getJSON('/api/users/' + encodeURIComponent(match[1]) + '/public');
    } catch (err) {
      window.location.href = '/';
      return;
    }
    document.getElementById('pfLoader').style.display = 'none';
    document.getElementById('pfWrap').style.display = 'block';
    setAvatar(user);
    setProfileAvatarCrown(user.uid, !!user.isSelf);
    if (user.isViewerLoggedIn && user.uid) import('/profile-badge-ring.js?v=9').then((m) => m.attachBadgeRing(document.getElementById('pfAvatarWrap'), {
      uid: user.uid,
      playerName: [user.firstName, user.lastName].filter(Boolean).join(' ') || user.username,
      onBadgeTap: () => openPlayerRatingsCard(user),
    })).catch(() => {});
    const statsHitArea = user.isViewerLoggedIn && user.uid ? document.createElement('button') : null;
    if (statsHitArea) {
      statsHitArea.type = 'button';
      statsHitArea.className = 'pf-avatar-stats-hitarea';
      statsHitArea.setAttribute('aria-label', 'View ' + (user.username || 'player') + ' game rating breakdown');
      statsHitArea.title = 'Tap to view this player’s game rating breakdown';
      document.getElementById('pfAvatarWrap').appendChild(statsHitArea);
      statsHitArea.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        openPlayerRatingsCard(user);
      });
    }
    if (window.EsStatus) {
      EsStatus.init();
      EsStatus.ring(document.getElementById('pfAvatar'), user.uid, statsHitArea || document.getElementById('pfAvatarWrap'));
    }
    document.getElementById('pfName').innerHTML =
      (((user.firstName || '') + ' ' + (user.lastName || '')).trim() || ('@' + user.username)) +
      ((user.isAdmin || user.verified) ? esVbMark(VERIFIED_BADGE, user) : '') + diamondBadgeMarkup(user.diamondBadge);
    document.getElementById('pfUsername').textContent = '@' + user.username;
    addGetVerifiedButton(user);
    setupAltUsernames(user.altUsernames);
    document.getElementById('pfFollowing').textContent = formatCount(user.following ?? 0);
    renderAchievementsSection(user.uid, !!user.isSelf);
    document.getElementById('pfFollowers').textContent = formatCount(user.followers ?? 0);
    document.getElementById('pfLikes').textContent = formatCount(user.likes ?? 0);

    if (user.bio) {
      const bioEl = document.getElementById('pfBio');
      bioEl.textContent = user.bio;
      bioEl.style.display = 'block';
    }

    const statusEl = document.getElementById('pfStatus');
    if (user.lastActiveAt) {
      const isActiveNow = Date.now() - user.lastActiveAt < 5 * 60 * 1000;
      if (isActiveNow) {
        statusEl.innerHTML = '<span class="pf-status-dot"></span>Active now';
        statusEl.classList.add('active');
      } else if (user.lastSeenMode === 'recently') {
        statusEl.textContent = 'Last seen recently';
      } else {
        statusEl.textContent = 'Last seen ' + formatRelativeTime(user.lastActiveAt);
      }
      statusEl.style.display = 'flex';
    }

    if (!user.isSelf) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pf-follow-btn';
      btn._followsYou = !!user.followsYou;
      setFollowBtn(btn, !!user.isFollowing, btn._followsYou);
      btn.addEventListener('click', async () => {
        if (!user.isViewerLoggedIn) {
          openSignInModal(window.location.pathname);
          return;
        }
        const wasFollowing = btn.classList.contains('following');
        await toggleFollow(user.uid, btn);
        const nowFollowing = btn.classList.contains('following');
        if (!wasFollowing && nowFollowing && user.locked) {
          try {
            const refreshed = await getJSON('/api/users/' + encodeURIComponent(user.username) + '/public');
            if (!refreshed.locked) {
              user.locked = false;
              const lockedCard = document.getElementById('pfLockedCard');
              if (lockedCard) lockedCard.remove();
              loadPosts(user.username, !!user.isSelf);
            }
          } catch (err) {}
        }
      });
      document.getElementById('pfActionSlot').appendChild(btn);
      // Chat shortcut: only between friends (mutual follow), never for anyone else.
      const chatBtn = document.createElement('button');
      chatBtn.type = 'button';
      chatBtn.className = 'pf-chat-btn';
      chatBtn.setAttribute('aria-label', 'Message @' + user.username);
      chatBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 01-11.6 7.1L4 20.5l1.4-4.7A8 8 0 1121 12z"/></svg>';
      chatBtn.addEventListener('click', () => { if (window.EsChats) window.EsChats.open({ uid: user.uid }); });
      const syncChatBtn = () => {
        const isFriend = !!(user.isViewerLoggedIn && btn.classList.contains('friends'));
        chatBtn.hidden = !isFriend;
        document.getElementById('pfActionSlot').classList.toggle('pf-has-chat', isFriend);
      };
      document.getElementById('pfActionSlot').appendChild(chatBtn);
      new MutationObserver(syncChatBtn).observe(btn, { attributes: true, attributeFilter: ['class'] });
      syncChatBtn();
    }

    if (!user.isViewerLoggedIn) {
      const guestBanner = document.createElement('div');
      guestBanner.className = 'pf-locked-card';
      guestBanner.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 018 0v3"/></svg>' +
        '<div><b>You are browsing as a guest.</b><br>Sign in to follow, like, and comment.</div>';
      guestBanner.style.cursor = 'pointer';
      guestBanner.addEventListener('click', () => openSignInModal(window.location.pathname));
      document.getElementById('pfInfoSlot').appendChild(guestBanner);
    }

    if (user.followersRestricted) {
      document.getElementById('pfFollowersBtn').addEventListener('click', () => showToast('User restricted view.'));
    } else {
      document.getElementById('pfFollowersBtn').classList.add('tappable');
      document.getElementById('pfFollowersBtn').addEventListener('click', () => openFlist('followers', user.username));
    }
    if (user.followingRestricted) {
      document.getElementById('pfFollowingBtn').addEventListener('click', () => showToast('User restricted view.'));
    } else {
      document.getElementById('pfFollowingBtn').classList.add('tappable');
      document.getElementById('pfFollowingBtn').addEventListener('click', () => openFlist('following', user.username));
    }

    if (user.locked) {
      const lockedCard = document.createElement('div');
      lockedCard.className = 'pf-locked-card';
      lockedCard.id = 'pfLockedCard';
      lockedCard.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 018 0v3"/></svg>' +
        '<div><b>This profile is locked.</b><br>Only friends who follow each other can view posts.</div>';
      document.getElementById('pfInfoSlot').appendChild(lockedCard);
    } else {
      loadPosts(user.username, !!user.isSelf);
    }
    return;
  }

  let profile;
  try {
    profile = await getJSON('/api/profile');
  } catch (err) {
    window.location.href = '/login';
    return;
  }
  ownProfile = profile;
  document.getElementById('pfLoader').style.display = 'none';
    document.getElementById('pfWrap').style.display = 'block';
  document.getElementById('pfAvatarWrap').classList.add('editable');
  const editBadge = document.createElement('div');
  editBadge.className = 'pf-avatar-edit-badge';
  editBadge.setAttribute('role', 'button');
  editBadge.setAttribute('tabindex', '0');
  editBadge.setAttribute('aria-label', 'Change profile picture');
  editBadge.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 013 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>';
  document.getElementById('pfAvatarWrap').appendChild(editBadge);
  editBadge.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      document.getElementById('pfAvatarInput').click();
    }
  });
  setAvatar(profile);
  setProfileAvatarCrown(profile.uid, true);
  renderAchievementsSection(profile.uid, true);
  import('/profile-badge-ring.js?v=9').then((m) => m.attachBadgeRing(document.getElementById('pfAvatarWrap'), {
    playerName: [profile.firstName, profile.lastName].filter(Boolean).join(' ') || profile.username,
    onBadgeTap: () => openPlayerRatingsCard(profile, { selfEndpoint: true }),
  })).catch(() => {});
  const statsAvatar = document.getElementById('pfAvatar');
  const statsHitArea = document.createElement('button');
  statsHitArea.type = 'button';
  statsHitArea.className = 'pf-avatar-stats-hitarea';
  statsHitArea.setAttribute('aria-label', 'View your overall game stats');
  statsHitArea.title = 'Tap to view your overall game stats';
  document.getElementById('pfAvatarWrap').insertBefore(statsHitArea, editBadge);
  openOwnGameStats = (e) => {
    e.preventDefault();
    e.stopPropagation();
    openPlayerRatingsCard(profile, { selfEndpoint: true });
  };
  statsHitArea.addEventListener('click', openOwnGameStats);
  if (window.EsStatus) {
    EsStatus.init({ me: profile });
    EsStatus.ring(statsAvatar, profile.uid, statsHitArea);
    window.addEventListener('es-status-changed', function(){ EsStatus.ring(statsAvatar, profile.uid, statsHitArea); });
    const stParams = new URLSearchParams(location.search);
    if (stParams.get('status') === 'mine') {
      stParams.delete('status');
      history.replaceState(null, '', location.pathname + (stParams.toString() ? '?' + stParams.toString() : '') + location.hash);
      EsStatus.openMine();
    }
  }
  document.getElementById('pfName').innerHTML =
    (((profile.firstName || '') + ' ' + (profile.lastName || '')).trim() || 'Unnamed') +
    ((profile.isAdmin || profile.verified) ? esVbMark(VERIFIED_BADGE, profile) : '') + diamondBadgeMarkup(profile.diamondBadge);
  document.getElementById('pfUsername').textContent = profile.username ? ('@' + profile.username) : profile.email;
  addGetVerifiedButton({ ...profile, isSelf: true });
  setupAltUsernames(profile.altUsernames);
  const bioEl = document.getElementById('pfBio');
  if (profile.bio) {
    bioEl.textContent = profile.bio;
    bioEl.style.display = 'block';
  }
  const bioCard = document.createElement('div');
  bioCard.className = 'tfa-card';
  bioCard.id = 'bioCard';
  bioCard.innerHTML =
    '<div class="tfa-header" id="bioHeader">' +
      '<svg class="tfa-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/></svg>' +
      '<div class="tfa-header-title">Bio</div>' +
      '<svg class="tfa-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>' +
    '</div>' +
    '<div class="tfa-body"><div class="tfa-body-inner">' +
      '<textarea id="pfBioInput" class="pf-bio-textarea" maxlength="1000" rows="3" placeholder="Tell people a bit about yourself...">' +
        (profile.bio || '').replace(/</g, '&lt;') +
      '</textarea>' +
      '<div class="pf-bio-row">' +
        '<div class="pf-bio-count" id="pfBioCount">' + (profile.bio || '').length + ' / 1000</div>' +
        '<button type="button" class="pf-bio-save" id="pfBioSave" disabled>Save Changes</button>' +
      '</div>' +
    '</div></div>';
  document.getElementById('pfBioSlot').appendChild(bioCard);
  document.getElementById('bioHeader').addEventListener('click', () => {
    document.getElementById('bioCard').classList.toggle('open');
  });
  const bioInput = document.getElementById('pfBioInput');
  const bioSaveBtn = document.getElementById('pfBioSave');
  const bioCountEl = document.getElementById('pfBioCount');
  bioInput.addEventListener('input', () => {
    bioCountEl.textContent = bioInput.value.length + ' / 1000';
    bioSaveBtn.disabled = bioInput.value === (profile.bio || '');
  });
  bioSaveBtn.addEventListener('click', async () => {
    bioSaveBtn.disabled = true;
    bioSaveBtn.textContent = 'Saving…';
    try {
      await postJSON('/api/update-profile', { bio: bioInput.value });
      profile.bio = bioInput.value;
      if (profile.bio) {
        bioEl.textContent = profile.bio;
        bioEl.style.display = 'block';
      } else {
        bioEl.textContent = '';
        bioEl.style.display = 'none';
      }
      showToast('Bio updated.');
    } catch (err) {
      showToast(err.message || 'Could not save bio.');
      bioSaveBtn.disabled = false;
    }
    bioSaveBtn.textContent = 'Save Changes';
  });

  document.getElementById('pfViewAsBtn').style.display = 'flex';
  document.getElementById('pfViewAsBtn').addEventListener('click', () => {
    const vaAvatar = document.getElementById('vaAvatar');
    vaAvatar.setAttribute('data-st-self', '1');
    vaAvatar.setAttribute('data-st-noclick', '1');
    if (ownProfile.photoURL) {
      vaAvatar.style.backgroundImage = 'url(' + ownProfile.photoURL + ')';
      vaAvatar.textContent = '';
    } else {
      vaAvatar.style.backgroundImage = '';
      vaAvatar.textContent = (((ownProfile.firstName || '')[0] || '') + ((ownProfile.lastName || '')[0] || '')) || 'U';
    }
    document.getElementById('vaName').innerHTML =
      (((ownProfile.firstName || '') + ' ' + (ownProfile.lastName || '')).trim() || ('@' + ownProfile.username)) +
      ((ownProfile.isAdmin || ownProfile.verified) ? esVbMark(VERIFIED_BADGE, ownProfile) : '') + activityCrownMarkup(ownProfile.uid, true);
    document.getElementById('vaUsername').textContent = ownProfile.username ? ('@' + ownProfile.username) : '';

    const vaBioEl = document.getElementById('vaBio');
    if (ownProfile.bio) {
      vaBioEl.textContent = ownProfile.bio;
      vaBioEl.style.display = 'block';
    } else {
      vaBioEl.style.display = 'none';
    }

    const vaStatusEl = document.getElementById('vaStatus');
    const showActive = ownProfile.showActiveStatus !== false;
    const showLast = ownProfile.showLastSeen !== false;
    if (!showActive && !showLast) {
      vaStatusEl.style.display = 'none';
    } else if (ownProfile.lastActiveAt) {
      const isActiveNow = showActive && Date.now() - ownProfile.lastActiveAt < 5 * 60 * 1000;
      if (isActiveNow) {
        vaStatusEl.innerHTML = '<span class="pf-status-dot"></span>Active now';
        vaStatusEl.classList.add('active');
      } else if (!showLast) {
        vaStatusEl.classList.remove('active');
        vaStatusEl.textContent = 'Last seen recently';
      } else {
        vaStatusEl.classList.remove('active');
        vaStatusEl.textContent = 'Last seen ' + formatRelativeTime(ownProfile.lastActiveAt);
      }
      vaStatusEl.style.display = 'flex';
    } else {
      vaStatusEl.style.display = 'none';
    }

    document.getElementById('vaFollowers').textContent = document.getElementById('pfFollowers').textContent;
    document.getElementById('vaFollowing').textContent = document.getElementById('pfFollowing').textContent;
    document.getElementById('vaLikes').textContent = document.getElementById('pfLikes').textContent;
    document.getElementById('viewAsOverlay').classList.add('show');
  });
  document.getElementById('vaCloseBtn').addEventListener('click', () => {
    document.getElementById('viewAsOverlay').classList.remove('show');
  });
  document.getElementById('viewAsOverlay').addEventListener('click', (e) => {
    if (e.target.id === 'viewAsOverlay') document.getElementById('viewAsOverlay').classList.remove('show');
  });

  document.getElementById('pfFollowingBtn').classList.add('tappable');
  document.getElementById('pfFollowersBtn').classList.add('tappable');
  document.getElementById('pfFollowingBtn').addEventListener('click', () => openFlist('following'));
  document.getElementById('pfFollowersBtn').addEventListener('click', () => openFlist('followers'));

  const infoCard = document.createElement('div');
  infoCard.className = 'acc-card pf-info-card';
  const emailFieldHtml = profile.email
    ? '<div class="field"><label>Email</label><input type="email" value="' + profile.email.replace(/"/g, '&quot;') + '" disabled></div>'
    : profile.telegramId
      ? '<div class="field"><label>Telegram ID</label><input type="text" value="' + String(profile.telegramId).replace(/"/g, '&quot;') + '" disabled>' +
        '<a href="/account#addEmail" class="acc-inline-link">Add Email</a></div>'
      : profile.githubLogin
        ? '<div class="field"><label>GitHub</label><input type="text" value="@' + String(profile.githubLogin).replace(/"/g, '&quot;') + '" disabled>' +
          '<a href="/account#addEmail" class="acc-inline-link">Add Email</a></div>'
        : '<div class="field"><label>Email</label><input type="email" value="" disabled></div>';
  infoCard.innerHTML =
    '<div class="acc-card-title">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>' +
      'Profile Information' +
      '<svg class="pf-lock" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 018 0v3"/></svg>' +
    '</div>' +
    '<div class="field-row">' +
      '<div class="field"><label>First Name</label><input type="text" value="' + (profile.firstName || '').replace(/"/g, '&quot;') + '" disabled></div>' +
      '<div class="field"><label>Last Name</label><input type="text" value="' + (profile.lastName || '').replace(/"/g, '&quot;') + '" disabled></div>' +
    '</div>' +
    emailFieldHtml;
  document.getElementById('pfInfoSlot').appendChild(infoCard);

  const hint = document.createElement('div');
  hint.className = 'pf-edit-hint';
  hint.innerHTML = 'To edit, go to <a href="/account" class="pf-edit-link">Account Settings</a>.';
  document.getElementById('pfInfoSlot').appendChild(hint);

  try {
    const stats = await getJSON('/api/follow/stats');
    document.getElementById('pfFollowing').textContent = formatCount(stats.following ?? 0);
    document.getElementById('pfFollowers').textContent = formatCount(stats.followers ?? 0);
    document.getElementById('pfLikes').textContent = formatCount(stats.likes ?? 0);
  } catch (err) {}

  setupComposer();
  if (profile.username) loadPosts(profile.username, true);
  initFollowingFeedFab();
})();
</script>
</body>
</html>`;
}
