import { siteHeadFor, ASSET_VERSION } from "../config/site.js";
import { renderSiteFooter } from "./site-footer.js";
import { VERIFICATION_PRICE_NGN, VERIFICATION_ROLLOVER_PRICE_NGN } from "../services/paystack.js";

export function renderAccount(cfg) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
${cfg.devToolsBlock || ""}
<script nonce="__CSP_NONCE__">document.documentElement.setAttribute("data-theme", localStorage.getItem("theme")||"dark");</script>
<meta name="viewport" content="width=device-width,initial-scale=1">
${siteHeadFor("account")}
<script nonce="__CSP_NONCE__">(function(){var m=document.getElementById("themeColorMeta");if(m)m.setAttribute("content",document.documentElement.getAttribute("data-theme")==="light"?"#F5F6FA":"#0A0A0F");})();</script>
<script nonce="__CSP_NONCE__" src="/interactive.js" defer></script>
<script nonce="__CSP_NONCE__" src="/push-client.js" defer></script>
<title>ES TEAMS TV</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&family=Dancing+Script:wght@600;700&display=swap" rel="stylesheet">
<script nonce="__CSP_NONCE__" async defer src="https://cdn.jsdelivr.net/npm/altcha/dist/altcha.min.js" type="module"></script>
<script nonce="__CSP_NONCE__" src="https://js.paystack.co/v2/inline.js"></script>
<script nonce="__CSP_NONCE__" src="/pay-method.js?v=${ASSET_VERSION}"></script>
<script nonce="__CSP_NONCE__" src="/email-verification.js?v=${ASSET_VERSION}" defer></script>
<style>
${cfg.protectionCSS || ""}
:root{
  --red:#FF3B5C;--green:#12C48B;--accent:#00E0FF;--accent2:#7c5cff;
  --dark:#0A0A0F;--dark3:#13131C;--card:#15151F;--card2:#1B1B27;
  --border:rgba(255,255,255,.07);--border-strong:rgba(255,255,255,.13);
  --text:#F3F3FA;--muted:rgba(255,255,255,.42);--muted2:rgba(255,255,255,.22);
  --nav-bg:rgba(10,10,15,.98);
  --font-display:'Space Grotesk',Inter,-apple-system,sans-serif;
  --font-body:'Inter',-apple-system,sans-serif;
  --font-mono:'JetBrains Mono',ui-monospace,monospace;
  --font-script:'Dancing Script',cursive;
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

.acc-fab-toggle{
  position:fixed;right:20px;bottom:20px;z-index:92;width:52px;height:52px;border-radius:50%;
  background:var(--card);border:1px solid var(--border-strong);color:var(--text);display:flex;
  align-items:center;justify-content:center;box-shadow:0 6px 18px rgba(0,0,0,.28);
  transition:transform .25s var(--ease);
}
.acc-fab-toggle svg{width:22px;height:22px;transition:transform .25s var(--ease),opacity .2s var(--ease)}
.acc-fab-toggle.open{transform:rotate(90deg)}
.acc-fab-stack{
  position:fixed;right:20px;bottom:84px;z-index:91;display:flex;flex-direction:column;gap:12px;
  opacity:0;pointer-events:none;transform:translateY(10px);transition:opacity .22s var(--ease),transform .22s var(--ease);
}
.acc-fab-stack.open{opacity:1;pointer-events:auto;transform:translateY(0)}
.acc-fab-sub{
  position:relative;height:44px;border-radius:22px;background:var(--card);border:1px solid var(--border-strong);
  color:var(--text);display:flex;align-items:center;justify-content:flex-end;gap:10px;box-shadow:0 6px 16px rgba(0,0,0,.26);
  margin-left:auto;padding:0 14px;white-space:nowrap;text-decoration:none;
}
.acc-fab-sub svg{width:19px;height:19px;flex-shrink:0}
.acc-fab-sub-label{font-family:var(--font-display);font-weight:700;font-size:.8rem}
.acc-fab-sub.dead{opacity:.65;color:var(--muted2)}
#promoteFab{color:#FFC400}
#certFab{color:#12c48b}
#supportFab{color:#22d1ee}
#deployFab{color:var(--accent2)}
#themesFab{color:#ff7ad9}
.theme-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:14px 0 6px}
.theme-tile{position:relative;border-radius:16px;border:1px solid var(--border-strong);background:var(--card);padding:8px 6px 9px;display:flex;flex-direction:column;align-items:center;gap:7px;color:var(--text);cursor:pointer;font-family:var(--font-display);font-weight:700;font-size:.72rem;transition:transform .18s var(--ease),border-color .18s var(--ease),box-shadow .18s var(--ease)}
.theme-tile:active{transform:scale(.96)}
.theme-tile.on{border-color:var(--accent);box-shadow:0 0 0 2px color-mix(in srgb,var(--accent) 35%,transparent)}
.theme-prev{width:100%;height:50px;border-radius:11px;position:relative;overflow:hidden;border:1px solid rgba(255,255,255,.14)}
.theme-prev i{position:absolute;left:8px;bottom:7px;width:22px;height:6px;border-radius:3px;opacity:.95}
.theme-prev i+i{left:34px;width:14px;opacity:.7}
.theme-lock{position:absolute;top:6px;right:6px;width:22px;height:22px;border-radius:50%;background:rgba(10,10,15,.62);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,.22);display:flex;align-items:center;justify-content:center;color:#fff}
.theme-lock svg{width:12px;height:12px}
.theme-tile.locked .theme-prev{filter:saturate(.75) brightness(.9)}
.theme-note{font-size:.74rem;color:var(--muted);text-align:center;line-height:1.45;margin-top:6px}
.theme-learn{margin:10px 0 4px;text-align:left}
.theme-learn summary{cursor:pointer;color:var(--accent);font-size:.8rem;font-weight:600;list-style:none;text-align:center}
.theme-learn summary::-webkit-details-marker{display:none}
.theme-learn p{font-size:.8rem;color:var(--muted);line-height:1.55;margin-top:8px}
.acc-fab-sub.dead{color:var(--muted2)}
.acc-fab-toggle .fab-badge{top:-4px;right:-4px}
.fab-badge{
  position:absolute;top:-3px;right:-3px;min-width:18px;height:18px;padding:0 4px;border-radius:9px;
  background:var(--red);color:#fff;font-size:.64rem;font-weight:800;display:none;align-items:center;justify-content:center;
  border:2px solid var(--dark);line-height:1;
}
.fab-badge.show{display:flex}

.sc-thread-row{display:flex;align-items:center;gap:10px;padding:10px;border-radius:10px;cursor:pointer;transition:background .15s var(--ease)}
.sc-thread-row:hover{background:var(--card2)}
#supportThreadList{flex:none;max-height:334px;overscroll-behavior:contain}
.sc-thread-row{min-height:64px;box-sizing:border-box}
.sc-thread-avatar{
  width:42px;height:42px;border-radius:50%;background:linear-gradient(135deg,var(--accent),var(--accent2));
  display:flex;align-items:center;justify-content:center;font-family:var(--font-display);font-weight:700;
  font-size:.95rem;color:#04141a;flex-shrink:0;background-size:cover;background-position:center;
}
.sc-thread-info{flex:1;min-width:0}
.sc-thread-name{font-size:.86rem;font-weight:700;color:var(--text);display:flex;align-items:center;gap:4px}
.sc-thread-preview{font-size:.78rem;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}
.sc-thread-meta{display:flex;flex-direction:column;align-items:flex-end;gap:5px;flex-shrink:0}
.sc-thread-time{font-size:.68rem;color:var(--muted)}
.sc-thread-unread{
  min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:var(--accent);color:#04141a;
  font-size:.66rem;font-weight:800;display:flex;align-items:center;justify-content:center;
}
.sc-chat-card{width:100%;max-width:420px;max-height:82vh;height:560px}
.sc-brand-header{
  display:flex;align-items:center;gap:12px;padding:16px 16px;flex-shrink:0;
  background:linear-gradient(120deg,var(--accent),var(--accent2));color:#04141a;
}
.sc-brand-avatar{
  width:40px;height:40px;border-radius:50%;background:rgba(4,20,26,.14);flex-shrink:0;
  display:flex;align-items:center;justify-content:center;color:#04141a;background-size:cover;background-position:center;
}
.sc-brand-avatar svg{width:19px;height:19px}
.sc-brand-avatar.has-photo svg{display:none}
.sc-brand-info{flex:1;min-width:0}
.sc-brand-info .flist-title{color:#04141a;display:flex;align-items:center;gap:4px}
.sc-brand-header .flist-close{background:rgba(4,20,26,.14);color:#04141a}
.sc-brand-header .flist-close:hover{background:rgba(4,20,26,.24);color:#04141a}
.flist-close:active{transform:scale(.88)}
.sc-chat-subtitle{font-size:.72rem;color:rgba(4,20,26,.72);margin-top:2px}
.sc-chat-body{
  flex:1;min-height:0;overflow-y:auto;padding:14px 16px;display:flex;flex-direction:column;gap:8px;
  background-color:var(--dark2,var(--dark));
  background-image:radial-gradient(rgba(255,255,255,.05) 1px,transparent 1px);
  background-size:18px 18px;
}
.sc-bubble{position:relative;max-width:78%;padding:8px 12px;border-radius:14px;font-size:.84rem;line-height:1.4;white-space:pre-wrap;word-break:break-word;box-shadow:0 1px 2px rgba(0,0,0,.2);user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.sc-bubble-me{align-self:flex-end;background:linear-gradient(135deg,var(--accent),var(--accent2));color:#04141a;border-bottom-right-radius:4px}
.sc-bubble-me::after{content:"";position:absolute;right:-6px;bottom:0;width:12px;height:12px;background:var(--accent2);clip-path:polygon(0 0,0% 100%,100% 100%)}
.sc-bubble-them{align-self:flex-start;background:var(--card2);color:var(--text);border:1px solid var(--border-strong);border-bottom-left-radius:4px}
.sc-bubble-them::after{content:"";position:absolute;left:-6px;bottom:-1px;width:12px;height:12px;background:var(--card2);border-left:1px solid var(--border-strong);border-bottom:1px solid var(--border-strong);clip-path:polygon(100% 0,0% 100%,100% 100%)}
.sc-bubble-time{font-size:.63rem;opacity:.7;margin-top:3px;display:flex;align-items:center;gap:5px}
.sc-seen-tag{display:inline-flex;align-items:center;gap:2px;font-weight:600}
.sc-seen-tag svg{width:11px;height:11px}
.sc-edited-tag{font-style:italic;opacity:.85}
.sc-chat-empty{margin:auto;color:var(--muted);font-size:.83rem;text-align:center}
.sc-msg-row{position:relative;display:flex;flex-direction:column;touch-action:pan-y}
.sc-msg-row-inner{display:flex;flex-direction:column;transition:transform .15s var(--ease)}
.sc-msg-row.sc-row-me .sc-msg-row-inner{align-items:flex-end}
.sc-msg-row.sc-row-them .sc-msg-row-inner{align-items:flex-start}
.sc-reply-icon{
  position:absolute;top:50%;left:8px;transform:translateY(-50%) scale(.6);width:26px;height:26px;border-radius:50%;
  background:var(--card2);border:1px solid var(--border-strong);color:var(--accent);display:flex;align-items:center;
  justify-content:center;opacity:0;transition:opacity .15s var(--ease),transform .15s var(--ease);pointer-events:none;
}
.sc-reply-icon svg{width:14px;height:14px}
.sc-reply-icon.show{opacity:1;transform:translateY(-50%) scale(1)}
.sc-reply-quote{
  display:block;padding:6px 8px;margin-bottom:5px;border-left:3px solid currentColor;border-radius:6px;
  background:rgba(0,0,0,.12);font-size:.76rem;opacity:.85;cursor:pointer;
}
.sc-reply-quote-label{font-weight:700;display:block;margin-bottom:1px}
.sc-reply-quote-text{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:220px}
.sc-msg-menu-overlay{align-items:flex-end}
.sc-msg-menu{
  width:100%;background:var(--card);border-radius:20px 20px 0 0;padding:8px 0 max(8px,env(safe-area-inset-bottom));
  box-shadow:0 -8px 30px rgba(0,0,0,.4);
}
.sc-msg-menu-btn{
  display:flex;align-items:center;gap:12px;width:100%;padding:14px 20px;background:transparent;border:none;
  color:var(--text);font-size:.9rem;font-weight:600;text-align:left;
}
.sc-msg-menu-btn svg{width:19px;height:19px;flex-shrink:0}
.sc-msg-menu-btn:disabled{opacity:.35}
.sc-msg-menu-danger{color:#ff3b5c}
.sc-composer-context{
  display:flex;align-items:center;gap:10px;padding:8px 14px;border-top:1px solid var(--border);
  background:var(--card2);flex-shrink:0;
}
.sc-composer-context-inner{flex:1;min-width:0;border-left:3px solid var(--accent);padding-left:10px}
.sc-composer-context-label{font-size:.72rem;font-weight:700;color:var(--accent)}
.sc-composer-context-text{font-size:.78rem;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sc-composer-context-cancel{flex-shrink:0;width:26px;height:26px;border-radius:50%;background:transparent;border:none;color:var(--muted);display:flex;align-items:center;justify-content:center}
.sc-composer-context-cancel svg{width:16px;height:16px}
.sc-chat-footer{display:flex;gap:8px;padding:12px 14px;border-top:1px solid var(--border);flex-shrink:0}
.sc-jump-highlight .sc-bubble{outline:2px solid var(--accent);outline-offset:1px}
.sc-chat-input{
  flex:1;background:var(--dark3);border:1px solid var(--border-strong);border-radius:20px;
  padding:10px 15px;color:var(--text);font-size:.85rem;font-family:inherit;
  resize:none;max-height:120px;overflow-y:auto;line-height:1.4;
}
.sc-chat-send{
  flex-shrink:0;width:38px;height:38px;border-radius:50%;border:none;
  background:linear-gradient(135deg,var(--accent),var(--accent2));color:#04141a;
  display:flex;align-items:center;justify-content:center;transition:opacity .2s var(--ease),transform .15s var(--ease);
}
.sc-chat-send:disabled{opacity:.4;cursor:default}
.sc-chat-send:active:not(:disabled){transform:scale(.9)}
.sc-chat-send svg{width:16px;height:16px;transform:translateX(-1px)}
.sc-chat-icon-btn{
  flex-shrink:0;width:38px;height:38px;border-radius:50%;background:var(--dark3);border:1px solid var(--border-strong);
  color:var(--muted);display:flex;align-items:center;justify-content:center;transition:all .2s var(--ease);touch-action:none;
}
.sc-chat-icon-btn:hover{color:var(--accent);border-color:var(--accent)}
.sc-chat-icon-btn:active{transform:scale(.9)}
.sc-chat-icon-btn svg{width:17px;height:17px}
.sc-chat-mic.recording{background:var(--red);border-color:var(--red);color:#fff;animation:scMicPulse 1s ease-in-out infinite}
@keyframes scMicPulse{0%,100%{box-shadow:0 0 0 0 rgba(255,59,92,.5)}50%{box-shadow:0 0 0 8px rgba(255,59,92,0)}}
.sc-pv-ico{position:relative;display:inline-block;width:12px;height:12px;margin-right:6px;vertical-align:-1px;
  color:var(--muted);flex-shrink:0}
.sc-pv-image{border:1.4px solid currentColor;border-radius:2.5px}
.sc-pv-image::before{content:'';position:absolute;left:1.5px;bottom:1.5px;width:0;height:0;
  border-left:3.5px solid transparent;border-right:3.5px solid transparent;border-bottom:4.5px solid currentColor}
.sc-pv-image::after{content:'';position:absolute;top:2px;right:2px;width:2.4px;height:2.4px;border-radius:50%;background:currentColor}
.sc-pv-file{border:1.4px solid currentColor;border-radius:2px;border-top-right-radius:0}
.sc-pv-file::after{content:'';position:absolute;top:-1.4px;right:-1.4px;width:0;height:0;
  border-left:4.5px solid transparent;border-bottom:4.5px solid currentColor}
.sc-pv-voice::before{content:'';position:absolute;left:3.3px;top:0;width:5.4px;height:7.5px;border-radius:3px;background:currentColor}
.sc-pv-voice::after{content:'';position:absolute;left:1.5px;bottom:0;width:9px;height:4.5px;
  border:1.4px solid currentColor;border-top:none;border-bottom-left-radius:5px;border-bottom-right-radius:5px}
.sc-attach-preview{display:flex;align-items:center;gap:8px;padding:8px 14px;border-top:1px solid var(--border);flex-shrink:0}
.sc-attach-preview-inner{flex:1;display:flex;align-items:center;gap:8px;font-size:.8rem;color:var(--text);min-width:0}
.sc-attach-preview-inner img{width:40px;height:40px;border-radius:8px;object-fit:cover;flex-shrink:0}
.sc-attach-preview-inner svg{width:20px;height:20px;flex-shrink:0;color:var(--muted)}
.sc-attach-preview-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sc-attach-remove{flex-shrink:0;width:26px;height:26px;border-radius:50%;background:var(--card2);border:none;color:var(--muted);display:flex;align-items:center;justify-content:center;transition:transform .15s var(--ease)}
.sc-attach-remove:active{transform:scale(.85)}
.sc-attach-remove svg{width:13px;height:13px}
.sc-record-banner{display:flex;align-items:center;gap:8px;padding:10px 14px;border-top:1px solid var(--border);flex-shrink:0;font-size:.82rem;color:var(--text)}
.sc-record-dot{width:9px;height:9px;border-radius:50%;background:var(--red);animation:scPulse 1s ease-in-out infinite;flex-shrink:0}
@keyframes scPulse{0%,100%{opacity:1}50%{opacity:.3}}
.sc-record-hint{color:var(--muted);flex:1}
.sc-record-cancel{background:transparent;border:none;color:var(--red);font-size:.78rem;font-weight:700;transition:transform .15s var(--ease)}
.sc-record-cancel:active{transform:scale(.92)}
.sc-bubble-image{max-width:220px;max-height:220px;border-radius:10px;display:block;margin-top:4px;object-fit:cover}
.sc-bubble-file{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;background:rgba(0,0,0,.15);margin-top:4px;text-decoration:inherit;color:inherit}
.sc-bubble-file svg{width:20px;height:20px;flex-shrink:0}
.sc-bubble-file-name{font-size:.78rem;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sc-bubble audio{margin-top:4px;max-width:220px;height:36px}
.sc-bubble-image{cursor:zoom-in}
.sc-doc-chip{
  display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;background:rgba(0,0,0,.15);
  margin-top:4px;border:none;color:inherit;font:inherit;text-align:left;width:100%;cursor:pointer;
}
.sc-doc-icon-wrap{
  width:30px;height:30px;border-radius:50%;background:rgba(0,0,0,.2);flex-shrink:0;
  display:flex;align-items:center;justify-content:center;position:relative;
}
.sc-doc-icon-wrap svg{width:15px;height:15px}
.sc-doc-icon-wrap.downloading svg{display:none}
.sc-doc-spinner{display:none;width:15px;height:15px;border-radius:50%;border:2px solid rgba(255,255,255,.35);border-top-color:currentColor;animation:scDocSpin .7s linear infinite}
.sc-doc-icon-wrap.downloading .sc-doc-spinner{display:block}
@keyframes scDocSpin{to{transform:rotate(360deg)}}
.sc-doc-name{font-size:.78rem;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}

.img-lightbox-overlay{
  background:rgba(0,0,0,.92);flex-direction:column;gap:16px;z-index:400;
}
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

.acc-nav{
  position:sticky;top:0;z-index:10;height:58px;display:flex;align-items:center;gap:14px;padding:0 18px;
  background:var(--nav-bg);border-bottom:1px solid var(--border);backdrop-filter:blur(20px);
}
.acc-back{
  display:flex;align-items:center;gap:6px;color:var(--muted);text-decoration:none;font-size:.85rem;font-weight:600;
  background:transparent;border:none;cursor:pointer;font-family:inherit;padding:0;
}
.acc-back:hover{color:var(--accent)}
.acc-back svg{width:18px;height:18px}
.acc-nav-title{font-family:var(--font-display);font-weight:700;font-size:.95rem;flex:1}
.notif-bell{
  position:relative;background:transparent;border:none;color:var(--muted);width:38px;height:38px;
  border-radius:8px;display:flex;align-items:center;justify-content:center;cursor:pointer;
  transition:all .2s var(--ease);flex-shrink:0;
}
.notif-bell:hover{color:var(--accent);background:rgba(0,224,255,.1)}
.notif-bell svg{width:20px;height:20px}
.notif-dot{
  position:absolute;top:7px;right:7px;width:8px;height:8px;border-radius:50%;background:var(--red);
  border:2px solid var(--nav-bg);display:none;
}
.notif-dot.show{display:block}

.acc-wrap{max-width:520px;margin:0 auto;padding:28px 18px 60px;position:relative;z-index:1}
.acc-views-clip{overflow:hidden;transition:height .3s var(--ease)}
.acc-views-track{display:flex;align-items:flex-start;width:200%;transition:transform .4s cubic-bezier(.22,.61,.36,1)}
.acc-views-track.show-rewards{transform:translateX(-50%)}
.acc-view-panel{width:50%;flex-shrink:0;min-width:0}

.acc-hero{display:flex;align-items:center;gap:16px;margin-bottom:28px}
.acc-avatar{
  position:relative;width:64px;height:64px;border-radius:50%;background:linear-gradient(135deg,var(--accent),var(--accent2));
  display:flex;align-items:center;justify-content:center;font-family:var(--font-display);font-weight:700;
  font-size:1.4rem;color:#04141a;flex-shrink:0;background-size:cover;background-position:center;
}
.acc-avatar-stats-hitarea{position:absolute;inset:0;z-index:1;border:0;border-radius:50%;padding:0;background:transparent;cursor:pointer}
.acc-hero-name{font-family:var(--font-display);font-weight:700;font-size:1.1rem}
.verified-badge{display:inline-flex;vertical-align:middle;margin-left:4px;position:relative;top:-1px}
.acc-hero-email{font-size:.8rem;color:var(--muted);margin-top:2px}

.acc-verify-link{
  display:flex;align-items:center;gap:5px;flex-shrink:0;border:none;cursor:pointer;
  background:linear-gradient(90deg,var(--accent),var(--accent2));color:#04141a;
  font-size:.72rem;font-weight:700;padding:7px 12px;border-radius:20px;text-decoration:none;
  transition:transform .15s var(--ease),box-shadow .15s var(--ease);
}
.acc-verify-link:hover{transform:translateY(-1px);box-shadow:0 6px 16px rgba(0,224,255,.25)}

.acc-settings-icon{
  background:transparent;border:none;color:var(--muted);display:flex;align-items:center;justify-content:center;
  width:40px;height:40px;border-radius:8px;cursor:pointer;transition:all .2s var(--ease);flex-shrink:0;
}
.acc-settings-icon:hover{color:var(--accent);background:rgba(0,224,255,.1)}
.acc-settings-icon svg{width:20px;height:20px}

.acc-card{
  position:relative;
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

.field{display:flex;flex-direction:column;gap:6px;margin-bottom:14px}
.field:last-child{margin-bottom:0}
.field label{font-size:.72rem;font-weight:600;color:var(--muted);letter-spacing:.02em}
.field-row{display:flex;gap:10px}
.field-row .field{flex:1}
.field input{
  width:100%;background:var(--dark3);border:1px solid var(--border-strong);border-radius:10px;
  padding:11px 13px;color:var(--text);font-size:.9rem;transition:border-color .2s var(--ease);
}
.field input:disabled{color:var(--muted);cursor:not-allowed}
.acc-inline-link{
  background:transparent;border:none;color:var(--muted);font-size:.72rem;font-weight:600;
  text-decoration:underline;align-self:flex-start;cursor:pointer;padding:0;margin-top:2px;
}
.acc-inline-link:hover{color:var(--accent)}
.pw-dead{background:var(--dark3) !important;opacity:.55;letter-spacing:2px}
.field input:focus{border-color:var(--accent)}
.input-wrap{position:relative}
.pw-toggle{
  position:absolute;right:6px;top:50%;transform:translateY(-50%);background:transparent;border:none;
  padding:6px;color:var(--muted);display:flex;border-radius:6px;
}
.pw-toggle:hover{color:var(--accent)}
.pw-toggle svg{width:18px;height:18px}
.pw-toggle .eye-off{display:none}
.pw-toggle.shown .eye{display:none}
.pw-toggle.shown .eye-off{display:block}

.acc-btn{
  background:linear-gradient(90deg,var(--accent),var(--accent2));border:none;color:#04141a;
  font-weight:700;font-size:.85rem;padding:11px 16px;border-radius:10px;
  transition:transform .15s var(--ease),box-shadow .15s var(--ease);
}
.acc-btn:hover{transform:translateY(-1px);box-shadow:0 8px 20px rgba(0,224,255,.25)}
.acc-btn:disabled{opacity:.5;cursor:not-allowed;transform:none;box-shadow:none}
.acc-btn-ghost{
  background:var(--card2);color:var(--text);border:1px solid var(--border-strong);
}
.acc-btn-ghost:hover{border-color:var(--accent);box-shadow:none;transform:none}
.acc-btn-danger{background:transparent;color:var(--red);border:1px solid rgba(255,59,92,.3)}
.acc-btn-danger:hover{background:rgba(255,59,92,.1);box-shadow:none;transform:none}
.field select{
  width:100%;background:var(--dark3);border:1px solid var(--border-strong);border-radius:10px;
  padding:11px 13px;color:var(--text);font-size:.9rem;font-family:inherit;transition:border-color .2s var(--ease);
}
.field select:focus{border-color:var(--accent)}

.acc-swipe-hint{
  position:fixed;right:0;top:50%;transform:translateY(-50%);z-index:20;
  background:var(--card);border:1px solid var(--border-strong);border-right:none;
  border-radius:12px 0 0 12px;padding:12px 8px;color:var(--muted);display:flex;align-items:center;
  cursor:pointer;box-shadow:-4px 0 14px rgba(0,0,0,.18);
}
.acc-swipe-hint:hover{color:var(--accent)}
.swipe-hint-icon{width:16px;height:16px;animation:swipeHintPulse 1.8s ease-in-out infinite}
@keyframes swipeHintPulse{
  0%,100%{transform:translateX(0);opacity:.5}
  50%{transform:translateX(-3px);opacity:1}
}

.rw-balance-grid{margin-bottom:16px}
.rw-wallet-card{background:linear-gradient(160deg,var(--card),var(--card2));border:1px solid var(--border);border-radius:18px;padding:20px}
.rw-wallet-top{display:flex;align-items:center;justify-content:space-between}
.rw-wallet-label{display:flex;align-items:center;gap:6px;font-size:.72rem;color:var(--muted);font-weight:600;text-transform:uppercase;letter-spacing:.04em}
.rw-wallet-label svg{width:14px;height:14px;color:var(--accent)}
.rw-label-info-btn{background:transparent;border:none;padding:0;margin-left:1px;color:var(--muted);display:flex;align-items:center;cursor:pointer}
.rw-label-info-btn:hover{color:var(--accent)}
.rw-label-info-btn svg{width:14px;height:14px;color:inherit}
.rw-wallet-eye{background:transparent;border:none;padding:4px;color:var(--muted);display:flex;border-radius:6px}
.rw-wallet-eye:hover{color:var(--accent)}
.rw-wallet-eye svg{width:16px;height:16px}
.rw-wallet-eye .eye-off{display:none}
.rw-wallet-eye.shown .eye{display:none}
.rw-wallet-eye.shown .eye-off{display:block}
.rw-wallet-val{font-family:var(--font-display);font-weight:700;font-size:2rem;margin-top:10px;letter-spacing:.02em}
.rw-wallet-sub{font-size:.82rem;color:var(--muted);margin-top:4px;font-weight:600}
.rw-wallet-actions{display:flex;gap:10px;margin-top:18px}
.rw-wallet-actions .acc-btn{flex:1;margin-top:0}

.rw-send-amount-row{display:flex;gap:8px;align-items:flex-end}
.rw-send-amount-row .field{flex:1;margin-bottom:0}
.rw-send-btn{display:flex;align-items:center;justify-content:center;gap:7px;white-space:nowrap;flex-shrink:0}
.rw-send-btn svg{width:15px;height:15px;flex-shrink:0}
.rw-send-limits{font-size:.72rem;color:var(--muted);margin-top:8px;line-height:1.55}
.rw-send-limits span{display:block}
.rw-send-limits b{color:var(--text);font-weight:700}
@keyframes flashHighlight{
  0%,100%{background:transparent;box-shadow:none}
  50%{background:rgba(0,224,255,.14);box-shadow:0 0 0 1px rgba(0,224,255,.4)}
}
.flash-highlight{border-radius:14px;animation:flashHighlight .55s ease-in-out 3}
.rw-actions{display:flex;gap:10px;margin-bottom:18px}
.rw-action{
  flex:1;display:flex;flex-direction:column;align-items:center;gap:9px;padding:15px 6px;
  background:linear-gradient(155deg,rgba(255,255,255,.1),rgba(255,255,255,.02) 40%,rgba(255,255,255,.04) 100%),rgba(255,255,255,.045);
  border:1px solid rgba(255,255,255,.16);border-radius:16px;
  box-shadow:0 16px 40px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.12);
  color:var(--text);font-family:var(--font-body);font-size:.74rem;font-weight:600;
  cursor:pointer;transition:transform .16s ease,border-color .16s ease;
}
:root[data-theme="light"] .rw-action{
  background:linear-gradient(155deg,rgba(255,255,255,.5),rgba(255,255,255,.16) 40%,rgba(255,255,255,.24) 100%);
  border:1px solid rgba(255,255,255,.55);
  box-shadow:0 16px 40px rgba(20,20,28,.1),inset 0 1px 0 rgba(255,255,255,.65);
}
.rw-action:active{transform:scale(.96)}
.rw-action:hover{border-color:rgba(0,224,255,.4)}
.rw-action-ico{
  width:42px;height:42px;border-radius:50%;display:flex;align-items:center;justify-content:center;
  background:linear-gradient(140deg,rgba(0,224,255,.2),rgba(124,92,255,.2));
  border:1px solid rgba(0,224,255,.3);color:var(--cyan);
}
:root[data-theme="light"] .rw-action-ico{background:linear-gradient(140deg,rgba(0,224,255,.22),rgba(124,92,255,.2));border-color:rgba(0,168,198,.4);color:#0083a0}
.rw-action-ico svg{width:19px;height:19px}
.rw-action-label{letter-spacing:.01em}
.overlay-card.rw-tall{max-height:86vh;overflow-y:auto;scrollbar-width:thin}
.overlay-card.rw-tall > .field{margin-bottom:0}
.overlay-card.rw-tall > .rw-send-limits{margin-top:0}
.overlay-card.rw-tall::-webkit-scrollbar{width:5px}
.overlay-card.rw-tall::-webkit-scrollbar-thumb{background:rgba(255,255,255,.18);border-radius:3px}
:root[data-theme="light"] .overlay-card.rw-tall::-webkit-scrollbar-thumb{background:rgba(20,20,28,.22)}
.rw-receive-rate{font-size:.78rem;color:var(--muted);line-height:1.6;min-height:1.4em}
.rw-receive-rate b{color:var(--text);font-weight:700}
.rw-once-warn{
  display:flex;gap:9px;align-items:flex-start;padding:11px 13px;border-radius:12px;
  background:rgba(255,183,51,.1);border:1px solid rgba(255,183,51,.3);
  font-size:.76rem;line-height:1.55;color:var(--text);
}
.rw-once-warn svg{width:15px;height:15px;flex-shrink:0;margin-top:2px;color:#F4B733}
.rw-receive-summary{font-size:.74rem;color:var(--muted);margin-top:10px;line-height:1.6}
.rw-receive-summary b{color:var(--text);font-weight:700}

.rw-ref-link-row{display:flex;gap:8px}
.rw-ref-link-row input{
  flex:1;background:var(--dark3);border:1px solid var(--border-strong);border-radius:10px;
  padding:11px 13px;color:var(--text);font-size:.82rem;font-family:var(--font-mono,monospace);
}
.rw-hint{font-size:.74rem;color:var(--muted);line-height:1.5;margin-top:10px}
.rw-withdraw-payout{font-size:.8rem;color:var(--accent);font-weight:600;margin-top:8px;min-height:16px}
.rw-empty{font-size:.8rem;color:var(--muted);text-align:center;padding:16px 4px}

.rw-referral-list{display:flex;flex-direction:column;gap:8px;margin-top:12px;max-height:190px;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding-right:4px}
.rw-ref-row{display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-radius:10px;background:var(--card2);border:1px solid var(--border)}
.rw-ref-row-name{font-size:.82rem;font-weight:600}
.rw-ref-row-meta{font-size:.7rem;color:var(--muted);margin-top:2px}
.rw-ref-row-commission{font-size:.78rem;font-weight:700;color:var(--green)}

.rw-store-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.rw-buy-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;min-width:0;max-height:410px;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:3px 5px 8px 3px}
@media(max-width:359px){ .rw-buy-grid{grid-template-columns:1fr;max-height:390px} }
.rw-store-item,.rw-buy-item{
  background:var(--card2);border:1px solid var(--border-strong);border-radius:12px;padding:12px;
  display:flex;flex-direction:column;gap:8px;align-items:flex-start;
}
.rw-buy-item{position:relative;min-width:0;box-sizing:border-box;min-height:150px;align-items:stretch;padding:13px;gap:10px;background:linear-gradient(155deg,rgba(255,255,255,.085),rgba(255,255,255,.025));transition:transform .16s ease,border-color .16s ease,box-shadow .16s ease}
.rw-buy-item-badge-row{height:15px;display:flex;align-items:flex-start;justify-content:flex-end}
.rw-buy-item-head{display:flex;align-items:center;gap:9px;min-height:42px}
.rw-buy-coin-icon{width:34px;height:34px;flex:0 0 34px;display:flex;align-items:center;justify-content:center;border-radius:11px;background:linear-gradient(145deg,rgba(0,224,255,.12),rgba(167,92,255,.12));color:var(--accent)}
.rw-buy-coin-icon svg{width:23px;height:23px}
.rw-buy-item-main{min-width:0;display:flex;align-items:baseline;flex-wrap:wrap;gap:3px 5px;line-height:1.15}
.rw-buy-item-coins{font-family:var(--font-display);font-size:.98rem;line-height:1.15;font-weight:800;color:var(--text);white-space:nowrap}
.rw-buy-item .rw-buy-item-label{display:inline;font-size:.6rem;font-weight:700;letter-spacing:.015em;color:var(--muted);white-space:nowrap}
.rw-buy-item-badge{padding:2px 6px;border-radius:999px;background:rgba(0,224,255,.1);border:1px solid rgba(0,224,255,.2);color:var(--accent);font-size:.5rem;line-height:1.2;font-weight:900;letter-spacing:.055em;white-space:nowrap}
.rw-buy-item-badge.best{background:rgba(245,166,35,.11);border-color:rgba(245,166,35,.24);color:#FFB020}
.rw-buy-item-popular{border-color:rgba(124,92,255,.52);box-shadow:0 0 0 1px rgba(124,92,255,.14),0 0 20px rgba(124,92,255,.18)}
.rw-buy-item .rw-buy-item-cost{display:flex;flex-direction:column;gap:2px;color:var(--text);font-size:.9rem;font-weight:800;line-height:1.2}
.rw-buy-item-cost strong{font:inherit}
.rw-buy-item-cost span{font-size:.64rem;font-weight:600;color:var(--muted)}
.rw-buy-item:active{transform:scale(.985)}
@media(hover:hover){.rw-buy-item:hover{transform:translateY(-2px);border-color:rgba(0,224,255,.32);box-shadow:0 8px 22px rgba(0,0,0,.18)}}
@media(hover:hover){.rw-buy-item.rw-buy-item-popular:hover{border-color:rgba(124,92,255,.62);box-shadow:0 0 0 1px rgba(124,92,255,.2),0 0 24px rgba(124,92,255,.25)}}
@media(prefers-reduced-motion:reduce){.rw-buy-item{transition:none}.rw-buy-item:active,.rw-buy-item:hover{transform:none}}
.rw-store-item-label,.rw-buy-item-label{font-size:.8rem;font-weight:700}
.rw-store-item-cost,.rw-buy-item-cost{font-size:.72rem;color:var(--muted)}
.rw-store-item button,.rw-buy-item button{width:100%;margin-top:auto}

.rw-withdrawal-list{display:flex;flex-direction:column;gap:8px;max-height:190px;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding-right:4px}
.rw-history-tabs{display:flex;gap:6px;padding:3px;margin:-2px 0 12px;border:1px solid var(--border);border-radius:11px;background:rgba(255,255,255,.025)}
.rw-history-tab{flex:1;border:0;border-radius:8px;padding:9px 10px;background:transparent;color:var(--muted);font:700 .72rem var(--font-display);cursor:pointer;transition:background .18s var(--ease),color .18s var(--ease)}
.rw-history-tab.active{background:var(--card2);color:var(--accent);box-shadow:0 0 0 1px var(--border-strong)}
.rw-history-panel{min-width:0}
.rw-deposit-list{display:flex;flex-direction:column;gap:8px;max-height:250px;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:2px 4px 2px 0}
.rw-deposit-item{width:100%;min-width:0;display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:12px;background:linear-gradient(155deg,rgba(255,255,255,.075),rgba(255,255,255,.025));border:1px solid var(--border);cursor:pointer;text-align:left;color:var(--text);font:inherit}
.rw-deposit-item:active{transform:scale(.98)}
.rw-deposit-asset{display:flex;align-items:center;gap:6px;min-width:125px;font-weight:800;font-size:.78rem}.rw-deposit-asset img{width:17px;height:17px;flex:0 0 17px}
.rw-deposit-meta{margin-top:0;flex:1;min-width:0;font-size:.62rem;color:var(--muted);line-height:1.45;word-break:break-word}.rw-deposit-amount{font-family:var(--font-mono);font-size:.72rem;color:var(--text);margin-top:0;white-space:nowrap}
.rw-deposit-status{display:inline-flex;margin-top:0;padding:3px 6px;border-radius:999px;font-size:.56rem;font-weight:800;letter-spacing:.04em;flex-shrink:0}.rw-deposit-status.pending{background:rgba(245,166,35,.15);color:#FFB020}.rw-deposit-status.successful{background:rgba(18,196,139,.15);color:var(--green)}.rw-deposit-status.hold{background:rgba(124,92,255,.15);color:#B9A7FF}.rw-deposit-status.declined{background:rgba(255,59,92,.15);color:var(--red)}
.rw-deposit-countdown{display:inline-flex;align-items:center;justify-content:center;min-width:48px;padding:3px 6px;border:1px solid rgba(245,166,35,.3);border-radius:6px;background:rgba(245,166,35,.08);color:#FFB020;font:700 .66rem var(--font-mono);letter-spacing:.03em;flex-shrink:0}.rw-deposit-countdown.retry{border-color:rgba(124,92,255,.35);background:rgba(124,92,255,.1);color:#B9A7FF}
.rw-crypto-link{display:inline-flex;align-items:center;gap:6px;margin-top:12px;border:0;background:transparent;color:var(--accent);font:600 .78rem var(--font-body);cursor:pointer;padding:3px 0}.rw-crypto-link:hover{text-decoration:underline}
.crypto-network-grid{display:flex;flex-direction:column;gap:10px;margin:10px 0}.crypto-network-group{border:1px solid var(--border);border-radius:12px;background:rgba(255,255,255,.035);overflow:hidden}.crypto-network-group-title{display:block;padding:8px 10px;color:var(--muted);font:800 .67rem var(--font-display);letter-spacing:.08em;text-transform:uppercase}.crypto-network-select{width:100%;min-height:78px;max-height:78px;padding:4px 6px;border:0;border-top:1px solid var(--border);outline:0;background:rgba(255,255,255,.025);color:var(--text);font:600 .76rem var(--font-body);overflow-y:auto}.crypto-network-select option{padding:8px 7px;border-radius:7px;background:var(--card);color:var(--text)}.crypto-network-select option:checked{background:rgba(0,224,255,.16);color:var(--text)}
.crypto-summary{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:10px 0}.crypto-summary-box{padding:9px;border-radius:10px;background:rgba(255,255,255,.045);border:1px solid var(--border)}.crypto-summary-box b{display:block;font-size:.82rem;margin-top:3px;word-break:break-word}.crypto-summary-box span{font-size:.62rem;color:var(--muted)}.crypto-address{display:flex;gap:7px;align-items:center;margin:10px 0;padding:10px;border-radius:11px;background:rgba(255,255,255,.05);border:1px solid var(--border);font:600 .68rem var(--font-mono);word-break:break-all}.crypto-address button{flex:0 0 auto;padding:6px 8px}
.crypto-note{font-size:.7rem;color:var(--muted);line-height:1.45;margin:8px 0}.crypto-note.warn{color:#FFB020}.crypto-note.hold{color:#B9A7FF}
@media(max-width:500px){.rw-deposit-item{align-items:flex-start;flex-wrap:wrap;gap:7px}.rw-deposit-asset{min-width:calc(50% - 7px)}.rw-deposit-amount{margin-left:auto}.rw-deposit-meta{flex-basis:100%;order:3}.rw-deposit-status{order:2}}
.rw-referral-list::-webkit-scrollbar,.rw-withdrawal-list::-webkit-scrollbar{width:4px}
.rw-referral-list::-webkit-scrollbar-track,.rw-withdrawal-list::-webkit-scrollbar-track{background:transparent}
.rw-referral-list::-webkit-scrollbar-thumb,.rw-withdrawal-list::-webkit-scrollbar-thumb{background:rgba(255,255,255,.18);border-radius:3px}
.rw-referral-list::-webkit-scrollbar-thumb:hover,.rw-withdrawal-list::-webkit-scrollbar-thumb:hover{background:rgba(0,224,255,.45)}
:root[data-theme="light"] .rw-referral-list::-webkit-scrollbar-thumb,:root[data-theme="light"] .rw-withdrawal-list::-webkit-scrollbar-thumb{background:rgba(20,20,28,.22)}
.rw-wd-row{display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-radius:10px;background:var(--card2);border:1px solid var(--border)}
.rw-wd-row-amount{font-size:.85rem;font-weight:700}
.rw-wd-row-meta{font-size:.7rem;color:var(--muted);margin-top:2px}
.rw-wd-row .status-pill{font-size:.62rem;font-weight:800;letter-spacing:.04em;text-transform:uppercase;padding:3px 8px;border-radius:20px;flex-shrink:0}
.rw-wd-row .status-pill.pending{background:rgba(245,166,35,.15);color:#FFB020}
.rw-wd-row .status-pill.completed{background:rgba(18,196,139,.15);color:var(--green)}
.rw-wd-cert-link{font-size:.7rem;color:var(--accent);text-decoration:underline;cursor:pointer;background:none;border:none;padding:0;margin-top:4px}

.bank-picker{position:relative}
.bank-picker input[type="text"]{
  width:100%;background:var(--dark3);border:1px solid var(--border-strong);border-radius:10px;
  padding:11px 13px;color:var(--text);font-size:.9rem;font-family:inherit;transition:border-color .2s var(--ease);
}
.bank-picker input[type="text"]:focus{border-color:var(--accent)}
.bank-picker-list{
  display:none;position:absolute;left:0;right:0;top:calc(100% + 6px);z-index:5;max-height:220px;overflow-y:auto;
  background:linear-gradient(155deg,rgba(255,255,255,.14),rgba(255,255,255,.03) 40%,rgba(255,255,255,.05) 100%),rgba(18,18,28,.72);
  backdrop-filter:blur(20px) saturate(150%);-webkit-backdrop-filter:blur(20px) saturate(150%);
  border:1px solid rgba(255,255,255,.18);border-radius:12px;
  box-shadow:0 12px 30px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.12);
  padding:6px;
}
:root[data-theme="light"] .bank-picker-list{
  background:linear-gradient(155deg,rgba(255,255,255,.5),rgba(255,255,255,.16) 40%,rgba(255,255,255,.24) 100%),rgba(255,255,255,.72);
  border:1px solid rgba(255,255,255,.6);
  box-shadow:0 12px 30px rgba(20,20,28,.16),inset 0 1px 0 rgba(255,255,255,.7);
}
.bank-picker.open .bank-picker-list{display:block}
.bank-picker-item{
  width:100%;text-align:left;background:transparent;border:none;color:var(--text);font-family:inherit;
  font-size:.85rem;padding:9px 10px;border-radius:8px;cursor:pointer;
}
.bank-picker-item:hover,.bank-picker-item.active{background:var(--card2);color:var(--accent)}
.bank-picker-empty{font-size:.8rem;color:var(--muted);text-align:center;padding:12px 4px}

.rw-bank-card{
  position:relative;background:linear-gradient(135deg,var(--accent2),var(--accent) 65%,#132430);
  border-radius:18px;padding:22px 20px;color:#fff;overflow:hidden;box-shadow:0 12px 30px rgba(0,0,0,.25);
}
.rw-bank-card::before{
  content:'';position:absolute;top:-45%;right:-15%;width:220px;height:220px;
  background:radial-gradient(circle,rgba(255,255,255,.16),transparent 70%);border-radius:50%;pointer-events:none;
}
.rw-bank-card-delete{
  position:absolute;top:12px;right:12px;background:rgba(255,255,255,.16);border:none;color:#fff;
  width:28px;height:28px;border-radius:8px;display:flex;align-items:center;justify-content:center;cursor:pointer;z-index:1;
}
.rw-bank-card-delete:hover{background:rgba(255,59,92,.55)}
.rw-bank-card-delete svg{width:14px;height:14px}
.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.rw-bank-card-brand{position:relative;display:flex;align-items:center;gap:11px;margin-bottom:26px}
.rw-bank-card-logo{
  position:relative;width:42px;height:42px;border-radius:50%;flex-shrink:0;display:flex;align-items:center;
  justify-content:center;overflow:hidden;background:#fff;
  font-family:var(--font-display);font-weight:800;font-size:.9rem;letter-spacing:.01em;
  box-shadow:0 3px 10px rgba(0,0,0,.35),inset 0 0 0 1px rgba(0,0,0,.06);
}
.rw-bank-card-logo::before{
  content:'';position:absolute;inset:0;border-radius:50%;
  background:linear-gradient(135deg,rgba(255,255,255,.9),transparent 40%,rgba(0,0,0,.03));pointer-events:none;
}
.rw-bank-card-logo::after{
  content:'';position:absolute;inset:0;border-radius:50%;
  box-shadow:inset 0 0 0 2px var(--bm-fg,#5a4fcf);pointer-events:none;opacity:.9;
}
.rw-bank-card-logo.wide{font-size:.56rem;letter-spacing:.01em}
.rw-bank-card-logo-mono{position:relative;z-index:1;color:var(--bm-fg,#5a4fcf)}
.rw-bank-card-brand-text{
  font-family:var(--font-display);font-weight:800;font-size:.86rem;letter-spacing:.06em;text-transform:uppercase;
  color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.35);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:180px;
}
.rw-bank-card-network{position:relative;width:52px;height:30px;flex-shrink:0}
.rw-bank-card-network-c1,.rw-bank-card-network-c2{
  position:absolute;top:0;width:30px;height:30px;border-radius:50%;
  box-shadow:0 2px 6px rgba(0,0,0,.3);
}
.rw-bank-card-network-c1{left:0;background:linear-gradient(135deg,#00E0FF,#00A8C6)}
.rw-bank-card-network-c2{right:0;background:linear-gradient(135deg,#8A6BFF,#5a4fcf);opacity:.92}
.rw-bank-card-number-row{position:relative;display:flex;align-items:center;gap:10px;margin-bottom:22px}
.rw-bank-card-number{font-family:var(--font-mono);font-size:1.15rem;letter-spacing:.1em;font-weight:600}
.rw-bank-card-eye{background:transparent;border:none;color:rgba(255,255,255,.8);padding:4px;display:flex;cursor:pointer}
.rw-bank-card-eye:hover{color:#fff}
.rw-bank-card-eye svg{width:16px;height:16px}
.rw-bank-card-eye .eye-off{display:none}
.rw-bank-card-eye.shown .eye{display:none}
.rw-bank-card-eye.shown .eye-off{display:block}
.rw-bank-card-bottom{position:relative;display:flex;justify-content:space-between;align-items:flex-end;gap:10px}
.rw-bank-card-label{font-size:.6rem;text-transform:uppercase;letter-spacing:.08em;opacity:.75;margin-bottom:2px}
.rw-bank-card-name{font-weight:700;font-size:.85rem;text-transform:uppercase}

.bm-zenith{
  position:absolute;inset:9px;z-index:1;
  background:linear-gradient(180deg,#58595B 0%,#58595B 50%,#E4002B 50%,#E4002B 100%);
  clip-path:polygon(6% 6%,94% 6%,94% 24%,38% 76%,94% 76%,94% 94%,6% 94%,6% 76%,62% 24%,6% 24%);
}
.bm-access-core{
  position:absolute;inset:0;margin:auto;width:9px;height:9px;background:var(--bm-fg,#F26522);
  transform:rotate(45deg);z-index:2;
}
.bm-access-r1{position:absolute;inset:11px;border:2px solid var(--bm-fg,#F26522);transform:rotate(45deg);z-index:1}
.bm-access-r2{position:absolute;inset:6px;border:2px solid var(--bm-fg,#F26522);opacity:.5;transform:rotate(45deg);z-index:1}

.custom-select{position:relative}
.custom-select-btn{
  width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;
  background:var(--dark3);border:1px solid var(--border-strong);border-radius:10px;
  padding:11px 13px;color:var(--text);font-size:.9rem;font-family:inherit;cursor:pointer;
  transition:border-color .2s var(--ease);
}
.custom-select-btn:hover,.custom-select.open .custom-select-btn{border-color:var(--accent)}
.custom-select-chevron{width:16px;height:16px;color:var(--muted);flex-shrink:0;transition:transform .2s var(--ease)}
.custom-select.open .custom-select-chevron{transform:rotate(180deg)}
.custom-select-list{
  display:none;position:fixed;z-index:200;max-height:220px;overflow-y:auto;
  background:linear-gradient(155deg,rgba(255,255,255,.14),rgba(255,255,255,.03) 40%,rgba(255,255,255,.05) 100%),rgba(18,18,28,.72);
  backdrop-filter:blur(20px) saturate(150%);-webkit-backdrop-filter:blur(20px) saturate(150%);
  border:1px solid rgba(255,255,255,.18);border-radius:12px;
  box-shadow:0 12px 30px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.12);
  padding:6px;
}
:root[data-theme="light"] .custom-select-list{
  background:linear-gradient(155deg,rgba(255,255,255,.5),rgba(255,255,255,.16) 40%,rgba(255,255,255,.24) 100%),rgba(255,255,255,.72);
  border:1px solid rgba(255,255,255,.6);
  box-shadow:0 12px 30px rgba(20,20,28,.16),inset 0 1px 0 rgba(255,255,255,.7);
}
.custom-select.open .custom-select-list{display:block}
.custom-select-option{
  width:100%;text-align:left;background:transparent;border:none;color:var(--text);font-family:inherit;
  font-size:.85rem;padding:9px 10px;border-radius:8px;cursor:pointer;
}
.custom-select-option:hover,.custom-select-option.active{background:var(--card2);color:var(--accent)}

.legal-links{display:flex;align-items:center;justify-content:center;gap:22px;margin-top:16px}
.legal-links a{color:var(--muted);text-decoration:underline;font-weight:500;font-size:.72rem;transition:color .2s var(--ease)}
.legal-links a:hover{color:var(--text)}

.acc-msg{font-size:.78rem;padding:9px 12px;border-radius:8px;margin-top:12px;display:none}
.acc-msg.show{display:block}
.acc-msg.ok{background:rgba(0,224,255,.1);border:1px solid rgba(0,224,255,.3);color:var(--accent)}

.edit-wrap{position:relative}
.edit-wrap input{padding-right:70px}
.edit-icons{position:absolute;right:6px;top:50%;transform:translateY(-50%);display:flex;gap:2px}
.edit-icons button{background:transparent;border:none;padding:6px;border-radius:6px;color:var(--muted);display:flex}
.edit-icons button:hover{color:var(--accent)}
.edit-icons svg{width:16px;height:16px}
.edit-icons .ic-cancel,.edit-icons .ic-confirm{display:none}
.edit-wrap.editing .ic-pencil{display:none}
.edit-wrap.editing .ic-cancel,.edit-wrap.editing .ic-confirm{display:flex}
.edit-icons .ic-cancel:hover{color:var(--red)}
.edit-icons .ic-confirm{color:var(--muted2);cursor:not-allowed}
.edit-icons .ic-confirm.ready{color:var(--accent);cursor:pointer}

.uname-status{font-size:.72rem;color:var(--muted);display:flex;align-items:center;gap:6px;min-height:14px;margin-top:6px}
.uname-status.ok{color:var(--accent)}
.uname-status.taken{color:var(--red)}
.uname-status svg{width:12px;height:12px;flex-shrink:0}
.uname-spinner{width:11px;height:11px;border:2px solid var(--muted2);border-top-color:var(--accent);border-radius:50%;animation:spin .6s linear infinite;flex-shrink:0}
.acc-msg.err{background:rgba(255,59,92,.1);border:1px solid rgba(255,59,92,.3);color:var(--red)}

.alt-uname-list{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px}
.alt-uname-chip{display:flex;align-items:center;gap:6px;background:var(--card2);border:1px solid var(--border-strong);color:var(--text);font-size:.82rem;font-weight:600;padding:6px 8px 6px 14px;border-radius:20px}
.alt-uname-chip button{background:transparent;border:none;color:var(--muted);display:flex;padding:2px;border-radius:50%;flex-shrink:0}
.alt-uname-chip button:hover{color:var(--red)}
.alt-uname-chip button svg{width:13px;height:13px}
.alt-uname-add{display:flex;align-items:center;gap:6px;background:transparent;border:1px dashed var(--border-strong);color:var(--accent);font-size:.82rem;font-weight:700;padding:9px 14px;border-radius:10px;width:100%;justify-content:center}
.alt-uname-add:hover{border-color:var(--accent);background:rgba(0,224,255,.06)}
.alt-uname-add svg{width:15px;height:15px}
.alt-uname-input-row{display:flex;gap:8px;margin-top:8px}
.alt-uname-input-row input{flex:1;background:var(--dark3);border:1px solid var(--border-strong);border-radius:10px;padding:11px 13px;color:var(--text);font-size:.9rem;outline:none;transition:border-color .2s var(--ease)}
.alt-uname-input-row input:focus{border-color:var(--accent)}
.alt-uname-input-row button{width:38px;height:38px;border-radius:10px;border:1px solid var(--border-strong);background:var(--card2);color:var(--muted);display:flex;align-items:center;justify-content:center;flex-shrink:0}
.alt-uname-input-row button svg{width:16px;height:16px}
.alt-uname-input-row button:hover{color:var(--accent);border-color:var(--accent)}
.alt-uname-input-row #altUnameConfirmBtn{color:var(--muted2);cursor:not-allowed}
.alt-uname-input-row #altUnameConfirmBtn.ready{color:var(--accent);border-color:var(--accent);cursor:pointer}
.alt-uname-msg{font-size:.76rem;margin-top:6px;min-height:14px;display:flex;align-items:center;gap:6px}
.alt-uname-msg.err{color:var(--red)}
.alt-uname-msg.ok{color:var(--accent)}
.alt-uname-msg svg{width:12px;height:12px;flex-shrink:0}

.pw-view{display:flex;align-items:center;justify-content:space-between}
.pw-dots{font-family:var(--font-mono);letter-spacing:3px;color:var(--muted)}

@keyframes spin{to{transform:rotate(360deg)}}
.btn-spinner{
  width:15px;height:15px;border:2px solid rgba(4,20,26,.35);border-top-color:#04141a;
  border-radius:50%;display:inline-block;vertical-align:-3px;margin-right:8px;
  animation:spin .6s linear infinite;
}
.btn-spinner-light{border:2px solid rgba(255,255,255,.35);border-top-color:#fff}

.tfa-card{
  background:var(--card);border:1px solid var(--border);border-radius:16px;margin-bottom:18px;overflow:hidden;
}
.tfa-header{
  display:flex;align-items:center;gap:10px;padding:16px 18px;cursor:pointer;user-select:none;
}
.tfa-header svg.tfa-icon{width:18px;height:18px;color:var(--accent);flex-shrink:0}
.tfa-header-title{font-family:var(--font-display);font-weight:700;font-size:.9rem;flex:1}
.tfa-chevron{width:16px;height:16px;color:var(--muted);transition:transform .25s var(--ease);flex-shrink:0}
.tfa-card.open .tfa-chevron{transform:rotate(180deg)}
.tfa-body{max-height:0;overflow:hidden;transition:max-height .3s var(--ease)}
.tfa-card.open .tfa-body{max-height:500px;overflow:visible}
#devicesCard.open .tfa-body{max-height:1200px}
#privacyCard.open .tfa-body{max-height:1600px}
.tfa-card.open{overflow:visible}
.tfa-body-inner{padding:0 18px 18px}
.tfa-setup-btn{
  display:flex;align-items:center;justify-content:center;gap:8px;width:100%;
  background:var(--card2);border:1px dashed var(--border-strong);color:var(--accent);
  font-weight:700;font-size:.85rem;padding:13px;border-radius:10px;transition:border-color .2s var(--ease);
}
.tfa-setup-btn:hover{border-color:var(--accent)}
.tfa-setup-btn svg{width:16px;height:16px}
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
.tfa-switch.busy{pointer-events:none;opacity:.65}
.tfa-switch.busy .tfa-switch-dot{border:2px solid rgba(4,20,26,.35);border-top-color:#04141a;background:#fff;animation:spin .6s linear infinite}
.tfa-support-link{display:block;margin-top:12px;font-size:.72rem;color:var(--muted)}

.pv-row{display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;position:relative}
.pv-configure{background:transparent;border:none;color:var(--accent);font-weight:700;font-size:.78rem;text-decoration:underline;padding:4px;flex-shrink:0}
.pv-menu{
  position:absolute;right:0;top:calc(100% + 4px);z-index:20;overflow:hidden;min-width:130px;border-radius:10px;
  background:linear-gradient(155deg,rgba(255,255,255,.14),rgba(255,255,255,.03) 40%,rgba(255,255,255,.05) 100%),rgba(18,18,28,.72);
  backdrop-filter:blur(20px) saturate(150%);-webkit-backdrop-filter:blur(20px) saturate(150%);
  border:1px solid rgba(255,255,255,.18);
  box-shadow:0 10px 30px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.12);
}
:root[data-theme="light"] .pv-menu{
  background:linear-gradient(155deg,rgba(255,255,255,.5),rgba(255,255,255,.16) 40%,rgba(255,255,255,.24) 100%),rgba(255,255,255,.72);
  border:1px solid rgba(255,255,255,.6);
  box-shadow:0 10px 30px rgba(20,20,28,.16),inset 0 1px 0 rgba(255,255,255,.7);
}
.pv-menu.pv-menu-up{top:auto;bottom:calc(100% + 4px)}
.pv-lockwrap{display:none;margin-left:6px;vertical-align:-2px;color:var(--muted)}
.pv-menu:not(.is-premium) .pv-lockwrap,#chargeRow:not(.is-premium) .pv-lockwrap{display:inline-block}
.pv-menu button[data-premium]:not(.active){}
#chargeRow.dim .tfa-switch{opacity:.5}
.chg-panel{margin:-6px 0 16px;padding:12px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12)}
.chg-top{display:flex;align-items:center;gap:8px;margin-bottom:10px}
.chg-select,.chg-input{height:36px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.07);color:var(--text);font:inherit;font-size:.84rem;padding:0 10px;min-width:0}
.chg-select{flex:1}.chg-select option{color:#111}
.chg-input{width:92px;text-align:center;font-weight:700}
.chg-unit{font-size:.78rem;color:var(--muted)}
.chg-slider{width:100%;accent-color:var(--accent);margin:2px 0 6px}
.chg-hint{font-size:.72rem;line-height:1.4;color:var(--muted)}

.pv-menu button{display:block;width:100%;text-align:left;padding:10px 14px;background:transparent;border:none;color:var(--text);font-size:.82rem}
.pv-menu button:hover{background:var(--dark3)}
.pv-menu button.active{color:var(--accent);font-weight:700}

.pk-row{
  display:flex;align-items:center;justify-content:space-between;gap:10px;
  background:var(--dark3);border:1px solid var(--border);border-radius:10px;
  padding:11px 13px;margin-bottom:8px;
}
.pk-row-name{font-size:.82rem;font-weight:600;color:var(--text)}
.pk-row-time{font-size:.68rem;color:var(--muted);margin-top:2px}
.pk-delete-btn{
  display:flex;align-items:center;gap:5px;background:transparent;border:none;color:var(--red);
  font-size:.72rem;font-weight:600;flex-shrink:0;padding:6px 8px;border-radius:6px;
}
.pk-delete-btn:hover{background:rgba(255,59,92,.1)}
.pk-delete-btn svg{width:13px;height:13px}
.tfa-support-link a{color:var(--accent);text-decoration:none;font-weight:600}

.danger-card{
  background:var(--card);border:1px solid rgba(255,59,92,.25);border-radius:16px;margin-bottom:18px;overflow:hidden;
}
.danger-header{
  display:flex;align-items:center;gap:10px;padding:16px 18px;cursor:pointer;user-select:none;
}
.danger-header svg.danger-icon{width:18px;height:18px;color:var(--red);flex-shrink:0}
.danger-header-title{font-family:var(--font-display);font-weight:700;font-size:.9rem;color:var(--red);flex:1}
.danger-chevron{width:16px;height:16px;color:var(--muted);transition:transform .25s var(--ease);flex-shrink:0}
.danger-card.open .danger-chevron{transform:rotate(180deg)}
.danger-body{max-height:0;overflow:hidden;transition:max-height .3s var(--ease)}
.danger-card.open .danger-body{max-height:600px}
.danger-body-inner{padding:0 18px 18px}
.danger-warning-box{
  background:rgba(255,59,92,.06);border:1px solid rgba(255,59,92,.2);border-radius:10px;padding:14px 16px;margin-bottom:14px;
}
.danger-warning-box p{font-size:.78rem;color:var(--muted);margin-bottom:6px;font-weight:600}
.danger-warning-box ol{margin:0;padding-left:18px;display:flex;flex-direction:column;gap:6px}
.danger-warning-box li{font-size:.76rem;color:var(--text);line-height:1.4}

@media(prefers-reduced-motion:reduce){.overlay-card{backdrop-filter:none;-webkit-backdrop-filter:none}}
.page-overlay{
  position:fixed;inset:0;background:rgba(10,10,15,.75);backdrop-filter:blur(8px);
  display:none;align-items:center;justify-content:center;z-index:100;padding:24px;
}
.page-overlay.show{display:flex}
body:has(.page-overlay.show){overflow:hidden}
.overlay-card{
  width:100%;max-width:360px;
  background:linear-gradient(155deg,rgba(255,255,255,.14),rgba(255,255,255,.03) 40%,rgba(255,255,255,.05) 100%),rgba(255,255,255,.06);
  border:1px solid rgba(255,255,255,.22);border-radius:16px;
  padding:26px 22px;display:flex;flex-direction:column;gap:14px;
  box-shadow:0 20px 60px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.3),inset 0 -18px 36px rgba(0,0,0,.08);
  backdrop-filter:blur(18px) saturate(1.18);-webkit-backdrop-filter:blur(18px) saturate(1.18);
}
:root[data-theme="light"] .overlay-card{
  background:linear-gradient(155deg,rgba(255,255,255,.6),rgba(255,255,255,.2) 40%,rgba(255,255,255,.3) 100%);
  border:1px solid rgba(255,255,255,.65);
  box-shadow:0 20px 60px rgba(20,20,28,.16),inset 0 1px 0 rgba(255,255,255,.7),inset 0 -18px 36px rgba(25,35,65,.05);
}
.overlay-title{font-family:var(--font-display);font-weight:700;font-size:1.05rem}
.overlay-sub{font-size:.82rem;color:var(--muted);line-height:1.5}
.overlay-sub b{color:var(--text)}
.overlay-step{display:none;flex-direction:column;gap:14px}
.overlay-step.active{display:flex}
.code-row{display:flex;gap:8px;justify-content:center}
.code-digit{
  width:40px;height:48px;text-align:center;font-size:1.2rem;font-weight:700;
  background:var(--dark3);border:1px solid var(--border-strong);border-radius:10px;color:var(--text);
  font-family:var(--font-mono);
}
.code-digit:focus{border-color:var(--accent)}
.overlay-timer{font-family:var(--font-mono);font-size:.8rem;color:var(--muted);text-align:center}
.overlay-timer b{color:var(--red)}
.overlay-timer.expired b{color:var(--red)}
.overlay-resend{background:transparent;border:none;color:var(--accent);font-size:.78rem;font-weight:600;align-self:center}
.overlay-resend:disabled{color:var(--muted2);cursor:not-allowed}
.overlay-cancel{background:transparent;border:none;color:var(--muted);font-size:.78rem;align-self:center;text-decoration:underline;cursor:pointer;padding:0}
.acc-loader{
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;
  min-height:70vh;position:relative;z-index:1;
}
.acc-loader-ring{
  position:relative;width:28px;height:28px;border-radius:50%;flex-shrink:0;margin:20px 0;
  background:url(/favicon.svg) center/cover no-repeat;
  box-shadow:0 0 14px var(--accent);
}
.acc-loader-ring::before,.acc-loader-ring::after{
  content:"";position:absolute;border-radius:50%;box-sizing:border-box;
  border:2.5px solid transparent;
}
.acc-loader-ring::before{
  inset:-20px;border-top-color:var(--accent);border-right-color:var(--accent);
  animation:accSpin 1.1s linear infinite;
}
.acc-loader-ring::after{
  inset:-9px;border-width:2px;border-bottom-color:var(--accent);border-left-color:var(--accent);opacity:.75;
  animation:ssRevAcc .85s linear infinite;
}
@keyframes ssRevAcc{to{transform:rotate(-360deg)}}
.acc-loader-text{color:var(--muted);font-size:.82rem}
@keyframes accSpin{to{transform:rotate(360deg)}}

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
.flist-close{
  background:transparent;border:none;color:var(--muted);width:32px;height:32px;border-radius:8px;
  display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:all .2s var(--ease);
}
.flist-close:hover{color:var(--accent);background:rgba(0,224,255,.1)}
.flist-close svg{width:18px;height:18px}
.flist-search-wrap{padding:14px 18px}
.flist-list{overflow-y:auto;padding:0 10px 14px;flex:1;min-height:0}
#notifList{max-height:340px;flex:none}
.flist-empty{padding:30px 10px;text-align:center;color:var(--muted);font-size:.84rem}

.notif-mark-read{
  background:transparent;border:none;color:var(--accent);font-size:.76rem;font-weight:600;
  text-decoration:underline;cursor:pointer;flex-shrink:0;
}
.notif-row{position:relative;overflow:hidden;touch-action:pan-y;border-radius:10px;margin-bottom:2px}
.notif-row-inner{
  display:flex;flex-direction:column;gap:3px;padding:12px 10px;border-radius:10px;
  background:var(--card);position:relative;z-index:1;transition:transform .2s var(--ease);
}
.notif-row-inner.unread{background:rgba(0,224,255,.06)}
.notif-row.dragging .notif-row-inner{transition:none}
.notif-top{display:flex;align-items:center;gap:10px}
.notif-msg{font-size:.85rem;color:var(--text);line-height:1.4;flex:1}
.notif-time{font-size:.7rem;color:var(--muted)}
.notif-follow-btn{
  flex-shrink:0;display:flex;align-items:center;gap:5px;padding:6px 12px;border-radius:20px;
  background:linear-gradient(135deg,var(--accent),var(--accent2));color:#04141a;border:none;
  font-size:.72rem;font-weight:700;
}
.notif-follow-btn.following{background:transparent;border:1px solid var(--border-strong);color:var(--muted)}
.notif-follow-btn:disabled{opacity:.6;cursor:default}
.notif-view-post-btn{
  flex-shrink:0;padding:6px 12px;border-radius:20px;background:var(--dark3);border:1px solid var(--border-strong);
  color:var(--text);font-size:.72rem;font-weight:700;
}
.notif-view-post-btn:hover{border-color:var(--accent);color:var(--accent)}
@keyframes flashHighlight{
  0%,100%{background:transparent;box-shadow:none}
  50%{background:rgba(0,224,255,.14);box-shadow:0 0 0 1px rgba(0,224,255,.4)}
}
.flash-highlight{border-radius:10px;animation:flashHighlight .55s ease-in-out 3}

.acc-toast{
  position:fixed;left:50%;bottom:28px;transform:translate(-50%,12px);opacity:0;z-index:400;
  background:var(--card2);border:1px solid var(--border-strong);border-radius:12px;padding:11px 16px;
  font-size:.82rem;color:var(--text);box-shadow:0 12px 32px rgba(0,0,0,.5);transition:all .3s var(--ease);
  max-width:88vw;text-align:center;
}
.acc-toast.show{transform:translate(-50%,0);opacity:1}

.notif-swipe-bg{
  position:absolute;inset:0;display:flex;align-items:center;gap:8px;font-size:.78rem;font-weight:700;
  border-radius:10px;padding:0 16px;
}
.notif-swipe-bg.mode-read{background:linear-gradient(90deg,rgba(0,224,255,.2),rgba(0,224,255,.04));color:var(--accent);justify-content:flex-start}
.notif-swipe-bg.mode-delete{background:linear-gradient(270deg,rgba(255,59,92,.2),rgba(255,59,92,.04));color:var(--red);justify-content:flex-end}
.notif-swipe-icon svg{width:16px;height:16px;display:block}

.verify-icon-wrap{
  width:56px;height:56px;border-radius:16px;margin:0 auto;display:flex;align-items:center;justify-content:center;
  background:linear-gradient(135deg,var(--accent),var(--accent2));color:#04141a;
}
.verify-icon-wrap svg{width:28px;height:28px}
#verifyOverlay .verify-icon-wrap{width:56px;height:56px;flex-shrink:0;margin:-4px auto 3px;background:transparent;border-radius:0}
#verifyOverlay .verify-icon-wrap svg{width:54px;height:54px}
.verify-benefits{display:flex;flex-direction:column;gap:12px;margin:4px 0 8px;max-height:min(25dvh,190px);overflow-y:auto;overscroll-behavior:contain;padding:4px 7px 4px 0;scrollbar-width:thin}
.verify-normal,.verify-bizpanel{min-height:330px;display:flex;flex-direction:column;align-items:stretch}
.verify-bizpanel[style*="display:none"],.verify-normal[style*="display:none"]{display:none!important}
.verify-bizpanel .verify-icon-wrap{align-self:center}
#verifyOverlay .overlay-card{width:min(100%,440px);height:min(640px,calc(100dvh - 32px));max-height:calc(100dvh - 32px);overflow:hidden;overscroll-behavior:contain;padding:20px 22px;gap:10px}
#verifyOverlay #verifyStepIntro{flex:1;min-height:0;overflow:hidden;gap:0}
.verify-intro-scroll{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:14px;padding:2px 7px 8px 0;scrollbar-width:thin}
.verify-sticky-actions{flex-shrink:0;display:flex;flex-direction:column;gap:9px;padding-top:10px;border-top:1px solid var(--border)}
#verifyOverlay .verify-benefits{max-height:min(23dvh,170px)}
.verify-benefit{display:flex;align-items:flex-start;gap:10px;font-size:.86rem;line-height:1.5;color:var(--text)}
.vtabs{position:relative;display:flex;margin:0 0 14px;padding:3px;border-radius:13px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12);-webkit-backdrop-filter:blur(18px) saturate(1.18);backdrop-filter:blur(18px) saturate(1.18)}
.vtab{position:relative;z-index:1;flex:1;height:36px;border:0;background:transparent;color:var(--muted);font-weight:700;font-size:.8rem;border-radius:10px;transition:color .25s var(--ease)}
.vtab.on{color:var(--text)}
.vtab-ind{position:absolute;top:3px;bottom:3px;left:3px;width:calc(50% - 3px);border-radius:10px;background:rgba(255,255,255,.14);box-shadow:inset 0 1px 0 rgba(255,255,255,.25);transition:transform .35s var(--ease)}
.vtabs.biz .vtab-ind{transform:translateX(100%)}
.acc-biz-hourglass{width:32px;height:32px;border-radius:50%;border:1px solid rgba(245,200,66,.55);background:rgba(245,200,66,.14);color:#f5c842;display:flex;align-items:center;justify-content:center;flex:none;cursor:pointer}
.biz-row{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid var(--border);font-size:.84rem}
.biz-row:last-child{border:none}.biz-row b{text-align:right}
.biz-banner{padding:12px 14px;border-radius:14px;font-size:.84rem;line-height:1.55;margin-bottom:10px;background:rgba(245,200,66,.12);border:1px solid rgba(245,200,66,.4)}
.biz-banner small{display:block;margin-top:4px;color:var(--muted)}
.biz-banner.ok{background:rgba(18,196,139,.12);border-color:rgba(18,196,139,.4)}
.biz-banner.bad{background:rgba(255,59,92,.1);border-color:rgba(255,59,92,.4)}
@keyframes bizPulse{0%,100%{box-shadow:0 0 0 0 rgba(0,224,255,.0)}50%{box-shadow:0 0 0 6px rgba(0,224,255,.35)}}
.face-highlight{animation:bizPulse 1s ease 3;border-color:var(--accent) !important}

.verify-benefit svg{width:16px;height:16px;color:var(--green);flex-shrink:0}
.verify-benefit.htw-benefit{align-items:flex-start;text-align:left;line-height:1.5}
.verify-benefit.htw-benefit svg{margin-top:2px}
.verify-rollover-more{margin-top:6px;font-size:.72rem;line-height:1.45}
.verify-rollover-more>summary{cursor:pointer;color:var(--accent);font-weight:600}
.verify-rollover-more .rw-hint{margin-top:4px;font-size:inherit;line-height:inherit}
.verify-price-row{
  display:flex;align-items:baseline;justify-content:center;flex-wrap:wrap;column-gap:8px;row-gap:4px;padding:17px 0;margin:2px 0;
  border-top:1px dashed var(--border-strong);border-bottom:1px dashed var(--border-strong);
}
.verify-price{font-family:var(--font-display);font-size:1.9rem;font-weight:700;color:var(--text)}
.verify-price-period{font-size:.78rem;color:var(--muted)}
.acc-msg{font-size:.78rem;line-height:1.4;display:none}
.acc-msg.show{display:block}
.acc-msg.err{color:var(--red)}
.acc-msg.ok{color:var(--green)}
.verify-success-icon{
  width:64px;height:64px;border-radius:50%;margin:4px auto 0;display:flex;align-items:center;justify-content:center;
  background:rgba(18,196,139,.12);color:var(--green);
}
.verify-success-icon svg{width:32px;height:32px}

.cert-overlay-inner{display:flex;flex-direction:column;align-items:center;gap:16px;width:100%;max-width:420px}
.cert-close{position:absolute;top:16px;right:16px;background:rgba(0,0,0,.3);color:#fff;z-index:2}
.cert-close:hover{background:rgba(0,0,0,.5);color:#fff}
.cert-card{
  position:relative;width:100%;background:linear-gradient(160deg,var(--card),var(--card2));
  border:1px solid var(--border-strong);border-radius:18px;padding:26px 24px 20px;
  box-shadow:0 20px 60px rgba(0,0,0,.5);transition:filter .2s var(--ease);
}
.cert-card::before{
  content:"";position:absolute;inset:8px;border:1px solid rgba(0,224,255,.18);border-radius:12px;pointer-events:none;
}
.cert-card.expired{filter:grayscale(.85) opacity(.8) contrast(.92)}
.cert-card-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:18px}
.cert-brand{display:flex;align-items:center;gap:8px;font-family:var(--font-display);font-weight:700;font-size:.95rem;
  background:linear-gradient(90deg,var(--accent),var(--accent2));-webkit-background-clip:text;background-clip:text;color:transparent}
.cert-brand svg{width:20px;height:20px;color:var(--accent);flex-shrink:0}
.cert-status-chip{
  font-size:.66rem;font-weight:700;letter-spacing:.06em;padding:4px 10px;border-radius:20px;
  background:rgba(18,196,139,.12);color:var(--green);border:1px solid rgba(18,196,139,.3);
}
.cert-status-chip.expired{background:rgba(255,59,92,.12);color:var(--red);border-color:rgba(255,59,92,.3)}
.cert-status-chip.neutral{background:var(--card2);color:var(--muted);border-color:var(--border-strong)}
.cert-label{font-size:.66rem;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);margin-bottom:14px}
.cert-name{font-family:var(--font-display);font-weight:700;font-size:1.3rem;color:var(--text);text-align:center;margin-bottom:2px}
.cert-username{font-size:.82rem;color:var(--muted);text-align:center;margin-bottom:18px}
.cert-divider{height:1px;background:var(--border-strong);margin-bottom:16px}
.cert-meta-row{display:flex;justify-content:space-between;margin-bottom:20px}
.cert-meta-label{display:block;font-size:.64rem;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin-bottom:3px}
.cert-meta-val{display:block;font-family:var(--font-mono);font-size:.82rem;color:var(--text)}
.cert-meta-row div:last-child{text-align:right}
.cert-signature-wrap{display:flex;flex-direction:column;align-items:center}
.cert-signature{
  font-family:var(--font-script);font-size:2rem;font-weight:700;color:var(--accent2);line-height:1;
  letter-spacing:-1px;transform:rotate(-4deg) skewX(-8deg);
}
.cert-signature-flourish{width:150px;height:24px;color:var(--accent2);opacity:.7;margin-top:-4px;transform:rotate(-2deg)}
.cert-signature-label{font-size:.64rem;color:var(--muted);text-align:center;margin-top:4px;text-transform:uppercase;letter-spacing:.06em}
.cert-tear-edge{display:none;height:14px;margin:16px -24px -20px;
  background:
    linear-gradient(135deg, var(--dark) 25%, transparent 25%) -7px 0,
    linear-gradient(225deg, var(--dark) 25%, transparent 25%) -7px 0,
    linear-gradient(315deg, var(--dark) 25%, transparent 25%) 0 0,
    linear-gradient(45deg,  var(--dark) 25%, transparent 25%) 0 0;
  background-size:14px 14px;background-repeat:repeat-x;
}
.cert-card.expired .cert-tear-edge{display:block}
.cert-download-btn{width:100%;display:flex;align-items:center;justify-content:center;gap:8px}
.cert-download-btn svg{width:16px;height:16px}
</style>
</head>
<body>

<div class="aurora">
  <div class="blob blob-1"></div>
  <div class="blob blob-2"></div>
  <div class="blob blob-3"></div>
</div>

<div class="acc-nav">
  <button type="button" class="acc-back" id="accBackBtn">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M15 18l-6-6 6-6"/></svg>
    Back
  </button>
  <div class="acc-nav-title">Account Settings</div>
  <button type="button" class="notif-bell" id="notifBellBtn" aria-label="Notifications">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 01-3.46 0"/></svg>
    <span class="notif-dot js-dot" id="notifDot"></span>
  </button>
</div>

<div class="acc-wrap" id="accLoader" aria-hidden="true">
  <div class="acc-hero">
    <div class="sk-avatar-lg"></div>
    <div class="sk-hero-body">
      <div class="sk-line" style="width:52%;height:16px"></div>
      <div class="sk-line" style="width:34%;height:11px"></div>
    </div>
  </div>

  <div class="acc-card">
    <div class="sk-line" style="width:32%;height:13px;margin-bottom:18px"></div>
    <div class="sk-field-row">
      <div class="sk-field"><div class="sk-line" style="width:56%;height:9px"></div><div class="sk-input"></div></div>
      <div class="sk-field"><div class="sk-line" style="width:50%;height:9px"></div><div class="sk-input"></div></div>
    </div>
    <div class="sk-field"><div class="sk-line" style="width:26%;height:9px"></div><div class="sk-input"></div></div>
    <div class="sk-field"><div class="sk-line" style="width:34%;height:9px"></div><div class="sk-input"></div></div>
  </div>

  <div class="acc-card">
    <div class="sk-line" style="width:26%;height:13px;margin-bottom:18px"></div>
    <div class="sk-field"><div class="sk-line" style="width:38%;height:9px"></div><div class="sk-input"></div></div>
    <div class="sk-btn full" style="margin-top:16px"></div>
  </div>

  <div class="acc-card">
    <div class="sk-line" style="width:36%;height:13px;margin-bottom:18px"></div>
    <div class="sk-stack">
      <div class="sk-inline"><div class="sk-avatar" style="width:34px;height:34px;border-radius:10px"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div>
      <div class="sk-inline"><div class="sk-avatar" style="width:34px;height:34px;border-radius:10px"></div><div class="sk-row-body"><div class="sk-line w45"></div><div class="sk-line w30"></div></div></div>
    </div>
  </div>
</div>

<div class="acc-wrap" id="accWrap" style="display:none">
  <div class="acc-hero">
    <div class="acc-avatar" id="heroAvatar">-</div>
    <div style="flex:1">
      <div class="acc-hero-name" id="heroName">Hi, -</div>
      <div class="acc-hero-email" id="heroEmail">-</div>
    </div>
    <button type="button" class="acc-biz-hourglass" id="bizHourglass" aria-label="Your Business Verification" style="display:none"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h12M6 22h12M7 2v4.5a5 5 0 002 4L12 12l-3 1.5a5 5 0 00-2 4V22M17 2v4.5a5 5 0 01-2 4L12 12l3 1.5a5 5 0 012 4V22"/></svg></button>
    <button type="button" class="acc-verify-link" id="getVerifiedLink" style="display:none">
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l2.2 1.8 2.9-.6.9 2.8 2.8.9-.6 2.9L22 12l-1.8 2.2.6 2.9-2.8.9-.9 2.8-2.9-.6L12 22l-2.2-1.8-2.9.6-.9-2.8-2.8-.9.6-2.9L2 12l1.8-2.2-.6-2.9 2.8-.9.9-2.8 2.9.6z"/><path d="M8.3 12.2l2.4 2.3 4.7-5.1"/></svg>
      <span id="getVerifiedLabel">Get Verified</span>
    </button>
    <button class="acc-settings-icon" id="themeToggle" aria-label="Toggle theme">
      <svg id="themeIconMoon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg>
      <svg id="themeIconSun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" style="display:none"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>
    </button>
  </div>

  <button type="button" class="acc-swipe-hint" id="accSwipeHint" aria-label="Swipe for Rewards">
    <svg class="swipe-hint-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 6l-6 6 6 6M15 6l6 6-6 6"/></svg>
  </button>

  <div class="acc-views-clip" id="accViewsClip">
  <div class="acc-views-track" id="accViewsTrack">
  <div id="view-account" class="acc-view-panel">

  <div class="acc-card">
    <div class="acc-card-title">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
      Profile
    </div>
    <div class="field-row">
      <div class="field">
        <label>First Name</label>
        <div class="edit-wrap" data-field="firstName">
          <input type="text" id="firstName" disabled>
          <div class="edit-icons">
            <button type="button" class="ic-pencil" aria-label="Edit first name">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 013 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
            </button>
            <button type="button" class="ic-cancel" aria-label="Cancel edit">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>
            </button>
            <button type="button" class="ic-confirm" aria-label="Confirm edit">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>
            </button>
          </div>
        </div>
      </div>
      <div class="field">
        <label>Last Name</label>
        <div class="edit-wrap" data-field="lastName">
          <input type="text" id="lastName" disabled>
          <div class="edit-icons">
            <button type="button" class="ic-pencil" aria-label="Edit last name">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 013 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
            </button>
            <button type="button" class="ic-cancel" aria-label="Cancel edit">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>
            </button>
            <button type="button" class="ic-confirm" aria-label="Confirm edit">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>
            </button>
          </div>
        </div>
      </div>
    </div>
    <div class="field">
      <label>Username</label>
      <div class="edit-wrap" data-field="username">
        <input type="text" id="username" disabled autocomplete="off" minlength="3" maxlength="20">
        <div class="edit-icons">
          <button type="button" class="ic-pencil" aria-label="Edit username">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 013 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
          </button>
          <button type="button" class="ic-cancel" aria-label="Cancel edit">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>
          </button>
          <button type="button" class="ic-confirm" aria-label="Confirm edit">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>
          </button>
        </div>
      </div>
      <div class="uname-status" id="acctUsernameStatus"></div>
    </div>
    <div class="field" id="altUsernamesField" style="display:none">
      <label>Other Usernames</label>
      <div class="alt-uname-list" id="altUnameList"></div>
      <button type="button" class="alt-uname-add" id="altUnameAddBtn">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path stroke-linecap="round" d="M12 5v14M5 12h14"/></svg>
        Add username
      </button>
      <div class="alt-uname-input-row" id="altUnameInputRow" style="display:none">
        <input type="text" id="altUnameInput" placeholder="username" autocomplete="off" minlength="3" maxlength="20">
        <button type="button" id="altUnameConfirmBtn" aria-label="Confirm add username">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>
        </button>
        <button type="button" id="altUnameCancelBtn" aria-label="Cancel">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>
        </button>
      </div>
      <div class="alt-uname-msg" id="altUnameMsg"></div>
    </div>
    <div class="field">
      <label id="emailFieldLabel">Email</label>
      <input type="email" id="emailField" disabled>
      <button type="button" class="acc-inline-link" id="addEmailLink" style="display:none">Add Email</button>
      <button type="button" class="acc-inline-link" id="verifyEmailLink" style="display:none">Verify Email</button>
      <button type="button" class="acc-inline-link" id="changeEmailLink" style="display:none">Change Email</button>
    </div>
    <button class="acc-btn" id="saveProfileBtn" style="margin-top:6px" disabled>Save Changes</button>
    <div class="acc-msg" id="profileMsg"></div>
  </div>

  <div class="acc-card" id="pwCard">
    <div class="acc-card-title">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="11" width="18" height="10" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>
      Password
    </div>
    <div class="field">
      <label>Current Password</label>
      <div class="input-wrap">
        <input type="password" id="currentPasswordDead" value="••••••••••" disabled class="pw-dead">
        <button type="button" class="pw-toggle" data-target="currentPasswordDead" aria-label="Show password">
          <svg class="eye" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>
          <svg class="eye-off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.94 10.94 0 0112 19c-7 0-11-7-11-7a21.6 21.6 0 015.06-6.06M9.9 4.24A10.4 10.4 0 0112 4c7 0 11 7 11 7a21.6 21.6 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><path d="M1 1l22 22"/></svg>
        </button>
      </div>
    </div>
    <div id="pwDefaultView" class="pw-view">
      <button class="acc-btn acc-btn-ghost" id="startPwChange" style="width:100%">Change Password</button>
    </div>
    <div id="pwResetView" style="display:none">
      <div class="field">
        <label>New Password</label>
        <div class="input-wrap">
          <input type="password" id="newPassword" placeholder="At least 6 characters" minlength="6">
          <button type="button" class="pw-toggle" data-target="newPassword" aria-label="Show password">
            <svg class="eye" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>
            <svg class="eye-off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.94 10.94 0 0112 19c-7 0-11-7-11-7a21.6 21.6 0 015.06-6.06M9.9 4.24A10.4 10.4 0 0112 4c7 0 11 7 11 7a21.6 21.6 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><path d="M1 1l22 22"/></svg>
          </button>
        </div>
      </div>
      <div class="field">
        <label>Confirm New Password</label>
        <div class="input-wrap">
          <input type="password" id="confirmNewPassword" placeholder="Re-enter new password" minlength="6">
          <button type="button" class="pw-toggle" data-target="confirmNewPassword" aria-label="Show password">
            <svg class="eye" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>
            <svg class="eye-off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.94 10.94 0 0112 19c-7 0-11-7-11-7a21.6 21.6 0 015.06-6.06M9.9 4.24A10.4 10.4 0 0112 4c7 0 11 7 11 7a21.6 21.6 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><path d="M1 1l22 22"/></svg>
          </button>
        </div>
      </div>
      <button class="acc-btn" id="confirmPwBtn">Set New Password</button>
    </div>
    <div class="acc-msg" id="pwMsg"></div>
  </div>

  <div class="tfa-card" id="passkeyCard">
    <div class="tfa-header" id="passkeyHeader">
      <svg class="tfa-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="7" cy="15" r="4"/><path d="M9.5 12.5L20 2" stroke-linecap="round"/><path d="M16 6l3 3M13 9l3 3" stroke-linecap="round"/></svg>
      <div class="tfa-header-title">Passkeys</div>
      <svg class="tfa-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
    </div>
    <div class="tfa-body">
      <div class="tfa-body-inner">
        <div style="font-size:.78rem;color:var(--muted);margin-bottom:12px;line-height:1.5">Sign in with your fingerprint or face, no password needed. <span id="passkeyLimitText">Up to 1 passkey per account.</span></div>
        <div id="passkeyList"></div>
        <div id="passkeyAddRow">
          <div class="field" style="margin-bottom:10px">
            <label>Name this passkey</label>
            <input type="text" id="passkeyNameInput" placeholder="e.g. My iPhone" maxlength="40">
          </div>
          <button class="tfa-setup-btn" id="addPasskeyBtn">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 18v-2a4 4 0 014-4h4a4 4 0 014 4v2"/><circle cx="8" cy="7" r="4"/><path d="M15 8h5m-2 0v4"/></svg>
            Add Passkey
          </button>
        </div>
        <div id="passkeyMaxMsg" style="display:none;font-size:.76rem;color:var(--muted);text-align:center;padding:8px 0">Maximum passkeys reached for your account. Delete one to add another, or get verified for more.</div>
        <div class="acc-msg" id="passkeyMsg"></div>
      </div>
    </div>
  </div>

  <div class="tfa-card" id="billingCard">
    <div class="tfa-header" id="billingHeader">
      <svg class="tfa-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M2 10h20"/><path stroke-linecap="round" d="M6 14.5h3"/></svg>
      <div class="tfa-header-title">Billing &amp; Auto-Renew</div>
      <svg class="tfa-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
    </div>
    <div class="tfa-body">
      <div class="tfa-body-inner">
        <div style="font-size:.78rem;color:var(--muted);margin-bottom:12px;line-height:1.5">Keep a subscription running without paying again by hand. If a renewal charge fails, the subscription simply ends on its expiry date.</div>

        <div id="billingCardRow" style="display:none">
          <div class="pk-row">
            <div>
              <div class="pk-row-name" id="billingCardName">Card</div>
              <div class="pk-row-time" id="billingCardMeta"></div>
            </div>
            <button class="pk-delete-btn" id="billingRemoveCardBtn">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6h14z"/></svg>
              Remove
            </button>
          </div>
        </div>

        <div id="billingNoCardRow" style="font-size:.78rem;color:var(--muted);line-height:1.5;padding:10px 0">No card saved yet. Pay for verification or an API plan once and the card is saved here for renewals.</div>

        <div id="billingToggles" style="margin-top:14px"></div>
        <div style="margin:12px 0"><altcha-widget id="billingRemoveAltcha" challengeurl="/api/captcha/challenge" workers="4"></altcha-widget></div>
        <div class="acc-msg" id="billingMsg"></div>
      </div>
    </div>
  </div>

  <div class="tfa-card" id="faceScanCard">
    <div class="tfa-header" id="faceScanHeader">
      <svg class="tfa-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 8V6a2 2 0 012-2h2"/><path d="M16 4h2a2 2 0 012 2v2"/><path d="M20 16v2a2 2 0 01-2 2h-2"/><path d="M8 20H6a2 2 0 01-2-2v-2"/><circle cx="9" cy="10" r=".65" fill="currentColor" stroke="none"/><circle cx="15" cy="10" r=".65" fill="currentColor" stroke="none"/><path d="M9 15c1 1 5 1 6 0"/></svg>
      <div class="tfa-header-title">Face Scan</div>
      <svg class="tfa-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
    </div>
    <div class="tfa-body">
      <div class="tfa-body-inner">
        <div style="font-size:.78rem;color:var(--muted);margin-bottom:12px;line-height:1.5">Unlock the login page by holding the Face ID icon and scanning your face with your camera. One face scan per account.</div>
        <div id="faceScanStatusRow" style="display:none">
          <div class="pk-row">
            <div>
              <div class="pk-row-name">Face Scan</div>
              <div class="pk-row-time" id="faceScanStatusTime"></div>
            </div>
            <button class="pk-delete-btn" id="removeFaceScanBtn">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6h14z"/></svg>
              Remove
            </button>
          </div>
        </div>
        <div id="faceScanSetupRow">
          <button class="tfa-setup-btn" id="setupFaceScanBtn">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 8V6a2 2 0 012-2h2"/><path d="M16 4h2a2 2 0 012 2v2"/><path d="M20 16v2a2 2 0 01-2 2h-2"/><path d="M8 20H6a2 2 0 01-2-2v-2"/><circle cx="9" cy="10" r=".65" fill="currentColor" stroke="none"/><circle cx="15" cy="10" r=".65" fill="currentColor" stroke="none"/><path d="M9 15c1 1 5 1 6 0"/></svg>
            Set Up Face Scan
          </button>
        </div>
        <div class="acc-msg" id="faceScanMsg"></div>
      </div>
    </div>
  </div>

  <div class="tfa-card" id="tfaCard">
    <div class="tfa-header" id="tfaHeader">
      <svg class="tfa-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="11" width="18" height="10" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>
      <div class="tfa-header-title">Two-Factor Authentication</div>
      <svg class="tfa-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
    </div>
    <div class="tfa-body">
      <div class="tfa-body-inner">
        <div id="tfaSetupPrompt">
          <button class="tfa-setup-btn" id="tfaSetupBtn">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" d="M12 5v14M5 12h14"/></svg>
            Set Up Authenticator
          </button>
        </div>
        <div id="tfaToggleRow" class="tfa-toggle-row" style="display:none">
          <div>
            <div class="tfa-toggle-label">Authenticator App</div>
            <div class="tfa-toggle-sub" id="tfaToggleSub">Off</div>
          </div>
          <div class="tfa-switch" id="tfaSwitch"><div class="tfa-switch-dot"></div></div>
        </div>
        <div class="tfa-support-link">Lost access to your authenticator? <a href="https://telegram.me/examsolutionteam" target="_blank" rel="noopener">Contact Support</a></div>
      </div>
    </div>
  </div>

  <div class="tfa-card" id="devicesCard">
    <div class="tfa-header" id="devicesHeader">
      <svg class="tfa-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="7" y="2.5" width="10" height="19" rx="2.2"/><path d="M11 18.5h2" stroke-linecap="round"/></svg>
      <div class="tfa-header-title">Trusted Devices</div>
      <svg class="tfa-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
    </div>
    <div class="tfa-body">
      <div class="tfa-body-inner" id="devicesBody">
        <div class="tfa-toggle-sub">Loading...</div>
      </div>
    </div>
  </div>

  <div class="tfa-card" id="privacyCard">
    <div class="tfa-header" id="privacyHeader">
      <svg class="tfa-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 16c0-3 4-5 9-5s9 2 9 5" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 12c1-3 4-5 7-5s6 2 7 5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="8" cy="15" r="1.6"/><circle cx="16" cy="15" r="1.6"/><path d="M9.6 15h4.8" stroke-linecap="round"/></svg>
      <div class="tfa-header-title">Privacy Settings</div>
      <svg class="tfa-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
    </div>
    <div class="tfa-body">
      <div class="tfa-body-inner">

        <div class="tfa-toggle-row" style="margin-bottom:16px">
          <div>
            <div class="tfa-toggle-label">Show Active Status</div>
            <div class="tfa-toggle-sub" id="activeStatusSub">On</div>
          </div>
          <div class="tfa-switch" id="activeStatusSwitch"><div class="tfa-switch-dot"></div></div>
        </div>

        <div class="tfa-toggle-row" style="margin-bottom:16px">
          <div>
            <div class="tfa-toggle-label">Show Last Seen</div>
            <div class="tfa-toggle-sub" id="lastSeenSub">On</div>
          </div>
          <div class="tfa-switch" id="lastSeenSwitch"><div class="tfa-switch-dot"></div></div>
        </div>

        <div class="tfa-toggle-row" id="lockProfileRow" style="margin-bottom:16px">
          <div>
            <div class="tfa-toggle-label">Lock Profile</div>
            <div class="tfa-toggle-sub" id="lockProfileSub">Off</div>
          </div>
          <div class="tfa-switch" id="lockProfileSwitch"><div class="tfa-switch-dot"></div></div>
        </div>

        <div class="tfa-toggle-row" style="margin-bottom:16px">
          <div>
            <div class="tfa-toggle-label">Show Profile Photo</div>
            <div class="tfa-toggle-sub" id="showPhotoSub">On</div>
          </div>
          <div class="tfa-switch" id="showPhotoSwitch"><div class="tfa-switch-dot"></div></div>
        </div>

        <div class="tfa-toggle-row" style="margin-bottom:16px">
          <div>
            <div class="tfa-toggle-label">Read Receipts</div>
            <div class="tfa-toggle-sub" id="readReceiptsSub">On</div>
          </div>
          <div class="tfa-switch" id="readReceiptsSwitch"><div class="tfa-switch-dot"></div></div>
        </div>

        <div class="pv-row">
          <div>
            <div class="tfa-toggle-label">See My Followers</div>
            <div class="tfa-toggle-sub" id="followersVisSub">Everyone</div>
          </div>
          <button type="button" class="pv-configure" id="followersConfigureBtn">Configure</button>
          <div class="pv-menu" id="followersMenu" style="display:none">
            <button type="button" data-value="everyone">Everyone</button>
            <button type="button" data-value="friends">Friends</button>
            <button type="button" data-value="only_me">Only Me</button>
          </div>
        </div>

        <div class="pv-row">
          <div>
            <div class="tfa-toggle-label">See My Following</div>
            <div class="tfa-toggle-sub" id="followingVisSub">Everyone</div>
          </div>
          <button type="button" class="pv-configure" id="followingConfigureBtn">Configure</button>
          <div class="pv-menu pv-menu-up" id="followingMenu" style="display:none">
            <button type="button" data-value="everyone">Everyone</button>
            <button type="button" data-value="friends">Friends</button>
            <button type="button" data-value="only_me">Only Me</button>
          </div>
        </div>


        <div class="pv-row">
          <div>
            <div class="tfa-toggle-label">Who Can Message Me?</div>
            <div class="tfa-toggle-sub" id="whoMsgSub">Everyone</div>
          </div>
          <button type="button" class="pv-configure" id="whoMsgConfigureBtn">Configure</button>
          <div class="pv-menu pv-menu-up" id="whoMsgMenu" style="display:none">
            <button type="button" data-value="everyone">Everyone</button>
            <button type="button" data-value="no_one" data-premium="1">No One <span class="pv-lockwrap"><svg class="pv-lock" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5.5" y="10.5" width="13" height="9" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 017 0v2.5"/></svg></span></button>
            <button type="button" data-value="premium_only" data-premium="1">Premium Users Only <span class="pv-lockwrap"><svg class="pv-lock" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5.5" y="10.5" width="13" height="9" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 017 0v2.5"/></svg></span></button>
          </div>
        </div>

        <div class="tfa-toggle-row" id="chargeRow" style="margin-bottom:16px">
          <div>
            <div class="tfa-toggle-label">Charge Per Message <span class="pv-lockwrap"><svg class="pv-lock" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5.5" y="10.5" width="13" height="9" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 017 0v2.5"/></svg></span></div>
            <div class="tfa-toggle-sub" id="chargeSub">Off</div>
          </div>
          <div class="tfa-switch" id="chargeSwitch"><div class="tfa-switch-dot"></div></div>
        </div>
        <div class="chg-panel" id="chargePanel" style="display:none">
          <div class="chg-top">
            <select id="chargeSelect" class="chg-select" aria-label="Coin amount presets"></select>
            <input type="number" id="chargeInput" class="chg-input" min="1" max="1000" step="1" inputmode="numeric" aria-label="Coins per message">
            <span class="chg-unit">coins</span>
          </div>
          <input type="range" id="chargeSlider" class="chg-slider" min="1" max="1000" step="1" value="10" aria-label="Coins per message slider">
          <div class="chg-hint">Charged per message to non-Premium senders. Premium members always message you free. Max 1,000 coins.</div>
        </div>

        <div class="acc-msg" id="privacyMsg"></div>
      </div>
    </div>
  </div>

  <div class="danger-card" id="dangerCard">
    <div class="danger-header" id="dangerHeader">
      <svg class="danger-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg>
      <div class="danger-header-title">Danger Zone</div>
      <svg class="danger-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
    </div>
    <div class="danger-body">
      <div class="danger-body-inner">
        <div class="danger-warning-box">
          <p>Please note the following before deleting your account:</p>
          <ol>
            <li>You won't be able to access your account or use this email again until after 24 hours.</li>
            <li>All your saved preferences, watch history, and settings will be permanently erased after the 24-hour period.</li>
            <li>Any active sessions on other devices will be logged out immediately.</li>
            <li>This action cannot be undone once the 24-hour window has passed. Recovery will not be possible.</li>
            <li>If you change your mind within the 24 hours, contact support before the grace period ends.</li>
          </ol>
        </div>
        <button class="acc-btn acc-btn-danger" id="deleteAccountBtn" style="width:100%;border-color:var(--red)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:15px;height:15px;vertical-align:-2px;margin-right:6px"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg>
          Delete Account
        </button>
      </div>
    </div>
  </div>

  <button class="acc-btn acc-btn-danger" id="logoutBtn" style="width:100%">Log Out</button>

  <div class="legal-links">
    <a href="/privacy">Privacy</a>
    <a href="/dmca">DMCA</a>
  </div>

  </div>

  <div id="view-rewards" class="acc-view-panel">

    <div class="rw-balance-grid">
      <div class="rw-wallet-card">
        <div class="rw-wallet-top">
          <div class="rw-wallet-label">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 1v22M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/></svg> Wallet Balance
            <button type="button" class="rw-label-info-btn" id="rwHowToEarnBtn" aria-label="How to earn">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path stroke-linecap="round" d="M9.5 9a2.5 2.5 0 015 .5c0 1.5-2 1.7-2.3 3.2"/><circle cx="12" cy="16.6" r=".35" fill="currentColor" stroke="none"/></svg>
            </button>
          </div>
          <div style="display:flex;align-items:center;gap:2px">
            <button type="button" class="rw-wallet-eye" id="rwBalanceEyeBtn" aria-label="Show balance">
              <svg class="eye" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>
              <svg class="eye-off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.94 10.94 0 0112 19c-7 0-11-7-11-7a21.6 21.6 0 015.06-6.06M9.9 4.24A10.4 10.4 0 0112 4c7 0 11 7 11 7a21.6 21.6 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><path d="M1 1l22 22"/></svg>
            </button>
          </div>
        </div>
        <div class="rw-wallet-val" id="rwNairaBalance">&#8358;0</div>
        <div class="rw-wallet-sub" id="rwCoinBalanceSub">0 coins</div>
        <div class="rw-wallet-actions">
          <button type="button" class="acc-btn" id="rwDailyClaimBtn">Claim</button>
          <button type="button" class="acc-btn acc-btn-ghost" id="rwWithdrawBtn">
            <svg class="rw-withdraw-lock" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" style="display:none;margin-right:5px"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M7 10V7a5 5 0 0110 0v3"/></svg>
            <span>Withdraw</span>
          </button>
        </div>
        <div class="acc-msg" id="rwDailyClaimMsg"></div>
      </div>
    </div>

    <div class="rw-actions">
      <button type="button" class="rw-action" id="rwActionSend">
        <span class="rw-action-ico">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 8h13m0 0l-3.5-3.5M17 8l-3.5 3.5"/><path stroke-linecap="round" stroke-linejoin="round" d="M20 16H7m0 0l3.5-3.5M7 16l3.5 3.5"/></svg>
        </span>
        <span class="rw-action-label">Send</span>
      </button>
      <button type="button" class="rw-action" id="rwActionReceive">
        <span class="rw-action-ico">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5"/><path stroke-linecap="round" d="M4 19h16"/></svg>
        </span>
        <span class="rw-action-label">Receive</span>
      </button>
      <button type="button" class="rw-action" id="rwActionCards">
        <span class="rw-action-ico">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M2 10h20"/><path stroke-linecap="round" d="M6 14.5h3"/></svg>
        </span>
        <span class="rw-action-label">Cards</span>
      </button>
    </div>


    <div class="acc-card">
      <div class="acc-card-title">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.5l6.8-3.9M8.6 13.5l6.8 3.9"/></svg>
        Your Referral Link
      </div>
      <div class="rw-ref-link-row">
        <input type="text" id="rwReferralLinkInput" readonly>
        <button type="button" class="acc-btn" id="rwCopyReferralBtn">Copy</button>
      </div>
      <div class="rw-hint">Share this link and get +3 coins for every person who joins with it, plus 15% commission on anything they later pay for (except buying coins).</div>
      <div class="rw-referral-list" id="rwReferralList"><div class="rw-empty">No referrals yet.</div></div>
    </div>

    <div class="acc-card" id="rwCoinStoreCard">
      <div class="acc-card-title">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M8.5 9.5a2 2 0 013-1.7M15.5 14.5a2 2 0 01-3 1.7"/></svg>
        Coin Store
      </div>
      <div class="rw-hint" style="margin-bottom:10px">Spend coins on request-limit boosts or free verification. Boosts apply to the API you pick below.</div>
      <div class="field">
        <label>Apply boost to</label>
        <div class="custom-select" id="rwRedeemProductWrap">
          <button type="button" class="custom-select-btn">
            <span>Live TV API</span>
            <svg class="custom-select-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
          </button>
          <input type="hidden" id="rwRedeemProduct" value="livetv">
          <div class="custom-select-list">
            <div class="custom-select-option active" data-value="livetv">Live TV API</div>
            <div class="custom-select-option" data-value="devapi">Developer API</div>
          </div>
        </div>
      </div>
      <div class="rw-store-grid" id="rwCoinStoreGrid"></div>
      <div class="acc-msg" id="rwRedeemMsg"></div>
    </div>

    <div class="acc-card">
      <div class="acc-card-title">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M8.5 9.5a2 2 0 013-1.7M15.5 14.5a2 2 0 01-3 1.7"/></svg>
        Buy Coins
      </div>
      <div class="rw-buy-grid" id="rwBuyCoinsGrid"></div>
      <button type="button" class="rw-crypto-link" id="rwCryptoOpenBtn">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M8 12h8M12 8v8"/></svg>
        Pay through Crypto
      </button>
      <div class="acc-msg" id="rwBuyMsg"></div>
    </div>


    <div class="acc-card rw-history-card">
      <div class="acc-card-title">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 6h18v15H3z"/><path d="M7 3h10v3H7zM7 10h10M7 14h7M7 18h5"/></svg>
        History
      </div>
      <div class="rw-history-tabs" role="tablist" aria-label="Account history">
        <button type="button" class="rw-history-tab active" id="rwWithdrawalsTab" role="tab" aria-selected="true" aria-controls="rwWithdrawalsPanel">Withdrawals</button>
        <button type="button" class="rw-history-tab" id="rwDepositsTab" role="tab" aria-selected="false" aria-controls="rwDepositsPanel">Deposits</button>
      </div>
      <div class="rw-history-panel" id="rwWithdrawalsPanel" role="tabpanel" aria-labelledby="rwWithdrawalsTab">
        <div class="rw-withdrawal-list" id="rwWithdrawalList"><div class="rw-empty">No withdrawals yet.</div></div>
      </div>
      <div class="rw-history-panel" id="rwDepositsPanel" role="tabpanel" aria-labelledby="rwDepositsTab" style="display:none">
        <div class="rw-deposit-list" id="rwDepositList"><div class="rw-empty">No deposits yet.</div></div>
      </div>
    </div>

    ${renderSiteFooter()}

  </div>
  </div>
  </div>

</div>

<div class="page-overlay" id="rwCryptoOverlay">
  <div class="overlay-card rw-tall" style="max-width:440px">
    <div class="overlay-step active" id="rwCryptoStepChoose">
      <div class="overlay-title">Pay with Crypto</div>
      <div class="overlay-sub">Choose your coin amount and network. Your existing ES Teams coin pricing is used, plus a $1 deposit fee.</div>
      <div class="field"><label for="rwCryptoCoins">Coins to purchase</label><input type="number" id="rwCryptoCoins" min="100" max="3000" step="1" placeholder="100"></div>
      <div class="field"><label>Deposit type</label><div class="custom-select" id="rwCryptoAssetWrap">
        <button type="button" class="custom-select-btn"><span>USDT</span><svg class="custom-select-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg></button>
        <input type="hidden" id="rwCryptoAsset" value="USDT">
        <div class="custom-select-list" id="rwCryptoAssetList"><div class="custom-select-option active" data-value="USDT">USDT</div><div class="custom-select-option" data-value="BTC">Bitcoin</div></div>
      </div></div>
      <div class="field"><label>Network type</label><div class="custom-select" id="rwCryptoNetworkWrap">
        <button type="button" class="custom-select-btn"><span>Select network</span><svg class="custom-select-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg></button>
        <input type="hidden" id="rwCryptoNetwork" value="">
        <div class="custom-select-list" id="rwCryptoNetworkList"></div>
      </div></div>
      <div class="crypto-summary" id="rwCryptoSummary"><div class="crypto-summary-box"><span>Final crypto amount</span><b>Choose a network</b></div><div class="crypto-summary-box"><span>Naira value</span><b>—</b></div></div>
      <div class="crypto-note" id="rwCryptoQuoteNote">Minimum 100 coins. Maximum 3,000 coins.</div>
      <div class="acc-msg" id="rwCryptoMsg"></div>
      <button class="acc-btn" id="rwCryptoStartBtn" type="button" style="width:100%;justify-content:center" disabled>Continue</button>
      <button class="overlay-cancel" id="rwCryptoCloseBtn" type="button">Close</button>
    </div>
    <div class="overlay-step" id="rwCryptoStepSend">
      <div class="overlay-title">Send the exact amount</div>
      <div class="overlay-sub" id="rwCryptoSendSub">Send the displayed amount to this destination on the selected network.</div>
      <div class="crypto-summary" id="rwCryptoSendSummary"></div>
      <div class="crypto-address"><span id="rwCryptoAddress"></span><button type="button" class="acc-btn acc-btn-ghost" id="rwCryptoCopyBtn">Copy</button></div>
      <div class="crypto-note" id="rwCryptoSendNote">Only send the selected asset on the selected network. Other assets or networks may be lost.</div>
      <button class="acc-btn" id="rwCryptoSentBtn" type="button" style="width:100%;justify-content:center">I Have Sent the Money</button>
      <button class="overlay-cancel" id="rwCryptoBackBtn" type="button">Back</button>
    </div>
    <div class="overlay-step" id="rwCryptoStepHash">
      <div class="overlay-title">Verify your transaction</div>
      <div class="overlay-sub">Enter the blockchain transaction hash.</div>
      <div class="field"><label for="rwCryptoHash">Transaction hash</label><input type="text" id="rwCryptoHash" autocomplete="off" spellcheck="false" placeholder="Paste transaction hash"></div>
      <div class="acc-msg" id="rwCryptoHashMsg"></div>
      <button class="acc-btn" id="rwCryptoVerifyBtn" type="button" style="width:100%;justify-content:center">Verify Deposit</button>
      <button class="overlay-cancel" id="rwCryptoHashCloseBtn" type="button">Close</button>
    </div>
  </div>
</div>

<div class="page-overlay" id="rwCryptoDetailsOverlay">
  <div class="overlay-card rw-tall" style="max-width:400px">
    <div class="overlay-title">Deposit Details</div>
    <div class="overlay-sub" id="rwCryptoDetailsSub"></div>
    <div class="crypto-summary" id="rwCryptoDetailsSummary"></div>
    <div class="crypto-address"><span id="rwCryptoDetailsAddress"></span><button type="button" class="acc-btn acc-btn-ghost" id="rwCryptoDetailsCopyBtn">Copy</button></div>
    <div class="crypto-note" id="rwCryptoDetailsNote"></div>
    <button class="acc-btn" id="rwCryptoDetailsVerifyBtn" type="button" style="width:100%;justify-content:center">Check Again</button>
    <button class="overlay-cancel" id="rwCryptoDetailsCloseBtn" type="button">Close</button>
  </div>
</div>

<div class="page-overlay" id="howToEarnOverlay">
  <div class="overlay-card" style="max-width:380px">
    <div class="verify-icon-wrap">
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path stroke-linecap="round" d="M9.5 9a2.5 2.5 0 015 .5c0 1.5-2 1.7-2.3 3.2"/><circle cx="12" cy="16.6" r=".4" fill="currentColor" stroke="none"/></svg>
    </div>
    <div class="overlay-title" style="text-align:center">How to Earn</div>
    <div class="overlay-sub" style="text-align:center">Three ways to build up your balance on ES TEAMS TV.</div>
    <div class="verify-benefits">
      <div class="verify-benefit htw-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg><span><b>Daily Claim</b>: tap Claim on this page once a day for +1 free coin.</span></div>
      <div class="verify-benefit htw-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg><span><b>Refer Friends</b>: share your referral link below. You get +3 coins the moment someone signs up with it, plus 15% cash commission on anything they pay for afterward (except when they buy coins).</span></div>
      <div class="verify-benefit htw-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg><span><b>Spend or Cash Out</b>: coins can be spent in the Coin Store on request-limit boosts or free verification. Referral commission builds up as real Naira, which a verified account can withdraw to a bank account.</span></div>
    </div>
    <button class="acc-btn" id="howToEarnCloseBtn" style="width:100%">Got It</button>
  </div>
</div>

<div class="page-overlay" id="rwBuyConfirmOverlay">
  <div class="overlay-card" style="max-width:360px">
    <div class="overlay-title">Confirm purchase</div>
    <div class="overlay-sub" id="rwBuyConfirmSub"></div>
    <div class="rw-hint" id="rwBuyConfirmHint"></div>
    <button class="acc-btn" id="rwBuyConfirmYes" type="button" style="width:100%">Confirm</button>
    <button class="overlay-cancel" id="rwBuyConfirmNo" type="button">Cancel</button>
  </div>
</div>

<div class="page-overlay" id="rwSendConfirmOverlay">
  <div class="overlay-card" style="max-width:360px">
    <div class="overlay-title">Are you sure?</div>
    <div class="overlay-sub" id="rwSendConfirmSub"></div>
    <div class="rw-hint">Coin transfers are final. They cannot be reversed once sent, so check the username carefully.</div>
    <div style="margin:12px 0"><altcha-widget id="rwSendAltcha" challengeurl="/api/captcha/challenge" workers="4"></altcha-widget></div>
    <div class="acc-msg" id="rwSendConfirmMsg"></div>
    <button class="acc-btn rw-send-btn" id="rwSendConfirmBtn" type="button" style="width:100%" disabled>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 8h13m0 0l-3.5-3.5M17 8l-3.5 3.5"/><path stroke-linecap="round" stroke-linejoin="round" d="M20 16H7m0 0l3.5-3.5M7 16l3.5 3.5"/></svg>
      <span>Transfer</span>
    </button>
    <button class="overlay-cancel" id="rwSendCancelBtn" type="button">Close</button>
  </div>
</div>

<div class="page-overlay" id="rwSendOverlay">
  <div class="overlay-card rw-tall">
    <div class="overlay-title">Send Coins</div>
    <div class="overlay-sub">Send coins to another ES TEAMS TV user with their username.</div>
    <div class="field">
      <label>Recipient username</label>
      <input type="text" id="rwSendUsername" placeholder="username" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="20">
      <div class="uname-status" id="rwSendUsernameStatus"></div>
    </div>
    <div class="rw-send-amount-row">
      <div class="field">
        <label>Amount (coins)</label>
        <input type="number" id="rwSendAmount" placeholder="5" min="5" max="100" step="1">
      </div>
      <button type="button" class="acc-btn rw-send-btn" id="rwSendBtn" disabled>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 8h13m0 0l-3.5-3.5M17 8l-3.5 3.5"/><path stroke-linecap="round" stroke-linejoin="round" d="M20 16H7m0 0l3.5-3.5M7 16l3.5 3.5"/></svg>
        <span>Transfer</span>
      </button>
    </div>
    <div class="rw-send-limits" id="rwSendLimits"><span>Minimum <b>5 coins</b>, maximum <b>100 coins</b> per transfer.</span></div>
    <div class="acc-msg" id="rwSendMsg"></div>
    <button class="overlay-cancel" id="rwSendOverlayCloseBtn" type="button">Close</button>
  </div>
</div>

<div class="page-overlay" id="rwReceiveOverlay">
  <div class="overlay-card rw-tall">
    <div class="overlay-title">Receive Coins</div>
    <div class="overlay-sub">Generate a payment link. Anyone can open it and pay, and the coins land straight in your balance.</div>
    <div id="rwReceiveForm">
      <div class="field">
        <label>Amount to receive (coins)</label>
        <input type="number" id="rwReceiveCoins" placeholder="20" min="20" max="5000" step="1">
      </div>
      <div class="rw-receive-rate" id="rwReceiveRate"></div>
      <div class="rw-hint">This is the pay-anyone rate, so it costs more per coin than buying from the Coin Store yourself.</div>
      <button type="button" class="acc-btn" id="rwReceiveGenBtn" style="width:100%;margin-top:12px">Generate Payment Link</button>
    </div>
    <div id="rwReceiveResult" style="display:none">
      <div class="rw-once-warn">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><path stroke-linecap="round" d="M12 9v4M12 17h.01"/></svg>
        <span>Copy this link now. It is shown one time only and expires in 1 hour.</span>
      </div>
      <div class="rw-ref-link-row" style="margin-top:12px">
        <input type="text" id="rwReceiveLink" readonly>
        <button type="button" class="acc-btn" id="rwReceiveCopyBtn">Copy</button>
      </div>
      <div class="rw-receive-summary" id="rwReceiveSummary"></div>
      <button type="button" class="acc-btn acc-btn-ghost" id="rwReceiveAgainBtn" style="width:100%;margin-top:12px">Generate Another</button>
    </div>
    <div class="acc-msg" id="rwReceiveMsg"></div>
    <button class="overlay-cancel" id="rwReceiveCloseBtn" type="button">Close</button>
  </div>
</div>

<div class="page-overlay" id="rwCardsOverlay">
  <div class="overlay-card rw-tall">
    <div class="overlay-title">Cards</div>
    <div class="overlay-sub">The bank account your withdrawals are paid into. One card per account.</div>

    <div id="rwBankAddForm">
      <div class="field">
        <label>Bank Name</label>
        <div class="bank-picker" id="rwBankPicker">
          <input type="text" id="rwBankSearch" placeholder="Search for your bank…" autocomplete="off">
          <input type="hidden" id="rwBankName">
          <div class="bank-picker-list" id="rwBankList"></div>
        </div>
      </div>
      <div class="field">
        <label>Account Number</label>
        <input type="text" id="rwAccountNumber" placeholder="10-digit account number" maxlength="10">
        <div class="uname-status" id="rwAccountVerifyStatus"></div>
      </div>
      <div class="field">
        <label>Account Name</label>
        <input type="text" id="rwAccountName" placeholder="Name on the account">
      </div>
      <div style="margin:12px 0"><altcha-widget id="rwBankAddAltcha" challengeurl="/api/captcha/challenge" workers="4"></altcha-widget></div>
      <button type="button" class="acc-btn" id="rwSaveBankBtn" style="width:100%" disabled>Save Bank Details</button>
      <div class="acc-msg" id="rwBankMsg"></div>
    </div>

    <div id="rwBankCardDisplay" style="display:none">
      <div class="rw-bank-card">
        <button type="button" class="rw-bank-card-delete" id="rwBankCardDeleteBtn" aria-label="Delete card">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6h14z"/></svg>
        </button>
        <div class="rw-bank-card-brand" id="rwBankCardBrand">BANK</div>
        <div class="rw-bank-card-number-row">
          <div class="rw-bank-card-number" id="rwBankCardNumber">•••• •••• ••</div>
          <button type="button" class="rw-bank-card-eye" id="rwBankCardEyeBtn" aria-label="Show account number">
            <svg class="eye" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>
            <svg class="eye-off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.94 10.94 0 0112 19c-7 0-11-7-11-7a21.6 21.6 0 015.06-6.06M9.9 4.24A10.4 10.4 0 0112 4c7 0 11 7 11 7a21.6 21.6 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><path d="M1 1l22 22"/></svg>
          </button>
        </div>
        <div class="rw-bank-card-bottom">
          <div>
            <div class="rw-bank-card-label">Card Holder</div>
            <div class="rw-bank-card-name" id="rwBankCardName">-</div>
            <span class="sr-only" id="rwBankCardBankName"></span>
          </div>
          <div class="rw-bank-card-network" aria-hidden="true">
            <span class="rw-bank-card-network-c1"></span>
            <span class="rw-bank-card-network-c2"></span>
          </div>
        </div>
      </div>
    </div>
    <button class="overlay-cancel" id="rwCardsCloseBtn" type="button">Close</button>
  </div>
</div>

<div class="page-overlay" id="rwClaimOverlay">
  <div class="overlay-card">
    <div class="verify-icon-wrap">
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M8.5 9.5a2 2 0 013-1.7M15.5 14.5a2 2 0 01-3 1.7"/></svg>
    </div>
    <div class="overlay-title" id="rwClaimTitle" style="text-align:center">Claim Daily Coins</div>
    <div class="overlay-sub" id="rwClaimSub" style="text-align:center">Verify the captcha, then hold still for a quick face check.</div>

    <div id="rwClaimChecking">
      <div class="sk-line w60" style="margin:0 auto 10px"></div>
      <div class="sk-line w80" style="margin:0 auto 16px"></div>
      <div class="sk-btn full"></div>
    </div>

    <div id="rwClaimReady" style="display:none">
      <div class="rw-hint">A quick face check keeps daily claims fair.
        <details style="margin-top:6px">
          <summary style="cursor:pointer;color:var(--accent);font-weight:600;list-style:none">Learn more</summary>
          <div style="margin-top:6px">The face check makes sure one person is not claiming with several accounts. It is only used for the daily claim.</div>
          <div style="margin-top:8px">Want to get more coins? Visit the <a href="#" id="rwClaimGoStore" style="color:var(--accent);font-weight:700;text-decoration:underline">Coin Store</a>.</div>
        </details>
      </div>
      <div style="margin:12px 0"><altcha-widget id="rwClaimAltcha" challengeurl="/api/captcha/challenge" workers="4"></altcha-widget></div>
      <div class="acc-msg" id="rwClaimMsg"></div>
      <button class="acc-btn" id="rwClaimContinueBtn" type="button" style="width:100%" disabled>Continue</button>
    </div>

    <div id="rwClaimNoFaceId" style="display:none">
      <div class="rw-hint">Your Face Id is what proves the claim is really you. Set it up once in your account settings, then you can claim every day.</div>
      <button class="acc-btn" id="rwClaimGoFaceIdBtn" type="button" style="width:100%;margin-top:12px">Go to Face Id</button>
    </div>

    <button class="overlay-cancel" id="rwClaimCloseBtn" type="button">Close</button>
  </div>
</div>

<div class="page-overlay" id="rwWithdrawOverlay">
  <div class="overlay-card" style="max-width:360px">
    <div class="overlay-title">Withdraw to your bank</div>
    <div class="overlay-sub" id="rwWithdrawalRange">Withdrawals are &#8358;3,500-&#8358;100,000. Save your bank details first if you haven't.</div>
    <div class="field">
      <label>Amount (&#8358;)</label>
      <input type="number" id="rwWithdrawAmount" placeholder="3500" min="3500" max="100000" step="100">
    </div>
    <div class="rw-withdraw-payout" id="rwWithdrawPayoutNote"></div>
    <div class="rw-hint">A 15% service fee applies to every withdrawal: it's taken out of what you receive, not added to what's debited. Only verified accounts can withdraw; this helps prevent fraud and fake account farming.</div>
    <div style="margin:12px 0"><altcha-widget id="rwWithdrawAltcha" challengeurl="/api/captcha/challenge" workers="4"></altcha-widget></div>
    <div class="acc-msg" id="rwWithdrawMsg"></div>
    <button class="acc-btn" id="rwWithdrawConfirmBtn" type="button" style="width:100%;justify-content:center" disabled>Submit Request</button>
    <button class="overlay-cancel" id="rwWithdrawCancelBtn" type="button">Cancel</button>
  </div>
</div>

<div class="page-overlay" id="notVerifiedOverlay">
  <div class="overlay-card" style="max-width:320px;text-align:center">
    <div class="overlay-title">You're not verified</div>
    <div class="overlay-sub">Only verified accounts can withdraw: this helps prevent fraud and fake account farming. Get verified to unlock withdrawals.</div>
    <button class="acc-btn" id="notVerifiedGoBtn" type="button" style="width:100%;justify-content:center;margin-top:6px">Get Verified</button>
    <button class="overlay-cancel" id="notVerifiedCancelBtn" type="button">Cancel</button>
  </div>
</div>

<div class="page-overlay" id="themesOverlay">
  <div class="overlay-card" style="max-width:380px">
    <div class="overlay-title" style="text-align:center">Themes</div>
    <div class="overlay-sub" style="text-align:center">Pick the colours and background you like. Only you see this.</div>
    <div class="theme-grid" id="themeGrid"></div>
    <div class="theme-note" id="themeNote"></div>
    <button class="overlay-cancel" id="themesCloseBtn" type="button">Close</button>
  </div>
</div>

<div class="page-overlay" id="themeLockedOverlay">
  <div class="overlay-card" style="max-width:320px;text-align:center">
    <div class="overlay-title">You're not verified</div>
    <div class="overlay-sub">Themes are only for verified accounts. Get verified to change the look of the site.</div>
    <details class="theme-learn">
      <summary>Learn more</summary>
      <p>Verified members can change the colours and the background of the whole site to what they like.</p>
      <p>Your theme only changes how the site looks for you, on your own device. Nobody else sees it, and it does not change anyone else's site.</p>
      <p>Everyone can use the default site colours and theme.</p>
    </details>
    <button class="acc-btn" id="themeLockedGoBtn" type="button" style="width:100%;justify-content:center;margin-top:6px">Get Verified</button>
    <button class="overlay-cancel" id="themeLockedCancelBtn" type="button">Cancel</button>
  </div>
</div>

<div class="page-overlay" id="rwBankDeleteOverlay">
  <div class="overlay-card" style="max-width:320px;text-align:center">
    <div class="overlay-title">Delete this card?</div>
    <div class="overlay-sub">Are you sure you want to delete your saved bank details? You'll need to add them again before you can withdraw.</div>
    <div style="margin:12px 0;text-align:left"><altcha-widget id="rwBankDeleteAltcha" challengeurl="/api/captcha/challenge" workers="4"></altcha-widget></div>
    <div class="acc-msg" id="rwBankDeleteMsg"></div>
    <button class="acc-btn acc-btn-danger" id="rwBankDeleteConfirmBtn" type="button" style="width:100%;justify-content:center;border-color:var(--red)" disabled>Delete Card</button>
    <button class="overlay-cancel" id="rwBankDeleteCancelBtn" type="button">Cancel</button>
  </div>
</div>

<div class="page-overlay" id="tfaOverlay">
  <div class="overlay-card">
    <div class="overlay-step active" id="tfaStepScan">
      <div class="overlay-title">Set up authenticator</div>
      <div class="overlay-sub">Scan this QR code with Google Authenticator (or any TOTP app), or enter the key manually.</div>
      <div style="display:flex;justify-content:center">
        <img id="tfaQrImg" src="" alt="2FA QR code" style="width:180px;height:180px;border-radius:10px;background:#fff;padding:8px">
      </div>
      <div class="field">
        <label>Manual entry key</label>
        <div class="input-wrap">
          <input type="text" id="tfaSecretText" readonly style="padding-right:40px;font-family:var(--font-mono);font-size:.8rem">
          <button type="button" class="pw-toggle" id="tfaCopyBtn" aria-label="Copy key">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
          </button>
        </div>
      </div>
      <button class="acc-btn" id="tfaScanContinueBtn" style="width:100%">Continue</button>
      <button class="overlay-cancel" id="tfaCancel1">Cancel</button>
    </div>
    <div class="overlay-step" id="tfaStepVerify">
      <div class="overlay-title">Enter authenticator code</div>
      <div class="overlay-sub">Enter the 6-digit code currently shown in your authenticator app.</div>
      <div class="code-row">
        <input class="code-digit" maxlength="1" inputmode="numeric" autocomplete="one-time-code">
        <input class="code-digit" maxlength="1" inputmode="numeric">
        <input class="code-digit" maxlength="1" inputmode="numeric">
        <input class="code-digit" maxlength="1" inputmode="numeric">
        <input class="code-digit" maxlength="1" inputmode="numeric">
        <input class="code-digit" maxlength="1" inputmode="numeric">
      </div>
      <div class="acc-msg" id="tfaVerifyMsg"></div>
      <button class="acc-btn" id="tfaVerifyBtn" style="width:100%">Verify & Enable</button>
      <button class="overlay-cancel" id="tfaCancel2">Cancel</button>
    </div>
    <div class="overlay-step" id="tfaStepDisable">
      <div class="overlay-title">Confirm disabling 2FA</div>
      <div class="overlay-sub">Enter the 6-digit code currently shown in your authenticator app to turn two-factor authentication off.</div>
      <div class="code-row">
        <input class="code-digit tfa-disable-digit" maxlength="1" inputmode="numeric" autocomplete="one-time-code">
        <input class="code-digit tfa-disable-digit" maxlength="1" inputmode="numeric">
        <input class="code-digit tfa-disable-digit" maxlength="1" inputmode="numeric">
        <input class="code-digit tfa-disable-digit" maxlength="1" inputmode="numeric">
        <input class="code-digit tfa-disable-digit" maxlength="1" inputmode="numeric">
        <input class="code-digit tfa-disable-digit" maxlength="1" inputmode="numeric">
      </div>
      <div class="acc-msg" id="tfaDisableMsg"></div>
      <button class="acc-btn acc-btn-danger" id="tfaDisableBtn" style="width:100%;border-color:var(--red)">Confirm & Disable</button>
      <button class="overlay-cancel" id="tfaCancel3">Cancel</button>
    </div>
  </div>
</div>

<div class="page-overlay" id="logoutOverlay">
  <div class="overlay-card">
    <div class="overlay-title">Log out?</div>
    <div class="overlay-sub">Slide all the way to the right to safely sign out.</div>
    <div class="slide-logout" data-slide-logout data-logout-endpoint="/api/logout" data-logout-redirect="/login?logged_out=1">
      <div class="slide-logout-track" data-slide-track>
        <div class="slide-logout-progress"></div>
        <div class="slide-logout-label" data-slide-label>Slide to Logout</div>
        <div class="slide-logout-thumb" data-slide-thumb role="slider" tabindex="0" aria-label="Slide to Logout" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/></svg>
        </div>
      </div>
    </div>
    <button class="overlay-cancel" id="cancelLogoutBtn" data-slide-cancel>Cancel</button>
  </div>
</div>

<div class="page-overlay" id="deleteOverlay">
  <div class="overlay-card">
    <div class="overlay-step active" id="deleteStepCaptcha">
      <div class="overlay-title">Confirm it's you</div>
      <div class="overlay-sub">Complete the check below to continue deleting your account.</div>
      <altcha-widget id="deleteAltcha" name="deleteAltcha" challengeurl="/api/captcha/challenge" workers="4"></altcha-widget>
      <div class="acc-msg" id="deleteCaptchaMsg"></div>
      <button class="acc-btn acc-btn-danger" id="deleteContinueBtn" style="width:100%;border-color:var(--red)" disabled>Continue</button>
      <button class="overlay-cancel" id="cancelDelete1">Cancel</button>
    </div>
    <div class="overlay-step" id="deleteStepCode">
      <div class="overlay-title">Enter deletion code</div>
      <div class="overlay-sub"><span id="deleteCodeIntro">We sent a 6-digit code to</span><br><b id="deleteEmailLabel"></b></div>
      <div class="code-row">
        <input class="code-digit" maxlength="1" inputmode="numeric" autocomplete="one-time-code">
        <input class="code-digit" maxlength="1" inputmode="numeric">
        <input class="code-digit" maxlength="1" inputmode="numeric">
        <input class="code-digit" maxlength="1" inputmode="numeric">
        <input class="code-digit" maxlength="1" inputmode="numeric">
        <input class="code-digit" maxlength="1" inputmode="numeric">
      </div>
      <div class="overlay-timer" id="deleteTimer">Code expires in <b id="deleteTimerVal">5:00</b></div>
      <div class="acc-msg" id="deleteCodeMsg"></div>
      <button class="acc-btn acc-btn-danger" id="confirmDeleteBtn" style="width:100%;border-color:var(--red)">Confirm Deletion</button>
      <button class="overlay-resend" id="deleteResend" disabled>Resend code (<span id="deleteResendWait">30</span>s)</button>
      <button class="overlay-cancel" id="cancelDelete2">Cancel</button>
    </div>
  </div>
</div>

<div class="page-overlay" id="emailVerificationOverlay" role="dialog" aria-modal="true" aria-labelledby="emailVerificationTitle">
  <div class="overlay-card" style="max-width:390px">
    <div class="overlay-title" id="emailVerificationTitle">Verify your email</div>
    <div class="overlay-sub" id="emailVerificationIntro">Confirm that you own the email on your account to continue.</div>
    <div class="code-row" id="emailVerificationCodeRow">
      <input class="code-digit email-verify-digit" maxlength="1" inputmode="numeric" autocomplete="one-time-code" aria-label="Digit 1">
      <input class="code-digit email-verify-digit" maxlength="1" inputmode="numeric" aria-label="Digit 2">
      <input class="code-digit email-verify-digit" maxlength="1" inputmode="numeric" aria-label="Digit 3">
      <input class="code-digit email-verify-digit" maxlength="1" inputmode="numeric" aria-label="Digit 4">
      <input class="code-digit email-verify-digit" maxlength="1" inputmode="numeric" aria-label="Digit 5">
      <input class="code-digit email-verify-digit" maxlength="1" inputmode="numeric" autocomplete="one-time-code" aria-label="Digit 6">
    </div>
    <div class="acc-msg" id="emailVerificationMsg" role="status" aria-live="polite"></div>
    <button class="acc-btn" id="emailVerificationConfirmBtn" type="button" style="width:100%;justify-content:center">Verify email</button>
    <button class="overlay-resend" id="emailVerificationResendBtn" type="button" disabled>Resend code (<span id="emailVerificationResendWait">30</span>s)</button>
    <button class="overlay-cancel" id="emailVerificationCancelBtn" type="button">Cancel</button>
  </div>
</div>
<div class="page-overlay" id="addEmailOverlay">
  <div class="overlay-card">
    <div class="overlay-step active" id="addEmailStepInput">
      <div class="overlay-title" id="addEmailTitle">Add Email</div>
      <div class="overlay-sub" id="addEmailSub">Add an email so you can also sign in and recover your account with it.</div>
      <div class="field" style="margin-bottom:0">
        <label>Email Address</label>
        <input type="email" id="addEmailInput" placeholder="you@example.com" autocomplete="email">
      </div>
      <div class="acc-msg" id="addEmailInputMsg"></div>
      <button class="acc-btn" id="addEmailSendBtn" style="width:100%">Send Code</button>
      <button class="overlay-cancel" id="addEmailCancel1">Cancel</button>
    </div>
    <div class="overlay-step" id="addEmailStepCode">
      <div class="overlay-title">Enter verification code</div>
      <div class="overlay-sub">We sent a 6-digit code to<br><b id="addEmailCodeTarget"></b></div>
      <div class="code-row">
        <input class="code-digit" maxlength="1" inputmode="numeric" autocomplete="one-time-code">
        <input class="code-digit" maxlength="1" inputmode="numeric">
        <input class="code-digit" maxlength="1" inputmode="numeric">
        <input class="code-digit" maxlength="1" inputmode="numeric">
        <input class="code-digit" maxlength="1" inputmode="numeric">
        <input class="code-digit" maxlength="1" inputmode="numeric">
      </div>
      <div class="acc-msg" id="addEmailCodeMsg"></div>
      <button class="acc-btn" id="addEmailConfirmBtn" style="width:100%">Verify & Add</button>
      <button class="overlay-resend" id="addEmailResend" disabled>Resend code (<span id="addEmailResendWait">30</span>s)</button>
      <button class="overlay-cancel" id="addEmailCancel2">Cancel</button>
    </div>
  </div>
</div>

<div class="page-overlay" id="notifOverlay">
  <div class="flist-card">
    <div class="flist-header">
      <div class="flist-title" id="notifTitle">Notifications</div>
      <button type="button" class="flist-close" id="notifCloseBtn" aria-label="Close">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" d="M18 6L6 18M6 6l12 12"/></svg>
      </button>
    </div>
    <div class="flist-search-wrap" style="padding-top:0;display:flex;justify-content:flex-end;align-items:center;gap:8px">
      <button type="button" class="notif-mark-read" id="notifEnablePushBtn" style="display:none;margin-right:auto">Enable notifications</button>
      <button type="button" class="notif-mark-read" id="notifMarkReadBtn">Mark all as read</button>
    </div>
    <div class="flist-list" id="notifList"></div>
  </div>
</div>

<div class="page-overlay" id="supportInboxOverlay">
  <div class="flist-card">
    <div class="sc-brand-header">
      <div class="sc-brand-avatar">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 13v-1a8 8 0 0116 0v1"/><rect x="2" y="13" width="5" height="7" rx="2"/><rect x="17" y="13" width="5" height="7" rx="2"/><path d="M20 20a4 4 0 01-4 4h-2"/></svg>
      </div>
      <div class="sc-brand-info">
        <div class="flist-title">Customer Support</div>
        <div class="sc-chat-subtitle" id="supportInboxSubtitle">Your conversations</div>
      </div>
      <button type="button" class="flist-close" id="supportInboxCloseBtn" aria-label="Close">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" d="M18 6L6 18M6 6l12 12"/></svg>
      </button>
    </div>
    <div class="flist-list" id="supportThreadList"></div>
  </div>
</div>

<div class="page-overlay" id="supportChatOverlay">
  <div class="flist-card sc-chat-card">
    <div class="sc-brand-header">
      <div class="sc-brand-avatar" id="supportChatAvatar">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 13v-1a8 8 0 0116 0v1"/><rect x="2" y="13" width="5" height="7" rx="2"/><rect x="17" y="13" width="5" height="7" rx="2"/><path d="M20 20a4 4 0 01-4 4h-2"/></svg>
      </div>
      <div class="sc-brand-info">
        <div class="flist-title" id="supportChatTitle">Customer Support</div>
        <div class="sc-chat-subtitle" id="supportChatSubtitle">We're here to help</div>
      </div>
      <button type="button" class="flist-close" id="supportChatCloseBtn" aria-label="Close">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" d="M18 6L6 18M6 6l12 12"/></svg>
      </button>
    </div>
    <div class="sc-chat-body" id="supportChatBody"></div>
    <div class="sc-attach-preview" id="scAttachPreview" style="display:none">
      <div class="sc-attach-preview-inner" id="scAttachPreviewInner"></div>
      <button type="button" class="sc-attach-remove" id="scAttachRemoveBtn" aria-label="Remove attachment">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" d="M18 6L6 18M6 6l12 12"/></svg>
      </button>
    </div>
    <div class="sc-record-banner" id="scRecordBanner" style="display:none">
      <span class="sc-record-dot"></span>
      <span id="scRecordTimer">0:00</span>
      <span class="sc-record-hint">Recording… release to send</span>
      <button type="button" class="sc-record-cancel" id="scRecordCancelBtn">Cancel</button>
    </div>
    <div class="sc-composer-context" id="scComposerContext" style="display:none">
      <div class="sc-composer-context-inner">
        <div class="sc-composer-context-label" id="scComposerContextLabel"></div>
        <div class="sc-composer-context-text" id="scComposerContextText"></div>
      </div>
      <button type="button" class="sc-composer-context-cancel" id="scComposerContextCancel" aria-label="Cancel">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" d="M18 6L6 18M6 6l12 12"/></svg>
      </button>
    </div>
    <div class="sc-chat-footer">
      <input type="file" id="scFileInput" style="display:none">
      <button type="button" class="sc-chat-icon-btn" id="scAttachBtn" aria-label="Attach a file">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21.44 11.05l-9.19 9.19a5 5 0 01-7.07-7.07l9.19-9.19a3.5 3.5 0 014.95 4.95l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48"/></svg>
      </button>
      <textarea id="supportChatInput" class="sc-chat-input" maxlength="2000" rows="1" placeholder="Type a message…" autocomplete="off" enterkeyhint="enter"></textarea>
      <button type="button" class="sc-chat-icon-btn sc-chat-mic" id="scMicBtn" aria-label="Hold to record a voice note">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0014 0"/><path d="M12 19v3"/></svg>
      </button>
      <button type="button" class="sc-chat-send" id="supportChatSendBtn" aria-label="Send" disabled>
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 21l21-9L2 3v7l15 2-15 2z"/></svg>
      </button>
    </div>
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

<div class="page-overlay sc-msg-menu-overlay" id="scMsgMenuOverlay">
  <div class="sc-msg-menu">
    <button type="button" class="sc-msg-menu-btn" id="scMsgEditBtn">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M17 3a2.85 2.83 0 114 4L7.5 20.5 2 22l1.5-5.5z"/></svg>
      <span>Edit</span>
    </button>
    <button type="button" class="sc-msg-menu-btn sc-msg-menu-danger" id="scMsgDeleteBtn">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6h14z"/></svg>
      <span>Delete</span>
    </button>
    <button type="button" class="sc-msg-menu-btn" id="scMsgMenuCancelBtn">
      <span>Cancel</span>
    </button>
  </div>
</div>

<div class="page-overlay" id="businessAirtimeOverlay"><div class="overlay-card" style="max-width:390px"><div class="overlay-title">Free Airtime Registration</div><div class="overlay-sub">Enter your number and network. Your +234 prefix is fixed.</div><div class="field"><label for="airtimePhone">Phone Number</label><div style="display:flex;gap:0"><span style="padding:11px 10px;background:var(--dark3);border:1px solid var(--border-strong);border-right:0;border-radius:10px 0 0 10px;color:var(--muted)">+234</span><input id="airtimePhone" inputmode="numeric" maxlength="10" style="border-radius:0 10px 10px 0" placeholder="8012345678"></div></div><div class="field"><label for="airtimeNetwork">Network</label><select id="airtimeNetwork"><option value="">Choose network</option><option value="airtel">🔴 Airtel</option><option value="mtn">🟡 MTN</option><option value="glo">🟢 Glo</option><option value="9mobile">🟢 9mobile</option></select></div><div id="airtimeAltcha" style="margin:12px 0"><altcha-widget id="businessAirtimeAltcha" challengeurl="/api/captcha/challenge" workers="4"></altcha-widget></div><div class="bv-msg" id="airtimeMsg"></div><button class="acc-btn" id="airtimeProceed" type="button" style="width:100%">Proceed</button><button class="overlay-cancel" id="airtimeClose" type="button">Close</button></div></div>

<div class="page-overlay" id="bizStatusOverlay">
  <div class="overlay-card" style="max-width:400px">
    <div class="overlay-title" style="text-align:center">Your Business Verification</div>
    <div id="bizStatusBody"><div class="acc-loader-ring" style="margin:24px auto"></div></div>
    <div class="acc-msg" id="bizStatusMsg"></div>
    <div id="bizStatusActions"></div>
    <button class="overlay-cancel" id="bizStatusClose">Close</button>
  </div>
</div>

<div class="page-overlay" id="verifyOverlay">
  <div class="overlay-card" style="max-width:380px">
    <div class="overlay-step active" id="verifyStepIntro">
      <div class="vtabs" id="vTabs" role="tablist"><div class="vtab-ind" id="vTabInd"></div><button type="button" role="tab" class="vtab on" data-t="normal">Normal Premium</button><button type="button" role="tab" class="vtab" data-t="business">Business Premium</button></div>
      <div class="verify-intro-scroll">
        <div class="verify-bizpanel" id="verifyBizPanel" style="display:none">
          <div class="verify-icon-wrap">
            <svg class="verify-plan-badge verify-plan-badge-business" viewBox="0 0 24 24" width="36" height="36" aria-label="Business verified badge"><defs><linearGradient id="verifyPlatinumGradient" x1="3" y1="2" x2="21" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#1F2937"/><stop offset=".18" stop-color="#CBD5E1"/><stop offset=".42" stop-color="#6B7280"/><stop offset=".58" stop-color="#E5E7EB"/><stop offset=".82" stop-color="#64748B"/><stop offset="1" stop-color="#111827"/></linearGradient></defs><path fill="url(#verifyPlatinumGradient)" d="M12 2l2.2 1.8 2.9-.6.9 2.8 2.8.9-.6 2.9L22 12l-1.8 2.2.6 2.9-2.8.9-.9 2.8-2.9-.6L12 22l-2.2-1.8-2.9.6-.9-2.8-2.8-.9.6-2.9L2 12l1.8-2.2-.6-2.9 2.8-.9.9-2.8 2.9.6z"/><path fill="none" stroke="#000000" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M8.3 12.2l2.4 2.3 4.7-5.1"/></svg>
          </div>
          <div class="overlay-title" style="text-align:center;font-size:1.2rem;line-height:1.35">Get Business Premium</div>
          <div class="overlay-sub" style="text-align:center;font-size:.88rem;line-height:1.7">What You Get?</div>
          <div class="verify-benefits">
          <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>Business Verified badge on your profile</div>
          <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>Unlimited use of every free tool</div>
          <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>+7 Daily Coins Claim</div>
          <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>A downloadable Business Verification Certificate</div>
          <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>No ads on your account</div>
          <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>Free bot deployment</div>
          <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>AI coding agent (Cod\\NG) for code assistance and downloadable file fixes</div>
          <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>75% off other eligible paid services and coin charges</div>
          <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>Unlimited voice and video calls within Chats</div>
          <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>Chat coin gifting</div>
          <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>Free Live TV API and Movie API services</div>
          <div class="verify-benefit" style="color:#ffd34d"><svg viewBox="0 0 24 24" fill="none" stroke="#ffd34d" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>Free Daily Airtime for 7 Days</div>
          <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>Earn ₦1,500+ daily from successful Premium referrals</div>
          </div>
          <div class="verify-price-row"><span class="verify-price" id="bizPriceLabel">₦10,900</span><span class="verify-price-period">/ 31 days</span></div>
          <details class="verify-rollover-more">
            <summary>Learn more</summary>
            <div class="rw-hint" id="bizRenewHint">Renewal is ₦8,700 per month. Business applications are reviewed by an administrator before the badge is activated.</div>
          </details>
        </div>
        <div class="verify-normal" id="verifyNormalPanel">
        <div class="verify-icon-wrap">
          <svg class="verify-plan-badge verify-plan-badge-normal" viewBox="0 0 24 24" width="36" height="36" aria-label="Verified badge"><path fill="#00E0FF" d="M12 2l2.2 1.8 2.9-.6.9 2.8 2.8.9-.6 2.9L22 12l-1.8 2.2.6 2.9-2.8.9-.9 2.8-2.9-.6L12 22l-2.2-1.8-2.9.6-.9-2.8-2.8-.9.6-2.9L2 12l1.8-2.2-.6-2.9 2.8-.9.9-2.8 2.9.6z"/><path fill="none" stroke="#04141a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M8.3 12.2l2.4 2.3 4.7-5.1"/></svg>
        </div>
        <div class="overlay-title" id="verifyOverlayTitle" style="text-align:center;font-size:1.2rem;line-height:1.35">Get Account Premium</div>
        <div class="overlay-sub" style="text-align:center;font-size:.88rem;line-height:1.7">What You Get?</div>
        <div class="verify-benefits">
          <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>Verified badge on your profile</div>
          <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>Unlimited use of every free tool</div>
          <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>+3 Daily Coins Claim</div>
          <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>A downloadable verification certificate</div>
          <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>No ads on your account</div>
          <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>Free bot deployment</div>
          <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>AI coding agent (Cod\\NG) for code help and downloadable file fixes</div>
          <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>15% off other eligible paid services and coin charges</div>
          <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>Unlimited voice and video calls within Chats</div>
          <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>Chat coin gifting</div>
          <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>Earn ₦600+ daily from successful Premium referrals</div>
        </div>
        <div class="verify-price-row">
          <span class="verify-price" id="verifyPriceLabel" data-new-price="${VERIFICATION_PRICE_NGN}" data-rollover-price="${VERIFICATION_ROLLOVER_PRICE_NGN}">₦${VERIFICATION_PRICE_NGN.toLocaleString("en-US")}</span>
          <span class="verify-price-period" id="verifyPricePeriod">/ 30 days</span>
        </div>
        <details class="verify-rollover-more">
          <summary>Learn more</summary>
          <div class="rw-hint" id="verifyRolloverHint">Rollover adds 30 days to any Premium time you still have. Auto-renew remains off unless you enable it in Account settings.</div>
        </details>
        </div>
      </div>
      <div class="verify-sticky-actions">
        <div class="acc-msg err" id="verifyIntroMsg"></div>
        <button class="acc-btn" id="verifyPayBtn" style="width:100%">Pay & Verify</button>
        <button class="acc-btn" id="verifyBizBtn" style="width:100%;display:none">Get Business Premium</button>
        <button class="overlay-cancel" id="verifyCancel1">Cancel</button>
      </div>
    </div>
    <div class="overlay-step" id="verifyStepProcessing">
      <div class="acc-loader-ring" style="margin:24px auto"></div>
      <div class="overlay-sub" style="text-align:center">Confirming your payment…</div>
    </div>
    <div class="overlay-step" id="verifyStepSuccess">
      <div class="verify-success-icon">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>
      </div>
      <div class="overlay-title" id="verifySuccessTitle" style="text-align:center">You are now Verified</div>
      <div class="overlay-sub" style="text-align:center">Your Premium time has been extended by 30 days. Any remaining verified days have been preserved.</div>
      <button class="acc-btn" id="verifyViewCertBtn" style="width:100%">View Certificate</button>
      <button class="overlay-cancel" id="verifyCancel2">Close</button>
    </div>
  </div>
</div>

<div class="page-overlay" id="certOverlay">
  <div class="cert-overlay-inner">
    <button type="button" class="flist-close cert-close" id="certCloseBtn" aria-label="Close">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" d="M18 6L6 18M6 6l12 12"/></svg>
    </button>
    <div class="cert-card" id="certCard">
      <div class="cert-card-top">
        <div class="cert-brand">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>
          ES TEAMS TV
        </div>
        <div class="cert-status-chip" id="certStatusChip">VALID</div>
      </div>
      <div class="cert-label">Certificate of Verification</div>
      <div class="cert-name" id="certName">-</div>
      <div class="cert-username" id="certUsername">-</div>
      <div class="cert-divider"></div>
      <div class="cert-meta-row">
        <div>
          <span class="cert-meta-label">Issued</span>
          <span class="cert-meta-val" id="certIssued">-</span>
        </div>
        <div>
          <span class="cert-meta-label">Expires</span>
          <span class="cert-meta-val" id="certExpires">-</span>
        </div>
      </div>
      <div class="cert-signature-wrap">
        <div class="cert-signature">Es Teams</div>
        <svg class="cert-signature-flourish" viewBox="0 0 220 40" preserveAspectRatio="none">
          <path d="M6 22 C 34 4, 58 36, 90 16 S 148 2, 176 24 S 210 8, 214 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
        </svg>
      </div>
      <div class="cert-signature-label">Authorized Signature, ES TEAMS TV</div>
      <div class="cert-tear-edge"></div>
    </div>
    <button type="button" class="acc-btn cert-download-btn" id="certDownloadBtn">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 3v12m0 0l-4-4m4 4l4-4M4 19h16"/></svg>
      Download Certificate
    </button>
  </div>
</div>

<div class="acc-fab-stack" id="accFabStack">
  <a class="acc-fab-sub" id="promoteFab" href="/promote" aria-label="Promote" title="Promote">
    <span class="acc-fab-sub-label">Promote</span>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>
  </a>
  <button type="button" class="acc-fab-sub dead" id="certFab" aria-label="Certificate" title="Certificate">
    <span class="acc-fab-sub-label">Certificate</span>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="6"/><path d="M8.5 13.5L7 21l5-3 5 3-1.5-7.5"/></svg>
  </button>
  <button type="button" class="acc-fab-sub" id="supportFab" aria-label="Customer Care" title="Customer Care">
    <span class="acc-fab-sub-label">Customer Care</span>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 13v-1a8 8 0 0116 0v1"/><rect x="2" y="13" width="5" height="7" rx="2"/><rect x="17" y="13" width="5" height="7" rx="2"/><path d="M20 20a4 4 0 01-4 4h-2"/></svg>
    <span class="fab-badge" id="supportFabBadge"></span>
  </button>
  <a class="acc-fab-sub" id="deployFab" href="/deploy-bot" aria-label="Deploy Bot" title="Deploy Bot">
    <span class="acc-fab-sub-label">Deploy Bot</span>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="11" width="18" height="10" rx="2"/>
      <circle cx="8.5" cy="16" r="1.2" fill="currentColor" stroke="none"/>
      <circle cx="15.5" cy="16" r="1.2" fill="currentColor" stroke="none"/>
      <path d="M12 11V7m-3 0h6"/>
    </svg>
  </a>
  <button type="button" class="acc-fab-sub" id="themesFab" aria-label="Themes" title="Themes">
    <span class="acc-fab-sub-label">Themes</span>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a9 9 0 100 18c1.1 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.8-1.7 1.7-1.7H16a5 5 0 005-5c0-4.1-4-7.2-9-7.2z"/><circle cx="7.5" cy="11.5" r="1" fill="currentColor" stroke="none"/><circle cx="10.5" cy="7.5" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="7.5" r="1" fill="currentColor" stroke="none"/></svg>
  </button>
</div>

<button type="button" class="acc-fab-toggle" id="accFabToggle" aria-label="Menu" aria-expanded="false">
  <svg class="acc-fab-icon-grid" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></svg>
  <svg class="acc-fab-icon-x" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="display:none"><path stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>
  <span class="fab-badge" id="accFabToggleBadge"></span>
</button>

<script nonce="__CSP_NONCE__">
(function(){
  var toggle = document.getElementById('accFabToggle');
  var stack = document.getElementById('accFabStack');
  function setOpen(open){
    stack.classList.toggle('open', open);
    toggle.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.querySelector('.acc-fab-icon-grid').style.display = open ? 'none' : 'block';
    toggle.querySelector('.acc-fab-icon-x').style.display = open ? 'block' : 'none';
  }
  toggle.addEventListener('click', function(){ setOpen(!stack.classList.contains('open')); });
  stack.addEventListener('click', function(e){ if (e.target.closest('.acc-fab-sub')) setOpen(false); });
  document.addEventListener('click', function(e){
    if (stack.classList.contains('open') && !e.target.closest('#accFabStack') && !e.target.closest('#accFabToggle')) setOpen(false);
  });
  document.addEventListener('keydown', function(e){ if (e.key === 'Escape') setOpen(false); });
})();
</script>

<script nonce="__CSP_NONCE__">
const params = new URLSearchParams(window.location.search);
const resetToken = params.get('resetToken');
const VERIFIED_BADGE = '<svg class="verified-badge" viewBox="0 0 24 24" width="15" height="15" aria-label="Verified"><path fill="#00E0FF" d="M12 2l2.2 1.8 2.9-.6.9 2.8 2.8.9-.6 2.9L22 12l-1.8 2.2.6 2.9-2.8.9-.9 2.8-2.9-.6L12 22l-2.2-1.8-2.9.6-.9-2.8-2.8-.9.6-2.9L2 12l1.8-2.2-.6-2.9 2.8-.9.9-2.8 2.9.6z"/><path fill="none" stroke="#04141a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M8.3 12.2l2.4 2.3 4.7-5.1"/></svg>';
function esVbMark(svg, u){ return (typeof window !== 'undefined' && window.EsBadges) ? window.EsBadges.mark(svg, u) : svg; }
function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]; }); }
const PAYSTACK_PUBLIC_KEY = ${JSON.stringify(cfg.paystackPublicKey || "")};

document.getElementById('accBackBtn').addEventListener('click', () => {
  if (window.history.length > 1) window.history.back();
  else window.location.href = '/';
});

let emailVerificationOpening = false;
let emailVerificationResendTimer = null;
let pendingEmailVerificationAction = null;
const emailVerificationOverlay = document.getElementById('emailVerificationOverlay');
const emailVerificationDigits = Array.from(document.querySelectorAll('.email-verify-digit'));
const emailVerificationMessage = document.getElementById('emailVerificationMsg');
const emailVerificationConfirm = document.getElementById('emailVerificationConfirmBtn');
const emailVerificationResend = document.getElementById('emailVerificationResendBtn');

function setEmailVerificationMessage(text, isError) {
  emailVerificationMessage.textContent = text || '';
  emailVerificationMessage.className = 'acc-msg' + (isError ? ' err' : '');
}

function resetAccountAltchaWidgets() {
  document.querySelectorAll('altcha-widget').forEach((widget) => {
    try { if (typeof widget.reset === 'function') widget.reset(); } catch {}
  });
}

function startEmailVerificationResendCooldown(seconds) {
  if (emailVerificationResendTimer) clearInterval(emailVerificationResendTimer);
  let remaining = Math.max(1, Number(seconds) || 30);
  emailVerificationResend.disabled = true;
  emailVerificationResend.textContent = 'Resend code (' + remaining + 's)';
  emailVerificationResendTimer = setInterval(() => {
    remaining--;
    if (remaining <= 0) {
      clearInterval(emailVerificationResendTimer);
      emailVerificationResendTimer = null;
      emailVerificationResend.disabled = false;
      emailVerificationResend.textContent = 'Resend code';
      return;
    }
    emailVerificationResend.textContent = 'Resend code (' + remaining + 's)';
  }, 1000);
}

async function resumePendingEmailVerificationAction() {
  const pending = pendingEmailVerificationAction;
  if (!pending) return false;
  setEmailVerificationMessage('Email verified. Continuing your action…', false);
  try {
    const result = pending.resume
      ? await pending.resume(pending.freshCardOtp ? pending.cardOtp : undefined)
      : await postJSON(pending.url, pending.body, pending.timeoutMs, true);
    pendingEmailVerificationAction = null;
    pending.resolve?.(result);
    emailVerificationOverlay.classList.remove('show');
    setEmailVerificationMessage('', false);
    showToast('Email verified and your action is complete.');
  } catch (err) {
    if (pending.freshCardOtp && /security code|verification code|code expired|incorrect code|invalid code/i.test(err.message || '')) {
      emailVerificationDigits.forEach((digit) => { digit.value = ''; });
      setEmailVerificationMessage(err.message || 'That code could not be verified. Request a new one and try again.', true);
      emailVerificationDigits[0]?.focus();
      return false;
    }
    pendingEmailVerificationAction = null;
    pending.reject?.(err);
    emailVerificationOverlay.classList.remove('show');
    setEmailVerificationMessage('', false);
    resetAccountAltchaWidgets();
    showToast(err.message || 'Email verified, but the action could not be completed. Please retry it.');
  }
  return true;
}

function currentOtpReturnPath(){ return window.location.pathname + window.location.search + window.location.hash; }
async function makeOtpVerifyUrl(purpose, extras = {}){
  const result = await postJSON('/api/otp-verification-link/issue', {
    purpose,
    email: extras.email || profile?.email || '',
    returnTo: extras.returnTo || currentOtpReturnPath(),
    via: extras.via || '',
    deviceIds: extras.deviceIds || '',
    sent: extras.sent !== false,
  });
  return result.url;
}
async function openEmailVerificationOverlay(){
  if (!profile?.email) {
    document.getElementById('addEmailInputMsg').textContent = 'Add an email address before using this account action.';
    document.getElementById('addEmailOverlay').classList.add('show');
    return;
  }
  const result = await postJSON('/api/email-verification/request', {});
  if (result.alreadyVerified) {
    profile.emailVerified = true;
    window.location.reload();
    return new Promise(() => {});
  }
  window.location.assign(await makeOtpVerifyUrl('protected_action_email', { email: profile.email }));
  return new Promise(() => {});
}
window.openEmailVerificationOverlay = openEmailVerificationOverlay;

async function openFreshCardEmailVerificationOverlay(maskedEmail, resumeAction) {
  if (typeof resumeAction === 'function' && !pendingEmailVerificationAction) {
    pendingEmailVerificationAction = { resume: resumeAction, freshCardOtp: true, maskedEmail: maskedEmail || '' };
  }
  if (emailVerificationOpening) return;
  emailVerificationOpening = true;
  try {
    if (!profile?.email) {
      document.getElementById('addEmailInputMsg').textContent = 'Add an email address before using this account action.';
      document.getElementById('addEmailOverlay').classList.add('show');
      return;
    }
    document.getElementById('emailVerificationIntro').textContent = 'Confirm that you own ' + (maskedEmail || 'the email address on your account') + ' to continue.';
    emailVerificationDigits.forEach((digit) => { digit.value = ''; });
    emailVerificationConfirm.textContent = pendingEmailVerificationAction?.confirmLabel || 'Verify code & continue';
    emailVerificationOverlay.classList.add('show');
    setEmailVerificationMessage('Sending a one-time security code…', false);
    const result = pendingEmailVerificationAction?.requestCode
      ? await pendingEmailVerificationAction.requestCode()
      : await postJSON('/api/card-security/request-otp', {});
    document.getElementById('emailVerificationIntro').textContent = 'We sent a 6-digit code to ' + (result.email || maskedEmail || 'your account email') + '. It expires in 5 minutes.';
    setEmailVerificationMessage('Enter the code to continue.', false);
    startEmailVerificationResendCooldown(result.resendInSeconds || 30);
    emailVerificationDigits[0]?.focus();
  } catch (err) {
    if (err.code === 'EMAIL_REQUIRED') {
      document.getElementById('addEmailInputMsg').textContent = 'Add an email address before using this account action.';
      document.getElementById('addEmailOverlay').classList.add('show');
      return;
    }
    setEmailVerificationMessage(err.message || 'Could not send a security code.', true);
    emailVerificationResend.disabled = false;
  } finally {
    emailVerificationOpening = false;
  }
}

async function runEmailOtpAction({ purpose = 'card_action', requestCode, extras = {} }) {
  if (pendingEmailVerificationAction || emailVerificationOpening) throw new Error('Finish the current email verification first.');
  await requestCode();
  window.location.assign(await makeOtpVerifyUrl(purpose, { ...extras, email: profile?.email || '' }));
  return new Promise(() => {});
}

function runCardActionWithEmailOtp(url, body) {
  // The OTP happens on /verify (a full page redirect), so remember the action and replay it on return.
  try {
    sessionStorage.setItem('esPendingCardAction', JSON.stringify({ url: url, body: body || {}, ts: Date.now() }));
    sessionStorage.removeItem('esOtpVerified');
  } catch (e) {}
  return runEmailOtpAction({
    purpose: 'card_action',
    requestCode: () => postJSON('/api/card-security/request-otp', {}),
  }).catch((err) => {
    try { sessionStorage.removeItem('esPendingCardAction'); } catch (e) {}
    throw err;
  });
}

emailVerificationDigits.forEach((digit, index) => {
  digit.addEventListener('input', () => {
    digit.value = digit.value.replace(/[^0-9]/g, '').slice(0, 1);
    if (digit.value && index < emailVerificationDigits.length - 1) emailVerificationDigits[index + 1].focus();
  });
  digit.addEventListener('keydown', (event) => {
    if (event.key === 'Backspace' && !digit.value && index > 0) emailVerificationDigits[index - 1].focus();
  });
  digit.addEventListener('paste', (event) => {
    event.preventDefault();
    const value = (event.clipboardData.getData('text') || '').replace(/[^0-9]/g, '').slice(0, 6);
    value.split('').forEach((char, idx) => { if (emailVerificationDigits[idx]) emailVerificationDigits[idx].value = char; });
    emailVerificationDigits[Math.min(value.length, 5)]?.focus();
  });
});

emailVerificationConfirm.addEventListener('click', async () => {
  const code = emailVerificationDigits.map((digit) => digit.value).join('');
  if (!/^\d{6}$/.test(code)) return setEmailVerificationMessage('Enter all 6 digits.', true);
  emailVerificationConfirm.disabled = true;
  emailVerificationConfirm.textContent = 'Verifying…';
  try {
    if (pendingEmailVerificationAction?.freshCardOtp) {
      pendingEmailVerificationAction.cardOtp = code;
      await resumePendingEmailVerificationAction();
      return;
    }
    await postJSON('/api/email-verification/confirm', { code });
    if (profile) profile.emailVerified = true;
    const pending = pendingEmailVerificationAction;
    if (!pending) {
      emailVerificationOverlay.classList.remove('show');
      setEmailVerificationMessage('', false);
      showToast('Email verified successfully.');
      return;
    }
    await resumePendingEmailVerificationAction();
  } catch (err) {
    setEmailVerificationMessage(err.message || 'Could not verify this code.', true);
  } finally {
    emailVerificationConfirm.disabled = false;
    emailVerificationConfirm.textContent = pendingEmailVerificationAction?.freshCardOtp ? 'Verify code & continue' : 'Verify email';
  }
});

emailVerificationResend.addEventListener('click', async () => {
  emailVerificationResend.disabled = true;
  setEmailVerificationMessage('Sending a new code…', false);
  try {
    const result = pendingEmailVerificationAction?.freshCardOtp
      ? await (pendingEmailVerificationAction.requestCode ? pendingEmailVerificationAction.requestCode() : postJSON('/api/card-security/request-otp', {}))
      : await postJSON('/api/email-verification/request', {});
    document.getElementById('emailVerificationIntro').textContent = 'We sent a 6-digit code to ' + (result.email || 'your account email') + '. It expires in 5 minutes.';
    setEmailVerificationMessage('Enter the new code to continue.', false);
    startEmailVerificationResendCooldown(result.resendInSeconds || 30);
  } catch (err) {
    setEmailVerificationMessage(err.message || 'Could not resend the code.', true);
    emailVerificationResend.disabled = false;
  }
});

document.getElementById('emailVerificationCancelBtn').addEventListener('click', () => {
  emailVerificationOverlay.classList.remove('show');
  if (pendingEmailVerificationAction) {
    const pending = pendingEmailVerificationAction;
    pendingEmailVerificationAction = null;
    pending.reject?.(Object.assign(new Error('Verify your email to continue.'), { code: 'EMAIL_VERIFICATION_REQUIRED' }));
  }
});

async function postJSON(url, body, timeoutMs, retryAfterVerification){
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs || 12000);
  let res;
  try {
    res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}), signal: controller.signal });
  } catch (err) {
    throw new Error(err.name === 'AbortError' ? 'This is taking longer than expected.' : 'Request failed');
  } finally {
    clearTimeout(timer);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || 'Something went wrong');
    error.code = data.code || '';
    if (error.code === 'EMAIL_VERIFICATION_REQUIRED') {
      if (retryAfterVerification) throw error;
      if (pendingEmailVerificationAction) throw new Error('Finish the current email verification first.');
      return openEmailVerificationOverlay(data.email).then(() => new Promise(() => {}));
    }
    if (/captcha|anti-bot check/i.test(error.message)) resetAccountAltchaWidgets();
    throw error;
  }
  if (body?.altcha) resetAccountAltchaWidgets();
  return data;
}
async function getJSON(url){
  const res = await fetch(url);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}
function md5(str){
  function rotl(n,c){return (n<<c)|(n>>>(32-c));}
  function toHex(n){let s='';for(let i=0;i<4;i++){s+=((n>>(i*8))&255).toString(16).padStart(2,'0');}return s;}
  const K=[];for(let i=0;i<64;i++){K[i]=Math.floor(Math.abs(Math.sin(i+1))*4294967296);}
  const S=[7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
  const bytes=[];for(let i=0;i<str.length;i++){let c=str.charCodeAt(i);if(c<128){bytes.push(c);}else if(c<2048){bytes.push(192|(c>>6),128|(c&63));}else{bytes.push(224|(c>>12),128|((c>>6)&63),128|(c&63));}}
  const bitLen=bytes.length*8;
  bytes.push(0x80);while(bytes.length%64!==56){bytes.push(0);}
  for(let i=0;i<8;i++){bytes.push((bitLen/Math.pow(2,i*8))&255);}
  let a0=1732584193,b0=-271733879,c0=-1732584194,d0=271733878;
  for(let chunk=0;chunk<bytes.length;chunk+=64){
    const M=[];for(let i=0;i<16;i++){M[i]=bytes[chunk+i*4]|(bytes[chunk+i*4+1]<<8)|(bytes[chunk+i*4+2]<<16)|(bytes[chunk+i*4+3]<<24);}
    let A=a0,B=b0,C=c0,D=d0;
    for(let i=0;i<64;i++){
      let F,g;
      if(i<16){F=(B&C)|(~B&D);g=i;}
      else if(i<32){F=(D&B)|(~D&C);g=(5*i+1)%16;}
      else if(i<48){F=B^C^D;g=(3*i+5)%16;}
      else{F=C^(B|~D);g=(7*i)%16;}
      F=(F+A+K[i]+M[g])|0;
      A=D;D=C;C=B;B=(B+rotl(F,S[i]))|0;
    }
    a0=(a0+A)|0;b0=(b0+B)|0;c0=(c0+C)|0;d0=(d0+D)|0;
  }
  return [a0,b0,c0,d0].map(n=>{
    const bytesN=[n&255,(n>>8)&255,(n>>16)&255,(n>>24)&255];
    return bytesN.map(b=>b.toString(16).padStart(2,'0')).join('');
  }).join('');
}

let profile = null;
const editableFieldNames = ['firstName', 'lastName', 'username'];
const fieldState = {};

function updateHeroIdentity(){
  document.getElementById('heroEmail').textContent = profile.username ? ('@' + profile.username) : profile.email;
}

async function openAccountRatingsCard(){
  if (!profile) return;
  try {
    const { openPlayerCard } = await import('/player-card.js');
    openPlayerCard({
      uid: profile.uid,
      name: [profile.firstName, profile.lastName].filter(Boolean).join(' ') || profile.username,
      username: profile.username,
      photo: profile.photoURL || profile.photo || null,
      verified: !!(profile.isAdmin || profile.verified),
    }, { url: '/api/profile/game-stats', editUrl: '/account' });
  } catch (err) {
    showToast('Could not open your game stats. Please try again.');
  }
}

function updateSaveButtonState(){
  const anyConfirmed = editableFieldNames.some(f => fieldState[f]?.confirmed);
  document.getElementById('saveProfileBtn').disabled = !anyConfirmed;
}

function initEditableField(name){
  const wrap = document.querySelector('.edit-wrap[data-field="' + name + '"]');
  const input = document.getElementById(name);
  const pencilBtn = wrap.querySelector('.ic-pencil');
  const cancelBtn = wrap.querySelector('.ic-cancel');
  const confirmBtn = wrap.querySelector('.ic-confirm');
  fieldState[name] = { confirmed: false, original: '' };

  function enterEdit(){
    fieldState[name].original = input.value;
    input.disabled = false;
    wrap.classList.add('editing');
    confirmBtn.classList.remove('ready');
    input.focus();
    input.select();
  }
  function cancelEdit(){
    input.value = fieldState[name].original;
    input.disabled = true;
    wrap.classList.remove('editing');
    fieldState[name].confirmed = false;
    if (name === 'username') {
      const status = document.getElementById('acctUsernameStatus');
      status.className = 'uname-status';
      status.innerHTML = '';
    }
    updateSaveButtonState();
  }
  function confirmEdit(){
    if (!confirmBtn.classList.contains('ready')) return;
    input.disabled = true;
    wrap.classList.remove('editing');
    fieldState[name].confirmed = input.value.trim() !== fieldState[name].original.trim();
    updateSaveButtonState();
  }

  pencilBtn.addEventListener('click', enterEdit);
  cancelBtn.addEventListener('click', cancelEdit);
  confirmBtn.addEventListener('click', confirmEdit);

  return { input, confirmBtn };
}

const firstNameField = initEditableField('firstName');
firstNameField.input.addEventListener('input', () => {
  firstNameField.confirmBtn.classList.toggle('ready', firstNameField.input.value.trim().length > 0);
});

const lastNameField = initEditableField('lastName');
lastNameField.input.addEventListener('input', () => {
  lastNameField.confirmBtn.classList.toggle('ready', lastNameField.input.value.trim().length > 0);
});

const usernameField = initEditableField('username');
let acctUsernameCheckSeq = 0;
usernameField.input.addEventListener('input', () => {
  usernameField.confirmBtn.classList.remove('ready');
  const status = document.getElementById('acctUsernameStatus');
  const val = usernameField.input.value.trim().toLowerCase();
  const seq = ++acctUsernameCheckSeq;

  if (!val) { status.className = 'uname-status'; status.innerHTML = ''; return; }
  if (val === (profile.username || '').toLowerCase()) {
    status.className = 'uname-status'; status.innerHTML = '';
    return;
  }
  if (!/^[a-z0-9_]{3,20}$/.test(val)) {
    status.className = 'uname-status taken';
    status.textContent = '3-20 characters: letters, numbers, underscore only.';
    return;
  }
  status.className = 'uname-status';
  status.innerHTML = '<span class="uname-spinner"></span>Checking Username ..';
  setTimeout(async () => {
    if (seq !== acctUsernameCheckSeq) return;
    try {
      const res = await fetch('/api/account/check-username?username=' + encodeURIComponent(val));
      const data = await res.json();
      if (seq !== acctUsernameCheckSeq) return;
      if (data.available) {
        usernameField.confirmBtn.classList.add('ready');
        status.className = 'uname-status ok';
        status.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>Username available';
      } else {
        usernameField.confirmBtn.classList.remove('ready');
        status.className = 'uname-status taken';
        status.textContent = data.error || 'Username has already been used.';
      }
    } catch {
      if (seq !== acctUsernameCheckSeq) return;
      status.className = 'uname-status taken';
      status.textContent = 'Could not check username right now, try again in a moment.';
    }
  }, 450);
});

function renderAltUsernameChips(){
  const list = document.getElementById('altUnameList');
  list.innerHTML = '';
  (profile.altUsernames || []).forEach((name) => {
    const chip = document.createElement('div');
    chip.className = 'alt-uname-chip';
    const label = document.createElement('span');
    label.textContent = '@' + name;
    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.setAttribute('aria-label', 'Remove @' + name);
    removeBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>';
    removeBtn.addEventListener('click', async () => {
      removeBtn.disabled = true;
      try {
        const data = await postJSON('/api/account/alt-usernames/remove', { username: name });
        profile.altUsernames = data.altUsernames || [];
        renderAltUsernameChips();
        showToast('@' + name + ' removed.');
      } catch (err) {
        showToast(err.message || 'Could not remove that username.');
        removeBtn.disabled = false;
      }
    });
    chip.appendChild(label);
    chip.appendChild(removeBtn);
    list.appendChild(chip);
  });
}

function initAltUsernames(){
  if (!profile.isAdmin) return;
  document.getElementById('altUsernamesField').style.display = 'block';
  renderAltUsernameChips();

  const addBtn = document.getElementById('altUnameAddBtn');
  const inputRow = document.getElementById('altUnameInputRow');
  const input = document.getElementById('altUnameInput');
  const msg = document.getElementById('altUnameMsg');
  const confirmBtn = document.getElementById('altUnameConfirmBtn');
  const cancelBtn = document.getElementById('altUnameCancelBtn');

  let altUnameCheckSeq = 0;

  addBtn.addEventListener('click', () => {
    addBtn.style.display = 'none';
    inputRow.style.display = 'flex';
    msg.textContent = '';
    msg.className = 'alt-uname-msg';
    confirmBtn.classList.remove('ready');
    input.value = '';
    input.focus();
  });
  cancelBtn.addEventListener('click', () => {
    inputRow.style.display = 'none';
    addBtn.style.display = 'flex';
    msg.textContent = '';
    msg.className = 'alt-uname-msg';
    confirmBtn.classList.remove('ready');
    altUnameCheckSeq++;
  });

  input.addEventListener('input', () => {
    confirmBtn.classList.remove('ready');
    const val = input.value.trim().toLowerCase();
    const seq = ++altUnameCheckSeq;
    msg.className = 'alt-uname-msg';

    if (!val) { msg.innerHTML = ''; return; }
    if (!/^[a-z0-9_]{3,20}$/.test(val)) {
      msg.classList.add('err');
      msg.textContent = '3-20 characters: letters, numbers, underscore only.';
      return;
    }
    if (val === (profile.username || '').toLowerCase()) {
      msg.classList.add('err');
      msg.textContent = "That's already your main username.";
      return;
    }
    if ((profile.altUsernames || []).includes(val)) {
      msg.classList.add('err');
      msg.textContent = 'That username is already added.';
      return;
    }

    msg.innerHTML = '<span class="uname-spinner"></span>Checking Username ..';
    setTimeout(async () => {
      if (seq !== altUnameCheckSeq) return;
      try {
        const res = await fetch('/api/account/check-username?username=' + encodeURIComponent(val));
        if (res.status === 429) {
          if (seq !== altUnameCheckSeq) return;
          msg.className = 'alt-uname-msg err';
          msg.textContent = "You're checking a bit fast, wait a few seconds and try again.";
          return;
        }
        let data = null;
        try { data = await res.json(); } catch {  }
        if (seq !== altUnameCheckSeq) return;
        if (data && data.available) {
          confirmBtn.classList.add('ready');
          msg.className = 'alt-uname-msg ok';
          msg.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>Username available';
        } else if (data) {
          confirmBtn.classList.remove('ready');
          msg.className = 'alt-uname-msg err';
          msg.textContent = data.error || 'Username has already been used.';
        } else {
          msg.className = 'alt-uname-msg err';
          msg.textContent = 'Could not check username right now, try again in a moment.';
        }
      } catch {
        if (seq !== altUnameCheckSeq) return;
        msg.className = 'alt-uname-msg err';
        msg.textContent = 'Could not check username right now, try again in a moment.';
      }
    }, 450);
  });

  const confirmBtnOriginalHTML = confirmBtn.innerHTML;

  confirmBtn.addEventListener('click', async () => {
    if (!confirmBtn.classList.contains('ready')) return;
    const val = input.value.trim().toLowerCase();
    confirmBtn.disabled = true;
    confirmBtn.innerHTML = '<span class="uname-spinner"></span>';
    try {
      const data = await postJSON('/api/account/alt-usernames', { username: val }, 20000);
      profile.altUsernames = data.altUsernames || [];
      renderAltUsernameChips();
      inputRow.style.display = 'none';
      addBtn.style.display = 'flex';
      confirmBtn.classList.remove('ready');
      msg.textContent = '';
      msg.className = 'alt-uname-msg';
      showToast('@' + val + ' added.');
    } catch (err) {
      msg.textContent = err.message || 'Could not add that username.';
      msg.className = 'alt-uname-msg err';
      confirmBtn.classList.remove('ready');
    }
    confirmBtn.innerHTML = confirmBtnOriginalHTML;
    confirmBtn.disabled = false;
  });
}

async function loadProfile(){
  try {
    profile = await getJSON('/api/profile');
  } catch (err) {
    if (!document.getElementById('estvGuestBlurWrap')) window.location.href = '/login';
    return;
  }
  document.getElementById('accLoader').style.display = 'none';
  document.getElementById('accWrap').style.display = 'block';
  
  const initials = (profile.firstName?.[0] || '') + (profile.lastName?.[0] || '');
  const avatar = document.getElementById('heroAvatar');
  avatar.textContent = initials;

  if (profile.photoURL) {
    avatar.style.backgroundImage = 'url(' + profile.photoURL + ')';
    avatar.textContent = '';
  } else if (profile.email) {
    const hash = md5(profile.email.trim().toLowerCase());
    avatar.style.backgroundImage = 'url(https://www.gravatar.com/avatar/' + hash + '?s=200&d=identicon)';
    avatar.textContent = '';
  }

  const statsHitArea = document.createElement('button');
  statsHitArea.type = 'button';
  statsHitArea.className = 'acc-avatar-stats-hitarea';
  statsHitArea.setAttribute('aria-label', 'View your overall game stats');
  statsHitArea.title = 'Tap to view your overall game stats';
  statsHitArea.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    openAccountRatingsCard();
  });
  avatar.appendChild(statsHitArea);
  import('/profile-badge-ring.js?v=9').then((m) => m.attachBadgeRing(avatar, {
    tight: true,
    playerName: [profile.firstName, profile.lastName].filter(Boolean).join(' ') || profile.username,
    onBadgeTap: () => openAccountRatingsCard(),
  })).catch(() => {});
  document.getElementById('heroName').innerHTML = 'Hi, ' + esc(profile.firstName) + ((profile.isAdmin || profile.verified) ? esVbMark(VERIFIED_BADGE, profile) : '');
  updateVerificationUI();
  initBusinessIndicator();
  handleDeepLinks();
  initSupportFab();
  updateHeroIdentity();
  document.getElementById('firstName').value = profile.firstName || '';
  document.getElementById('lastName').value = profile.lastName || '';
  document.getElementById('username').value = profile.username || '';
  const emailField = document.getElementById('emailField');
  const emailFieldLabel = document.getElementById('emailFieldLabel');
  const addEmailLink = document.getElementById('addEmailLink');
  const verifyEmailLink = document.getElementById('verifyEmailLink');
  const changeEmailLink = document.getElementById('changeEmailLink');
  if (profile.email) {
    emailFieldLabel.textContent = 'Email';
    emailField.type = 'email';
    emailField.value = profile.email;
    addEmailLink.style.display = 'none';
    verifyEmailLink.style.display = profile.emailVerified ? 'none' : 'inline-block';
    changeEmailLink.style.display = 'inline-block';
  } else if (profile.telegramId) {
    emailFieldLabel.textContent = 'Telegram ID';
    emailField.type = 'text';
    emailField.value = profile.telegramId;
    addEmailLink.style.display = 'inline-block';
    verifyEmailLink.style.display = 'none';
    changeEmailLink.style.display = 'none';
  } else {
    emailFieldLabel.textContent = 'Email';
    emailField.type = 'email';
    emailField.value = '';
    addEmailLink.style.display = 'inline-block';
    verifyEmailLink.style.display = 'none';
    changeEmailLink.style.display = 'none';
  }

  initAltUsernames();

  renderTfaState();
  renderPrivacyState();

  if (window.location.hash === '#lockProfile') {
    document.getElementById('privacyCard').classList.add('open');
    setTimeout(() => {
      document.getElementById('privacyCard').scrollIntoView({ behavior: 'smooth', block: 'center' });
      const row = document.getElementById('lockProfileRow');
      row.classList.add('flash-highlight');
      setTimeout(() => row.classList.remove('flash-highlight'), 1800);
    }, 350);
  }
  if (window.location.hash === '#addEmail' && addEmailLink.style.display !== 'none') {
    document.getElementById('addEmailOverlay').classList.add('show');
  }
  if (window.location.hash === '#verifyEmail') openEmailVerificationOverlay();
  if (window.location.hash === '#verify' && !profile.verified && !profile.isAdmin) {
    setTimeout(openVerifyOverlay, 0);
  }
  syncPanelHeight();
}
loadProfile();

function notifFormatTime(ts){
  const d = new Date(ts);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) +
    ' · ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}
function esCopyPin(text, btn){
  const done = () => {
    showToast('Pin copied');
    if (btn) { const old = btn.textContent; btn.textContent = 'Copied'; setTimeout(() => { btn.textContent = old; }, 2000); }
  };
  const fallback = () => {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy');
      ta.remove();
      if (ok) done(); else showToast('Could not copy, hold the pin to copy it');
    } catch (e) { showToast('Could not copy, hold the pin to copy it'); }
  };
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(done, fallback);
  } else {
    fallback();
  }
}

function showToast(message){
  const toast = document.createElement('div');
  toast.className = 'acc-toast';
  toast.textContent = message;
  document.body.appendChild(toast);
  requestAnimationFrame(() => requestAnimationFrame(() => toast.classList.add('show')));
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 400);
  }, 2800);
}

function updateNotifTitle(list){
  const unreadCount = list.filter(n => !n.read).length;
  document.getElementById('notifTitle').textContent = 'Notifications' + (unreadCount > 0 ? ' (' + unreadCount + ')' : '');
}

const NOTIF_CHECK_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>';
const NOTIF_TRASH_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0l-1 14a2 2 0 01-2 2H7a2 2 0 01-2-2L4 6"/></svg>';

function refreshNotifTitleFromDOM(){
  const unreadCount = document.querySelectorAll('#notifList .notif-row-inner.unread').length;
  document.getElementById('notifTitle').textContent = 'Notifications' + (unreadCount > 0 ? ' (' + unreadCount + ')' : '');
}

function wireNotifSwipe(row, notifId){
  const inner = row.querySelector('.notif-row-inner');
  const bg = row.querySelector('.notif-swipe-bg');
  const bgIcon = bg.querySelector('.notif-swipe-icon');
  const bgLabel = bg.querySelector('.notif-swipe-label');
  let startX = null;
  let currentX = 0;
  let dismissed = false;

  function onStart(x, target){
    if (target && target.closest('button')) { startX = null; return; }
    startX = x; currentX = 0; row.classList.add('dragging');
  }
  function onMove(x){
    if (startX === null) return;
    currentX = x - startX;
    inner.style.transform = 'translateX(' + currentX + 'px)';
    if (currentX > 0) {
      bg.classList.remove('mode-delete');
      bg.classList.add('mode-read');
      bgIcon.innerHTML = NOTIF_CHECK_ICON;
      bgLabel.textContent = inner.classList.contains('unread') ? 'Mark as read' : 'Mark as unread';
    } else if (currentX < 0) {
      bg.classList.remove('mode-read');
      bg.classList.add('mode-delete');
      bgIcon.innerHTML = NOTIF_TRASH_ICON;
      bgLabel.textContent = 'Delete';
    }
  }
  async function onEnd(){
    if (startX === null) return;
    row.classList.remove('dragging');
    startX = null;
    if (dismissed) return;

    if (currentX > 90) {
      dismissed = true;
      const wasUnread = inner.classList.contains('unread');
      inner.style.transform = 'translateX(100%)';
      inner.style.opacity = '0';
      try {
        const result = await postJSON('/api/notifications/' + notifId + '/toggle-read', {});
        inner.classList.toggle('unread', !result.read);
        if (result.read) {
          showToast('Marked as Read');
        } else {
          showToast('Marked as Unread');
          document.getElementById('notifDot').classList.add('show');
        }
      } catch (err) {}
      setTimeout(() => {
        inner.style.transform = '';
        inner.style.opacity = '1';
        refreshNotifTitleFromDOM();
        dismissed = false;
      }, 250);
    } else if (currentX < -90) {
      dismissed = true;
      inner.style.transform = 'translateX(-100%)';
      inner.style.opacity = '0';
      try {
        await postJSON('/api/notifications/' + notifId + '/delete', {});
        showToast('Notification deleted');
        setTimeout(() => {
          row.remove();
          refreshNotifTitleFromDOM();
          if (!document.getElementById('notifList').children.length) {
            document.getElementById('notifList').innerHTML = '<div class="flist-empty">No notifications yet.</div>';
          }
        }, 220);
      } catch (err) {
        dismissed = false;
        inner.style.transform = '';
        inner.style.opacity = '1';
      }
    } else {
      inner.style.transform = '';
    }
  }

  row.addEventListener('touchstart', (e) => onStart(e.touches[0].clientX, e.target), { passive: true });
  row.addEventListener('touchmove', (e) => onMove(e.touches[0].clientX), { passive: true });
  row.addEventListener('touchend', onEnd);
  row.addEventListener('mousedown', (e) => onStart(e.clientX, e.target));
  row.addEventListener('mousemove', (e) => { if (startX !== null) onMove(e.clientX); });
  row.addEventListener('mouseup', onEnd);
  row.addEventListener('mouseleave', () => { if (startX !== null) onEnd(); });
}

function notifRender(list){
  const listEl = document.getElementById('notifList');
  listEl.innerHTML = '';
  updateNotifTitle(list);
  if (!list.length) {
    listEl.innerHTML = '<div class="flist-empty">No notifications yet.</div>';
    return;
  }
  list.forEach(n => {
    const row = document.createElement('div');
    row.className = 'notif-row';
    row.dataset.id = n.id;

    const swipeBg = document.createElement('div');
    swipeBg.className = 'notif-swipe-bg';
    swipeBg.innerHTML = '<span class="notif-swipe-icon"></span><span class="notif-swipe-label"></span>';
    row.appendChild(swipeBg);

    const inner = document.createElement('div');
    inner.className = 'notif-row-inner' + (n.read ? '' : ' unread');

    const top = document.createElement('div');
    top.className = 'notif-top';
    const msg = document.createElement('div');
    msg.className = 'notif-msg';
    msg.textContent = n.message;
    top.appendChild(msg);
    if (n.type === 'rating_milestone' && n.meta && /^[a-z_0-9]{1,16}$/.test(String(n.meta.tier || ''))) {
      const tierKey = n.meta.tier === 'perfect10' ? 'diamond' : n.meta.tier;
      import('/rating-badges.js').then((m) => {
        const holder = document.createElement('span');
        holder.innerHTML = m.ratingBadgeHtml(tierKey, 42);
        if (holder.firstElementChild) top.insertBefore(holder.firstElementChild, top.firstChild);
      }).catch(() => {});
    }
    if ((n.type === 'achievement' || n.type === 'level_up') && n.meta) {
      if (n.type === 'achievement' && /^[a-z_]{3,16}$/.test(String(n.meta.rarity || ''))) {
        import('/achievement-badges.js').then((m) => {
          const holder = document.createElement('span');
          holder.innerHTML = m.achievementBadgeHtml({ rarity: n.meta.rarity, icon: String(n.meta.icon || 'star'), name: 'Achievement', badgeUrl: String(n.meta.badgeUrl || '') }, { size: 42 });
          if (holder.firstElementChild) top.insertBefore(holder.firstElementChild, top.firstChild);
        }).catch(() => {});
      }
      const achBtn = document.createElement('button');
      achBtn.type = 'button';
      achBtn.className = 'notif-view-post-btn';
      achBtn.textContent = 'View';
      achBtn.addEventListener('click', () => { window.location.href = '/achievements'; });
      top.appendChild(achBtn);
    }
    if ((n.type === 'business_airtime_eligible' || n.type === 'business_airtime_registered') && n.meta && n.meta.action === 'business_airtime') { const airtimeBtn=document.createElement('button'); airtimeBtn.type='button'; airtimeBtn.className='notif-view-post-btn'; airtimeBtn.textContent='View'; airtimeBtn.dataset.airtimeView='1'; top.appendChild(airtimeBtn); }
    if (n.type === 'follow' && n.meta && n.meta.followerUid) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'notif-follow-btn' + (n.followingBack ? ' following' : '');
      btn.textContent = n.followingBack ? 'Following' : 'Follow back';
      btn.dataset.uid = n.meta.followerUid;
      top.appendChild(btn);
    }
    if ((n.type === 'status_comment' || n.type === 'status_comment_like' || n.type === 'status_view') && n.meta && n.meta.link) {
      const stBtn = document.createElement('button');
      stBtn.type = 'button';
      stBtn.className = 'notif-view-post-btn';
      stBtn.textContent = 'View Status';
      stBtn.addEventListener('click', () => { window.location.href = n.meta.link; });
      top.appendChild(stBtn);
    }
    if ((n.type === 'like' || n.type === 'tag' || n.type === 'reshare' || n.type === 'comment') && n.meta && n.meta.postUrl) {
      const viewBtn = document.createElement('button');
      viewBtn.type = 'button';
      viewBtn.className = 'notif-view-post-btn';
      viewBtn.textContent = 'View Post';
      viewBtn.addEventListener('click', () => { window.location.href = n.meta.postUrl; });
      top.appendChild(viewBtn);
    }
    if (n.type === 'website_inspect' && n.meta) {
      const viewBtn = document.createElement('button');
      viewBtn.type = 'button';
      viewBtn.className = 'notif-view-post-btn';
      viewBtn.textContent = 'View';
      viewBtn.addEventListener('click', () => {
        const m = n.meta || {};
        const dv = m.device || {};
        document.getElementById('notifOverlay').classList.remove('show');
        openDeviceDetails({
          name: dv.name || dv.model || 'Unknown device', model: dv.model, type: dv.type, browser: dv.browser, os: dv.os, ip: dv.ip,
          createdAt: n.createdAt, trusted: false,
          user: m.username ? '@' + m.username + (m.name ? ' (' + m.name + ')' : '') : (m.uid ? 'Signed-in user' : 'Not signed in'),
          reason: 'Tried to inspect the website with the API tester',
          ban: m.expiresAt ? { state: 'banned', expiresAt: m.expiresAt } : null,
        });
      });
      top.appendChild(viewBtn);
    }
    if (n.type === 'fake_coins') {
      const viewBtn = document.createElement('button');
      viewBtn.type = 'button';
      viewBtn.className = 'notif-view-post-btn';
      viewBtn.textContent = 'View';
      viewBtn.addEventListener('click', () => { window.location.href = '/admin#fake-coins'; });
      top.appendChild(viewBtn);
    }
    if (n.type === 'verified') {
      const viewBtn = document.createElement('button');
      viewBtn.type = 'button';
      viewBtn.className = 'notif-view-post-btn';
      viewBtn.textContent = 'View';
      viewBtn.addEventListener('click', () => {
        document.getElementById('notifOverlay').classList.remove('show');
        openCertOverlay();
      });
      top.appendChild(viewBtn);
    }
    if (n.type === 'withdrawal_paid') {
      const viewBtn = document.createElement('button');
      viewBtn.type = 'button';
      viewBtn.className = 'notif-view-post-btn';
      viewBtn.textContent = 'View Certificate';
      viewBtn.addEventListener('click', () => {
        document.getElementById('notifOverlay').classList.remove('show');
        showRewards();
        loadRewardsSummary().then(() => {
          if (n.meta && n.meta.withdrawalId) openWithdrawalCertificate(n.meta.withdrawalId);
        });
      });
      top.appendChild(viewBtn);
    }
    if (n.type === 'channel_react_confirmed' || n.type === 'channel_react_declined') {
      const viewBtn = document.createElement('button');
      viewBtn.type = 'button';
      viewBtn.className = 'notif-view-post-btn';
      viewBtn.textContent = 'View';
      viewBtn.addEventListener('click', () => { window.location.href = '/channel-react'; });
      top.appendChild(viewBtn);
    }
    if (n.type === 'premium_referral_cash' || n.type === 'referral_signup' || n.type === 'referral_commission' || n.type === 'coin_redeem' || n.type === 'coin_purchase') {
      const viewBtn = document.createElement('button');
      viewBtn.type = 'button';
      viewBtn.className = 'notif-view-post-btn';
      viewBtn.textContent = n.type === 'premium_referral_cash' ? 'VIEW' : 'View';
      viewBtn.addEventListener('click', () => {
        document.getElementById('notifOverlay').classList.remove('show');
        showRewards();
      });
      top.appendChild(viewBtn);
    }
    if (n.type === 'giveaway_win' && n.meta && n.meta.pin) {
      const pinBtn = document.createElement('button');
      pinBtn.type = 'button';
      pinBtn.className = 'notif-view-post-btn';
      pinBtn.textContent = 'Copy Pin';
      pinBtn.addEventListener('click', (e) => { e.stopPropagation(); esCopyPin(String(n.meta.pin), pinBtn); });
      top.appendChild(pinBtn);
    }
    const time = document.createElement('div');
    time.className = 'notif-time';
    time.textContent = notifFormatTime(n.createdAt);
    inner.appendChild(top);
    inner.appendChild(time);
    row.appendChild(inner);
    listEl.appendChild(row);
    if (n.id) wireNotifSwipe(row, n.id);
  });
}
document.getElementById('notifList').addEventListener('click', async (e) => {
  const btn = e.target.closest('.notif-follow-btn');
  if (!btn || btn.disabled) return;
  const isFollowingNow = btn.classList.contains('following');
  btn.disabled = true;
  const originalText = btn.textContent;
  btn.innerHTML = '<span class="btn-spinner" style="margin-right:0"></span>';
  try {
    const res = await fetch('/api/' + (isFollowingNow ? 'unfollow' : 'follow') + '/' + btn.dataset.uid, { method: 'POST' });
    if (!res.ok) throw new Error();
    btn.classList.toggle('following', !isFollowingNow);
    btn.textContent = !isFollowingNow ? 'Following' : 'Follow back';
  } catch (err) {
    btn.textContent = originalText;
  } finally {
    btn.disabled = false;
  }
});
function isFaceScanActive(){
  return document.documentElement.classList.contains('face-scan-active') || !!document.getElementById('faceScanOverlay');
}
async function openNotifOverlay(){
  const overlay = document.getElementById('notifOverlay');
  document.getElementById('notifList').innerHTML = '<div class="sk-stack"><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div></div>';
  overlay.classList.add('show');
  refreshPushButton();
  try {
    const data = await getJSON('/api/notifications');
    notifRender(data.results || []);
  } catch (err) {
    document.getElementById('notifList').innerHTML = '<div class="flist-empty">Could not load notifications. Try again.</div>';
  }
}
async function refreshPushButton(){
  const btn = document.getElementById('notifEnablePushBtn');
  if (!window.ESPush) { btn.style.display = 'none'; return; }
  const status = await ESPush.getStatus();
  if (status === 'unsupported') {
    btn.style.display = 'none';
    return;
  }
  if (status === 'granted') {
    const active = await ESPush.hasActiveSubscription();
    if (active) {
      btn.style.display = 'none';
      return;
    }
    btn.style.display = '';
    btn.textContent = 'Re-enable notifications';
    btn.disabled = false;
    return;
  }
  btn.style.display = '';
  btn.textContent = 'Enable notifications';
  btn.disabled = false;
}
document.getElementById('notifEnablePushBtn').addEventListener('click', async () => {
  const btn = document.getElementById('notifEnablePushBtn');
  btn.disabled = true;
  btn.textContent = 'Enabling...';
  try {
    await ESPush.enable();
    btn.style.display = 'none';
    showToast('Notifications enabled');
  } catch (err) {
    btn.disabled = false;
    btn.textContent = 'Enable notifications';
    showToast(err.message || 'Could not enable notifications');
  }
});
document.getElementById('notifBellBtn').addEventListener('click', openNotifOverlay);
document.getElementById('notifCloseBtn').addEventListener('click', () => {
  document.getElementById('notifOverlay').classList.remove('show');
});
document.getElementById('notifOverlay').addEventListener('click', (e) => {
  if (e.target.id === 'notifOverlay') document.getElementById('notifOverlay').classList.remove('show');
});
document.getElementById('notifMarkReadBtn').addEventListener('click', async () => {
  const btn = document.getElementById('notifMarkReadBtn');
  const originalText = btn.textContent;
  btn.disabled = true;
  btn.innerHTML = '<span class="btn-spinner" style="margin-right:4px"></span>Marking…';
  try {
    await postJSON('/api/notifications/mark-all-read', {});
    document.getElementById('notifDot').classList.remove('show');
    document.querySelectorAll('#notifList .notif-row-inner.unread').forEach(el => el.classList.remove('unread'));
    document.getElementById('notifTitle').textContent = 'Notifications';
  } catch (err) {}
  btn.textContent = originalText;
  btn.disabled = false;
});
function flashMsg(el, msg, ok){
  el.textContent = msg;
  el.className = 'acc-msg show ' + (ok ? 'ok' : 'err');
  if (window.ESIOSFeedback) window.ESIOSFeedback.result(ok ? 'success' : 'error');
  setTimeout(() => el.classList.remove('show'), 3500);
}

document.getElementById('passkeyHeader').addEventListener('click', () => {
  document.getElementById('passkeyCard').classList.toggle('open');
});

document.getElementById('billingHeader').addEventListener('click', () => {
  document.getElementById('billingCard').classList.toggle('open');
});

let billingState = null;

function fmtRenewDate(ms){
  if (!ms) return '';
  return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function renderBilling(){
  const cardRow = document.getElementById('billingCardRow');
  const noCardRow = document.getElementById('billingNoCardRow');
  const togglesEl = document.getElementById('billingToggles');
  const card = billingState && billingState.card;

  if (card) {
    cardRow.style.display = '';
    noCardRow.style.display = 'none';
    const brand = (card.brand || 'Card').replace(/\b\w/g, (c) => c.toUpperCase());
    document.getElementById('billingCardName').textContent = brand + ' •••• ' + (card.last4 || '____');
    const bits = [];
    if (card.expMonth && card.expYear) bits.push('Expires ' + card.expMonth + '/' + String(card.expYear).slice(-2));
    if (card.bank) bits.push(card.bank);
    document.getElementById('billingCardMeta').textContent = bits.join(' · ');
  } else {
    cardRow.style.display = 'none';
    noCardRow.style.display = '';
  }

  const subs = (billingState && billingState.subscriptions) || {};
  const keys = Object.keys(subs);
  togglesEl.innerHTML = keys.map((key) => {
    const s = subs[key];
    let sub;
    if (s.autoRenew) sub = s.expiresAt ? ('Renews ' + fmtRenewDate(s.expiresAt)) : 'On';
    else if (s.active) sub = 'Ends ' + fmtRenewDate(s.expiresAt);
    else sub = 'Not active';
    return '<div class="tfa-toggle-row" style="margin-bottom:14px">' +
      '<div><div class="tfa-toggle-label">' + esc(s.label) + '</div>' +
      '<div class="tfa-toggle-sub">' + esc(sub) + '</div></div>' +
      '<div class="tfa-switch' + (s.autoRenew ? ' on' : '') + '" data-renew="' + esc(key) + '"><div class="tfa-switch-dot"></div></div>' +
      '</div>';
  }).join('');

  togglesEl.querySelectorAll('[data-renew]').forEach((sw) => {
    sw.addEventListener('click', () => toggleAutoRenew(sw.getAttribute('data-renew'), sw));
  });
}

async function loadBilling(){
  try {
    billingState = await getJSON('/api/billing');
    renderBilling();
  } catch (err) {
    document.getElementById('billingToggles').innerHTML =
      '<div class="rw-hint">Could not load billing details.</div>';
  }
}

async function toggleAutoRenew(product, sw){
  const msg = document.getElementById('billingMsg');
  const enabled = !sw.classList.contains('on');
  sw.classList.add('busy');
  try {
    await postJSON('/api/billing/auto-renew', { product, enabled });
    await loadBilling();
    flashMsg(msg, enabled ? 'Auto-renew is on.' : 'Auto-renew is off.', true);
  } catch (err) {
    flashMsg(msg, err.message, false);
  } finally {
    sw.classList.remove('busy');
  }
}

let billingRemoveCaptchaPassed = false;
let billingRemoveCaptchaValue = '';
document.getElementById('billingRemoveAltcha').addEventListener('statechange', (ev) => {
  billingRemoveCaptchaPassed = ev.detail.state === 'verified';
  billingRemoveCaptchaValue = billingRemoveCaptchaPassed ? ev.detail.payload : '';
  document.getElementById('billingRemoveCardBtn').disabled = !billingRemoveCaptchaPassed;
});

document.getElementById('billingRemoveCardBtn').addEventListener('click', async () => {
  const msg = document.getElementById('billingMsg');
  const btn = document.getElementById('billingRemoveCardBtn');
  if (!billingRemoveCaptchaPassed) {
    flashMsg(msg, 'Complete the captcha first.', false);
    return;
  }
  btn.disabled = true;
  try {
    await runCardActionWithEmailOtp('/api/billing/card/remove', { altcha: billingRemoveCaptchaValue });
    await loadBilling();
    flashMsg(msg, 'Card removed. Auto-renew has been turned off.', true);
  } catch (err) {
    flashMsg(msg, err.message, false);
  } finally {
    btn.disabled = !billingRemoveCaptchaPassed;
  }
});

document.getElementById('faceScanHeader').addEventListener('click', () => {
  document.getElementById('faceScanCard').classList.toggle('open');
});

function timeAgo(ts){
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return mins + 'm ago';
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return hrs + 'h ago';
  const days = Math.floor(hrs / 24);
  if (days < 30) return days + 'd ago';
  return new Date(ts).toLocaleDateString();
}

async function loadPasskeys(){
  try {
    const { passkeys, maxPasskeys } = await getJSON('/api/passkey/list');
    const listEl = document.getElementById('passkeyList');
    const addRow = document.getElementById('passkeyAddRow');
    const maxMsg = document.getElementById('passkeyMaxMsg');
    const limit = maxPasskeys || 1;
    document.getElementById('passkeyLimitText').textContent = 'Up to ' + limit + ' passkey' + (limit === 1 ? '' : 's') + ' per account.';
    listEl.innerHTML = passkeys.map(p =>
      '<div class="pk-row" data-id="' + p.id + '">' +
        '<div>' +
          '<div class="pk-row-name">' + p.name + '</div>' +
          '<div class="pk-row-time">Added ' + timeAgo(p.createdAt) + '</div>' +
        '</div>' +
        '<button class="pk-delete-btn" data-delete-id="' + p.id + '">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6h14z"/></svg>' +
          'Delete' +
        '</button>' +
      '</div>'
    ).join('');
    listEl.querySelectorAll('.pk-delete-btn').forEach(btn => {
      btn.addEventListener('click', () => deletePasskeyRow(btn.dataset.deleteId, btn));
    });
    const atMax = passkeys.length >= limit;
    addRow.style.display = atMax ? 'none' : 'block';
    maxMsg.style.display = atMax ? 'block' : 'none';
  } catch (err) {
  }
}

async function deletePasskeyRow(id, btn){
  const msg = document.getElementById('passkeyMsg');
  const originalHtml = btn ? btn.innerHTML : null;
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="btn-spinner" style="margin-right:0;border-color:rgba(255,59,92,.35);border-top-color:var(--red)"></span>'; }
  try {
    await postJSON('/api/passkey/delete', { credentialId: id });
    await loadPasskeys();
    flashMsg(msg, 'Passkey deleted.', true);
  } catch (err) {
    flashMsg(msg, err.message, false);
    if (btn) { btn.disabled = false; btn.innerHTML = originalHtml; }
  }
}

async function loadFaceScanStatus(){
  try {
    const { enabled, createdAt } = await getJSON('/api/facescan/status');
    const statusRow = document.getElementById('faceScanStatusRow');
    const setupRow = document.getElementById('faceScanSetupRow');
    if (enabled) {
      document.getElementById('faceScanStatusTime').textContent = createdAt ? 'Added ' + timeAgo(createdAt) : '';
      statusRow.style.display = 'block';
      setupRow.style.display = 'none';
    } else {
      statusRow.style.display = 'none';
      setupRow.style.display = 'block';
    }
  } catch (err) {
  }
}

document.getElementById('setupFaceScanBtn').addEventListener('click', async () => {
  const btn = document.getElementById('setupFaceScanBtn');
  const msg = document.getElementById('faceScanMsg');
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    flashMsg(msg, 'Camera access is not supported on this browser.', false);
    return;
  }
  const originalHTML = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span class="btn-spinner"></span>Opening camera…';
  try {
    const { captureFaceDescriptor } = await import('/face-scan.js');
    const { descriptor, samples, snapshot } = await captureFaceDescriptor({ returnSamples: true });
    await postJSON('/api/facescan/enroll', { descriptor: [descriptor].concat(samples), snapshot });
    await loadFaceScanStatus();
    flashMsg(msg, 'Face Scan set up.', true);
  } catch (err) {
    flashMsg(msg, err.message || 'Could not set up Face Scan.', false);
  }
  btn.disabled = false;
  btn.innerHTML = originalHTML;
});

document.getElementById('removeFaceScanBtn').addEventListener('click', async () => {
  const btn = document.getElementById('removeFaceScanBtn');
  const msg = document.getElementById('faceScanMsg');
  const originalHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span class="btn-spinner" style="margin-right:0;border-color:rgba(255,59,92,.35);border-top-color:var(--red)"></span>';
  try {
    await postJSON('/api/facescan/remove', {});
    await loadFaceScanStatus();
    flashMsg(msg, 'Face Scan removed.', true);
  } catch (err) {
    flashMsg(msg, err.message, false);
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalHtml;
  }
});

document.getElementById('addPasskeyBtn').addEventListener('click', async () => {
  const btn = document.getElementById('addPasskeyBtn');
  const msg = document.getElementById('passkeyMsg');
  const nameInput = document.getElementById('passkeyNameInput');
  const name = nameInput.value.trim();
  if (!name) { flashMsg(msg, 'Give this passkey a name first.', false); return; }
  const originalHTML = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span class="btn-spinner"></span>Waiting for fingerprint…';
  try {
    const { startRegistration } = await import('/vendor/simplewebauthn-browser.v13.js');
    const options = await postJSON('/api/passkey/registration-options', {});
    if (!options || !options.challenge || !options.user || !options.user.id) throw new Error('Could not start passkey setup. Try again.');
    const response = await startRegistration({ optionsJSON: options });
    await postJSON('/api/passkey/registration-verify', { ...response, name });
    nameInput.value = '';
    await loadPasskeys();
    flashMsg(msg, 'Passkey added.', true);
  } catch (err) {
    flashMsg(msg, err.name === 'NotAllowedError' ? 'Passkey setup was cancelled.' : (err.message || 'Could not add passkey.'), false);
  }
  btn.disabled = false;
  btn.innerHTML = originalHTML;
});
loadPasskeys();
loadFaceScanStatus();
loadBilling();
if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
  import('/face-scan.js').then((m) => m.preloadFaceModels()).catch(() => {});
}

document.getElementById('saveProfileBtn').addEventListener('click', async () => {
  const btn = document.getElementById('saveProfileBtn');
  const msg = document.getElementById('profileMsg');
  const payload = {};
  if (fieldState.firstName.confirmed) payload.firstName = document.getElementById('firstName').value.trim();
  if (fieldState.lastName.confirmed) payload.lastName = document.getElementById('lastName').value.trim();
  if (fieldState.username.confirmed) payload.username = document.getElementById('username').value.trim().toLowerCase();

  if (Object.keys(payload).length === 0) {
    flashMsg(msg, 'No Changes Added', true);
    return;
  }

  btn.disabled = true;
  const originalHtml = btn.innerHTML;
  btn.innerHTML = '<span class="btn-spinner"></span>Saving…';
  try {
    await postJSON('/api/update-profile', payload);
    Object.assign(profile, payload);
    editableFieldNames.forEach(f => { fieldState[f].confirmed = false; });
    updateHeroIdentity();
    flashMsg(msg, 'Saved.', true);
  } catch (err) {
    flashMsg(msg, err.message, false);
  }
  btn.innerHTML = originalHtml;
  updateSaveButtonState();
});

document.getElementById('startPwChange').addEventListener('click', async () => {
  const btn = document.getElementById('startPwChange');
  btn.disabled = true;
  btn.innerHTML = '<span class="btn-spinner"></span>Sending code…';
  try {
    await postJSON('/api/request-password-change');
    window.location.href = await makeOtpVerifyUrl('password_reset', { email: profile.email });
  } catch (err) {
    flashMsg(document.getElementById('pwMsg'), err.message, false);
    btn.disabled = false;
    btn.textContent = 'Change Password';
  }
});

document.querySelectorAll('.pw-toggle').forEach(btn => {
  btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.target);
    const shown = btn.classList.toggle('shown');
    input.type = shown ? 'text' : 'password';
  });
});

document.querySelectorAll('.custom-select').forEach((wrap) => {
  const btn = wrap.querySelector('.custom-select-btn');
  const label = btn.querySelector('span');
  const hidden = wrap.querySelector('input[type="hidden"]');
  const list = wrap.querySelector('.custom-select-list');
  function fixedContainingBlock(el){
    let p = el.parentElement;
    while (p && p !== document.body) {
      const s = getComputedStyle(p);
      if (s.transform !== 'none' || s.perspective !== 'none' || s.filter !== 'none' ||
          s.backdropFilter !== 'none' || /transform|perspective|filter/.test(s.willChange || '')) return p;
      p = p.parentElement;
    }
    return null;
  }
  function positionList(){
    const r = btn.getBoundingClientRect();
    let left = r.left;
    let top = r.bottom + 6;
    const anchor = fixedContainingBlock(list);
    if (anchor) {
      const a = anchor.getBoundingClientRect();
      left -= a.left;
      top -= a.top;
    }
    list.style.left = left + 'px';
    list.style.top = top + 'px';
    list.style.width = r.width + 'px';
  }
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    document.querySelectorAll('.custom-select.open').forEach((w) => { if (w !== wrap) w.classList.remove('open'); });
    const opening = !wrap.classList.contains('open');
    if (opening) positionList();
    wrap.classList.toggle('open');
  });
  list.addEventListener('click', (e) => {
    const opt = e.target.closest('.custom-select-option');
    if (!opt) return;
    hidden.value = opt.getAttribute('data-value');
    label.textContent = opt.textContent;
    list.querySelectorAll('.custom-select-option').forEach((o) => o.classList.remove('active'));
    opt.classList.add('active');
    wrap.classList.remove('open');
    hidden.dispatchEvent(new Event('change', { bubbles: true }));
  });
});
document.addEventListener('click', () => {
  document.querySelectorAll('.custom-select.open').forEach((w) => w.classList.remove('open'));
});
window.addEventListener('scroll', () => {
  document.querySelectorAll('.custom-select.open').forEach((w) => w.classList.remove('open'));
}, true);

if (resetToken) {
  document.getElementById('pwDefaultView').style.display = 'none';
  document.getElementById('pwResetView').style.display = 'block';
}

document.getElementById('confirmPwBtn').addEventListener('click', async () => {
  const btn = document.getElementById('confirmPwBtn');
  const msg = document.getElementById('pwMsg');
  const newPassword = document.getElementById('newPassword').value;
  const confirmNewPassword = document.getElementById('confirmNewPassword').value;
  if (newPassword.length < 6) { flashMsg(msg, 'Password must be at least 6 characters.', false); return; }
  if (newPassword !== confirmNewPassword) { flashMsg(msg, 'Passwords do not match.', false); return; }
  btn.disabled = true;
  btn.innerHTML = '<span class="btn-spinner"></span>Updating…';
  try {
    await postJSON('/api/change-password', { resetToken, newPassword });
    flashMsg(msg, 'Password updated.', true);
    document.getElementById('pwResetView').style.display = 'none';
    document.getElementById('pwDefaultView').style.display = 'flex';
    window.history.replaceState({}, '', '/account');
  } catch (err) {
    flashMsg(msg, err.message, false);
  }
  btn.disabled = false;
  btn.textContent = 'Set New Password';
});

function applyTheme(theme){
  document.documentElement.setAttribute('data-theme', theme);
  document.getElementById('themeIconMoon').style.display = theme === 'light' ? 'none' : 'block';
  document.getElementById('themeIconSun').style.display = theme === 'light' ? 'block' : 'none';
  var themeColorMeta = document.getElementById('themeColorMeta');
  if (themeColorMeta) themeColorMeta.setAttribute('content', theme === 'light' ? '#F5F6FA' : '#0A0A0F');
}
applyTheme(localStorage.getItem('theme') || 'dark');

document.getElementById('themeToggle').addEventListener('click', () => {
  const current = localStorage.getItem('theme') || 'dark';
  const next = current === 'dark' ? 'light' : 'dark';
  localStorage.setItem('theme', next);
  applyTheme(next);
  try { if (window.EsTheme) window.EsTheme.saveMode(next); } catch (e) {}
});

document.getElementById('logoutBtn').addEventListener('click', () => {
  document.getElementById('logoutOverlay').classList.add('show');
});
document.getElementById('cancelLogoutBtn').addEventListener('click', () => {
  document.getElementById('logoutOverlay').classList.remove('show');
});

document.getElementById('dangerHeader').addEventListener('click', () => {
  document.getElementById('dangerCard').classList.toggle('open');
});

let deleteCaptchaPassed = false;
let deleteCaptchaValue = '';
const deleteAltcha = document.getElementById('deleteAltcha');
if (deleteAltcha) {
  deleteAltcha.addEventListener('statechange', (ev) => {
    const state = ev.detail.state;
    deleteCaptchaPassed = state === 'verified';
    deleteCaptchaValue = deleteCaptchaPassed ? ev.detail.payload : '';
    document.getElementById('deleteContinueBtn').disabled = !deleteCaptchaPassed;
  });
}

const deleteOverlay = document.getElementById('deleteOverlay');
const deleteStepCaptcha = document.getElementById('deleteStepCaptcha');
const deleteStepCode = document.getElementById('deleteStepCode');
let deleteTimerInterval = null;

function closeDeleteOverlay(){
  deleteOverlay.classList.remove('show');
  deleteStepCaptcha.classList.add('active');
  deleteStepCode.classList.remove('active');
  if (deleteTimerInterval) clearInterval(deleteTimerInterval);
}
document.getElementById('cancelDelete1').addEventListener('click', closeDeleteOverlay);
document.getElementById('cancelDelete2').addEventListener('click', closeDeleteOverlay);

document.getElementById('deleteAccountBtn').addEventListener('click', async () => {
  const btn = document.getElementById('deleteAccountBtn');
  const originalHTML = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span class="btn-spinner btn-spinner-light" style="border-top-color:var(--red)"></span>Deleting Account…';
  setTimeout(() => {
    btn.disabled = false;
    btn.innerHTML = originalHTML;
    deleteOverlay.classList.add('show');
  }, 700);
});

document.getElementById('deleteContinueBtn').addEventListener('click', async () => {
  const btn = document.getElementById('deleteContinueBtn');
  const msg = document.getElementById('deleteCaptchaMsg');
  btn.disabled = true;
  btn.innerHTML = '<span class="btn-spinner btn-spinner-light" style="border-top-color:var(--red)"></span>Sending code…';
  try {
    const result = await postJSON('/api/request-account-deletion', { altcha: deleteCaptchaValue });
    window.location.assign(await makeOtpVerifyUrl('delete_account', { via: result.via, email: result.via === 'telegram' ? '' : profile.email }));
    return;
  } catch (err) {
    flashMsg(msg, err.message, false);
    btn.disabled = false;
    btn.textContent = 'Continue';
  }
});

const deleteDigits = Array.from(document.querySelectorAll('#deleteStepCode .code-digit'));
deleteDigits.forEach((d, i) => {
  d.addEventListener('input', () => {
    d.value = d.value.replace(/[^0-9]/g, '');
    if (d.value && i < deleteDigits.length - 1) deleteDigits[i + 1].focus();
  });
  d.addEventListener('keydown', (e) => {
    if (e.key === 'Backspace' && !d.value && i > 0) deleteDigits[i - 1].focus();
  });
  d.addEventListener('paste', (e) => {
    e.preventDefault();
    const text = (e.clipboardData.getData('text') || '').replace(/[^0-9]/g, '').slice(0, 6);
    text.split('').forEach((ch, idx) => { if (deleteDigits[idx]) deleteDigits[idx].value = ch; });
    if (deleteDigits[text.length - 1]) deleteDigits[text.length - 1].focus();
  });
});

function startDeleteTimer(){
  let secondsLeft = 300;
  const timerVal = document.getElementById('deleteTimerVal');
  const timerWrap = document.getElementById('deleteTimer');
  const confirmBtn = document.getElementById('confirmDeleteBtn');
  timerWrap.classList.remove('expired');
  confirmBtn.disabled = false;
  if (deleteTimerInterval) clearInterval(deleteTimerInterval);
  deleteTimerInterval = setInterval(() => {
    secondsLeft--;
    if (secondsLeft <= 0) {
      clearInterval(deleteTimerInterval);
      timerVal.textContent = 'expired';
      timerWrap.classList.add('expired');
      confirmBtn.disabled = true;
      return;
    }
    const m = Math.floor(secondsLeft / 60);
    const s = secondsLeft % 60;
    timerVal.textContent = m + ':' + String(s).padStart(2, '0');
  }, 1000);
}

function startDeleteResendCooldown(){
  let wait = 30;
  const resendBtn = document.getElementById('deleteResend');
  const waitEl = document.getElementById('deleteResendWait');
  resendBtn.disabled = true;
  resendBtn.textContent = 'Resend code (30s)';
  const interval = setInterval(() => {
    wait--;
    if (wait <= 0) { clearInterval(interval); resendBtn.disabled = false; resendBtn.textContent = 'Resend code'; }
    else { resendBtn.textContent = 'Resend code (' + wait + 's)'; }
  }, 1000);
}

document.getElementById('deleteResend').addEventListener('click', async () => {
  const msg = document.getElementById('deleteCodeMsg');
  const resendBtn = document.getElementById('deleteResend');
  resendBtn.disabled = true;
  try {
    await postJSON('/api/resend-code', { uid: profile.uid, purpose: 'delete_account' });
    startDeleteTimer();
    startDeleteResendCooldown();
  } catch (err) {
    flashMsg(msg, err.message, false);
    resendBtn.disabled = false;
  }
});

document.getElementById('confirmDeleteBtn').addEventListener('click', async () => {
  const btn = document.getElementById('confirmDeleteBtn');
  const msg = document.getElementById('deleteCodeMsg');
  const code = deleteDigits.map(d => d.value).join('');
  if (code.length !== 6) { flashMsg(msg, 'Enter all 6 digits.', false); return; }
  btn.disabled = true;
  btn.innerHTML = '<span class="btn-spinner btn-spinner-light" style="border-top-color:var(--red)"></span>Processing…';
  try {
    await postJSON('/api/confirm-account-deletion', { code });
    btn.innerHTML = '<span class="btn-spinner btn-spinner-light" style="border-top-color:var(--red)"></span>Logging out…';
    setTimeout(() => { window.location.href = '/login'; }, 900);
  } catch (err) {
    flashMsg(msg, err.message, false);
    btn.disabled = false;
    btn.textContent = 'Confirm Deletion';
  }
});

const addEmailOverlay = document.getElementById('addEmailOverlay');
const addEmailStepInput = document.getElementById('addEmailStepInput');
const addEmailStepCode = document.getElementById('addEmailStepCode');
let addEmailResendInterval = null;
let addEmailMode = 'add';

function openAddEmailOverlay(mode){
  addEmailMode = mode === 'change' ? 'change' : 'add';
  const changing = addEmailMode === 'change';
  document.getElementById('addEmailTitle').textContent = changing ? 'Change Email' : 'Add Email';
  document.getElementById('addEmailSub').textContent = changing
    ? 'Your current email stays on your account until you verify the new address.'
    : 'Add an email so you can recover and secure your existing account.';
  document.getElementById('addEmailConfirmBtn').textContent = changing ? 'Verify & Change' : 'Verify & Add';
  addEmailOverlay.classList.add('show');
  document.getElementById('addEmailInput').focus();
}

function closeAddEmailOverlay(){
  addEmailOverlay.classList.remove('show');
  addEmailStepInput.classList.add('active');
  addEmailStepCode.classList.remove('active');
  document.getElementById('addEmailInput').value = '';
  addEmailDigits.forEach(d => d.value = '');
  if (addEmailResendInterval) clearInterval(addEmailResendInterval);
  addEmailMode = 'add';
  if (pendingEmailVerificationAction && !profile?.email) {
    const pending = pendingEmailVerificationAction;
    pendingEmailVerificationAction = null;
    pending.reject?.(Object.assign(new Error('Add and verify an email address to continue.'), { code: 'EMAIL_VERIFICATION_REQUIRED' }));
  }
}
document.getElementById('addEmailCancel1').addEventListener('click', closeAddEmailOverlay);
document.getElementById('addEmailCancel2').addEventListener('click', closeAddEmailOverlay);

document.getElementById('addEmailLink').addEventListener('click', () => {
  openAddEmailOverlay('add');
});
document.getElementById('changeEmailLink').addEventListener('click', () => {
  openAddEmailOverlay('change');
});
document.getElementById('verifyEmailLink').addEventListener('click', () => {
  openEmailVerificationOverlay().catch((err) => flashMsg(document.getElementById('profileMsg'), err.message, false));
});

document.getElementById('addEmailSendBtn').addEventListener('click', async () => {
  const btn = document.getElementById('addEmailSendBtn');
  const msg = document.getElementById('addEmailInputMsg');
  const email = document.getElementById('addEmailInput').value.trim();
  if (!email || !email.includes('@')) { flashMsg(msg, 'Enter a valid email address.', false); return; }
  btn.disabled = true;
  btn.innerHTML = '<span class="btn-spinner"></span>Sending code…';
  try {
    await postJSON('/api/account/request-email', { email });
    window.location.assign(await makeOtpVerifyUrl('add_email', { email }));
    return;
  } catch (err) {
    flashMsg(msg, err.message, false);
  }
  btn.disabled = false;
  btn.textContent = 'Send Code';
});

const addEmailDigits = Array.from(document.querySelectorAll('#addEmailStepCode .code-digit'));
addEmailDigits.forEach((d, i) => {
  d.addEventListener('input', () => {
    d.value = d.value.replace(/[^0-9]/g, '');
    if (d.value && i < addEmailDigits.length - 1) addEmailDigits[i + 1].focus();
  });
  d.addEventListener('keydown', (e) => {
    if (e.key === 'Backspace' && !d.value && i > 0) addEmailDigits[i - 1].focus();
  });
  d.addEventListener('paste', (e) => {
    e.preventDefault();
    const text = (e.clipboardData.getData('text') || '').replace(/[^0-9]/g, '').slice(0, 6);
    text.split('').forEach((ch, idx) => { if (addEmailDigits[idx]) addEmailDigits[idx].value = ch; });
    if (addEmailDigits[text.length - 1]) addEmailDigits[text.length - 1].focus();
  });
});

function startAddEmailResendCooldown(){
  let wait = 30;
  const resendBtn = document.getElementById('addEmailResend');
  resendBtn.disabled = true;
  resendBtn.textContent = 'Resend code (30s)';
  if (addEmailResendInterval) clearInterval(addEmailResendInterval);
  addEmailResendInterval = setInterval(() => {
    wait--;
    if (wait <= 0) { clearInterval(addEmailResendInterval); resendBtn.disabled = false; resendBtn.textContent = 'Resend code'; }
    else { resendBtn.textContent = 'Resend code (' + wait + 's)'; }
  }, 1000);
}

document.getElementById('addEmailResend').addEventListener('click', async () => {
  const msg = document.getElementById('addEmailCodeMsg');
  const email = document.getElementById('addEmailCodeTarget').textContent;
  const resendBtn = document.getElementById('addEmailResend');
  resendBtn.disabled = true;
  try {
    await postJSON('/api/account/request-email', { email });
    startAddEmailResendCooldown();
  } catch (err) {
    flashMsg(msg, err.message, false);
    resendBtn.disabled = false;
  }
});

document.getElementById('addEmailConfirmBtn').addEventListener('click', async () => {
  const btn = document.getElementById('addEmailConfirmBtn');
  const msg = document.getElementById('addEmailCodeMsg');
  const code = addEmailDigits.map(d => d.value).join('');
  if (code.length !== 6) { flashMsg(msg, 'Enter all 6 digits.', false); return; }
  btn.disabled = true;
  btn.innerHTML = '<span class="btn-spinner"></span>Verifying…';
  try {
    const result = await postJSON('/api/account/confirm-email', { code });
    const wasChange = addEmailMode === 'change';
    profile.email = result.email;
    profile.emailVerified = true;
    profile.emailVerificationSource = 'otp';
    document.getElementById('emailFieldLabel').textContent = 'Email';
    const emailField = document.getElementById('emailField');
    emailField.type = 'email';
    emailField.value = result.email;
    document.getElementById('addEmailLink').style.display = 'none';
    document.getElementById('verifyEmailLink').style.display = 'none';
    document.getElementById('changeEmailLink').style.display = 'inline-block';
    closeAddEmailOverlay();
    flashMsg(document.getElementById('profileMsg'), wasChange ? 'Email changed and verified.' : 'Email added and verified.', true);
    if (pendingEmailVerificationAction?.freshCardOtp) {
      const pending = pendingEmailVerificationAction;
      pendingEmailVerificationAction = null;
      pendingEmailVerificationAction = { ...pending };
      await openFreshCardEmailVerificationOverlay('', pending.resume);
    } else if (pendingEmailVerificationAction) {
      await resumePendingEmailVerificationAction();
    }
  } catch (err) {
    flashMsg(msg, err.message, false);
  }
  btn.disabled = false;
  btn.textContent = addEmailMode === 'change' ? 'Verify & Change' : 'Verify & Add';
});

document.getElementById('tfaHeader').addEventListener('click', () => {
  document.getElementById('tfaCard').classList.toggle('open');
});

(function(){
  const st = document.createElement('style');
  st.textContent = '.dev-section{margin:0 0 14px;padding:12px;border:1px solid var(--border);border-radius:14px;background:rgba(255,255,255,.025)}.dev-section-title{margin:0 0 10px;color:var(--muted);font-size:.68rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase}.dev-section-list{display:flex;flex-direction:column;gap:8px}.dev-scroll{max-height:260px;overflow-y:auto;overscroll-behavior:contain;padding-right:4px}.dev-device-row{display:flex;align-items:center;justify-content:space-between;gap:14px;min-width:0;padding:12px;border:1px solid var(--border);border-radius:12px;background:var(--card2)}.dev-device-info{min-width:0;flex:1}.dev-device-title{font-size:.84rem;color:var(--text);font-weight:700;overflow-wrap:anywhere}.dev-device-meta{font-size:.7rem;color:var(--muted);line-height:1.45;margin-top:3px;overflow-wrap:anywhere}.dev-device-actions{display:flex;align-items:center;justify-content:flex-end;gap:7px;flex-shrink:0;flex-wrap:wrap}.dev-device-actions .pv-configure,.dev-detail-btn{display:inline-flex;align-items:center;justify-content:center;min-height:32px;padding:6px 10px;border:1px solid var(--border-strong);border-radius:9px;background:transparent;color:var(--accent);font:700 .7rem var(--font-body);text-decoration:none;white-space:nowrap}.dev-detail-btn{cursor:pointer}.dev-device-actions .pv-configure:hover,.dev-detail-btn:hover{border-color:var(--accent);background:rgba(0,224,255,.07)}@media(max-width:540px){.dev-section{padding:10px}.dev-device-row{align-items:flex-start;flex-direction:column;gap:9px}.dev-device-actions{width:100%;justify-content:flex-start}.dev-device-actions .pv-configure,.dev-detail-btn{min-height:34px}}';
  document.head.appendChild(st);
})();

function devAgo(ts){
  if (!ts) return '';
  const m = Math.floor((Date.now() - ts) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return m + ' min ago';
  const h = Math.floor(m / 60);
  if (h < 24) return h + (h === 1 ? ' hour ago' : ' hours ago');
  const d = Math.floor(h / 24);
  return d + (d === 1 ? ' day ago' : ' days ago');
}

function devRow(title, sub, btnLabel, onClick, titleExtra, detail, extra){
  const row = document.createElement('div');
  row.className = 'dev-device-row';
  const left = document.createElement('div');
  left.className = 'dev-device-info';
  const t = document.createElement('div');
  t.className = 'dev-device-title';
  t.textContent = title + (titleExtra ? ' ' + titleExtra : '');
  const s = document.createElement('div');
  s.className = 'dev-device-meta';
  s.textContent = sub;
  left.appendChild(t);
  left.appendChild(s);
  row.appendChild(left);
  const actions = document.createElement('div');
  actions.className = 'dev-device-actions';
  if (detail) {
    const a = document.createElement('button');
    a.type = 'button';
    a.className = 'dev-detail-btn';
    a.textContent = 'View details';
    a.addEventListener('click', () => openDeviceDetails(detail));
    actions.appendChild(a);
  }
  if (btnLabel) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pv-configure';
    b.textContent = btnLabel;
    b.addEventListener('click', () => onClick(b));
    actions.appendChild(b);
  }
  if (extra) actions.appendChild(extra);
  if (actions.childNodes.length) row.appendChild(actions);
  return row;
}

function devSection(text){
  const section = document.createElement('section');
  section.className = 'dev-section';
  const h = document.createElement('div');
  h.className = 'dev-section-title';
  h.textContent = text;
  const list = document.createElement('div');
  list.className = 'dev-section-list';
  section.appendChild(h);
  section.appendChild(list);
  return { section, list };
}

const DEV_ICONS = {
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.2"/><path stroke-linecap="round" d="M11 18.5h2"/>',
  desktop: '<rect x="3" y="4" width="18" height="12" rx="2"/><path stroke-linecap="round" d="M8 20h8M12 16v4"/>',
  chrome: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.4"/><path stroke-linecap="round" d="M12 8.6h8.2M9.05 13.7L4.9 6.5M14.95 13.7L10.8 20.9"/>',
  safari: '<circle cx="12" cy="12" r="9"/><path stroke-linejoin="round" d="M15.8 8.2l-2.2 5.4-5.4 2.2 2.2-5.4z"/>',
  browser: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path stroke-linecap="round" d="M3 9h18M7 6.5h.01M10 6.5h.01"/>',
  user: '<circle cx="12" cy="8" r="3.6"/><path stroke-linecap="round" d="M4.5 20c.8-3.6 3.8-5.6 7.5-5.6s6.7 2 7.5 5.6"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path stroke-linecap="round" d="M3 12h18M12 3c2.6 2.4 4 5.6 4 9s-1.4 6.6-4 9c-2.6-2.4-4-5.6-4-9s1.4-6.6 4-9z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path stroke-linecap="round" stroke-linejoin="round" d="M12 7v5l3 2"/>',
  shield: '<path stroke-linecap="round" stroke-linejoin="round" d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path stroke-linecap="round" d="M5.6 5.6l12.8 12.8"/>'
};

function devSvg(key, size){
  const span = document.createElement('span');
  span.style.cssText = 'display:inline-flex';
  span.innerHTML = '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" fill="none" stroke="currentColor" stroke-width="1.7">' + DEV_ICONS[key] + '</svg>';
  return span;
}

function devReason(r){
  if (r === 'another_login') return 'Signed out: your account was logged in on another device';
  if (r === 'idle') return 'Signed out after inactivity';
  if (r === 'logout_remote') return 'Signed out remotely';
  if (r === 'revoked_all') return 'Signed out everywhere';
  return 'Signed out';
}

function openDeviceDetails(d){
  const mobile = d.type === 'phone' || d.type === 'tablet' || /Android|iOS|iPadOS/.test(d.os || '');
  const b = (d.browser || '').toLowerCase();
  const browserIcon = b.indexOf('chrome') === 0 ? 'chrome' : (b.indexOf('safari') === 0 ? 'safari' : 'browser');

  const ov = document.createElement('div');
  ov.className = 'page-overlay show';
  const card = document.createElement('div');
  card.className = 'overlay-card';

  const iconWrap = document.createElement('div');
  iconWrap.className = 'verify-icon-wrap';
  iconWrap.appendChild(devSvg(mobile ? 'phone' : 'desktop', 26));
  card.appendChild(iconWrap);

  const title = document.createElement('div');
  title.className = 'overlay-title';
  title.style.textAlign = 'center';
  title.textContent = d.name || 'Device';
  card.appendChild(title);

  const chip = document.createElement('div');
  chip.className = 'overlay-sub';
  chip.style.cssText = 'text-align:center;display:flex;align-items:center;justify-content:center;gap:7px';
  const dot = document.createElement('span');
  dot.style.cssText = 'width:8px;height:8px;border-radius:50%;flex-shrink:0;background:' + (d.active ? '#25D366' : 'var(--muted)');
  const chipText = document.createElement('span');
  chipText.textContent = d.ban ? (d.ban.state === 'banned' ? 'Blocked until ' + new Date(d.ban.expiresAt).toLocaleString() : 'Face ID required to sign in') : (d.active ? 'Active now' : devReason(d.revokedReason));
  chip.appendChild(dot);
  chip.appendChild(chipText);
  card.appendChild(chip);

  const list = document.createElement('div');
  list.style.cssText = 'display:flex;flex-direction:column;gap:12px;margin:6px 0 4px';
  function row(icon, label, value){
    const r = document.createElement('div');
    r.style.cssText = 'display:flex;align-items:center;gap:12px';
    const ic = document.createElement('div');
    ic.style.cssText = 'width:38px;height:38px;border-radius:11px;flex-shrink:0;display:flex;align-items:center;justify-content:center;color:var(--accent);background:rgba(0,224,255,.1);border:1px solid rgba(0,224,255,.22)';
    ic.appendChild(devSvg(icon, 19));
    const tx = document.createElement('div');
    tx.style.minWidth = '0';
    const l = document.createElement('div');
    l.style.cssText = 'font-size:.66rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)';
    l.textContent = label;
    const v = document.createElement('div');
    v.style.cssText = 'font-size:.88rem;font-weight:600;word-break:break-word';
    v.textContent = value || 'Unknown';
    tx.appendChild(l);
    tx.appendChild(v);
    r.appendChild(ic);
    r.appendChild(tx);
    list.appendChild(r);
  }
  if (d.user) row('user', 'Account', d.user);
  if (d.reason) row('shield', 'Reason', d.reason);
  row('browser' === browserIcon ? 'browser' : browserIcon, 'Browser', d.browser);
  row(mobile ? 'phone' : 'desktop', 'System', d.os);
  row('globe', 'IP address', d.ip);
  const when = d.lastActiveAt || d.createdAt;
  row('clock', 'Last active', when ? devAgo(when) + ' · ' + new Date(when).toLocaleString() : '');
  row('shield', 'Trust', d.trusted ? 'Trusted device' : 'Not trusted');
  card.appendChild(list);

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'overlay-cancel';
  close.textContent = 'Close';
  close.addEventListener('click', () => ov.remove());
  card.appendChild(close);
  ov.appendChild(card);
  ov.addEventListener('click', (e) => { if (e.target === ov) ov.remove(); });
  document.body.appendChild(ov);
}

function devConfirm(o){
  return new Promise((resolve) => {
    const ov = document.createElement('div');
    ov.className = 'page-overlay show';
    const card = document.createElement('div');
    card.className = 'overlay-card';
    const iw = document.createElement('div');
    iw.className = 'verify-icon-wrap';
    iw.appendChild(devSvg(o.icon || 'shield', 26));
    card.appendChild(iw);
    const t = document.createElement('div');
    t.className = 'overlay-title';
    t.style.textAlign = 'center';
    t.textContent = o.title;
    card.appendChild(t);
    const sub = document.createElement('div');
    sub.className = 'overlay-sub';
    sub.style.textAlign = 'center';
    sub.textContent = o.text;
    card.appendChild(sub);
    const yes = document.createElement('button');
    yes.type = 'button';
    yes.className = 'acc-btn' + (o.danger ? ' acc-btn-danger' : '');
    yes.style.cssText = 'width:100%;margin-top:6px' + (o.danger ? ';border-color:var(--red)' : '');
    yes.textContent = o.confirmLabel || 'Confirm';
    const no = document.createElement('button');
    no.type = 'button';
    no.className = 'overlay-cancel';
    no.textContent = 'Cancel';
    function done(v){ ov.remove(); resolve(v); }
    yes.addEventListener('click', () => done(true));
    no.addEventListener('click', () => done(false));
    ov.addEventListener('click', (e) => { if (e.target === ov) done(false); });
    card.appendChild(yes);
    card.appendChild(no);
    ov.appendChild(card);
    document.body.appendChild(ov);
  });
}

function devInputPrompt(o){
  return new Promise((resolve) => {
    const ov = document.createElement('div');
    ov.className = 'page-overlay show';
    const card = document.createElement('div');
    card.className = 'overlay-card';
    const t = document.createElement('div');
    t.className = 'overlay-title';
    t.style.textAlign = 'center';
    t.textContent = o.title || 'Name this device';
    const sub = document.createElement('div');
    sub.className = 'overlay-sub';
    sub.style.textAlign = 'center';
    sub.textContent = o.text || '';
    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 48;
    input.autocomplete = 'off';
    input.placeholder = o.placeholder || 'e.g. My phone';
    input.value = o.value || '';
    input.setAttribute('aria-label', 'Friendly device name');
    input.style.cssText = 'width:100%;box-sizing:border-box;margin:10px 0;padding:12px 14px;border-radius:12px;border:1px solid var(--border-strong);background:var(--surface-2,rgba(255,255,255,.08));color:var(--text);font:inherit';
    const save = document.createElement('button');
    save.type = 'button';
    save.className = 'acc-btn';
    save.style.cssText = 'width:100%;margin-top:6px';
    save.textContent = 'Save name';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'overlay-cancel';
    cancel.textContent = 'Cancel';
    function done(value){ ov.remove(); resolve(value); }
    save.addEventListener('click', () => {
      const value = input.value.trim();
      if (!value) { input.focus(); return; }
      done(value);
    });
    input.addEventListener('keydown', (event) => { if (event.key === 'Enter') save.click(); });
    cancel.addEventListener('click', () => done(null));
    ov.addEventListener('click', (event) => { if (event.target === ov) done(null); });
    card.appendChild(t);
    card.appendChild(sub);
    card.appendChild(input);
    card.appendChild(save);
    card.appendChild(cancel);
    ov.appendChild(card);
    document.body.appendChild(ov);
    input.focus();
    input.select();
  });
}

function devFlash(text, ok){
  const el = document.getElementById('devicesMsg');
  if (el) flashMsg(el, text, ok);
}

function devRenameButton(deviceIds, label, name, type){
  const rename = document.createElement('button');
  rename.type = 'button';
  rename.className = 'pv-configure';
  rename.textContent = 'Rename';
  rename.addEventListener('click', async () => {
    const phone = type === 'phone' || type === 'tablet';
    const nextLabel = await devInputPrompt({ title: phone ? 'Name this phone' : 'Name this device', text: 'Choose a name you will recognize in your trusted-device list.', value: label || name, placeholder: phone ? 'e.g. My iPhone' : 'e.g. Work laptop' });
    if (!nextLabel) return;
    try {
      await postJSON('/api/devices/trusted-group/name', { deviceIds, label: nextLabel });
      await loadDevices();
      devFlash('Device name updated.', true);
    } catch (err) { devFlash(err.message || 'Could not rename this device.', false); }
  });
  return rename;
}

function devBanButton(h){
  const banned = !!h.ban;
  const b = document.createElement('button');
  b.type = 'button';
  b.setAttribute('aria-label', banned ? 'Remove block' : 'Block this device');
  b.style.cssText = 'width:38px;height:38px;border-radius:50%;flex-shrink:0;display:flex;align-items:center;justify-content:center;cursor:pointer;color:var(--red);background:' + (banned ? 'rgba(255,59,92,.18)' : 'transparent') + ';border:1px solid ' + (banned ? 'var(--red)' : 'var(--border-strong)');
  b.appendChild(devSvg('ban', 19));
  b.addEventListener('click', async () => {
    if (banned) {
      const ok = await devConfirm({ icon: 'ban', title: 'Remove this block?', text: 'This device will be allowed to try signing in to your account again.', confirmLabel: 'Remove block' });
      if (!ok) return;
      try {
        const r = await fetch('/api/devices/bans/' + encodeURIComponent(h.ban.id), { method: 'DELETE', credentials: 'same-origin' });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || 'Could not remove the block.');
        await loadDevices();
        devFlash('Block removed.', true);
      } catch (err) { devFlash(err.message, false); }
      return;
    }
    const ok = await devConfirm({
      icon: 'ban', danger: true,
      title: 'Block this device?',
      text: [h.name, h.browser, h.ip].filter(Boolean).join(' · ') + '. It will be signed out and can not log in to your account for 72 hours. After that it must pass your Face ID every time it tries to sign in.',
      confirmLabel: 'Block device'
    });
    if (!ok) return;
    try {
      const r = await fetch('/api/devices/' + encodeURIComponent(h.sid) + '/ban', { method: 'POST', credentials: 'same-origin' });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        if (d.code === 'face-id-not-set') {
          const go = await devConfirm({ icon: 'ban', title: 'Set up Face ID first', text: 'Blocking a device only works when Face ID is set on your account, because it is used to let a blocked device back in.', confirmLabel: 'Go to Face ID' });
          if (go) {
            const card = document.getElementById('faceScanCard');
            if (card) {
              card.classList.add('open');
              card.scrollIntoView({ behavior: 'smooth', block: 'center' });
              card.classList.add('flash-highlight');
              setTimeout(() => card.classList.remove('flash-highlight'), 1800);
            }
          }
          return;
        }
        throw new Error(d.error || 'Could not block that device.');
      }
      await loadDevices();
      devFlash('Device blocked for 72 hours.', true);
    } catch (err) { devFlash(err.message, false); }
  });
  return b;
}

function devInfo(d){
  return [d.browser, d.os, d.ip].filter(Boolean).join(' · ');
}

async function loadDevices(){
  const body = document.getElementById('devicesBody');
  try {
    const res = await fetch('/api/devices', { credentials: 'same-origin' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not load devices.');
    body.textContent = '';

    const currentSection = devSection('This device');
    body.appendChild(currentSection.section);
    if (data.current) {
      const c = data.current;
      currentSection.list.appendChild(devRow(c.name, '', c.trusted ? 'Remove trust' : 'Trust', async (btn) => {
        if (!c.trusted) {
          const ok = await devConfirm({ icon: 'shield', title: 'Trust this device?', text: 'Only trust a device that belongs to you. It will stay signed in until 5 days of inactivity, or until your account is signed in on another device.', confirmLabel: 'Yes, trust it' });
          if (!ok) return;
        }
        btn.disabled = true;
        try {
          const trusted = !c.trusted;
          await runEmailOtpAction({
            purpose: trusted ? 'trust_device_add' : 'trust_device_remove',
            requestCode: () => postJSON('/api/devices/trust/request', { trusted }),
          });
          flashMsg(document.getElementById('devicesMsg'), c.trusted ? 'This device is no longer trusted.' : 'This device is now trusted.', true);
          loadDevices();
        } catch (err) {
          btn.disabled = false;
          flashMsg(document.getElementById('devicesMsg'), err.message || 'Could not update this device.', false);
        }
      }, '(current)', Object.assign({}, c, { active: true }), c.trusted ? devRenameButton([c.deviceId], c.label, c.name, c.type) : null));
    } else {
      const none = document.createElement('div');
      none.className = 'dev-device-meta';
      none.textContent = 'Log out and sign in again to register this device.';
      currentSection.list.appendChild(none);
    }

    const currentDeviceId = data.current?.deviceId || '';
    const others = data.trusted.filter((t) => (t.deviceIds || [t.deviceId]).some((deviceId) => deviceId !== currentDeviceId));
    if (others.length) {
      const trustedSection = devSection('Trusted devices');
      trustedSection.list.classList.add('dev-scroll');
      body.appendChild(trustedSection.section);
      others.forEach((t) => {
        const deviceIds = t.deviceIds || [t.deviceId];
        const browsers = t.browsers || (t.browser ? [t.browser] : []);
        const browserSummary = browsers.length ? browsers.join(', ') : 'Browser profiles';
        const details = { name: t.name, os: t.os, browser: browserSummary, ip: t.ip, lastActiveAt: t.lastUsedAt, trusted: true, active: false, type: t.type || (/Android|iOS|iPadOS/.test(t.os || '') ? 'phone' : 'desktop'), model: t.model || '' };
        const rename = devRenameButton(deviceIds, t.label, t.name, t.type);
        trustedSection.list.appendChild(devRow(t.name, [browserSummary, t.os, deviceIds.length + (deviceIds.length === 1 ? ' browser profile' : ' browser profiles')].filter(Boolean).join(' · '), 'Remove trust', async (btn) => {
          const ok = await devConfirm({ icon: 'shield', danger: true, title: 'Remove trust from this phone?', text: 'This removes trusted status from the listed browser profiles (' + browserSummary + '). They will need to verify again before signing in.', confirmLabel: 'Remove trust' });
          if (!ok) return;
          btn.disabled = true;
          try {
            await runEmailOtpAction({
              purpose: 'remove_trusted_devices',
              extras: { deviceIds: deviceIds.join(',') },
              requestCode: () => postJSON('/api/devices/trusted-group/remove/request', { deviceIds }),
            });
            await loadDevices();
          } catch (err) {
            btn.disabled = false;
            flashMsg(document.getElementById('devicesMsg'), err.message, false);
          }
        }, '', details, rename));
      });
    }

    if (data.history.length) {
      const historySection = devSection('Recent logins');
      historySection.list.classList.add('dev-scroll');
      body.appendChild(historySection.section);
      data.history.forEach((h) => {
        historySection.list.appendChild(devRow(h.name, devInfo(h), null, null, h.current ? '(current)' : '', h, h.current ? null : devBanButton(h)));
      });
    }

    const note = document.createElement('details');
    note.className = 'tfa-toggle-sub';
    note.style.marginTop = '6px';
    const noteSum = document.createElement('summary');
    noteSum.textContent = 'Learn more';
    noteSum.style.cssText = 'cursor:pointer;color:var(--accent);font-weight:600;list-style:none';
    const noteText = document.createElement('div');
    noteText.style.marginTop = '6px';
    noteText.textContent = 'Only one device can be signed in at a time. A trusted device stays signed in while you use it and signs out after 5 days of inactivity, or when your account is signed in on another device. Phone browsers with the same reported model and OS are grouped in this list, but each browser profile is still verified separately. Identical phone models can appear in one group; use Rename to set a friendly label.';
    note.appendChild(noteSum);
    note.appendChild(noteText);
    body.appendChild(note);

    const msg = document.createElement('div');
    msg.className = 'acc-msg';
    msg.id = 'devicesMsg';
    body.appendChild(msg);
  } catch (err) {
    body.textContent = '';
    const e = document.createElement('div');
    e.className = 'tfa-toggle-sub';
    e.textContent = err.message || 'Could not load devices.';
    body.appendChild(e);
  }
}

document.getElementById('devicesHeader').addEventListener('click', () => {
  const card = document.getElementById('devicesCard');
  card.classList.toggle('open');
  if (card.classList.contains('open')) loadDevices();
});

document.getElementById('privacyHeader').addEventListener('click', () => {
  document.getElementById('privacyCard').classList.toggle('open');
});

function visibilityLabel(v){
  return v === 'only_me' ? 'Only Me' : v === 'friends' ? 'Friends' : 'Everyone';
}

function renderPrivacyState(){
  document.getElementById('activeStatusSwitch').classList.toggle('on', profile.showActiveStatus !== false);
  document.getElementById('activeStatusSub').textContent = profile.showActiveStatus !== false ? 'On' : 'Off';

  document.getElementById('lastSeenSwitch').classList.toggle('on', profile.showLastSeen !== false);
  document.getElementById('lastSeenSub').textContent = profile.showLastSeen !== false ? 'On' : 'Off';

  document.getElementById('lockProfileSwitch').classList.toggle('on', !!profile.lockProfile);
  document.getElementById('lockProfileSub').textContent = profile.lockProfile ? 'On' : 'Off';

  document.getElementById('showPhotoSwitch').classList.toggle('on', profile.showProfilePhoto !== false);
  document.getElementById('showPhotoSub').textContent = profile.showProfilePhoto !== false ? 'On' : 'Off';

  document.getElementById('readReceiptsSwitch').classList.toggle('on', profile.readReceipts !== false);
  document.getElementById('readReceiptsSub').textContent = profile.readReceipts !== false ? 'On' : 'Off';

  document.getElementById('followersVisSub').textContent = visibilityLabel(profile.followersVisibility);
  document.getElementById('followingVisSub').textContent = visibilityLabel(profile.followingVisibility);
  applyMessagingFromServer(profile.messaging);
}

async function togglePrivacySwitch(switchId, subId, field){
  const sw = document.getElementById(switchId);
  const sub = document.getElementById(subId);
  const next = !sw.classList.contains('on');
  const body = {};
  body[field] = next;
  sw.classList.add('busy');
  try {
    await postJSON('/api/privacy/update', body);
    profile[field] = next;
    sw.classList.toggle('on', next);
    sub.textContent = next ? 'On' : 'Off';
    flashMsg(document.getElementById('privacyMsg'), 'Saved.', true);
  } catch (err) {
    flashMsg(document.getElementById('privacyMsg'), err.message || 'Could not update setting.', false);
  }
  sw.classList.remove('busy');
}

document.getElementById('activeStatusSwitch').addEventListener('click', () => {
  togglePrivacySwitch('activeStatusSwitch', 'activeStatusSub', 'showActiveStatus');
});
document.getElementById('lastSeenSwitch').addEventListener('click', () => {
  togglePrivacySwitch('lastSeenSwitch', 'lastSeenSub', 'showLastSeen');
});
document.getElementById('lockProfileSwitch').addEventListener('click', () => {
  togglePrivacySwitch('lockProfileSwitch', 'lockProfileSub', 'lockProfile');
});
document.getElementById('showPhotoSwitch').addEventListener('click', () => {
  togglePrivacySwitch('showPhotoSwitch', 'showPhotoSub', 'showProfilePhoto');
});
document.getElementById('readReceiptsSwitch').addEventListener('click', () => {
  togglePrivacySwitch('readReceiptsSwitch', 'readReceiptsSub', 'readReceipts');
});

function setupVisibilityMenu(configureBtnId, menuId, subId, field){
  const menu = document.getElementById(menuId);
  document.getElementById(configureBtnId).addEventListener('click', (e) => {
    e.stopPropagation();
    document.querySelectorAll('.pv-menu').forEach(m => { if (m !== menu) m.style.display = 'none'; });
    menu.style.display = menu.style.display === 'block' ? 'none' : 'block';
  });
  menu.querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', async () => {
      const value = btn.dataset.value;
      const originalText = btn.textContent;
      const allBtns = menu.querySelectorAll('button');
      allBtns.forEach(b => b.disabled = true);
      btn.innerHTML = '<span class="btn-spinner" style="margin-right:4px"></span>Saving…';
      try {
        const body = {};
        body[field] = value;
        await postJSON('/api/privacy/update', body);
        profile[field] = value;
        document.getElementById(subId).textContent = visibilityLabel(value);
        menu.style.display = 'none';
        flashMsg(document.getElementById('privacyMsg'), 'Saved.', true);
      } catch (err) {
        flashMsg(document.getElementById('privacyMsg'), err.message || 'Could not update setting.', false);
      }
      btn.textContent = originalText;
      allBtns.forEach(b => b.disabled = false);
    });
  });
}
setupVisibilityMenu('followersConfigureBtn', 'followersMenu', 'followersVisSub', 'followersVisibility');
setupVisibilityMenu('followingConfigureBtn', 'followingMenu', 'followingVisSub', 'followingVisibility');
document.addEventListener('click', (e) => {
  if (!e.target.closest('.pv-row')) {
    document.querySelectorAll('.pv-menu').forEach(m => { m.style.display = 'none'; });
  }
});


var MSG_CHARGE_MAX = 1000;
var MSG_CHARGE_PRESETS = [1, 5, 10, 25, 50, 100, 250, 500, 1000];
var msgState = { who: 'everyone', enabled: false, amount: 10 };
function memberPremium(){ return !!(profile && (profile.verified || profile.isAdmin)); }
function whoMsgLabel(v){ return v === 'no_one' ? 'No One' : v === 'premium_only' ? 'Premium Users Only' : 'Everyone'; }
function applyMessagingFromServer(m){
  profile.messaging = m || {};
  msgState.who = profile.messaging.whoCanMessage || 'everyone';
  msgState.enabled = !!profile.messaging.chargeEnabled;
  msgState.amount = profile.messaging.chargeAmount >= 1 ? profile.messaging.chargeAmount : 10;
  paintMessagingUI();
}
function paintMessagingUI(){
  const premium = memberPremium();
  const menu = document.getElementById('whoMsgMenu');
  const row = document.getElementById('chargeRow');
  if (!menu || !row) return;
  menu.classList.toggle('is-premium', premium);
  row.classList.toggle('is-premium', premium);
  document.getElementById('whoMsgSub').textContent = whoMsgLabel(msgState.who);
  menu.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.value === msgState.who));
  const canCharge = premium && msgState.who === 'everyone';
  row.classList.toggle('dim', !canCharge);
  document.getElementById('chargeSwitch').classList.toggle('on', canCharge && msgState.enabled);
  document.getElementById('chargeSub').textContent = !premium ? 'Premium only' : msgState.who !== 'everyone' ? 'Off. Set Who Can Message Me? to Everyone first' : msgState.enabled ? msgState.amount + (msgState.amount === 1 ? ' coin' : ' coins') + ' per message' : 'Off';
  document.getElementById('chargePanel').style.display = canCharge && msgState.enabled ? 'block' : 'none';
  setChargeControls(msgState.amount);
}
function setChargeControls(n){
  const sel = document.getElementById('chargeSelect');
  if (!sel.options.length){
    MSG_CHARGE_PRESETS.forEach(v => { const o = document.createElement('option'); o.value = String(v); o.textContent = v + (v === 1 ? ' coin' : ' coins'); sel.appendChild(o); });
    const c = document.createElement('option'); c.value = 'custom'; c.textContent = 'Custom'; sel.appendChild(c);
  }
  sel.value = MSG_CHARGE_PRESETS.indexOf(n) >= 0 ? String(n) : 'custom';
  document.getElementById('chargeInput').value = String(n);
  document.getElementById('chargeSlider').value = String(n);
}
async function saveMessaging(body, okMsg){
  const msgEl = document.getElementById('privacyMsg');
  try {
    const res = await postJSON('/api/chats/settings', body);
    applyMessagingFromServer(res.messaging);
    flashMsg(msgEl, okMsg || 'Saved.', true);
    return true;
  } catch (err) {
    flashMsg(msgEl, err.message || 'Could not update setting.', false);
    paintMessagingUI();
    return false;
  }
}
function parseChargeAmount(raw){
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= MSG_CHARGE_MAX ? n : null;
}
document.getElementById('whoMsgConfigureBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  const menu = document.getElementById('whoMsgMenu');
  document.querySelectorAll('.pv-menu').forEach(m => { if (m !== menu) m.style.display = 'none'; });
  menu.style.display = menu.style.display === 'block' ? 'none' : 'block';
});
document.getElementById('whoMsgMenu').querySelectorAll('button').forEach(btn => {
  btn.addEventListener('click', async () => {
    const value = btn.dataset.value;
    if (btn.dataset.premium && !memberPremium()){
      flashMsg(document.getElementById('privacyMsg'), 'This option is a Premium feature. Get verified to unlock it.', false);
      return;
    }
    if (value === msgState.who){ document.getElementById('whoMsgMenu').style.display = 'none'; return; }
    await saveMessaging({ whoCanMessage: value });
    document.getElementById('whoMsgMenu').style.display = 'none';
  });
});
document.getElementById('chargeSwitch').addEventListener('click', async () => {
  const msgEl = document.getElementById('privacyMsg');
  if (!memberPremium()) return flashMsg(msgEl, 'Charge Per Message is a Premium feature. Get verified to unlock it.', false);
  if (msgState.who !== 'everyone') return flashMsg(msgEl, 'Set Who Can Message Me? to Everyone to use Charge Per Message.', false);
  const sw = document.getElementById('chargeSwitch');
  sw.classList.add('busy');
  await saveMessaging({ chargeEnabled: !msgState.enabled, chargeAmount: msgState.amount });
  sw.classList.remove('busy');
});
document.getElementById('chargeSlider').addEventListener('input', (e) => { setChargeControls(Number(e.target.value)); });
document.getElementById('chargeSlider').addEventListener('change', (e) => { const n = parseChargeAmount(e.target.value); if (n) saveMessaging({ chargeAmount: n }); });
document.getElementById('chargeSelect').addEventListener('change', (e) => {
  if (e.target.value === 'custom') { document.getElementById('chargeInput').focus(); return; }
  const n = parseChargeAmount(e.target.value);
  if (n){ setChargeControls(n); saveMessaging({ chargeAmount: n }); }
});
document.getElementById('chargeInput').addEventListener('input', (e) => {
  const n = parseChargeAmount(e.target.value);
  if (n){ document.getElementById('chargeSlider').value = String(n); document.getElementById('chargeSelect').value = MSG_CHARGE_PRESETS.indexOf(n) >= 0 ? String(n) : 'custom'; }
});
function commitChargeInput(){
  const inp = document.getElementById('chargeInput');
  const n = parseChargeAmount(inp.value);
  if (!n){
    flashMsg(document.getElementById('privacyMsg'), 'Enter a whole number of coins from 1 to 1,000.', false);
    setChargeControls(msgState.amount);
    return;
  }
  if (n !== msgState.amount) saveMessaging({ chargeAmount: n });
}
document.getElementById('chargeInput').addEventListener('change', commitChargeInput);
document.getElementById('chargeInput').addEventListener('keydown', (e) => { if (e.key === 'Enter'){ e.preventDefault(); commitChargeInput(); e.target.blur(); } });

function renderTfaState(){
  const setupPrompt = document.getElementById('tfaSetupPrompt');
  const toggleRow = document.getElementById('tfaToggleRow');
  const sw = document.getElementById('tfaSwitch');
  const sub = document.getElementById('tfaToggleSub');
  if (profile.twoFactorSetUp) {
    setupPrompt.style.display = 'none';
    toggleRow.style.display = 'flex';
    sw.classList.toggle('on', !!profile.twoFactorEnabled);
    sub.textContent = profile.twoFactorEnabled ? 'On' : 'Off';
  } else {
    setupPrompt.style.display = 'block';
    toggleRow.style.display = 'none';
  }
}

const tfaOverlay = document.getElementById('tfaOverlay');
const tfaStepScan = document.getElementById('tfaStepScan');
const tfaStepVerify = document.getElementById('tfaStepVerify');
const tfaStepDisable = document.getElementById('tfaStepDisable');

function closeTfaOverlay(){
  tfaOverlay.classList.remove('show');
  tfaStepScan.classList.remove('active');
  tfaStepVerify.classList.remove('active');
  tfaStepDisable.classList.remove('active');
  tfaStepScan.classList.add('active');
}
document.getElementById('tfaCancel1').addEventListener('click', closeTfaOverlay);
document.getElementById('tfaCancel3').addEventListener('click', closeTfaOverlay);
document.getElementById('tfaCancel2').addEventListener('click', closeTfaOverlay);

document.getElementById('tfaSetupBtn').addEventListener('click', async () => {
  const btn = document.getElementById('tfaSetupBtn');
  btn.disabled = true;
  const originalHTML = btn.innerHTML;
  btn.innerHTML = '<span class="btn-spinner"></span>Preparing…';
  try {
    const { qrDataUrl, secretBase32 } = await postJSON('/api/2fa/setup');
    document.getElementById('tfaQrImg').src = qrDataUrl;
    document.getElementById('tfaSecretText').value = secretBase32;
    tfaOverlay.classList.add('show');
  } catch (err) {
    flashMsg(document.getElementById('profileMsg'), err.message, false);
  }
  btn.disabled = false;
  btn.innerHTML = originalHTML;
});

document.getElementById('tfaCopyBtn').addEventListener('click', () => {
  const input = document.getElementById('tfaSecretText');
  navigator.clipboard.writeText(input.value).catch(() => {});
});

document.getElementById('tfaScanContinueBtn').addEventListener('click', () => {
  tfaStepScan.classList.remove('active');
  tfaStepVerify.classList.add('active');
});

const tfaDigits = Array.from(document.querySelectorAll('#tfaStepVerify .code-digit'));
tfaDigits.forEach((d, i) => {
  d.addEventListener('input', () => {
    d.value = d.value.replace(/[^0-9]/g, '');
    if (d.value && i < tfaDigits.length - 1) tfaDigits[i + 1].focus();
  });
  d.addEventListener('keydown', (e) => {
    if (e.key === 'Backspace' && !d.value && i > 0) tfaDigits[i - 1].focus();
  });
  d.addEventListener('paste', (e) => {
    e.preventDefault();
    const text = (e.clipboardData.getData('text') || '').replace(/[^0-9]/g, '').slice(0, 6);
    text.split('').forEach((ch, idx) => { if (tfaDigits[idx]) tfaDigits[idx].value = ch; });
    if (tfaDigits[text.length - 1]) tfaDigits[text.length - 1].focus();
  });
});

document.getElementById('tfaVerifyBtn').addEventListener('click', async () => {
  const btn = document.getElementById('tfaVerifyBtn');
  const msg = document.getElementById('tfaVerifyMsg');
  const code = tfaDigits.map(d => d.value).join('');
  if (code.length !== 6) { flashMsg(msg, 'Enter all 6 digits.', false); return; }
  btn.disabled = true;
  btn.innerHTML = '<span class="btn-spinner"></span>Verifying…';
  try {
    await postJSON('/api/2fa/verify-setup', { code });
    profile.twoFactorSetUp = true;
    profile.twoFactorEnabled = true;
    renderTfaState();
    closeTfaOverlay();
    flashMsg(document.getElementById('profileMsg'), 'Two-factor authentication enabled.', true);
  } catch (err) {
    flashMsg(msg, err.message, false);
  }
  btn.disabled = false;
  btn.textContent = 'Verify & Enable';
});

document.getElementById('tfaSwitch').addEventListener('click', async () => {
  const sw = document.getElementById('tfaSwitch');
  const sub = document.getElementById('tfaToggleSub');
  const next = !profile.twoFactorEnabled;

  if (!next) {
    tfaStepScan.classList.remove('active');
    tfaStepVerify.classList.remove('active');
    tfaStepDisable.classList.add('active');
    tfaOverlay.classList.add('show');
    tfaDisableDigits.forEach(d => d.value = '');
    document.getElementById('tfaDisableMsg').textContent = '';
    tfaDisableDigits[0].focus();
    return;
  }

  sw.classList.add('busy');
  try {
    await postJSON('/api/2fa/toggle', { enabled: next });
    profile.twoFactorEnabled = next;
    sw.classList.toggle('on', next);
    sub.textContent = next ? 'On' : 'Off';
  } catch (err) {
    flashMsg(document.getElementById('profileMsg'), err.message, false);
  }
  sw.classList.remove('busy');
});

const tfaDisableDigits = Array.from(document.querySelectorAll('.tfa-disable-digit'));
tfaDisableDigits.forEach((d, i) => {
  d.addEventListener('input', () => {
    d.value = d.value.replace(/[^0-9]/g, '');
    if (d.value && i < tfaDisableDigits.length - 1) tfaDisableDigits[i + 1].focus();
  });
  d.addEventListener('keydown', (e) => {
    if (e.key === 'Backspace' && !d.value && i > 0) tfaDisableDigits[i - 1].focus();
  });
  d.addEventListener('paste', (e) => {
    e.preventDefault();
    const text = (e.clipboardData.getData('text') || '').replace(/[^0-9]/g, '').slice(0, 6);
    text.split('').forEach((ch, idx) => { if (tfaDisableDigits[idx]) tfaDisableDigits[idx].value = ch; });
    if (tfaDisableDigits[text.length - 1]) tfaDisableDigits[text.length - 1].focus();
  });
});

document.getElementById('tfaDisableBtn').addEventListener('click', async () => {
  const btn = document.getElementById('tfaDisableBtn');
  const msg = document.getElementById('tfaDisableMsg');
  const code = tfaDisableDigits.map(d => d.value).join('');
  if (code.length !== 6) { flashMsg(msg, 'Enter all 6 digits.', false); return; }
  btn.disabled = true;
  btn.innerHTML = '<span class="btn-spinner"></span>Disabling…';
  try {
    await postJSON('/api/2fa/toggle', { enabled: false, code });
    profile.twoFactorEnabled = false;
    document.getElementById('tfaSwitch').classList.toggle('on', false);
    document.getElementById('tfaToggleSub').textContent = 'Off';
    closeTfaOverlay();
    flashMsg(document.getElementById('profileMsg'), 'Two-factor authentication disabled.', true);
  } catch (err) {
    flashMsg(msg, err.message, false);
  }
  btn.disabled = false;
  btn.textContent = 'Confirm & Disable';
});

function updateVerificationUI(){
  const heroBtn = document.getElementById('getVerifiedLink');
  const fab = document.getElementById('certFab');
  const rollover = hasNormalPremium();
  heroBtn.style.display = profile && profile.isAdmin ? 'none' : 'flex';
  document.getElementById('getVerifiedLabel').textContent = rollover ? 'ROLL OVER' : 'Get Verified';
  document.getElementById('verifyOverlayTitle').textContent = rollover ? 'Roll Over Premium' : 'Get Account Premium';
  const priceEl = document.getElementById('verifyPriceLabel');
  const price = Number(rollover ? priceEl.dataset.rolloverPrice : priceEl.dataset.newPrice);
  priceEl.textContent = '₦' + price.toLocaleString('en-US');
  document.getElementById('verifyPricePeriod').textContent = '/ 30 days';
  document.getElementById('verifyPayBtn').textContent = rollover ? 'ROLL OVER' : 'Pay & Verify';
  document.getElementById('verifyRolloverHint').textContent = rollover
    ? 'Your current Premium days stay intact; this rollover adds 30 more days to your expiry date.'
    : 'New Premium lasts 30 days. Current Premium members can roll over for ₦' + Number(priceEl.dataset.rolloverPrice).toLocaleString('en-US') + ' and keep their remaining days.';
  fab.classList.toggle('dead', !profile.verified);
  try { if (window.EsTheme) EsTheme.sync(profile); } catch (e) {}
  try { if (themesOverlay.classList.contains('show')) paintThemes(); } catch (e) {}
}
document.getElementById('getVerifiedLink').addEventListener('click', openVerifyOverlay);

/* ---- themes: verified members only, and only on their own device ---- */
const themesOverlay = document.getElementById('themesOverlay');
const themeLockedOverlay = document.getElementById('themeLockedOverlay');
const LOCK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg>';
function memberCanTheme(){ return !!(profile && (profile.verified || profile.isAdmin)); }
function paintThemes(){
  const grid = document.getElementById('themeGrid');
  if (!grid || !window.EsTheme) return;
  const current = EsTheme.get();
  const can = memberCanTheme();
  grid.innerHTML = '';
  EsTheme.themes.forEach((t) => {
    const locked = !can && t.id !== 'default';
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'theme-tile' + (current === t.id ? ' on' : '') + (locked ? ' locked' : '');
    tile.setAttribute('data-theme-id', t.id);
    tile.setAttribute('aria-label', t.name + (locked ? ' (locked)' : ''));
    const base = t.bg ? t.bg[0] : '#0A0A0F';
    const prev = document.createElement('div');
    prev.className = 'theme-prev';
    prev.style.background = 'radial-gradient(circle at 22% 28%,' + t.a + 'cc,transparent 62%),radial-gradient(circle at 82% 84%,' + t.b + 'aa,transparent 62%),' + base;
    const d1 = document.createElement('i'); d1.style.background = t.a;
    const d2 = document.createElement('i'); d2.style.background = t.b;
    prev.appendChild(d1); prev.appendChild(d2);
    tile.appendChild(prev);
    const name = document.createElement('span');
    name.textContent = t.name;
    tile.appendChild(name);
    if (locked) {
      const lock = document.createElement('span');
      lock.className = 'theme-lock';
      lock.innerHTML = LOCK_SVG;
      tile.appendChild(lock);
    }
    tile.addEventListener('click', () => {
      if (locked) { themeLockedOverlay.classList.add('show'); return; }
      EsTheme.set(t.id);
      paintThemes();
      showToast(t.id === 'default' ? 'Default theme restored' : t.name + ' theme applied');
    });
    grid.appendChild(tile);
  });
  document.getElementById('themeNote').textContent = can ? 'Your theme is saved to your account.' : 'Verified members can unlock all themes.';
}
document.getElementById('themesFab').addEventListener('click', () => { paintThemes(); themesOverlay.classList.add('show'); });
document.getElementById('themesCloseBtn').addEventListener('click', () => themesOverlay.classList.remove('show'));
themesOverlay.addEventListener('click', (e) => { if (e.target === themesOverlay) themesOverlay.classList.remove('show'); });
document.getElementById('themeLockedCancelBtn').addEventListener('click', () => themeLockedOverlay.classList.remove('show'));
themeLockedOverlay.addEventListener('click', (e) => { if (e.target === themeLockedOverlay) themeLockedOverlay.classList.remove('show'); });
document.getElementById('themeLockedGoBtn').addEventListener('click', () => {
  themeLockedOverlay.classList.remove('show');
  themesOverlay.classList.remove('show');
  openVerifyOverlay();
});
document.getElementById('certFab').addEventListener('click', () => {
  if (profile.verified) openCertOverlay();
  else showToast('No verified certificate found');
});

let supportChatTargetUid = null;
let supportChatIsAdminView = false;
let supportChatPollTimer = null;
let scEditingMessageId = null;
let scReplyingTo = null;
let pendingAttachment = null;
let scMediaRecorder = null;
let scRecordChunks = [];
let scRecordStartedAt = 0;
let scRecordTimerHandle = null;
let scRecordStream = null;

const SC_ATTACHMENT_MAX_BYTES = 900 * 1024;
const SC_FILE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><path d="M14 2v6h6"/></svg>';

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

function readFileAsDataUrl(file){
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = () => reject(new Error('Could not read that file.'));
    reader.readAsDataURL(file);
  });
}

function blobToDataUrl(blob){
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = () => reject(new Error('Could not read that recording.'));
    reader.readAsDataURL(blob);
  });
}

function updateSendBtnEnabled(){
  const input = document.getElementById('supportChatInput');
  const sendBtn = document.getElementById('supportChatSendBtn');
  sendBtn.disabled = !input.value.trim() && !pendingAttachment;
}

function fixAudioDuration(audio){
  if (!audio) return;
  function onLoadedMeta(){
    if (audio.duration === Infinity || isNaN(audio.duration)) {
      audio.currentTime = 1e101;
      audio.addEventListener('timeupdate', function onTime(){
        audio.currentTime = 0;
        audio.removeEventListener('timeupdate', onTime);
      }, { once: true });
    }
  }
  audio.addEventListener('loadedmetadata', onLoadedMeta, { once: true });
}

function fixAllAudioIn(container){
  container.querySelectorAll('audio').forEach(fixAudioDuration);
}

function renderAttachmentPreview(){
  const wrap = document.getElementById('scAttachPreview');
  const inner = document.getElementById('scAttachPreviewInner');
  if (!pendingAttachment) { wrap.style.display = 'none'; inner.innerHTML = ''; return; }
  wrap.style.display = 'flex';
  if (pendingAttachment.type === 'image') {
    inner.innerHTML = '<img src="' + pendingAttachment.dataUrl + '"><span class="sc-attach-preview-name">Photo</span>';
  } else if (pendingAttachment.type === 'voice') {
    inner.innerHTML = '<audio controls src="' + pendingAttachment.dataUrl + '"></audio>';
    fixAudioDuration(inner.querySelector('audio'));
  } else {
    inner.innerHTML = SC_FILE_ICON + '<span class="sc-attach-preview-name">' + esc(pendingAttachment.name || 'file') + '</span>';
  }
}

function clearPendingAttachment(){
  pendingAttachment = null;
  renderAttachmentPreview();
  updateSendBtnEnabled();
}

async function refreshSupportUnread(){
  try {
    const { count } = await getJSON('/api/support/unread');
    const badge = document.getElementById('supportFabBadge');
    badge.textContent = count > 99 ? '99+' : (count || '');
    badge.classList.toggle('show', count > 0);
    const tb = document.getElementById('accFabToggleBadge');
    if (tb) { tb.textContent = badge.textContent; tb.classList.toggle('show', count > 0); }
  } catch (err) {}
}

function renderSupportThreadRow(t){
  const row = document.createElement('div');
  row.className = 'sc-thread-row';
  const name = (t.firstName || t.lastName) ? ((t.firstName || '') + ' ' + (t.lastName || '')).trim() : ('@' + (t.username || 'user'));
  const initials = ((t.firstName || '')[0] || (t.username || '?')[0] || '?').toUpperCase();
  const avatar = document.createElement('div');
  avatar.className = 'sc-thread-avatar';
  avatar.dataset.esUid = (t && t.uid) || '';
  if (t.photoURL) { avatar.style.backgroundImage = 'url(' + t.photoURL + ')'; }
  else { avatar.textContent = initials; }
  const info = document.createElement('div');
  info.className = 'sc-thread-info';
  function attachPreviewIcon(type){
    if (!type || !['image', 'file', 'voice'].includes(type)) return '';
    return '<span class="sc-pv-ico sc-pv-' + type + '" aria-hidden="true"></span>';
  }
  info.innerHTML =
    '<div class="sc-thread-name">' + esc(name) + (t.verified ? esVbMark(VERIFIED_BADGE, t) : '') + '</div>' +
    '<div class="sc-thread-preview">' + attachPreviewIcon(t.lastMessageType) + esc(t.lastMessageText || '') + '</div>';
  const meta = document.createElement('div');
  meta.className = 'sc-thread-meta';
  meta.innerHTML =
    '<div class="sc-thread-time">' + (t.lastMessageAt ? timeAgo(t.lastMessageAt) : '') + '</div>' +
    (t.unread > 0 ? '<div class="sc-thread-unread">' + (t.unread > 99 ? '99+' : t.unread) + '</div>' : '');
  row.appendChild(avatar);
  row.appendChild(info);
  row.appendChild(meta);
  row.addEventListener('click', () => {
    document.getElementById('supportInboxOverlay').classList.remove('show');
    openSupportChat(t.uid, name, true, t.verified, t.lastActiveAt, t.photoURL);
  });
  return row;
}

function closeAllOtherOverlays(exceptId){
  document.querySelectorAll('.page-overlay.show').forEach(el => {
    if (el.id !== exceptId) el.classList.remove('show');
  });
}

async function openSupportInbox(){
  closeAllOtherOverlays('supportInboxOverlay');
  document.getElementById('supportInboxOverlay').classList.add('show');
  const list = document.getElementById('supportThreadList');
  const subtitle = document.getElementById('supportInboxSubtitle');
  list.innerHTML = '<div class="sk-stack"><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div></div>';
  try {
    const { threads } = await getJSON('/api/admin/support/threads');
    if (!threads.length) {
      list.innerHTML = '<div class="flist-empty">No messages yet.</div>';
      subtitle.textContent = 'Your conversations';
      return;
    }
    const unreadThreads = threads.filter(t => t.unread > 0).length;
    subtitle.textContent = unreadThreads > 0
      ? unreadThreads + ' unread conversation' + (unreadThreads === 1 ? '' : 's')
      : threads.length + ' conversation' + (threads.length === 1 ? '' : 's');
    list.innerHTML = '';
    threads.forEach(t => list.appendChild(renderSupportThreadRow(t)));
  } catch (err) {
    list.innerHTML = '<div class="flist-empty">Could not load chats.<br><small>' + esc(err && err.message ? err.message : 'Please try again.') + '</small></div>';
  }
}

const SC_DOWNLOAD_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 19h16"/></svg>';
const SC_CHECK_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';
let currentChatMessagesById = {};

function renderAttachmentHtml(m){
  if (!m.attachmentType || !m.attachmentDataUrl) return '';
  if (m.attachmentType === 'image') {
    return '<img class="sc-bubble-image" src="' + m.attachmentDataUrl + '" data-msg-id="' + m.id + '">';
  }
  if (m.attachmentType === 'voice') {
    return '<audio controls src="' + m.attachmentDataUrl + '"></audio>';
  }
  return '<button type="button" class="sc-doc-chip" data-msg-id="' + m.id + '" data-state="idle">' +
    '<span class="sc-doc-icon-wrap">' + SC_DOWNLOAD_ICON + '<span class="sc-doc-spinner"></span></span>' +
    '<span class="sc-doc-name">' + esc(m.attachmentName || 'Document') + '</span>' +
  '</button>';
}

function renderReplyQuoteHtml(replyTo){
  if (!replyTo) return '';
  const label = supportChatIsAdminView
    ? (replyTo.fromAdmin ? 'You' : 'Customer')
    : (replyTo.fromAdmin ? 'Customer Care' : 'You');
  return '<div class="sc-reply-quote" data-jump-to="' + esc(replyTo.id) + '">' +
    '<span class="sc-reply-quote-label">' + esc(label) + '</span>' +
    '<span class="sc-reply-quote-text">' + esc(replyTo.text || '') + '</span>' +
  '</div>';
}

function renderSupportBubble(m){
  const mine = supportChatIsAdminView ? m.fromAdmin : !m.fromAdmin;
  const showSeen = !supportChatIsAdminView && mine && m.seenByAdmin;
  const bubble = '<div class="sc-bubble ' + (mine ? 'sc-bubble-me' : 'sc-bubble-them') + '">' +
    renderReplyQuoteHtml(m.replyTo) +
    (m.text ? esc(m.text) : '') + renderAttachmentHtml(m) +
    '<span class="sc-bubble-time">' + (m.editedAt ? '<span class="sc-edited-tag">edited</span>' : '') + timeAgo(m.createdAt) +
    (showSeen ? '<span class="sc-seen-tag">' + SC_CHECK_ICON + 'Seen</span>' : '') +
    '</span>' +
  '</div>';
  return '<div class="sc-msg-row ' + (mine ? 'sc-row-me' : 'sc-row-them') + '" id="scmsg-' + esc(m.id) + '" data-msg-id="' + esc(m.id) + '" data-mine="' + (mine ? '1' : '0') + '" data-created-at="' + m.createdAt + '">' +
    '<div class="sc-reply-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 17l-5-5 5-5M4 12h11a5 5 0 015 5v1"/></svg></div>' +
    '<div class="sc-msg-row-inner">' + bubble + '</div>' +
  '</div>';
}

function triggerFileDownload(dataUrl, name){
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = name || 'file';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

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

function handleDocChipClick(chip){
  if (chip.dataset.state === 'downloading') return;
  const msg = currentChatMessagesById[chip.dataset.msgId];
  if (!msg) return;
  if (chip.dataset.state === 'done') {
    triggerFileDownload(msg.attachmentDataUrl, msg.attachmentName);
    return;
  }
  chip.dataset.state = 'downloading';
  const iconWrap = chip.querySelector('.sc-doc-icon-wrap');
  iconWrap.classList.add('downloading');
  setTimeout(() => {
    chip.dataset.state = 'done';
    iconWrap.classList.remove('downloading');
    iconWrap.innerHTML = SC_CHECK_ICON;
    triggerFileDownload(msg.attachmentDataUrl, msg.attachmentName);
  }, 700);
}

let scMsgMenuTargetId = null;

function openMsgMenuFor(msgId){
  const msg = currentChatMessagesById[msgId];
  if (!msg) return;
  const mine = supportChatIsAdminView ? msg.fromAdmin : !msg.fromAdmin;
  if (!mine) return;
  scMsgMenuTargetId = msgId;
  const age = Date.now() - msg.createdAt;
  document.getElementById('scMsgEditBtn').disabled = !msg.text || age > 15 * 60 * 1000;
  document.getElementById('scMsgDeleteBtn').disabled = age > 24 * 60 * 60 * 1000;
  document.getElementById('scMsgMenuOverlay').classList.add('show');
}

function wireMessageRowGestures(container){
  container.querySelectorAll('.sc-msg-row').forEach((row) => {
    const msgId = row.dataset.msgId;
    const inner = row.querySelector('.sc-msg-row-inner');
    const replyIcon = row.querySelector('.sc-reply-icon');
    let startX = 0, startY = 0, moved = false, dragging = false, pressTimer = null;

    function startPress(x, y){
      startX = x; startY = y; moved = false; dragging = false;
      pressTimer = setTimeout(() => { if (!moved) openMsgMenuFor(msgId); }, 450);
    }
    function movePress(x, y){
      const dx = x - startX;
      const dy = y - startY;
      if (!moved && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
        moved = true;
        clearTimeout(pressTimer);
      }
      if (moved && Math.abs(dx) > Math.abs(dy)) {
        dragging = true;
        const clamped = Math.max(-70, Math.min(70, dx));
        inner.style.transform = 'translateX(' + clamped + 'px)';
        replyIcon.classList.toggle('show', Math.abs(clamped) > 36);
      }
    }
    function endPress(x){
      clearTimeout(pressTimer);
      if (dragging) {
        const dx = x - startX;
        inner.style.transform = '';
        replyIcon.classList.remove('show');
        if (Math.abs(dx) > 55) {
          const msg = currentChatMessagesById[msgId];
          if (msg) enterReplyMode(msg);
        }
      }
      dragging = false;
    }

    row.addEventListener('touchstart', (e) => startPress(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
    row.addEventListener('touchmove', (e) => movePress(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
    row.addEventListener('touchend', (e) => endPress(e.changedTouches[0].clientX));
    row.addEventListener('touchcancel', () => { clearTimeout(pressTimer); inner.style.transform = ''; replyIcon.classList.remove('show'); dragging = false; });
  });

  container.querySelectorAll('.sc-reply-quote').forEach((q) => {
    q.addEventListener('click', () => {
      const target = document.getElementById('scmsg-' + q.dataset.jumpTo);
      if (!target) return;
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      target.classList.add('sc-jump-highlight');
      setTimeout(() => target.classList.remove('sc-jump-highlight'), 900);
    });
  });
}

async function loadClaimFaceModule(){
  try { return await import('/face-scan.js'); }
  catch (e) { return await import('/face-scan.js?r=' + Date.now()); }
}
let supportChatLastSig = '';
async function loadSupportChatMessages(isInitial){
  const body = document.getElementById('supportChatBody');
  const wasAtBottom = isInitial || (body.scrollHeight - body.scrollTop - body.clientHeight) < 40;
  try {
    const url = supportChatIsAdminView
      ? '/api/admin/support/threads/' + encodeURIComponent(supportChatTargetUid) + '/messages'
      : '/api/support/messages';
    const { messages } = await getJSON(url);
    const sig = messages.map((m) => m.id + ':' + (m.editedAt || 0) + ':' + (m.seenByAdmin ? 1 : 0)).join('|');
    if (!isInitial && sig === supportChatLastSig) { refreshSupportUnread(); return; }
    supportChatLastSig = sig;
    currentChatMessagesById = {};
    messages.forEach((m) => { currentChatMessagesById[m.id] = m; });
    body.innerHTML = messages.length
      ? messages.map(renderSupportBubble).join('')
      : '<div class="sc-chat-empty">No messages yet. Say hello!</div>';
    fixAllAudioIn(body);
    wireMessageRowGestures(body);
    if (wasAtBottom) body.scrollTop = body.scrollHeight;
    refreshSupportUnread();
  } catch (err) {
    if (!isInitial && supportChatLastSig) return;
    const why = err && err.message && err.message !== 'Could not load your chat.' ? '<div style="margin-top:6px;font-size:.72rem;opacity:.7">' + esc(err.message) + '</div>' : '';
    body.innerHTML = '<div class="sc-chat-empty">Could not load this chat.' + why + '<div style="margin-top:10px"><button type="button" class="pv-configure" id="scRetryLoad">Try again</button></div></div>';
    const retry = document.getElementById('scRetryLoad');
    if (retry) retry.addEventListener('click', () => { body.innerHTML = '<div class="sc-chat-empty">Loading...</div>'; loadSupportChatMessages(true); });
  }
}

function formatActiveLabel(lastActiveAt){
  if (!lastActiveAt) return 'Offline';
  const isActiveNow = Date.now() - lastActiveAt < 5 * 60 * 1000;
  return isActiveNow ? 'Active now' : ('Last active ' + timeAgo(lastActiveAt));
}

async function openSupportChat(uid, title, isAdminView, verified, lastActiveAt, photoURL){
  supportChatTargetUid = uid;
  supportChatIsAdminView = !!isAdminView;
  closeAllOtherOverlays('supportChatOverlay');
  const titleEl = document.getElementById('supportChatTitle');
  const subtitleEl = document.getElementById('supportChatSubtitle');
  const avatarEl = document.getElementById('supportChatAvatar');
  if (isAdminView) {
    titleEl.innerHTML = esc(title) + (verified ? esVbMark(VERIFIED_BADGE, { verified: true }) : '');
    subtitleEl.textContent = formatActiveLabel(lastActiveAt);
    if (photoURL) {
      avatarEl.style.backgroundImage = 'url(' + photoURL + ')';
      avatarEl.classList.add('has-photo');
    } else {
      avatarEl.style.backgroundImage = '';
      avatarEl.classList.remove('has-photo');
    }
  } else {
    titleEl.textContent = 'Customer Support';
    subtitleEl.textContent = "We're here to help";
    avatarEl.style.backgroundImage = '';
    avatarEl.classList.remove('has-photo');
  }
  document.getElementById('supportChatInput').value = '';
  document.getElementById('supportChatInput').style.height = 'auto';
  document.getElementById('supportChatSendBtn').disabled = true;
  clearComposerContext();
  clearPendingAttachment();
  document.getElementById('supportChatOverlay').classList.add('show');
  await loadSupportChatMessages(true);
  if (supportChatPollTimer) clearInterval(supportChatPollTimer);
  supportChatPollTimer = setInterval(() => {
    const overlay = document.getElementById('supportChatOverlay');
    if (!document.hidden && overlay.classList.contains('show') && !isFaceScanActive()) loadSupportChatMessages(false);
  }, 8000);
}

function closeSupportChat(){
  document.getElementById('supportChatOverlay').classList.remove('show');
  if (supportChatPollTimer) { clearInterval(supportChatPollTimer); supportChatPollTimer = null; }
  cancelVoiceRecording();
  clearPendingAttachment();
  if (supportChatIsAdminView) openSupportInbox();
  supportChatTargetUid = null;
  refreshSupportUnread();
}

function autoGrowChatInput(){
  const chatInput = document.getElementById('supportChatInput');
  chatInput.style.height = 'auto';
  chatInput.style.height = Math.min(chatInput.scrollHeight, 120) + 'px';
}

function clearComposerContext(){
  scEditingMessageId = null;
  scReplyingTo = null;
  document.getElementById('scComposerContext').style.display = 'none';
}

function enterReplyMode(msg){
  scEditingMessageId = null;
  scReplyingTo = { id: msg.id, text: msg.text || (msg.attachmentType ? '[attachment]' : ''), fromAdmin: !!msg.fromAdmin };
  const mineLabel = supportChatIsAdminView ? 'You' : 'Customer Care';
  const themLabel = supportChatIsAdminView ? 'Customer' : 'You';
  document.getElementById('scComposerContextLabel').textContent = 'Replying to ' + (msg.fromAdmin ? mineLabel : themLabel);
  document.getElementById('scComposerContextText').textContent = msg.text || (msg.attachmentType ? 'Attachment' : '');
  document.getElementById('scComposerContext').style.display = 'flex';
  document.getElementById('supportChatInput').focus();
}

function enterEditMode(msg){
  scReplyingTo = null;
  scEditingMessageId = msg.id;
  document.getElementById('scComposerContextLabel').textContent = 'Editing message';
  document.getElementById('scComposerContextText').textContent = msg.text || '';
  document.getElementById('scComposerContext').style.display = 'flex';
  const input = document.getElementById('supportChatInput');
  input.value = msg.text || '';
  autoGrowChatInput();
  updateSendBtnEnabled();
  input.focus();
}

async function sendSupportChatMessage(){
  const input = document.getElementById('supportChatInput');
  const sendBtn = document.getElementById('supportChatSendBtn');
  const text = input.value.trim();
  const attachment = pendingAttachment;

  if (scEditingMessageId) {
    if (!text) return;
    const editingId = scEditingMessageId;
    sendBtn.disabled = true;
    input.value = '';
    input.style.height = 'auto';
    clearComposerContext();
    try {
      const url = supportChatIsAdminView
        ? '/api/admin/support/threads/' + encodeURIComponent(supportChatTargetUid) + '/messages/' + encodeURIComponent(editingId) + '/edit'
        : '/api/support/messages/' + encodeURIComponent(editingId) + '/edit';
      await postJSON(url, { text });
      await loadSupportChatMessages(false);
    } catch (err) {
      showToast(err.message || 'Could not edit that message.');
    }
    updateSendBtnEnabled();
    return;
  }

  if ((!text && !attachment) || !supportChatTargetUid) return;
  const replyPayload = scReplyingTo ? { id: scReplyingTo.id } : undefined;
  sendBtn.disabled = true;
  input.value = '';
  input.style.height = 'auto';
  clearPendingAttachment();
  clearComposerContext();
  try {
    const url = supportChatIsAdminView
      ? '/api/admin/support/threads/' + encodeURIComponent(supportChatTargetUid) + '/messages'
      : '/api/support/messages';
    const body = { text };
    if (attachment) body.attachment = attachment;
    if (replyPayload) body.replyTo = replyPayload;
    await postJSON(url, body);
    await loadSupportChatMessages(false);
  } catch (err) {
    showToast(err.message || 'Could not send that message.');
    input.value = text;
    pendingAttachment = attachment;
    renderAttachmentPreview();
  }
  updateSendBtnEnabled();
}

function formatRecordTime(ms){
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return m + ':' + String(rem).padStart(2, '0');
}

function teardownRecordingUI(){
  document.getElementById('scMicBtn').classList.remove('recording');
  document.getElementById('scRecordBanner').style.display = 'none';
  if (scRecordTimerHandle) { clearInterval(scRecordTimerHandle); scRecordTimerHandle = null; }
}

function stopRecordStream(){
  if (scRecordStream) { scRecordStream.getTracks().forEach(t => t.stop()); scRecordStream = null; }
}

async function startVoiceRecording(){
  if (scMediaRecorder) return;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
    showToast('Voice recording is not supported on this browser.');
    return;
  }
  try {
    const { requestMedia } = await import('/permission-gate.js');
    scRecordStream = await requestMedia({ audio: true }, { kind: 'microphone', title: 'Voice notes need your microphone', reason: 'ES TEAMS uses your microphone only while you record a voice note. Nothing starts until you choose to continue.' });
  } catch (err) {
    showToast('Microphone access was denied.');
    return;
  }
  scRecordChunks = [];
  let mimeType = '';
  if (window.MediaRecorder && MediaRecorder.isTypeSupported) {
    if (MediaRecorder.isTypeSupported('audio/webm')) mimeType = 'audio/webm';
    else if (MediaRecorder.isTypeSupported('audio/mp4')) mimeType = 'audio/mp4';
  }
  scMediaRecorder = mimeType ? new MediaRecorder(scRecordStream, { mimeType }) : new MediaRecorder(scRecordStream);
  scMediaRecorder.addEventListener('dataavailable', (e) => { if (e.data && e.data.size) scRecordChunks.push(e.data); });
  scMediaRecorder.start();
  scRecordStartedAt = Date.now();
  document.getElementById('scMicBtn').classList.add('recording');
  document.getElementById('scRecordBanner').style.display = 'flex';
  document.getElementById('scRecordTimer').textContent = '0:00';
  scRecordTimerHandle = setInterval(() => {
    document.getElementById('scRecordTimer').textContent = formatRecordTime(Date.now() - scRecordStartedAt);
  }, 200);
}

function cancelVoiceRecording(){
  if (!scMediaRecorder) return;
  const recorder = scMediaRecorder;
  scMediaRecorder = null;
  scRecordChunks = [];
  teardownRecordingUI();
  try { if (recorder.state !== 'inactive') recorder.stop(); } catch (err) {}
  stopRecordStream();
}

async function finishVoiceRecording(){
  if (!scMediaRecorder) return;
  const recorder = scMediaRecorder;
  const heldMs = Date.now() - scRecordStartedAt;
  scMediaRecorder = null;
  teardownRecordingUI();
  if (heldMs < 700) {
    try { if (recorder.state !== 'inactive') recorder.stop(); } catch (err) {}
    stopRecordStream();
    scRecordChunks = [];
    showToast('Hold the mic button to record.');
    return;
  }
  const stopped = new Promise((resolve) => { recorder.addEventListener('stop', resolve, { once: true }); });
  try { if (recorder.state !== 'inactive') recorder.stop(); } catch (err) {}
  await stopped;
  stopRecordStream();
  const blob = new Blob(scRecordChunks, { type: recorder.mimeType || 'audio/webm' });
  scRecordChunks = [];
  if (!blob.size) return;
  if (blob.size > SC_ATTACHMENT_MAX_BYTES) {
    showToast('That recording is too long. Keep voice notes short.');
    return;
  }
  try {
    const dataUrl = await blobToDataUrl(blob);
    if (dataUrl.length > SC_ATTACHMENT_MAX_BYTES) {
      showToast('That recording is too long. Keep voice notes short.');
      return;
    }
    pendingAttachment = { dataUrl, type: 'voice', name: null };
    renderAttachmentPreview();
    updateSendBtnEnabled();
  } catch (err) {
    showToast(err.message || 'Could not process that recording.');
  }
}

function initSupportFab(){
  refreshSupportUnread();
  setInterval(() => { if (!document.hidden && !isFaceScanActive()) refreshSupportUnread(); }, 20000);
  document.getElementById('supportFab').addEventListener('click', () => {
    if (profile.isAdmin) openSupportInbox();
    else openSupportChat(profile.uid, 'Customer Care', false);
  });
  if (!profile.isAdmin && new URLSearchParams(window.location.search).get('openSupport') === '1') {
    openSupportChat(profile.uid, 'Customer Care', false);
  }
  document.getElementById('supportInboxCloseBtn').addEventListener('click', () => {
    document.getElementById('supportInboxOverlay').classList.remove('show');
  });
  document.getElementById('supportChatCloseBtn').addEventListener('click', closeSupportChat);
  document.getElementById('supportChatBody').addEventListener('click', (e) => {
    const chip = e.target.closest('.sc-doc-chip');
    if (chip) { handleDocChipClick(chip); return; }
    const img = e.target.closest('.sc-bubble-image');
    if (img) {
      const msg = currentChatMessagesById[img.dataset.msgId];
      openImageLightbox(img.src, msg && msg.attachmentName);
    }
  });
  document.getElementById('lightboxCloseBtn').addEventListener('click', () => {
    document.getElementById('imgLightboxOverlay').classList.remove('show');
  });
  document.getElementById('imgLightboxOverlay').addEventListener('click', (e) => {
    if (e.target.id === 'imgLightboxOverlay') document.getElementById('imgLightboxOverlay').classList.remove('show');
  });
  document.getElementById('lightboxDownloadBtn').addEventListener('click', function(){ playDownloadAnimation(this); });

  document.getElementById('scMsgEditBtn').addEventListener('click', () => {
    document.getElementById('scMsgMenuOverlay').classList.remove('show');
    const msg = currentChatMessagesById[scMsgMenuTargetId];
    if (msg) enterEditMode(msg);
  });
  document.getElementById('scMsgDeleteBtn').addEventListener('click', async () => {
    document.getElementById('scMsgMenuOverlay').classList.remove('show');
    const msgId = scMsgMenuTargetId;
    if (!msgId || !confirm('Delete this message? This cannot be undone.')) return;
    try {
      const url = supportChatIsAdminView
        ? '/api/admin/support/threads/' + encodeURIComponent(supportChatTargetUid) + '/messages/' + encodeURIComponent(msgId) + '/delete'
        : '/api/support/messages/' + encodeURIComponent(msgId) + '/delete';
      await postJSON(url, {});
      await loadSupportChatMessages(false);
    } catch (err) {
      showToast(err.message || 'Could not delete that message.');
    }
  });
  document.getElementById('scMsgMenuCancelBtn').addEventListener('click', () => {
    document.getElementById('scMsgMenuOverlay').classList.remove('show');
  });
  document.getElementById('scMsgMenuOverlay').addEventListener('click', (e) => {
    if (e.target.id === 'scMsgMenuOverlay') document.getElementById('scMsgMenuOverlay').classList.remove('show');
  });
  document.getElementById('scComposerContextCancel').addEventListener('click', () => {
    const wasEditing = !!scEditingMessageId;
    clearComposerContext();
    if (wasEditing) {
      const input = document.getElementById('supportChatInput');
      input.value = '';
      input.style.height = 'auto';
      updateSendBtnEnabled();
    }
  });

  const chatInput = document.getElementById('supportChatInput');
  const chatSendBtn = document.getElementById('supportChatSendBtn');
  chatInput.addEventListener('input', () => { updateSendBtnEnabled(); autoGrowChatInput(); });
  chatSendBtn.addEventListener('click', sendSupportChatMessage);

  const attachBtn = document.getElementById('scAttachBtn');
  const fileInput = document.getElementById('scFileInput');
  attachBtn.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      if (file.type && file.type.startsWith('image/')) {
        const dataUrl = await resizeImageFile(file, 1280);
        if (dataUrl.length > SC_ATTACHMENT_MAX_BYTES) { showToast('That image is too large.'); return; }
        pendingAttachment = { dataUrl, type: 'image', name: null };
      } else {
        if (file.size > SC_ATTACHMENT_MAX_BYTES) { showToast('That file is too large (about 650KB max).'); return; }
        const dataUrl = await readFileAsDataUrl(file);
        if (dataUrl.length > SC_ATTACHMENT_MAX_BYTES) { showToast('That file is too large.'); return; }
        pendingAttachment = { dataUrl, type: 'file', name: file.name };
      }
      renderAttachmentPreview();
      updateSendBtnEnabled();
    } catch (err) {
      showToast(err.message || 'Could not read that file.');
    }
  });
  document.getElementById('scAttachRemoveBtn').addEventListener('click', clearPendingAttachment);

  const micBtn = document.getElementById('scMicBtn');
  micBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); startVoiceRecording(); });
  micBtn.addEventListener('pointerup', () => finishVoiceRecording());
  micBtn.addEventListener('pointerleave', () => { if (scMediaRecorder) cancelVoiceRecording(); });
  micBtn.addEventListener('pointercancel', () => { if (scMediaRecorder) cancelVoiceRecording(); });
  document.getElementById('scRecordCancelBtn').addEventListener('click', cancelVoiceRecording);
}


function hasNormalPremium(){ return !!(profile && profile.verified && !profile.isAdmin && (profile.verifiedExpiresAt || !(profile.business && profile.business.active))); }
function setVerifyTab(tab){
  const biz = tab === 'business';
  document.getElementById('vTabs').classList.toggle('biz', biz);
  document.querySelectorAll('#vTabs .vtab').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
  document.getElementById('verifyNormalPanel').style.display = biz ? 'none' : '';
  document.getElementById('verifyBizPanel').style.display = biz ? '' : 'none';
  document.getElementById('verifyPayBtn').style.display = biz ? 'none' : '';
  document.getElementById('verifyBizBtn').style.display = biz ? '' : 'none';
  const canRenew = !!(profile && profile.business && profile.business.approved);
  document.getElementById('verifyBizBtn').textContent = canRenew ? 'Renew Business Premium' : 'Get Business Premium';
  document.getElementById('bizPriceLabel').textContent = canRenew ? '\u20A68,700' : '\u20A610,900';
}
document.querySelectorAll('#vTabs .vtab').forEach(b => b.addEventListener('click', () => setVerifyTab(b.dataset.t)));
document.getElementById('verifyBizBtn').addEventListener('click', () => {
  if (profile && profile.business && profile.business.approved) { closeVerifyOverlay(); startBusinessRenewal(); return; }
  window.location.href = '/business-verification';
});

let bizStatusCache = null;
function bizDate(ms){ return ms ? new Date(ms).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : '-'; }
function bizRow(k, v){ return '<div class="biz-row"><span>' + esc(k) + '</span><b>' + esc(v) + '</b></div>'; }
function renderBizStatus(st){
  const app = st.application, review = st.review, sub = st.subscription;
  let banner = '';
  let rows = '';
  const actions = [];
  if (review && review.status !== 'restored' && st.badge === 'suspended') {
    banner = '<div class="biz-banner">Your account information has changed. Your Business Verified badge is temporarily suspended while our team reviews your updated details. Your Business Premium benefits remain active.</div>';
  } else if (app && app.status === 'pending') {
    banner = '<div class="biz-banner">Our team is currently reviewing the details you provided.<small>This process may take up to 1\u20133 days.</small></div>';
  } else if (app && app.status === 'rejected') {
    banner = '<div class="biz-banner bad">Your application was not approved because it did not meet our verification requirements. A refund is processed within 2\u20133 working days.</div>';
    actions.push(['Apply again', () => { window.location.href = '/business-verification'; }]);
  } else if (app && app.status === 'approved') {
    banner = '<div class="biz-banner ok">Your account is Business Verified.' + (sub.active ? '' : '<small>Your subscription has expired. Renew to restore your benefits and badge.</small>') + '</div>';
  } else {
    banner = '<div class="biz-banner">You have not applied for Business Verification yet.</div>';
    actions.push(['Get Business Premium', () => { window.location.href = '/business-verification'; }]);
  }
  if (app) {
    rows += bizRow('Payment status', app.paymentStatus === 'verified' ? 'Paid (' + (app.paymentMethod || '') + ')' : (app.paymentStatus || '-'));
    rows += bizRow('Application status', app.status.charAt(0).toUpperCase() + app.status.slice(1));
    rows += bizRow('Submitted', bizDate(app.submittedAt));
    rows += bizRow('Review status', app.status === 'pending' ? 'In review' : 'Reviewed ' + bizDate(app.decidedAt));
    if (app.status === 'rejected') rows += bizRow('Refund', (app.refund && app.refund.status === 'none' ? 'Not required' : String(app.refund && app.refund.status || 'pending').replace(/^./, c => c.toUpperCase())));
  }
  if (review) rows += bizRow('Re-verification', review.status === 'kept_suspended' ? 'Still under review' : review.status === 'pending' ? 'Awaiting review' : 'Restored');
  if (sub.expiresAt) rows += bizRow(sub.active ? 'Subscription expires' : 'Subscription expired', bizDate(sub.expiresAt));
  if (sub.canRenew) actions.unshift([sub.active ? 'Renew (\u20A68,700)' : 'Renew Business Premium (\u20A68,700)', startBusinessRenewal]);
  if (st.certificateAvailable) actions.unshift(['Download certificate', () => { window.location.href = '/api/business/certificate'; }]);
  document.getElementById('bizStatusBody').innerHTML = banner + rows;
  const box = document.getElementById('bizStatusActions');
  box.innerHTML = '';
  actions.forEach(([label, fn]) => { const b = document.createElement('button'); b.className = 'acc-btn'; b.style.cssText = 'width:100%;margin-top:8px'; b.textContent = label; b.addEventListener('click', fn); box.appendChild(b); });
}
async function openBizStatus(){
  document.getElementById('bizStatusOverlay').classList.add('show');
  document.getElementById('bizStatusMsg').textContent = '';
  try {
    bizStatusCache = await getJSON('/api/business/status');
    renderBizStatus(bizStatusCache);
  } catch (err) {
    document.getElementById('bizStatusBody').innerHTML = '<div class="biz-banner bad">' + esc(err.message || 'Could not load your Business Verification.') + '</div>';
  }
}
document.getElementById('bizHourglass').addEventListener('click', openBizStatus);
document.getElementById('bizStatusClose').addEventListener('click', () => document.getElementById('bizStatusOverlay').classList.remove('show'));
document.getElementById('bizStatusOverlay').addEventListener('click', (e) => { if (e.target.id === 'bizStatusOverlay') e.target.classList.remove('show'); });

async function startBusinessRenewal(){
  const msg = document.getElementById('bizStatusMsg');
  if (!PAYSTACK_PUBLIC_KEY || typeof PaystackPop === 'undefined') { flashMsg(msg, 'Payments are temporarily unavailable. Please try again later.', false); return; }
  document.getElementById('bizStatusOverlay').classList.add('show');
  try {
    const data = await postJSON('/api/business/renew', { method: 'paystack' });
    esPay.open(data, {
      onSuccess: async function(reference){
        try { await postJSON('/api/business/pay/paystack/confirm', { reference }); flashMsg(msg, 'Business Premium renewed.', true); await openBizStatus(); }
        catch (err) { flashMsg(msg, err.message || 'Could not confirm the renewal.', false); }
      },
      onError: function(err){ flashMsg(msg, (err && err.message) || 'Could not open payment.', false); },
    });
  } catch (err) { flashMsg(msg, err.message || 'Could not start the renewal.', false); }
}

async function initBusinessIndicator(){
  const params = new URLSearchParams(window.location.search);
  const known = !!(profile && profile.business && (profile.business.approved || profile.business.active)) || localStorage.getItem('esbiz') === '1' || params.get('business') === '1';
  if (!known || (profile && profile.isAdmin)) return;
  try {
    const st = await getJSON('/api/business/status');
    bizStatusCache = st;
    if (st.application || st.subscription.expiresAt) {
      localStorage.setItem('esbiz', '1');
      document.getElementById('bizHourglass').style.display = 'flex';
    } else { localStorage.removeItem('esbiz'); }
    if (params.get('business') === '1') { if (st.application || st.subscription.expiresAt) openBizStatus(); }
  } catch (e) {}
}
function handleDeepLinks(){
  const params = new URLSearchParams(window.location.search);
  if (params.get('faceid') === '1') {
    const card = document.getElementById('faceScanCard');
    if (card) { card.classList.add('open'); card.scrollIntoView({ behavior: 'smooth', block: 'center' }); card.classList.add('face-highlight'); setTimeout(() => card.classList.remove('face-highlight'), 3500); }
  }
}

function params_tab(){ return new URLSearchParams(window.location.search).get('tab') === 'business' ? 'business' : 'normal'; }
function showVerifyStep(id){
  document.querySelectorAll('#verifyOverlay .overlay-step').forEach(el => el.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}
function openVerifyOverlay(){
  showVerifyStep('verifyStepIntro');
  setVerifyTab(params_tab());
  const btn = document.getElementById('verifyPayBtn');
  btn.disabled = false;
  btn.textContent = hasNormalPremium() ? 'ROLL OVER' : 'Pay & Verify';
  document.getElementById('verifyOverlay').classList.add('show');
}
function closeVerifyOverlay(){
  document.getElementById('verifyOverlay').classList.remove('show');
}
document.getElementById('verifyCancel1').addEventListener('click', closeVerifyOverlay);
document.getElementById('verifyCancel2').addEventListener('click', closeVerifyOverlay);
document.getElementById('verifyOverlay').addEventListener('click', (e) => {
  if (e.target.id === 'verifyOverlay') closeVerifyOverlay();
});
if (window.location.hash === '#verify' || new URLSearchParams(window.location.search).get('premium') === '1') openVerifyOverlay();
document.getElementById('verifyPayBtn').addEventListener('click', async () => {
  const btn = document.getElementById('verifyPayBtn');
  const msg = document.getElementById('verifyIntroMsg');
  if (!PAYSTACK_PUBLIC_KEY || typeof PaystackPop === 'undefined') {
    flashMsg(msg, 'Payments are temporarily unavailable. Please try again later.', false);
    return;
  }
  const payMethod = await esPay.choose({ ngn: esPay.parseNgn(document.getElementById('verifyPriceLabel').textContent) });
  if (!payMethod) return;
  btn.disabled = true;
  btn.innerHTML = '<span class="btn-spinner"></span>Starting…';
  let data;
  try {
    data = await postJSON('/api/verification/initialize', { method: payMethod });
  } catch (err) {
    btn.disabled = false;
    btn.textContent = profile && profile.verified && !profile.isAdmin ? 'ROLL OVER' : 'Pay & Verify';
    flashMsg(msg, err.message || 'Could not start payment.', false);
    return;
  }
  btn.disabled = false;
  btn.textContent = profile && profile.verified && !profile.isAdmin ? 'ROLL OVER' : 'Pay & Verify';
  esPay.open(data, {
    onSuccess: function(reference){
      showVerifyStep('verifyStepProcessing');
      confirmVerificationPayment(reference);
    },
    onError: function(err){ flashMsg(msg, (err && err.message) || 'Could not open payment.', false); },
  });
});

async function confirmVerificationPayment(reference){
  try {
    const result = await postJSON('/api/verification/confirm', { reference });
    profile.verified = true;
    profile.verifiedAt = profile.verifiedAt || Date.now();
    profile.verifiedExpiresAt = result.expiresAt;
    document.getElementById('verifySuccessTitle').textContent = result.rolledOver ? 'Premium Extended' : 'You are now Verified';
    document.getElementById('heroName').innerHTML = 'Hi, ' + esc(profile.firstName) + esVbMark(VERIFIED_BADGE, profile);
    updateVerificationUI();
    showVerifyStep('verifyStepSuccess');
  } catch (err) {
    showVerifyStep('verifyStepIntro');
    flashMsg(document.getElementById('verifyIntroMsg'), err.message || 'Could not confirm your payment. If you were charged, please contact support.', false);
  }
}

let rewardsSummary = null;

function syncPanelHeight(){
  const clip = document.getElementById('accViewsClip');
  const track = document.getElementById('accViewsTrack');
  const activePanel = track.classList.contains('show-rewards')
    ? document.getElementById('view-rewards')
    : document.getElementById('view-account');
  clip.style.height = activePanel.scrollHeight + 'px';
}
window.addEventListener('resize', syncPanelHeight);

const ACC_VIEW_STORAGE_KEY = 'accActiveView';
function showAccount(){
  document.getElementById('accViewsTrack').classList.remove('show-rewards');
  localStorage.setItem(ACC_VIEW_STORAGE_KEY, 'account');
  syncPanelHeight();
  window.scrollTo(0, 0);
}
function showRewards(){
  document.getElementById('accViewsTrack').classList.add('show-rewards');
  localStorage.setItem(ACC_VIEW_STORAGE_KEY, 'rewards');
  syncPanelHeight();
  window.scrollTo(0, 0);
}
if (window.location.hash === '#faceScanCard') {
  showAccount();
  const faceCard = document.getElementById('faceScanCard');
  if (faceCard) {
    faceCard.classList.add('open');
    setTimeout(() => {
      faceCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
      faceCard.classList.add('flash-highlight');
      setTimeout(() => faceCard.classList.remove('flash-highlight'), 1800);
    }, 380);
  }
} else if (localStorage.getItem(ACC_VIEW_STORAGE_KEY) === 'rewards' || window.location.hash === '#rewards') {
  showRewards();
  loadRewardsSummary();
}
window.addEventListener('pageshow', (event) => {
  if (event.persisted) syncPanelHeight();
});
document.getElementById('accSwipeHint').addEventListener('click', () => {
  if (document.getElementById('accViewsTrack').classList.contains('show-rewards')) {
    showAccount();
  } else {
    showRewards();
    loadRewardsSummary();
  }
});

(function(){
  const clip = document.querySelector('.acc-views-clip');
  const track = document.getElementById('accViewsTrack');
  let startX = 0, startY = 0, dragging = false, moved = false;
  function onStart(x, y){
    startX = x; startY = y; dragging = true; moved = false;
  }
  function onMove(x, y, evt){
    if (!dragging) return;
    const dx = x - startX, dy = y - startY;
    if (!moved && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) moved = true;
    if (moved && evt && evt.cancelable) evt.preventDefault();
  }
  function onEnd(x){
    if (!dragging) return;
    dragging = false;
    const dx = x - startX;
    if (moved && Math.abs(dx) > 50) {
      if (track.classList.contains('show-rewards')) {
        showAccount();
      } else {
        showRewards();
        loadRewardsSummary();
      }
    }
  }
  clip.addEventListener('touchstart', (e) => onStart(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
  clip.addEventListener('touchmove', (e) => onMove(e.touches[0].clientX, e.touches[0].clientY, e), { passive: false });
  clip.addEventListener('touchend', (e) => onEnd(e.changedTouches[0].clientX));
  clip.addEventListener('mousedown', (e) => onStart(e.clientX, e.clientY));
  clip.addEventListener('mousemove', (e) => onMove(e.clientX, e.clientY, e));
  window.addEventListener('mouseup', (e) => onEnd(e.clientX));
})();

function fmtNgn(n){ return '₦' + Number(n || 0).toLocaleString('en-NG'); }
function fmtDateShort(ms){ if (!ms) return ''; return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }); }

let balanceVisible = false;
function renderWalletBalance(){
  const nairaEl = document.getElementById('rwNairaBalance');
  const coinEl = document.getElementById('rwCoinBalanceSub');
  const coinBalance = rewardsSummary ? (rewardsSummary.coinBalance || 0) : 0;
  const nairaBalance = rewardsSummary ? (rewardsSummary.nairaBalance || 0) : 0;
  if (balanceVisible) {
    nairaEl.textContent = fmtNgn(nairaBalance);
    coinEl.textContent = coinBalance + ' coins';
  } else {
    nairaEl.textContent = '₦••••••';
    coinEl.textContent = '•••• coins';
  }
  const lockIcon = document.querySelector('#rwWithdrawBtn .rw-withdraw-lock');
  if (lockIcon) lockIcon.style.display = (rewardsSummary && rewardsSummary.verified) ? 'none' : 'inline';
}
document.getElementById('rwBalanceEyeBtn').addEventListener('click', () => {
  balanceVisible = !balanceVisible;
  document.getElementById('rwBalanceEyeBtn').classList.toggle('shown', balanceVisible);
  renderWalletBalance();
});

async function loadRewardsSummary(){
  try {
    rewardsSummary = await getJSON('/api/rewards/summary');
  } catch (err) {
    return;
  }

  renderWalletBalance();
  document.getElementById('rwReferralLinkInput').value = rewardsSummary.referralLink || '';
  const withdrawalMin = Number(rewardsSummary.minWithdrawalNgn) || 3500;
  const withdrawalMax = Number(rewardsSummary.maxWithdrawalNgn) || 100000;
  const withdrawInput = document.getElementById('rwWithdrawAmount');
  withdrawInput.min = String(withdrawalMin);
  withdrawInput.max = String(withdrawalMax);
  withdrawInput.placeholder = String(withdrawalMin);
  document.getElementById('rwWithdrawalRange').textContent = 'Withdrawals are ' + fmtNgn(withdrawalMin) + '-' + fmtNgn(withdrawalMax) + '. Save your bank details first.';

  const sendMin = rewardsSummary.minCoinTransfer || 5;
  const sendMax = rewardsSummary.maxCoinTransfer || 100;
  const sendAmountEl = document.getElementById('rwSendAmount');
  sendAmountEl.min = String(sendMin);
  sendAmountEl.max = String(sendMax);
  sendAmountEl.placeholder = String(sendMin);
  document.getElementById('rwSendLimits').innerHTML =
    '<span>Minimum <b>' + sendMin + ' coins</b>, maximum <b>' + sendMax + ' coins</b> per transfer.</span>' +
    '<span>You have <b>' + (rewardsSummary.coinBalance || 0) + ' coins</b>.</span>';
  updateSendButton();
  updateReceiveRate();

  const today = new Date().toISOString().slice(0, 10);
  const claimBtn = document.getElementById('rwDailyClaimBtn');
  if (rewardsSummary.lastDailyCoinClaimDay === today) {
    claimBtn.disabled = true;
    claimBtn.textContent = 'Claimed Today';
  } else {
    claimBtn.disabled = false;
    claimBtn.textContent = rewardsSummary.dailyClaimFree ? 'Claim' : ('Claim · ₦' + (rewardsSummary.dailyClaimFeeNgn || 100));
  }

  const refList = document.getElementById('rwReferralList');
  if (!rewardsSummary.referrals.length) {
    refList.innerHTML = '<div class="rw-empty">No referrals yet.</div>';
  } else {
    refList.innerHTML = rewardsSummary.referrals.map((r) =>
      '<div class="rw-ref-row"><div><div class="rw-ref-row-name">' + (r.referredUsername ? '@' + esc(r.referredUsername) : esc(r.referredName || 'New user')) + '</div>' +
      '<div class="rw-ref-row-meta">Joined ' + fmtDateShort(r.referredAt) + '</div></div>' +
      '<div class="rw-ref-row-commission">' + (r.totalCommissionNgn ? fmtNgn(r.totalCommissionNgn) + ' earned' : '') + '</div></div>'
    ).join('');
  }

  const storeGrid = document.getElementById('rwCoinStoreGrid');
  storeGrid.innerHTML = Object.keys(rewardsSummary.coinStoreItems).map((key) => {
    const item = rewardsSummary.coinStoreItems[key];
    return '<div class="rw-store-item"><div class="rw-store-item-label">' + esc(item.label) + '</div>' +
      '<div class="rw-store-item-cost">' + item.coinCost + ' coins</div>' +
      '<button type="button" class="acc-btn acc-btn-ghost" data-redeem-item="' + key + '">Redeem</button></div>';
  }).join('');
  storeGrid.querySelectorAll('[data-redeem-item]').forEach((btn) => {
    btn.addEventListener('click', () => redeemCoinItem(btn.getAttribute('data-redeem-item'), btn));
  });

  const buyGrid = document.getElementById('rwBuyCoinsGrid');
  const coinPackagePresentation = {
    pack25: { label: 'Starter Pack' },
    pack50: { label: 'Small Pack' },
    pack150: { badge: 'POPULAR' },
    pack350: { label: 'Value Pack' },
    pack500: { label: 'Premium Pack' },
    pack1000: { badge: 'BEST VALUE', badgeClass: ' best' },
    pack2000: { label: 'Mega Pack', badge: '15% OFF', badgeClass: ' best' },
    pack3000: { label: 'Max Pack', badge: '15% OFF', badgeClass: ' best' },
  };
  const coinIcon = '<span class="rw-buy-coin-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><path stroke-linecap="round" stroke-linejoin="round" d="M7.5 9.3c0-1 2-1.8 4.5-1.8s4.5.8 4.5 1.8-2 1.8-4.5 1.8-4.5-.8-4.5-1.8Zm0 0v5.4c0 1 2 1.8 4.5 1.8s4.5-.8 4.5-1.8V9.3m-9 2.7c0 1 2 1.8 4.5 1.8s4.5-.8 4.5-1.8"/></svg></span>';
  buyGrid.innerHTML = Object.keys(rewardsSummary.coinPackages).map((key) => {
    const pkg = rewardsSummary.coinPackages[key];
    const presentation = coinPackagePresentation[key] || {};
    const isPopular = presentation.badge === 'POPULAR';
    const badge = presentation.badge ? '<span class="rw-buy-item-badge' + (presentation.badgeClass || '') + '">' + presentation.badge + '</span>' : '';
    const label = presentation.label ? '<span class="rw-buy-item-label">' + presentation.label + '</span>' : '';
    return '<div class="rw-buy-item' + (isPopular ? ' rw-buy-item-popular' : '') + '"><div class="rw-buy-item-badge-row">' + badge + '</div>' +
      '<div class="rw-buy-item-head">' + coinIcon + '<div class="rw-buy-item-main"><div class="rw-buy-item-coins">' + Number(pkg.coins).toLocaleString() + ' coins</div>' + label + '</div></div>' +
      '<div class="rw-buy-item-cost"><strong>' + fmtNgn(pkg.priceNgn) + '</strong><span>≈ ' + esPay.fmtUsd(pkg.priceNgn) + '</span></div>' +
      '<button type="button" class="acc-btn acc-btn-ghost" data-buy-pkg="' + key + '">Buy</button></div>';
  }).join('');
  buyGrid.querySelectorAll('[data-buy-pkg]').forEach((btn) => {
    btn.addEventListener('click', () => buyCoinPackage(btn.getAttribute('data-buy-pkg'), btn));
  });

  renderBankCard();

  const wdList = document.getElementById('rwWithdrawalList');
  if (!rewardsSummary.withdrawals.length) {
    wdList.innerHTML = '<div class="rw-empty">No withdrawals yet.</div>';
  } else {
    wdList.innerHTML = rewardsSummary.withdrawals.map((w) => {
      const pill = '<span class="status-pill ' + w.status + '">' + (w.status === 'completed' ? 'Paid' : 'Pending') + '</span>';
      const certLink = (w.status === 'completed' && w.certificateSerial)
        ? '<button type="button" class="rw-wd-cert-link" data-cert-wd="' + w.id + '">View Certificate</button>'
        : '';
      return '<div class="rw-wd-row"><div><div class="rw-wd-row-amount">' + fmtNgn(w.amountNgn) + '</div>' +
        '<div class="rw-wd-row-meta">Requested ' + fmtDateShort(w.requestedAt) + ' &middot; you receive ' + fmtNgn(w.payoutAmountNgn) + ' after the 15% fee</div>' + certLink + '</div>' + pill + '</div>';
    }).join('');
    wdList.querySelectorAll('[data-cert-wd]').forEach((btn) => {
      btn.addEventListener('click', () => openWithdrawalCertificate(btn.getAttribute('data-cert-wd')));
    });
  }
  renderCryptoDepositHistory(rewardsSummary.deposits || []);
  syncPanelHeight();
}

function cryptoStatusLabel(status){
  return status === 'successful' ? 'SUCCESSFUL' : status === 'declined' ? 'DECLINED' : status === 'hold' ? 'HOLD' : 'PENDING';
}
function renderCryptoDepositHistory(deposits){
  const list = document.getElementById('rwDepositList');
  if (!list) return;
  if (!deposits.length) { list.innerHTML = '<div class="rw-empty">No deposits yet.</div>'; return; }
  list.innerHTML = deposits.map((d) => {
    const label = esc((d.asset || '') + ' · ' + (d.network || ''));
    const status = d.status || 'pending';
    return '<button type="button" class="rw-deposit-item" data-crypto-deposit="' + esc(d.id) + '">' +
      '<div class="rw-deposit-asset"><img src="' + esc(d.asset === 'BTC' ? 'https://cdn.simpleicons.org/bitcoin' : 'https://cdn.simpleicons.org/tether') + '" alt="">' + label + '</div>' +
      '<div class="rw-deposit-amount">' + Number(d.cryptoAmount || 0).toLocaleString(undefined, { maximumFractionDigits: 10 }) + ' ' + esc(d.asset || '') + '</div>' +
      '<div class="rw-deposit-meta">' + Number(d.coins || 0).toLocaleString() + ' coins<br>' + fmtDateShort(d.createdAt) + '</div>' +
      (status === 'pending' && d.txHash && d.verificationDeadlineAt ? '<span class="rw-deposit-countdown" data-deposit-countdown="' + esc(d.id) + '" data-deadline="' + Number(d.verificationDeadlineAt) + '" data-retry-at="' + Number(d.verificationRetryAt || 0) + '">15:00</span>' : '') +
      '<span class="rw-deposit-status ' + esc(status) + '">' + cryptoStatusLabel(status) + '</span></button>';
  }).join('');
  list.querySelectorAll('[data-crypto-deposit]').forEach((btn) => btn.addEventListener('click', () => openCryptoDetails(btn.getAttribute('data-crypto-deposit'))));
  updateCryptoDepositCountdowns();
}

const rwSendOverlay = document.getElementById('rwSendOverlay');
const rwReceiveOverlay = document.getElementById('rwReceiveOverlay');
const rwCardsOverlay = document.getElementById('rwCardsOverlay');
const rwClaimOverlay = document.getElementById('rwClaimOverlay');
const rwCryptoOverlay = document.getElementById('rwCryptoOverlay');
const rwCryptoDetailsOverlay = document.getElementById('rwCryptoDetailsOverlay');
let cryptoNetworks = [];
let cryptoNetworkId = '';
let cryptoQuote = null;
let cryptoDeposit = null;
let cryptoDetailsTimer = null;
let cryptoAssetId = 'USDT';
const cryptoAutoVerifyPhases = new Set();
const cryptoAutoVerifyBusy = new Set();
function formatCryptoCountdown(ms){
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
}
async function autoVerifyCryptoDeposit(id, phase){
  const key = id + ':' + phase;
  if (cryptoAutoVerifyPhases.has(key) || cryptoAutoVerifyBusy.has(id)) return;
  cryptoAutoVerifyPhases.add(key);
  cryptoAutoVerifyBusy.add(id);
  try {
    const result = await postJSON('/api/crypto/deposits/' + encodeURIComponent(id) + '/verify', {});
    if (result.deposit && result.deposit.status === 'successful') showToast('Verification complete. Coins have been added.');
    await loadRewardsSummary();
  } catch (err) {
    // Keep the countdown visible; the next scheduled phase can retry safely.
  } finally {
    cryptoAutoVerifyBusy.delete(id);
  }
}
function updateCryptoDepositCountdowns(){
  if (isFaceScanActive()) return;
  const now = Date.now();
  document.querySelectorAll('[data-deposit-countdown]').forEach((el) => {
    const id = el.getAttribute('data-deposit-countdown');
    const deadline = Number(el.getAttribute('data-deadline') || 0);
    const retryAt = Number(el.getAttribute('data-retry-at') || 0);
    if (now < deadline) {
      el.textContent = formatCryptoCountdown(deadline - now);
      el.className = 'rw-deposit-countdown';
      return;
    }
    if (now < retryAt) {
      el.textContent = 'Retry ' + formatCryptoCountdown(retryAt - now);
      el.className = 'rw-deposit-countdown retry';
      autoVerifyCryptoDeposit(id, 'deadline');
      return;
    }
    el.textContent = 'Checking again…';
    el.className = 'rw-deposit-countdown retry';
    autoVerifyCryptoDeposit(id, 'retry');
  });
}
setInterval(updateCryptoDepositCountdowns, 1000);
function showHistoryPanel(panel){
  const deposits = panel === 'deposits';
  document.getElementById('rwWithdrawalsPanel').style.display = deposits ? 'none' : 'block';
  document.getElementById('rwDepositsPanel').style.display = deposits ? 'block' : 'none';
  document.getElementById('rwWithdrawalsTab').classList.toggle('active', !deposits);
  document.getElementById('rwDepositsTab').classList.toggle('active', deposits);
  document.getElementById('rwWithdrawalsTab').setAttribute('aria-selected', deposits ? 'false' : 'true');
  document.getElementById('rwDepositsTab').setAttribute('aria-selected', deposits ? 'true' : 'false');
}
document.getElementById('rwWithdrawalsTab').addEventListener('click', () => showHistoryPanel('withdrawals'));
document.getElementById('rwDepositsTab').addEventListener('click', () => showHistoryPanel('deposits'));
function setCryptoStep(id){
  rwCryptoOverlay.querySelectorAll('.overlay-step').forEach((el) => el.classList.toggle('active', el.id === id));
}
function cryptoMsg(el, text, ok){ el.className = 'acc-msg' + (text ? (ok ? ' ok' : ' err') : ''); el.textContent = text || ''; }
function setCryptoSelect(wrapId, value, label){
  const wrap = document.getElementById(wrapId);
  if (!wrap) return;
  const hidden = wrap.querySelector('input[type="hidden"]');
  const text = wrap.querySelector('.custom-select-btn span');
  hidden.value = value || '';
  text.textContent = label || 'Select network';
  wrap.querySelectorAll('.custom-select-option').forEach((option) => option.classList.toggle('active', option.getAttribute('data-value') === value));
}
function renderCryptoNetworkOptions(){
  const list = document.getElementById('rwCryptoNetworkList');
  const networks = cryptoNetworks.filter((network) => (network.depositType || network.asset) === cryptoAssetId);
  if (!networks.some((network) => network.id === cryptoNetworkId)) cryptoNetworkId = networks[0]?.id || '';
  list.innerHTML = networks.map((network) => '<div class="custom-select-option' + (network.id === cryptoNetworkId ? ' active' : '') + '" data-value="' + esc(network.id) + '">' + esc(network.network) + '</div>').join('');
  const selected = networks.find((network) => network.id === cryptoNetworkId);
  setCryptoSelect('rwCryptoNetworkWrap', cryptoNetworkId, selected ? selected.network : 'Select network');
}
async function loadCryptoNetworks(){
  if (!cryptoNetworks.length) cryptoNetworks = (await getJSON('/api/crypto/networks')).networks || [];
  const assetOptions = [...new Set(cryptoNetworks.map((network) => network.depositType || network.asset))];
  if (!assetOptions.includes(cryptoAssetId)) cryptoAssetId = assetOptions[0] || 'USDT';
  const assetLabel = cryptoAssetId === 'BTC' ? 'Bitcoin' : cryptoAssetId;
  setCryptoSelect('rwCryptoAssetWrap', cryptoAssetId, assetLabel);
  renderCryptoNetworkOptions();
}
function resetCryptoOverlay(){
  setCryptoStep('rwCryptoStepChoose');
  cryptoQuote = null; cryptoDeposit = null;
  document.querySelectorAll('#rwCryptoAssetWrap,#rwCryptoNetworkWrap').forEach((wrap) => wrap.classList.remove('open'));
  document.getElementById('rwCryptoCoins').value = '';
  document.getElementById('rwCryptoSummary').innerHTML = '<div class="crypto-summary-box"><span>Final crypto amount</span><b>Choose an amount</b></div><div class="crypto-summary-box"><span>Naira value</span><b>—</b></div>';
  document.getElementById('rwCryptoQuoteNote').textContent = 'Minimum 100 coins. Maximum 3,000 coins.';
  cryptoMsg(document.getElementById('rwCryptoMsg'), '', false);
  document.getElementById('rwCryptoStartBtn').disabled = true;
  document.getElementById('rwCryptoHash').value = '';
  cryptoMsg(document.getElementById('rwCryptoHashMsg'), '', false);
}
function closeCryptoOverlay(){
  rwCryptoOverlay.classList.remove('show');
  resetCryptoOverlay();
}
async function updateCryptoQuote(){
  const coins = Math.floor(Number(document.getElementById('rwCryptoCoins').value));
  const startBtn = document.getElementById('rwCryptoStartBtn');
  if (!Number.isFinite(coins) || coins < 100 || coins > 3000 || !cryptoNetworkId) { startBtn.disabled = true; return; }
  startBtn.disabled = true;
  try {
    cryptoQuote = await postJSON('/api/crypto/quote', { coins, networkId: cryptoNetworkId });
    document.getElementById('rwCryptoSummary').innerHTML =
      '<div class="crypto-summary-box"><span>Final amount to send</span><b>' + Number(cryptoQuote.cryptoAmount).toLocaleString(undefined, { maximumFractionDigits: 10 }) + ' ' + esc(cryptoQuote.network.asset) + '</b></div>' +
      '<div class="crypto-summary-box"><span>Coin value + $1 fee</span><b>₦' + Number(cryptoQuote.priceNgn).toLocaleString() + ' + $1</b></div>';
    const note = document.getElementById('rwCryptoQuoteNote');
    note.className = 'crypto-note';
    note.textContent = cryptoQuote.network.minimum !== null ? 'Minimum: ' + cryptoQuote.network.minimum + ' ' + cryptoQuote.network.asset + '. Current rate is refreshed before you continue.' : 'Current rate is refreshed before you continue.';
    startBtn.disabled = false;
  } catch (err) {
    cryptoQuote = null;
    cryptoMsg(document.getElementById('rwCryptoMsg'), err.message || 'Could not calculate this amount.', false);
  }
}
function renderCryptoSend(){
  const d = cryptoDeposit;
  document.getElementById('rwCryptoSendSub').textContent = 'Send exactly ' + Number(d.cryptoAmount).toLocaleString(undefined, { maximumFractionDigits: 10 }) + ' ' + d.asset + ' on ' + d.network + '.';
  document.getElementById('rwCryptoSendSummary').innerHTML = '<div class="crypto-summary-box"><span>Coins purchased</span><b>' + Number(d.coins).toLocaleString() + '</b></div><div class="crypto-summary-box"><span>Final crypto amount</span><b>' + Number(d.cryptoAmount).toLocaleString(undefined, { maximumFractionDigits: 10 }) + ' ' + esc(d.asset) + '</b></div>';
  document.getElementById('rwCryptoAddress').textContent = d.destinationAddress;
  document.getElementById('rwCryptoSendNote').textContent = 'Network: ' + d.network + '. Only send the selected asset on this network. The transaction must be confirmed before coins are credited.';
}
async function openCryptoOverlay(){
  resetCryptoOverlay();
  rwCryptoOverlay.classList.add('show');
  try { await loadCryptoNetworks(); } catch (err) { cryptoMsg(document.getElementById('rwCryptoMsg'), err.message, false); }
}
document.getElementById('rwCryptoOpenBtn').addEventListener('click', openCryptoOverlay);
document.getElementById('rwCryptoCloseBtn').addEventListener('click', closeCryptoOverlay);
rwCryptoOverlay.addEventListener('click', (e) => { if (e.target === rwCryptoOverlay) closeCryptoOverlay(); });
document.getElementById('rwCryptoAsset').addEventListener('change', () => {
  cryptoAssetId = document.getElementById('rwCryptoAsset').value || 'USDT';
  renderCryptoNetworkOptions();
  updateCryptoQuote();
});
document.getElementById('rwCryptoNetwork').addEventListener('change', () => {
  cryptoNetworkId = document.getElementById('rwCryptoNetwork').value || '';
  updateCryptoQuote();
});
document.getElementById('rwCryptoCoins').addEventListener('input', updateCryptoQuote);
document.getElementById('rwCryptoStartBtn').addEventListener('click', async () => {
  const btn = document.getElementById('rwCryptoStartBtn');
  btn.disabled = true;
  try {
    const data = await postJSON('/api/crypto/deposits', { coins: cryptoQuote.coins, networkId: cryptoNetworkId });
    cryptoDeposit = data.deposit;
    renderCryptoSend();
    setCryptoStep('rwCryptoStepSend');
  } catch (err) { cryptoMsg(document.getElementById('rwCryptoMsg'), err.message, false); btn.disabled = false; }
});
document.getElementById('rwCryptoBackBtn').addEventListener('click', () => setCryptoStep('rwCryptoStepChoose'));
document.getElementById('rwCryptoCopyBtn').addEventListener('click', async () => {
  await navigator.clipboard.writeText(document.getElementById('rwCryptoAddress').textContent).catch(() => {});
  const btn = document.getElementById('rwCryptoCopyBtn'); const old = btn.textContent; btn.textContent = 'Copied'; setTimeout(() => { btn.textContent = old; }, 1300);
});
document.getElementById('rwCryptoSentBtn').addEventListener('click', () => { document.getElementById('rwCryptoHash').value = ''; cryptoMsg(document.getElementById('rwCryptoHashMsg'), '', false); setCryptoStep('rwCryptoStepHash'); });
document.getElementById('rwCryptoHashCloseBtn').addEventListener('click', closeCryptoOverlay);
document.getElementById('rwCryptoVerifyBtn').addEventListener('click', async () => {
  const btn = document.getElementById('rwCryptoVerifyBtn'); const msg = document.getElementById('rwCryptoHashMsg'); const hash = document.getElementById('rwCryptoHash').value.trim();
  if (!hash) { cryptoMsg(msg, 'Paste your transaction hash first.', false); return; }
  btn.disabled = true;
  try {
    const depositId = cryptoDeposit.id;
    await postJSON('/api/crypto/deposits/' + encodeURIComponent(depositId) + '/hash', { txHash: hash });
    closeCryptoOverlay();
    showToast('Verification in Progress');
    await loadRewardsSummary();
    autoVerifyCryptoDeposit(depositId, 'submitted');
  } catch (err) { cryptoMsg(msg, err.message, false); }
  btn.disabled = false;
});
function renderCryptoDetails(d){
  cryptoDeposit = d;
  const status = d.status || 'pending';
  document.getElementById('rwCryptoDetailsSub').textContent = cryptoStatusLabel(status) + ' · ' + (d.asset || '') + ' on ' + (d.network || '');
  document.getElementById('rwCryptoDetailsSummary').innerHTML = '<div class="crypto-summary-box"><span>Coins</span><b>' + Number(d.coins || 0).toLocaleString() + '</b></div><div class="crypto-summary-box"><span>Crypto sent</span><b>' + Number(d.cryptoAmount || 0).toLocaleString(undefined, { maximumFractionDigits: 10 }) + ' ' + esc(d.asset || '') + '</b></div><div class="crypto-summary-box"><span>Naira value</span><b>₦' + Number(d.amountNgn || 0).toLocaleString() + '</b></div><div class="crypto-summary-box"><span>Date</span><b>' + esc(fmtDateShort(d.createdAt)) + '</b></div>';
  document.getElementById('rwCryptoDetailsAddress').textContent = d.destinationAddress || '';
  const note = document.getElementById('rwCryptoDetailsNote'); note.className = 'crypto-note' + (status === 'hold' ? ' hold' : '');
  note.textContent = status === 'pending' ? '◷ Pending. Check again in 30 seconds. Your transaction details are saved.' : status === 'successful' ? '◷ Confirmed and credited to your coin balance.' : status === 'declined' ? '◷ Declined by an administrator. Contact support if you need help.' : '◷ HOLD. Your deposit is saved for review.';
  document.getElementById('rwCryptoDetailsVerifyBtn').style.display = d.txHash && status !== 'successful' && status !== 'declined' ? 'block' : 'none';
}
async function openCryptoDetails(id){
  let d = (rewardsSummary && rewardsSummary.deposits || []).find((item) => item.id === id);
  try { d = (await getJSON('/api/crypto/deposits/' + encodeURIComponent(id))).deposit; } catch (err) { if (!d) return; }
  renderCryptoDetails(d); rwCryptoDetailsOverlay.classList.add('show');
  clearInterval(cryptoDetailsTimer);
  cryptoDetailsTimer = setInterval(async () => { if (!rwCryptoDetailsOverlay.classList.contains('show')) return; try { renderCryptoDetails((await getJSON('/api/crypto/deposits/' + encodeURIComponent(id))).deposit); } catch (e) {} }, 30000);
}
document.getElementById('rwCryptoDetailsCloseBtn').addEventListener('click', () => { rwCryptoDetailsOverlay.classList.remove('show'); clearInterval(cryptoDetailsTimer); });
rwCryptoDetailsOverlay.addEventListener('click', (e) => { if (e.target === rwCryptoDetailsOverlay) { rwCryptoDetailsOverlay.classList.remove('show'); clearInterval(cryptoDetailsTimer); } });
document.getElementById('rwCryptoDetailsCopyBtn').addEventListener('click', async () => { await navigator.clipboard.writeText(document.getElementById('rwCryptoDetailsAddress').textContent).catch(() => {}); });
document.getElementById('rwCryptoDetailsVerifyBtn').addEventListener('click', async () => { if (!cryptoDeposit || !cryptoDeposit.id) return; const btn = document.getElementById('rwCryptoDetailsVerifyBtn'); btn.disabled = true; try { const result = await postJSON('/api/crypto/deposits/' + encodeURIComponent(cryptoDeposit.id) + '/verify', {}); renderCryptoDetails(result.deposit); await loadRewardsSummary(); } catch (err) { document.getElementById('rwCryptoDetailsNote').textContent = err.message; } btn.disabled = false; });

function openRwOverlay(overlay){ overlay.classList.add('show'); }
function closeRwOverlay(overlay){
  overlay.classList.remove('show');
  if (overlay === rwClaimOverlay) resetClaimCaptcha();
}

function bindRwOverlay(overlay, closeBtnId){
  document.getElementById(closeBtnId).addEventListener('click', () => closeRwOverlay(overlay));
  overlay.addEventListener('click', (e) => { if (e.target === overlay) closeRwOverlay(overlay); });
}

bindRwOverlay(rwSendOverlay, 'rwSendOverlayCloseBtn');
bindRwOverlay(rwCardsOverlay, 'rwCardsCloseBtn');

document.getElementById('rwActionSend').addEventListener('click', () => {
  const msg = document.getElementById('rwSendMsg');
  msg.className = 'acc-msg';
  msg.textContent = '';
  openRwOverlay(rwSendOverlay);
});

document.getElementById('rwActionCards').addEventListener('click', () => {
  openRwOverlay(rwCardsOverlay);
});

document.getElementById('rwActionReceive').addEventListener('click', () => {
  resetReceiveOverlay();
  openRwOverlay(rwReceiveOverlay);
});

const receiveCoinsInput = document.getElementById('rwReceiveCoins');
const receiveRateEl = document.getElementById('rwReceiveRate');
const receiveGenBtn = document.getElementById('rwReceiveGenBtn');
const receiveFormEl = document.getElementById('rwReceiveForm');
const receiveResultEl = document.getElementById('rwReceiveResult');
const receiveLinkInput = document.getElementById('rwReceiveLink');
const receiveMsg = document.getElementById('rwReceiveMsg');

function receiveLimits(){
  return {
    rate: (rewardsSummary && rewardsSummary.coinRequestRateNgn) || 62.5,
    min: (rewardsSummary && rewardsSummary.minCoinRequest) || 20,
    max: (rewardsSummary && rewardsSummary.maxCoinRequest) || 5000,
    ttlMin: Math.round(((rewardsSummary && rewardsSummary.coinRequestTtlMs) || 3600000) / 60000),
  };
}

function updateReceiveRate(){
  const limits = receiveLimits();
  const coins = Math.floor(Number(receiveCoinsInput.value));
  if (!Number.isFinite(coins) || coins <= 0) {
    receiveRateEl.innerHTML = 'Rate: <b>' + fmtNgn(limits.rate) + ' per coin</b>. Ask for <b>' + limits.min + '</b> to <b>' + limits.max + ' coins</b>.';
    return;
  }
  if (coins < limits.min || coins > limits.max) {
    receiveRateEl.innerHTML = 'Ask for between <b>' + limits.min + '</b> and <b>' + limits.max + ' coins</b>.';
    return;
  }
  receiveRateEl.innerHTML = 'They pay <b>' + fmtNgn(coins * limits.rate) + '</b> for your <b>' + coins + ' coins</b>.';
}

function resetReceiveOverlay(){
  receiveLinkInput.value = '';
  document.getElementById('rwReceiveSummary').innerHTML = '';
  receiveResultEl.style.display = 'none';
  receiveFormEl.style.display = 'block';
  receiveMsg.className = 'acc-msg';
  receiveMsg.textContent = '';
  const limits = receiveLimits();
  receiveCoinsInput.min = String(limits.min);
  receiveCoinsInput.max = String(limits.max);
  receiveCoinsInput.placeholder = String(limits.min);
  updateReceiveRate();
}

receiveCoinsInput.addEventListener('input', updateReceiveRate);

document.getElementById('rwReceiveCloseBtn').addEventListener('click', () => {
  closeRwOverlay(rwReceiveOverlay);
  resetReceiveOverlay();
});
rwReceiveOverlay.addEventListener('click', (e) => {
  if (e.target !== rwReceiveOverlay) return;
  closeRwOverlay(rwReceiveOverlay);
  resetReceiveOverlay();
});

document.getElementById('rwReceiveAgainBtn').addEventListener('click', () => {
  receiveCoinsInput.value = '';
  resetReceiveOverlay();
});

document.getElementById('rwReceiveCopyBtn').addEventListener('click', () => {
  navigator.clipboard.writeText(receiveLinkInput.value).catch(() => {});
  const btn = document.getElementById('rwReceiveCopyBtn');
  const original = btn.textContent;
  btn.textContent = 'Copied!';
  setTimeout(() => { btn.textContent = original; }, 1400);
});

receiveGenBtn.addEventListener('click', async () => {
  const limits = receiveLimits();
  const coins = Math.floor(Number(receiveCoinsInput.value));
  if (!Number.isFinite(coins) || coins < limits.min || coins > limits.max) {
    flashMsg(receiveMsg, 'Enter an amount between ' + limits.min + ' and ' + limits.max + ' coins.', false);
    return;
  }
  const original = receiveGenBtn.innerHTML;
  receiveGenBtn.disabled = true;
  receiveGenBtn.innerHTML = '<span class="btn-spinner"></span>Generating…';
  try {
    const data = await postJSON('/api/rewards/payment-link', { coins });
    receiveLinkInput.value = data.url;
    document.getElementById('rwReceiveSummary').innerHTML =
      'Whoever opens it pays <b>' + fmtNgn(data.amountNgn) + '</b>, and <b>' + data.coins + ' coins</b> land in your balance. ' +
      'The link stops working after <b>' + limits.ttlMin + ' minutes</b> or once it is paid.';
    receiveFormEl.style.display = 'none';
    receiveResultEl.style.display = 'block';
    receiveMsg.className = 'acc-msg';
    receiveMsg.textContent = '';
  } catch (err) {
    flashMsg(receiveMsg, err.message, false);
  } finally {
    receiveGenBtn.disabled = false;
    receiveGenBtn.innerHTML = original;
  }
});

const claimContinueBtn = document.getElementById('rwClaimContinueBtn');
const claimMsg = document.getElementById('rwClaimMsg');
let claimCaptchaPassed = false;
let claimCaptchaValue = '';

function resetClaimCaptcha(){
  claimCaptchaPassed = false;
  claimCaptchaValue = '';
  claimContinueBtn.disabled = true;
  const widget = document.getElementById('rwClaimAltcha');
  if (widget && typeof widget.reset === 'function') {
    try { widget.reset(); } catch (e) {}
  }
}

document.getElementById('rwClaimAltcha').addEventListener('statechange', (ev) => {
  claimCaptchaPassed = ev.detail.state === 'verified';
  claimCaptchaValue = claimCaptchaPassed ? ev.detail.payload : '';
  claimContinueBtn.disabled = !claimCaptchaPassed;
});

bindRwOverlay(rwClaimOverlay, 'rwClaimCloseBtn');

const claimCheckingEl = document.getElementById('rwClaimChecking');
const claimReadyEl = document.getElementById('rwClaimReady');
const claimNoFaceIdEl = document.getElementById('rwClaimNoFaceId');
const claimTitleEl = document.getElementById('rwClaimTitle');
const claimSubEl = document.getElementById('rwClaimSub');

function setClaimState(state){
  claimCheckingEl.style.display = state === 'checking' ? 'block' : 'none';
  claimReadyEl.style.display = state === 'ready' ? 'block' : 'none';
  claimNoFaceIdEl.style.display = state === 'nofaceid' ? 'block' : 'none';
  if (state === 'nofaceid') {
    claimTitleEl.textContent = 'Face Id not Set';
    claimSubEl.textContent = 'Go to Face Id and configure';
  } else {
    claimTitleEl.textContent = 'Claim Daily Coins';
    claimSubEl.textContent = 'Verify the captcha, then hold still for a quick face check.';
  }
}

function showDailyClaimSuccess(amount){
  const successMessage = 'You have successfully claimed daily coins';
  showToast(successMessage);
  flashMsg(
    document.getElementById('rwDailyClaimMsg'),
    Number.isFinite(Number(amount)) ? ('+' + amount + ' coins claimed!') : successMessage,
    true
  );
}

document.getElementById('rwClaimGoFaceIdBtn').addEventListener('click', () => {
  closeRwOverlay(rwClaimOverlay);
  showAccount();
  const card = document.getElementById('faceScanCard');
  if (!card) return;
  card.classList.add('open');
  setTimeout(() => {
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card.classList.add('flash-highlight');
    setTimeout(() => card.classList.remove('flash-highlight'), 1800);
  }, 380);
});

document.getElementById('rwClaimGoStore').addEventListener('click', (e) => {
  e.preventDefault();
  closeRwOverlay(rwClaimOverlay);
  showRewards();
  const card = document.getElementById('rwCoinStoreCard');
  if (!card) return;
  setTimeout(() => {
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card.classList.add('flash-highlight');
    setTimeout(() => card.classList.remove('flash-highlight'), 1800);
  }, 380);
});

document.getElementById('rwDailyClaimBtn').addEventListener('click', async () => {
  claimMsg.className = 'acc-msg';
  claimMsg.textContent = '';
  claimContinueBtn.disabled = !claimCaptchaPassed;
  claimContinueBtn.textContent = (rewardsSummary && (rewardsSummary.dailyClaimFree || rewardsSummary.claimCreditRef))
    ? 'Continue'
    : ('Pay ₦' + ((rewardsSummary && rewardsSummary.dailyClaimFeeNgn) || 100) + ' & Continue');
  setClaimState('checking');
  openRwOverlay(rwClaimOverlay);
  let enabled = false;
  try {
    const status = await getJSON('/api/facescan/status');
    enabled = !!status.enabled;
  } catch (err) {
    enabled = true;
  }
  setClaimState(enabled ? 'ready' : 'nofaceid');
  if (enabled) import('/face-scan.js').then((m) => m.preloadFaceModels()).catch(() => {});
});

async function ensureClaimPaid(){
  if (rewardsSummary && rewardsSummary.claimCreditRef) return { ref: rewardsSummary.claimCreditRef };
  if (!PAYSTACK_PUBLIC_KEY || typeof PaystackPop === 'undefined') {
    throw new Error('Payments are temporarily unavailable. Please try again later.');
  }
  const fee = (rewardsSummary && rewardsSummary.dailyClaimFeeNgn) || 100;
  const payMethod = await esPay.choose({ ngn: fee });
  if (!payMethod) return null;
  const data = await postJSON('/api/rewards/claim-pay/initialize', { method: payMethod });
  if (data.free) return { ref: '' };
  if (data.paid && data.reference) {
    if (rewardsSummary) rewardsSummary.claimCreditRef = data.reference;
    return { ref: data.reference };
  }
  const reference = await new Promise(function(resolve, reject){
    esPay.open(data, {
      onSuccess: function(ref){ resolve(ref); },
      onClose: function(){ resolve(null); },
      onError: function(err){ reject(err || new Error('Could not open payment.')); },
    });
  });
  if (!reference) return null;
  await postJSON('/api/rewards/claim-pay/confirm', { reference });
  if (rewardsSummary) rewardsSummary.claimCreditRef = reference;
  return { ref: reference };
}

claimContinueBtn.addEventListener('click', async () => {
  if (!claimCaptchaPassed) {
    flashMsg(claimMsg, 'Complete the captcha first.', false);
    return;
  }
  const original = claimContinueBtn.innerHTML;
  claimContinueBtn.disabled = true;

  let paidRef = '';
  if (!(rewardsSummary && rewardsSummary.dailyClaimFree)) {
    claimContinueBtn.innerHTML = '<span class="btn-spinner"></span>Starting payment…';
    try {
      const paid = await ensureClaimPaid();
      if (!paid) {
        claimContinueBtn.innerHTML = original;
        claimContinueBtn.disabled = !claimCaptchaPassed;
        return;
      }
      paidRef = paid.ref;
    } catch (err) {
      claimContinueBtn.innerHTML = original;
      claimContinueBtn.disabled = !claimCaptchaPassed;
      flashMsg(claimMsg, (err && err.message) || 'Could not start payment.', false);
      return;
    }
  }

  claimContinueBtn.innerHTML = '<span class="btn-spinner"></span>Opening camera…';

  let claimModule = null;
  let capture = null;
  const claimWasRecordedToday = async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const latest = await getJSON('/api/rewards/summary');
        rewardsSummary = latest;
        if (latest.lastDailyCoinClaimDay === new Date().toISOString().slice(0, 10)) return true;
      } catch (summaryError) {}
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 500));
    }
    return false;
  };
  try {
    claimModule = await loadClaimFaceModule();
    capture = await claimModule.captureFaceDescriptor({
      requireLiveness: false,
      // Keep the compact iOS-style Face ID presentation used by Login Face ID.
      showCamera: false,
      voice: false,
      samples: 3,
      timeoutMs: 45000,
      sampleIntervalMs: 0,
      verify: async (descriptor, samples) => {
        claimContinueBtn.innerHTML = '<span class="btn-spinner"></span>Verifying Face ID…';
        const faceDescriptor = [descriptor, ...(samples || [])]
          .filter((v) => Array.isArray(v))
          .map((v) => ({ v }));
        try {
          return await postJSON('/api/rewards/daily-claim', {
            altcha: claimCaptchaValue,
            faceDescriptor,
            paymentReference: paidRef,
          }, 30000);
        } catch (claimError) {
          if (await claimWasRecordedToday()) return { ok: true, alreadyClaimed: true };
          throw claimError;
        }
      },
    });
  } catch (err) {
    claimContinueBtn.innerHTML = original;
    resetClaimCaptcha();
    if (await claimWasRecordedToday()) {
      closeRwOverlay(rwClaimOverlay);
      await loadRewardsSummary();
      showDailyClaimSuccess();
      return;
    }
    if (/Face Id not Set/i.test(err.message || '')) setClaimState('nofaceid');
    else flashMsg(claimMsg, paidRef ? ((err.message || 'Face check failed.') + ' Your ₦' + ((rewardsSummary && rewardsSummary.dailyClaimFeeNgn) || 100) + ' payment is saved, tap Continue to try again.') : ((err && err.message) || 'Face check failed. Please try again.'), false);
    return;
  }

  try {
    const result = capture;
    if (result && result.alreadyClaimed) {
      closeRwOverlay(rwClaimOverlay);
      await loadRewardsSummary();
      showDailyClaimSuccess();
      return;
    }
    if (rewardsSummary) rewardsSummary.claimCreditRef = null;
    closeRwOverlay(rwClaimOverlay);
    try { claimModule.playCoinSound(); } catch (e) {}
    showDailyClaimSuccess(result && result.amount);
    await loadRewardsSummary();
  } catch (err) {
    if (/Face Id not Set/i.test(err.message || '')) setClaimState('nofaceid');
    else flashMsg(claimMsg, paidRef ? ((err.message || 'Claim failed.') + ' Your ₦' + ((rewardsSummary && rewardsSummary.dailyClaimFeeNgn) || 100) + ' payment is saved, tap Continue to try again.') : err.message, false);
  } finally {
    claimContinueBtn.innerHTML = original;
    claimContinueBtn.disabled = !claimCaptchaPassed;
  }
});

function confirmStorePurchase(itemKey){
  return new Promise((resolve) => {
    const item = (rewardsSummary && rewardsSummary.coinStoreItems && rewardsSummary.coinStoreItems[itemKey]) || {};
    const productEl = document.getElementById('rwRedeemProduct');
    const productName = itemKey === 'verify3d' ? '' : (productEl && productEl.value === 'devapi' ? 'Developer API' : 'Live TV API');
    const ov = document.getElementById('rwBuyConfirmOverlay');
    document.getElementById('rwBuyConfirmSub').textContent = 'Spend ' + (item.coinCost || '') + ' coins on ' + (item.label || 'this item') + (productName ? ' for the ' + productName + '?' : '?');
    document.getElementById('rwBuyConfirmHint').textContent = productName
      ? 'Check that ' + productName + ' is the one you want. Coins spent in the store are not returned automatically.'
      : 'Coins spent in the store are not returned automatically.';
    const yes = document.getElementById('rwBuyConfirmYes');
    const no = document.getElementById('rwBuyConfirmNo');
    const done = (val) => { ov.classList.remove('show'); yes.onclick = null; no.onclick = null; ov.onclick = null; resolve(val); };
    yes.onclick = () => done(true);
    no.onclick = () => done(false);
    ov.onclick = (e) => { if (e.target === ov) done(false); };
    ov.classList.add('show');
  });
}

async function redeemCoinItem(itemKey, btn){
  const msg = document.getElementById('rwRedeemMsg');
  if (!(await confirmStorePurchase(itemKey))) return;
  const product = document.getElementById('rwRedeemProduct').value;
  btn.disabled = true;
  try {
    const result = await postJSON('/api/rewards/redeem', { itemKey, product });
    flashMsg(msg, itemKey === 'verify3d' ? 'Account verified for 3 days!' : ('+' + result.amount + ' limit added.'), true);
    loadRewardsSummary();
  } catch (err) {
    flashMsg(msg, err.message, false);
  } finally {
    btn.disabled = false;
  }
}

async function buyCoinPackage(packageKey, btn){
  const msg = document.getElementById('rwBuyMsg');
  if (!PAYSTACK_PUBLIC_KEY || typeof PaystackPop === 'undefined') {
    flashMsg(msg, 'Payments are temporarily unavailable. Please try again later.', false);
    return;
  }
  const coinPkg = (rewardsSummary && rewardsSummary.coinPackages && rewardsSummary.coinPackages[packageKey]) || {};
  const payMethod = await esPay.choose({ ngn: coinPkg.priceNgn });
  if (!payMethod) return;
  btn.disabled = true;
  let data;
  try {
    data = await postJSON('/api/coins/initialize', { packageKey, method: payMethod });
  } catch (err) {
    btn.disabled = false;
    flashMsg(msg, err.message || 'Could not start payment.', false);
    return;
  }
  btn.disabled = false;
  esPay.open(data, {
    onSuccess: function(reference){ confirmCoinPurchase(reference); },
    onError: function(err){ flashMsg(msg, (err && err.message) || 'Could not open payment.', false); },
  });
}

async function confirmCoinPurchase(reference){
  const msg = document.getElementById('rwBuyMsg');
  try {
    const result = await postJSON('/api/coins/confirm', { reference });
    flashMsg(msg, '+' + result.coins + ' coins added!', true);
    loadRewardsSummary();
  } catch (err) {
    flashMsg(msg, err.message || 'Could not confirm your payment. If you were charged, please contact support.', false);
  }
}

const NIGERIA_BANKS = [
  'Access Bank', 'Carbon', 'Citibank Nigeria', 'Ecobank Nigeria', 'FairMoney MFB', 'Fidelity Bank',
  'First Bank of Nigeria', 'First City Monument Bank (FCMB)', 'Globus Bank', 'Guaranty Trust Bank (GTBank)',
  'Jaiz Bank', 'Keystone Bank', 'Kuda Bank', 'Moniepoint MFB', 'OPay', 'Optimus Bank', 'PalmPay',
  'Parallex Bank', 'Polaris Bank', 'Premium Trust Bank', 'Providus Bank', 'Rubies MFB', 'Signature Bank',
  'Sparkle Microfinance Bank', 'Stanbic IBTC Bank', 'Standard Chartered Bank', 'Sterling Bank',
  'SunTrust Bank', 'Titan Trust Bank', 'Union Bank of Nigeria', 'United Bank for Africa (UBA)',
  'Unity Bank', 'VFD Microfinance Bank', 'Wema Bank', 'Zenith Bank',
];

const BANK_BRANDS = {
  'Access Bank': { mono: 'A', label: 'Access', color: '#F26522', motif: 'access' },
  'Carbon': { mono: 'C', label: 'Carbon', color: '#101820' },
  'Citibank Nigeria': { mono: 'C', label: 'Citibank', color: '#003882' },
  'Ecobank Nigeria': { mono: 'E', label: 'Ecobank', color: '#00335E' },
  'FairMoney MFB': { mono: 'F', label: 'FairMoney', color: '#6C2EB9' },
  'Fidelity Bank': { mono: 'F', label: 'Fidelity', color: '#00447C' },
  'First Bank of Nigeria': { mono: 'FBN', label: 'First Bank', color: '#00447B' },
  'First City Monument Bank (FCMB)': { mono: 'FC', label: 'FCMB', color: '#00338D' },
  'Globus Bank': { mono: 'G', label: 'Globus', color: '#00A99D' },
  'Guaranty Trust Bank (GTBank)': { mono: 'GT', label: 'GTBank', color: '#EE6C0F' },
  'Jaiz Bank': { mono: 'J', label: 'Jaiz', color: '#00693E' },
  'Keystone Bank': { mono: 'K', label: 'Keystone', color: '#EE7623' },
  'Kuda Bank': { mono: 'k', label: 'Kuda', color: '#3D1E6D' },
  'Moniepoint MFB': { mono: 'M', label: 'Moniepoint', color: '#052D5D' },
  'OPay': { mono: 'O', label: 'OPay', color: '#00A860' },
  'Optimus Bank': { mono: 'OB', label: 'Optimus', color: '#0B6E5C' },
  'PalmPay': { mono: 'P', label: 'PalmPay', color: '#8A2EE0' },
  'Parallex Bank': { mono: 'PX', label: 'Parallex', color: '#1B4F9C' },
  'Polaris Bank': { mono: 'PB', label: 'Polaris', color: '#ED1C24' },
  'Premium Trust Bank': { mono: 'PT', label: 'Premium Trust', color: '#1C8A4B' },
  'Providus Bank': { mono: 'PV', label: 'Providus', color: '#1B2A4A' },
  'Rubies MFB': { mono: 'R', label: 'Rubies', color: '#E4287C' },
  'Signature Bank': { mono: 'S', label: 'Signature', color: '#1A1A1A' },
  'Sparkle Microfinance Bank': { mono: 'S', label: 'Sparkle', color: '#F7A600' },
  'Stanbic IBTC Bank': { mono: 'SI', label: 'Stanbic IBTC', color: '#0033A1' },
  'Standard Chartered Bank': { mono: 'SC', label: 'Std Chartered', color: '#0473EA' },
  'Sterling Bank': { mono: 'S', label: 'Sterling', color: '#A6192E' },
  'SunTrust Bank': { mono: 'SU', label: 'SunTrust', color: '#F37335' },
  'Titan Trust Bank': { mono: 'TT', label: 'Titan Trust', color: '#12294B' },
  'Union Bank of Nigeria': { mono: 'UB', label: 'Union Bank', color: '#F58220' },
  'United Bank for Africa (UBA)': { mono: 'U', label: 'UBA', color: '#D71921' },
  'Unity Bank': { mono: 'UN', label: 'Unity Bank', color: '#00A651' },
  'VFD Microfinance Bank': { mono: 'VF', label: 'VFD', color: '#0F3D3E' },
  'Wema Bank': { mono: 'W', label: 'Wema Bank', color: '#6E2585' },
  'Zenith Bank': { mono: 'Z', label: 'Zenith', color: '#E4002B', motif: 'zenith' },
};
const DEFAULT_BANK_BRAND = { mono: 'BK', label: '', color: '#5a4fcf' };

function bankMotifHtml(motif){
  switch (motif) {
    case 'zenith':
      return '<span class="bm-zenith"></span>';
    case 'access':
      return '<span class="bm-access-r2"></span><span class="bm-access-r1"></span><span class="bm-access-core"></span>';
    default:
      return '';
  }
}

const rwBankPicker = document.getElementById('rwBankPicker');
const rwBankSearch = document.getElementById('rwBankSearch');
const rwBankNameField = document.getElementById('rwBankName');
const rwBankList = document.getElementById('rwBankList');

function renderBankList(query){
  const q = query.trim().toLowerCase();
  const matches = q ? NIGERIA_BANKS.filter((b) => b.toLowerCase().includes(q)) : NIGERIA_BANKS;
  if (!matches.length) {
    rwBankList.innerHTML = '<div class="bank-picker-empty">No matching bank found.</div>';
    return;
  }
  rwBankList.innerHTML = matches.map((b) =>
    '<button type="button" class="bank-picker-item' + (b === rwBankNameField.value ? ' active' : '') + '" data-bank="' + esc(b) + '">' + esc(b) + '</button>'
  ).join('');
  rwBankList.querySelectorAll('.bank-picker-item').forEach((item) => {
    item.addEventListener('click', () => {
      const bank = item.getAttribute('data-bank');
      rwBankNameField.value = bank;
      rwBankSearch.value = bank;
      rwBankPicker.classList.remove('open');
      triggerAccountVerify();
    });
  });
}

rwBankSearch.addEventListener('focus', () => {
  rwBankPicker.classList.add('open');
  renderBankList(rwBankSearch.value);
});
rwBankSearch.addEventListener('input', () => {
  rwBankNameField.value = '';
  renderBankList(rwBankSearch.value);
});
rwBankSearch.addEventListener('blur', () => {
  setTimeout(() => {
    rwBankPicker.classList.remove('open');
    if (!rwBankNameField.value) {
      const typed = rwBankSearch.value.trim().toLowerCase();
      const exact = NIGERIA_BANKS.find((b) => b.toLowerCase() === typed);
      if (exact) {
        rwBankNameField.value = exact;
        rwBankSearch.value = exact;
      }
    }
    triggerAccountVerify();
  }, 150);
});

let bankAddCaptchaPassed = false;
let bankAddCaptchaValue = '';
function updateSaveBankBtnState(){
  const accountNameField = document.getElementById('rwAccountName');
  document.getElementById('rwSaveBankBtn').disabled = !(accountNameField.value.trim() && bankAddCaptchaPassed);
}
document.getElementById('rwBankAddAltcha').addEventListener('statechange', (ev) => {
  const state = ev.detail.state;
  bankAddCaptchaPassed = state === 'verified';
  bankAddCaptchaValue = bankAddCaptchaPassed ? ev.detail.payload : '';
  updateSaveBankBtnState();
});
document.getElementById('rwAccountName').addEventListener('input', updateSaveBankBtnState);

let bankVerifyCheckSeq = 0;
function triggerAccountVerify(){
  const status = document.getElementById('rwAccountVerifyStatus');
  const accountNameField = document.getElementById('rwAccountName');
  const bankName = rwBankNameField.value.trim();
  const accountNumber = document.getElementById('rwAccountNumber').value.trim();
  const seq = ++bankVerifyCheckSeq;
  if (!/^\d{10}$/.test(accountNumber)) {
    status.className = 'uname-status';
    status.innerHTML = '';
    return;
  }
  if (!bankName) {
    status.className = 'uname-status';
    status.textContent = 'Select your bank from the list above to auto-verify (optional).';
    return;
  }
  status.className = 'uname-status';
  status.innerHTML = '<span class="uname-spinner"></span>Checking account…';
  setTimeout(async () => {
    if (seq !== bankVerifyCheckSeq) return;
    try {
      const res = await fetch('/api/rewards/resolve-account?bankName=' + encodeURIComponent(bankName) + '&accountNumber=' + encodeURIComponent(accountNumber));
      const data = await res.json();
      if (seq !== bankVerifyCheckSeq) return;
      if (res.ok && data.accountName) {
        accountNameField.value = data.accountName;
        updateSaveBankBtnState();
        status.className = 'uname-status ok';
        status.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>Verified: ' + esc(data.accountName);
      } else {
        status.className = 'uname-status';
        status.textContent = data.error || 'Could not auto-verify this account. You can enter the name manually below.';
      }
    } catch {
      if (seq !== bankVerifyCheckSeq) return;
      status.className = 'uname-status';
      status.textContent = 'Could not auto-verify this account. You can enter the name manually below.';
    }
  }, 500);
}
document.getElementById('rwAccountNumber').addEventListener('input', triggerAccountVerify);

document.getElementById('rwCopyReferralBtn').addEventListener('click', () => {
  const input = document.getElementById('rwReferralLinkInput');
  navigator.clipboard.writeText(input.value).catch(() => {});
  const btn = document.getElementById('rwCopyReferralBtn');
  const original = btn.textContent;
  btn.textContent = 'Copied!';
  setTimeout(() => { btn.textContent = original; }, 1500);
});

document.getElementById('rwSaveBankBtn').addEventListener('click', async () => {
  const btn = document.getElementById('rwSaveBankBtn');
  const msg = document.getElementById('rwBankMsg');
  const bankName = document.getElementById('rwBankName').value.trim();
  const accountNumber = document.getElementById('rwAccountNumber').value.trim();
  const accountName = document.getElementById('rwAccountName').value.trim();
  if (!bankName || !accountName) {
    flashMsg(msg, 'Select your bank and enter the account name first.', false);
    return;
  }
  if (!bankAddCaptchaPassed) {
    flashMsg(msg, 'Complete the captcha first.', false);
    return;
  }
  const originalHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span class="btn-spinner"></span>Saving…';
  try {
    await runCardActionWithEmailOtp('/api/rewards/bank-details', { bankName, accountNumber, accountName, altcha: bankAddCaptchaValue });
    flashMsg(msg, 'Bank details saved.', true);
    await loadRewardsSummary();
    showToast('Bank details saved successfully.');
  } catch (err) {
    flashMsg(msg, err.message, false);
    btn.innerHTML = originalHtml;
    updateSaveBankBtnState();
  }
});

function formatAccountNumberGroups(num){
  return String(num || '').replace(/(\d{4})(\d{4})(\d{0,2})/, '$1 $2 $3').trim();
}
let bankCardNumberVisible = false;
function updateBankCardNumberDisplay(){
  const el = document.getElementById('rwBankCardNumber');
  const bd = rewardsSummary && rewardsSummary.bankDetails;
  if (!bd) return;
  el.textContent = bankCardNumberVisible ? formatAccountNumberGroups(bd.accountNumber) : '•••• •••• ••';
}
function renderBankCard(){
  const addForm = document.getElementById('rwBankAddForm');
  const cardDisplay = document.getElementById('rwBankCardDisplay');
  const bd = rewardsSummary && rewardsSummary.bankDetails;
  if (bd) {
    addForm.style.display = 'none';
    cardDisplay.style.display = 'block';
    const brand = BANK_BRANDS[bd.bankName] || DEFAULT_BANK_BRAND;
    const logoClass = 'rw-bank-card-logo' + (brand.mono.length > 1 ? ' wide' : '');
    const FULL_REPLACE_MOTIFS = ['zenith', 'access'];
    const showMono = !brand.motif || !FULL_REPLACE_MOTIFS.includes(brand.motif);
    const monoHtml = showMono ? '<span class="rw-bank-card-logo-mono">' + esc(brand.mono) + '</span>' : '';
    document.getElementById('rwBankCardBrand').innerHTML =
      '<span class="' + logoClass + '" style="--bm-fg:' + (brand.color || '#5a4fcf') + '">' +
      monoHtml + bankMotifHtml(brand.motif) +
      '</span>' +
      '<span class="rw-bank-card-brand-text">' + esc(brand.label || bd.bankName) + '</span>';
    document.getElementById('rwBankCardBankName').textContent = bd.bankName;
    document.getElementById('rwBankCardName').textContent = bd.accountName;
    bankCardNumberVisible = false;
    document.getElementById('rwBankCardEyeBtn').classList.remove('shown');
    updateBankCardNumberDisplay();
  } else {
    addForm.style.display = 'block';
    cardDisplay.style.display = 'none';
    document.getElementById('rwBankName').value = '';
    document.getElementById('rwBankSearch').value = '';
    document.getElementById('rwAccountNumber').value = '';
    document.getElementById('rwAccountName').value = '';
    document.getElementById('rwAccountVerifyStatus').innerHTML = '';
    document.getElementById('rwSaveBankBtn').disabled = true;
  }
  syncPanelHeight();
}
document.getElementById('rwBankCardEyeBtn').addEventListener('click', () => {
  bankCardNumberVisible = !bankCardNumberVisible;
  document.getElementById('rwBankCardEyeBtn').classList.toggle('shown', bankCardNumberVisible);
  updateBankCardNumberDisplay();
});

const rwBankDeleteOverlay = document.getElementById('rwBankDeleteOverlay');
document.getElementById('rwBankCardDeleteBtn').addEventListener('click', () => {
  const msg = document.getElementById('rwBankDeleteMsg');
  msg.textContent = '';
  msg.className = 'acc-msg';
  rwBankDeleteOverlay.classList.add('show');
});
document.getElementById('rwBankDeleteCancelBtn').addEventListener('click', () => rwBankDeleteOverlay.classList.remove('show'));
rwBankDeleteOverlay.addEventListener('click', (e) => { if (e.target === rwBankDeleteOverlay) rwBankDeleteOverlay.classList.remove('show'); });

let bankDeleteCaptchaPassed = false;
let bankDeleteCaptchaValue = '';
document.getElementById('rwBankDeleteAltcha').addEventListener('statechange', (ev) => {
  const state = ev.detail.state;
  bankDeleteCaptchaPassed = state === 'verified';
  bankDeleteCaptchaValue = bankDeleteCaptchaPassed ? ev.detail.payload : '';
  document.getElementById('rwBankDeleteConfirmBtn').disabled = !bankDeleteCaptchaPassed;
});

document.getElementById('rwBankDeleteConfirmBtn').addEventListener('click', async () => {
  const btn = document.getElementById('rwBankDeleteConfirmBtn');
  const msg = document.getElementById('rwBankDeleteMsg');
  if (!bankDeleteCaptchaPassed) {
    flashMsg(msg, 'Complete the captcha first.', false);
    return;
  }
  const originalHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span class="btn-spinner btn-spinner-light"></span>Deleting…';
  try {
    await runCardActionWithEmailOtp('/api/rewards/bank-details/delete', { altcha: bankDeleteCaptchaValue });
    if (rewardsSummary) rewardsSummary.bankDetails = null;
    renderBankCard();
    rwBankDeleteOverlay.classList.remove('show');
    await loadRewardsSummary();
    showToast('Saved bank card removed successfully.');
  } catch (err) {
    flashMsg(msg, err.message, false);
    btn.disabled = false;
    btn.innerHTML = originalHtml;
  }
});

const notVerifiedOverlay = document.getElementById('notVerifiedOverlay');
document.getElementById('notVerifiedCancelBtn').addEventListener('click', () => notVerifiedOverlay.classList.remove('show'));
notVerifiedOverlay.addEventListener('click', (e) => { if (e.target === notVerifiedOverlay) notVerifiedOverlay.classList.remove('show'); });
document.getElementById('notVerifiedGoBtn').addEventListener('click', () => {
  notVerifiedOverlay.classList.remove('show');
  openVerifyOverlay();
});

let withdrawCaptchaPassed = false;
let withdrawCaptchaValue = '';
const withdrawAltcha = document.getElementById('rwWithdrawAltcha');
withdrawAltcha.addEventListener('statechange', (ev) => {
  const state = ev.detail.state;
  withdrawCaptchaPassed = state === 'verified';
  withdrawCaptchaValue = withdrawCaptchaPassed ? ev.detail.payload : '';
  document.getElementById('rwWithdrawConfirmBtn').disabled = !withdrawCaptchaPassed;
});

function updateWithdrawPayoutNote(){
  const amountNgn = Number(document.getElementById('rwWithdrawAmount').value) || 0;
  const note = document.getElementById('rwWithdrawPayoutNote');
  const taxRate = (rewardsSummary && rewardsSummary.withdrawalTaxRate) || 0.15;
  if (amountNgn > 0) {
    note.textContent = "You'll receive " + fmtNgn(Math.round(amountNgn * (1 - taxRate))) + ' after the 15% fee.';
  } else {
    note.textContent = '';
  }
}
document.getElementById('rwWithdrawAmount').addEventListener('input', (e) => {
  if (Number(e.target.value) > 100000) e.target.value = '100000';
  updateWithdrawPayoutNote();
});

const howToEarnOverlay = document.getElementById('howToEarnOverlay');
document.getElementById('rwHowToEarnBtn').addEventListener('click', () => howToEarnOverlay.classList.add('show'));
document.getElementById('howToEarnCloseBtn').addEventListener('click', () => howToEarnOverlay.classList.remove('show'));
howToEarnOverlay.addEventListener('click', (e) => { if (e.target === howToEarnOverlay) howToEarnOverlay.classList.remove('show'); });

const rwWithdrawOverlay = document.getElementById('rwWithdrawOverlay');
document.getElementById('rwWithdrawBtn').addEventListener('click', () => {
  if (rewardsSummary && !rewardsSummary.verified) {
    notVerifiedOverlay.classList.add('show');
    return;
  }
  document.getElementById('rwWithdrawAmount').value = '';
  updateWithdrawPayoutNote();
  const msg = document.getElementById('rwWithdrawMsg');
  msg.textContent = '';
  msg.className = 'acc-msg';
  rwWithdrawOverlay.classList.add('show');
});
document.getElementById('rwWithdrawCancelBtn').addEventListener('click', () => rwWithdrawOverlay.classList.remove('show'));
rwWithdrawOverlay.addEventListener('click', (e) => { if (e.target === rwWithdrawOverlay) rwWithdrawOverlay.classList.remove('show'); });

document.getElementById('rwWithdrawConfirmBtn').addEventListener('click', async () => {
  const btn = document.getElementById('rwWithdrawConfirmBtn');
  const msg = document.getElementById('rwWithdrawMsg');
  const amountNgn = Number(document.getElementById('rwWithdrawAmount').value);
  if (!amountNgn) {
    flashMsg(msg, 'Enter an amount.', false);
    return;
  }
  const minimumWithdrawalNgn = Number(rewardsSummary && rewardsSummary.minWithdrawalNgn) || 3500;
  if (amountNgn < minimumWithdrawalNgn) {
    flashMsg(msg, 'Minimum withdrawal is ' + fmtNgn(minimumWithdrawalNgn) + '.', false);
    return;
  }
  if (amountNgn > 100000) {
    flashMsg(msg, 'Maximum withdrawal is ₦100,000.', false);
    return;
  }
  if (!withdrawCaptchaPassed) {
    flashMsg(msg, 'Complete the captcha first.', false);
    return;
  }
  const originalHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span class="btn-spinner"></span>Submitting…';
  try {
    await postJSON('/api/rewards/withdraw', { amountNgn, altcha: withdrawCaptchaValue });
    rwWithdrawOverlay.classList.remove('show');
    loadRewardsSummary();
  } catch (err) {
    flashMsg(msg, err.message, false);
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalHtml;
  }
});

let sendCaptchaPassed = false;
let sendCaptchaValue = '';
let sendUsernameOk = false;
let sendUsernameSeq = 0;

const sendUsernameInput = document.getElementById('rwSendUsername');
const sendAmountInput = document.getElementById('rwSendAmount');
const sendBtn = document.getElementById('rwSendBtn');
const sendMsg = document.getElementById('rwSendMsg');
const sendStatus = document.getElementById('rwSendUsernameStatus');

function sendLimits(){
  return {
    min: (rewardsSummary && rewardsSummary.minCoinTransfer) || 5,
    max: (rewardsSummary && rewardsSummary.maxCoinTransfer) || 100,
  };
}

function updateSendButton(){
  const { min, max } = sendLimits();
  const amount = Math.floor(Number(sendAmountInput.value));
  const balance = (rewardsSummary && rewardsSummary.coinBalance) || 0;
  const amountOk = Number.isFinite(amount) && amount >= min && amount <= max && amount <= balance;
  sendBtn.disabled = !(sendUsernameOk && amountOk);
}

sendUsernameInput.addEventListener('input', () => {
  const val = sendUsernameInput.value.trim().toLowerCase();
  const seq = ++sendUsernameSeq;
  sendUsernameOk = false;
  updateSendButton();

  if (!val) { sendStatus.className = 'uname-status'; sendStatus.innerHTML = ''; return; }
  if (!/^[a-z0-9_]{3,20}$/.test(val)) {
    sendStatus.className = 'uname-status taken';
    sendStatus.textContent = '3-20 characters: letters, numbers, underscore only.';
    return;
  }
  sendStatus.className = 'uname-status';
  sendStatus.innerHTML = '<span class="uname-spinner"></span>Checking Username ..';
  setTimeout(async () => {
    if (seq !== sendUsernameSeq) return;
    try {
      const res = await fetch('/api/rewards/lookup-user?username=' + encodeURIComponent(val));
      const data = await res.json();
      if (seq !== sendUsernameSeq) return;
      if (data.exists) {
        sendUsernameOk = true;
        sendStatus.className = 'uname-status ok';
        sendStatus.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>Username exists';
      } else {
        sendUsernameOk = false;
        sendStatus.className = 'uname-status taken';
        sendStatus.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>' + esc(data.error || "Username doesn't exist");
      }
    } catch {
      if (seq !== sendUsernameSeq) return;
      sendUsernameOk = false;
      sendStatus.className = 'uname-status taken';
      sendStatus.textContent = 'Could not check username right now, try again in a moment.';
    }
    updateSendButton();
  }, 450);
});

sendAmountInput.addEventListener('input', updateSendButton);

const sendConfirmOverlay = document.getElementById('rwSendConfirmOverlay');
const sendConfirmBtn = document.getElementById('rwSendConfirmBtn');
const sendConfirmMsg = document.getElementById('rwSendConfirmMsg');

document.getElementById('rwSendAltcha').addEventListener('statechange', (ev) => {
  sendCaptchaPassed = ev.detail.state === 'verified';
  sendCaptchaValue = sendCaptchaPassed ? ev.detail.payload : '';
  sendConfirmBtn.disabled = !sendCaptchaPassed;
});

function closeSendConfirm(){
  sendConfirmOverlay.classList.remove('show');
  openRwOverlay(rwSendOverlay);
}

function finishSendFlow(){
  sendConfirmOverlay.classList.remove('show');
  closeRwOverlay(rwSendOverlay);
}

sendBtn.addEventListener('click', () => {
  const { min, max } = sendLimits();
  const username = sendUsernameInput.value.trim().toLowerCase();
  const amount = Math.floor(Number(sendAmountInput.value));
  const balance = (rewardsSummary && rewardsSummary.coinBalance) || 0;

  if (!sendUsernameOk) { flashMsg(sendMsg, 'Enter a username that exists.', false); return; }
  if (!Number.isFinite(amount) || amount < min || amount > max) {
    flashMsg(sendMsg, 'Enter an amount between ' + min + ' and ' + max + ' coins.', false);
    return;
  }
  if (amount > balance) {
    flashMsg(sendMsg, 'You only have ' + balance + ' coins.', false);
    return;
  }

  document.getElementById('rwSendConfirmSub').innerHTML =
    'Transfer <b>' + amount + ' coins</b> to <b>@' + esc(username) + '</b>?';
  sendConfirmMsg.className = 'acc-msg';
  sendConfirmMsg.textContent = '';
  sendConfirmBtn.disabled = !sendCaptchaPassed;
  closeRwOverlay(rwSendOverlay);
  sendConfirmOverlay.classList.add('show');
});

document.getElementById('rwSendCancelBtn').addEventListener('click', closeSendConfirm);
sendConfirmOverlay.addEventListener('click', (e) => { if (e.target === sendConfirmOverlay) closeSendConfirm(); });

sendConfirmBtn.addEventListener('click', async () => {
  const username = sendUsernameInput.value.trim().toLowerCase();
  const amount = Math.floor(Number(sendAmountInput.value));
  if (!sendCaptchaPassed) { flashMsg(sendConfirmMsg, 'Complete the captcha first.', false); return; }

  const originalHtml = sendConfirmBtn.innerHTML;
  sendConfirmBtn.disabled = true;
  sendConfirmBtn.innerHTML = '<span class="btn-spinner"></span>Sending…';
  try {
    const data = await postJSON('/api/rewards/transfer', { username, amount, altcha: sendCaptchaValue });
    finishSendFlow();
    showToast('Sent ' + data.amount + ' coins to @' + data.toUsername + '.');
    sendUsernameInput.value = '';
    sendAmountInput.value = '';
    sendStatus.className = 'uname-status';
    sendStatus.innerHTML = '';
    sendUsernameOk = false;
    await loadRewardsSummary();
  } catch (err) {
    flashMsg(sendConfirmMsg, err.message, false);
  } finally {
    sendConfirmBtn.innerHTML = originalHtml;
    sendConfirmBtn.disabled = !sendCaptchaPassed;
    updateSendButton();
  }
});

function openWithdrawalCertificate(withdrawalId){
  const w = rewardsSummary && rewardsSummary.withdrawals.find((x) => x.id === withdrawalId);
  if (!w) return;
  drawWithdrawalCertificateCanvas({
    fullName: ((profile.firstName || '') + ' ' + (profile.lastName || '')).trim() || ('@' + profile.username),
    username: '@' + profile.username,
    amount: fmtNgn(w.amountNgn),
    serial: w.certificateSerial,
    paidDate: fmtDateShort(w.completedAt),
    theme: document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark',
  });
}
document.getElementById('verifyViewCertBtn').addEventListener('click', () => {
  closeVerifyOverlay();
  openCertOverlay();
});

function formatCertDate(ts){
  if (!ts) return '-';
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
function openCertOverlay(){
  const card = document.getElementById('certCard');
  const fullName = ((profile.firstName || '') + ' ' + (profile.lastName || '')).trim() || ('@' + profile.username);
  const expired = !!(profile.verifiedExpiresAt && Date.now() > profile.verifiedExpiresAt);
  document.getElementById('certName').textContent = fullName;
  document.getElementById('certUsername').textContent = '@' + (profile.username || '');
  document.getElementById('certIssued').textContent = formatCertDate(profile.verifiedAt);
  document.getElementById('certExpires').textContent = formatCertDate(profile.verifiedExpiresAt);
  const chip = document.getElementById('certStatusChip');
  chip.textContent = expired ? 'EXPIRED' : 'VALID';
  chip.className = 'cert-status-chip' + (expired ? ' expired' : '');
  card.classList.toggle('expired', expired);
  document.getElementById('certOverlay').classList.add('show');
}
document.getElementById('certCloseBtn').addEventListener('click', () => {
  document.getElementById('certOverlay').classList.remove('show');
});
document.getElementById('certOverlay').addEventListener('click', (e) => {
  if (e.target.id === 'certOverlay') document.getElementById('certOverlay').classList.remove('show');
});

function roundRect(ctx, x, y, w, h, r){
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function drawCertificateCanvas(data){
  if (document.fonts && document.fonts.load) {
    await Promise.all([
      document.fonts.load('700 42px "Space Grotesk"'),
      document.fonts.load('700 46px "Dancing Script"'),
      document.fonts.load('600 18px "Inter"'),
      document.fonts.load('600 17px "JetBrains Mono"'),
    ]).catch(() => {});
  }
  const W = 1000, H = 640;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');

  const isLight = data.theme === 'light';
  const bg = isLight ? '#F5F6FA' : '#0A0A0F';
  const card = isLight ? '#FFFFFF' : '#15151F';
  const text = isLight ? '#14141C' : '#F3F3FA';
  const muted = isLight ? 'rgba(20,20,28,.55)' : 'rgba(255,255,255,.5)';
  const accent = '#00E0FF';
  const accent2 = '#7c5cff';
  const green = '#12C48B';
  const red = '#FF3B5C';
  const pad = 30;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = card;
  roundRect(ctx, pad, pad, W - pad * 2, H - pad * 2, 22);
  ctx.fill();

  ctx.strokeStyle = 'rgba(0,224,255,.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, pad + 16, pad + 16, W - (pad + 16) * 2, H - (pad + 16) * 2, 16);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = '700 26px "Space Grotesk", sans-serif';
  const grad = ctx.createLinearGradient(pad + 50, 0, pad + 300, 0);
  grad.addColorStop(0, accent);
  grad.addColorStop(1, accent2);
  ctx.fillStyle = grad;
  ctx.fillText('ES TEAMS TV', pad + 50, pad + 70);

  const chipText = data.expired ? 'EXPIRED' : 'VALID';
  const chipColor = data.expired ? red : green;
  ctx.font = '700 14px "Inter", sans-serif';
  const chipW = ctx.measureText(chipText).width + 36;
  const chipX = W - pad - 50 - chipW;
  const chipY = pad + 46;
  ctx.fillStyle = data.expired ? 'rgba(255,59,92,.12)' : 'rgba(18,196,139,.12)';
  roundRect(ctx, chipX, chipY - 24, chipW, 34, 17);
  ctx.fill();
  ctx.strokeStyle = chipColor;
  ctx.lineWidth = 1;
  roundRect(ctx, chipX, chipY - 24, chipW, 34, 17);
  ctx.stroke();
  ctx.fillStyle = chipColor;
  ctx.textAlign = 'center';
  ctx.fillText(chipText, chipX + chipW / 2, chipY);

  ctx.font = '700 13px "Inter", sans-serif';
  ctx.fillStyle = muted;
  ctx.textAlign = 'center';
  ctx.fillText('C E R T I F I C A T E   O F   V E R I F I C A T I O N', W / 2, pad + 130);

  ctx.font = '700 42px "Space Grotesk", sans-serif';
  ctx.fillStyle = text;
  ctx.fillText(data.fullName, W / 2, pad + 195);

  ctx.font = '500 18px "Inter", sans-serif';
  ctx.fillStyle = muted;
  ctx.fillText(data.username, W / 2, pad + 228);

  ctx.strokeStyle = isLight ? 'rgba(0,0,0,.14)' : 'rgba(255,255,255,.13)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad + 60, pad + 270);
  ctx.lineTo(W - pad - 60, pad + 270);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = '700 12px "Inter", sans-serif';
  ctx.fillStyle = muted;
  ctx.fillText('ISSUED', pad + 60, pad + 310);
  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.fillStyle = text;
  ctx.fillText(data.issued, pad + 60, pad + 335);

  ctx.textAlign = 'right';
  ctx.font = '700 12px "Inter", sans-serif';
  ctx.fillStyle = muted;
  ctx.fillText('EXPIRES', W - pad - 60, pad + 310);
  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.fillStyle = text;
  ctx.fillText(data.expires, W - pad - 60, pad + 335);

  ctx.save();
  ctx.translate(W / 2, pad + 415);
  ctx.rotate(-0.08);
  ctx.transform(1, 0, -0.18, 1, 0, 0);
  ctx.textAlign = 'center';
  ctx.font = '700 50px "Dancing Script", cursive';
  ctx.fillStyle = accent2;
  ctx.fillText('Es Teams', 0, 0);
  ctx.globalAlpha = 0.7;
  ctx.strokeStyle = accent2;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-72, 18);
  ctx.bezierCurveTo(-38, -2, -8, 30, 22, 8);
  ctx.bezierCurveTo(48, -10, 68, 4, 74, -2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.restore();

  ctx.font = '700 12px "Inter", sans-serif';
  ctx.fillStyle = muted;
  ctx.textAlign = 'center';
  ctx.fillText('AUTHORIZED SIGNATURE, ES TEAMS TV', W / 2, pad + 450);

  if (data.expired) {
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-0.25);
    ctx.strokeStyle = red;
    ctx.lineWidth = 6;
    ctx.strokeRect(-190, -46, 380, 92);
    ctx.font = '800 44px "Space Grotesk", sans-serif';
    ctx.fillStyle = red;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EXPIRED', 0, 4);
    ctx.restore();
  }

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'VERIFIED.png';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

async function drawWithdrawalCertificateCanvas(data){
  if (document.fonts && document.fonts.load) {
    await Promise.all([
      document.fonts.load('700 42px "Space Grotesk"'),
      document.fonts.load('700 46px "Dancing Script"'),
      document.fonts.load('600 18px "Inter"'),
      document.fonts.load('600 17px "JetBrains Mono"'),
    ]).catch(() => {});
  }
  const W = 1000, H = 640;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');

  const isLight = data.theme === 'light';
  const bg = isLight ? '#F5F6FA' : '#0A0A0F';
  const card = isLight ? '#FFFFFF' : '#15151F';
  const text = isLight ? '#14141C' : '#F3F3FA';
  const muted = isLight ? 'rgba(20,20,28,.55)' : 'rgba(255,255,255,.5)';
  const accent = '#00E0FF';
  const accent2 = '#7c5cff';
  const green = '#12C48B';
  const pad = 30;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = card;
  roundRect(ctx, pad, pad, W - pad * 2, H - pad * 2, 22);
  ctx.fill();

  ctx.strokeStyle = 'rgba(0,224,255,.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, pad + 16, pad + 16, W - (pad + 16) * 2, H - (pad + 16) * 2, 16);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = '700 26px "Space Grotesk", sans-serif';
  const grad = ctx.createLinearGradient(pad + 50, 0, pad + 300, 0);
  grad.addColorStop(0, accent);
  grad.addColorStop(1, accent2);
  ctx.fillStyle = grad;
  ctx.fillText('ES TEAMS TV', pad + 50, pad + 70);

  const chipText = 'PAID';
  ctx.font = '700 14px "Inter", sans-serif';
  const chipW = ctx.measureText(chipText).width + 36;
  const chipX = W - pad - 50 - chipW;
  const chipY = pad + 46;
  ctx.fillStyle = 'rgba(18,196,139,.12)';
  roundRect(ctx, chipX, chipY - 24, chipW, 34, 17);
  ctx.fill();
  ctx.strokeStyle = green;
  ctx.lineWidth = 1;
  roundRect(ctx, chipX, chipY - 24, chipW, 34, 17);
  ctx.stroke();
  ctx.fillStyle = green;
  ctx.textAlign = 'center';
  ctx.fillText(chipText, chipX + chipW / 2, chipY);

  ctx.font = '700 13px "Inter", sans-serif';
  ctx.fillStyle = muted;
  ctx.textAlign = 'center';
  ctx.fillText('C E R T I F I C A T E   O F   W I T H D R A W A L', W / 2, pad + 130);

  ctx.font = '700 42px "Space Grotesk", sans-serif';
  ctx.fillStyle = text;
  ctx.fillText(data.amount, W / 2, pad + 195);

  ctx.font = '500 18px "Inter", sans-serif';
  ctx.fillStyle = muted;
  ctx.fillText(data.fullName + ' (' + data.username + ')', W / 2, pad + 228);

  ctx.strokeStyle = isLight ? 'rgba(0,0,0,.14)' : 'rgba(255,255,255,.13)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad + 60, pad + 270);
  ctx.lineTo(W - pad - 60, pad + 270);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = '700 12px "Inter", sans-serif';
  ctx.fillStyle = muted;
  ctx.fillText('SERIAL', pad + 60, pad + 310);
  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.fillStyle = text;
  ctx.fillText(data.serial, pad + 60, pad + 335);

  ctx.textAlign = 'right';
  ctx.font = '700 12px "Inter", sans-serif';
  ctx.fillStyle = muted;
  ctx.fillText('PAID ON', W - pad - 60, pad + 310);
  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.fillStyle = text;
  ctx.fillText(data.paidDate, W - pad - 60, pad + 335);

  ctx.save();
  ctx.translate(W / 2, pad + 415);
  ctx.rotate(-0.08);
  ctx.transform(1, 0, -0.18, 1, 0, 0);
  ctx.textAlign = 'center';
  ctx.font = '700 50px "Dancing Script", cursive';
  ctx.fillStyle = accent2;
  ctx.fillText('Es Teams', 0, 0);
  ctx.globalAlpha = 0.7;
  ctx.strokeStyle = accent2;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-72, 18);
  ctx.bezierCurveTo(-38, -2, -8, 30, 22, 8);
  ctx.bezierCurveTo(48, -10, 68, 4, 74, -2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.restore();

  ctx.font = '700 12px "Inter", sans-serif';
  ctx.fillStyle = muted;
  ctx.textAlign = 'center';
  ctx.fillText('AUTHORIZED SIGNATURE, ES TEAMS TV', W / 2, pad + 450);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'WITHDRAWAL_CERTIFICATE.png';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

document.getElementById('certDownloadBtn').addEventListener('click', async () => {
  const btn = document.getElementById('certDownloadBtn');
  const originalHTML = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span class="btn-spinner"></span>Preparing…';
  try {
    const fullName = ((profile.firstName || '') + ' ' + (profile.lastName || '')).trim() || ('@' + profile.username);
    const expired = !!(profile.verifiedExpiresAt && Date.now() > profile.verifiedExpiresAt);
    await drawCertificateCanvas({
      fullName,
      username: '@' + (profile.username || ''),
      issued: formatCertDate(profile.verifiedAt),
      expires: formatCertDate(profile.verifiedExpiresAt),
      expired,
      theme: document.documentElement.getAttribute('data-theme') || 'dark',
    });
  } catch (err) {
    showToast('Could not generate certificate image.');
  }
  btn.disabled = false;
  btn.innerHTML = originalHTML;
});
(async function resumeCardActionAfterOtp(){
  let pending = null;
  try {
    if (sessionStorage.getItem('esOtpVerified') !== 'card_action') return;
    pending = JSON.parse(sessionStorage.getItem('esPendingCardAction') || 'null');
    sessionStorage.removeItem('esOtpVerified');
    sessionStorage.removeItem('esPendingCardAction');
  } catch (e) { return; }
  if (!pending || !pending.url || Date.now() - Number(pending.ts || 0) > 10 * 60 * 1000) return;
  showToast('Email verified. Completing your action…');
  const msgIds = { '/api/billing/card/remove': 'billingMsg', '/api/rewards/bank-details': 'rwBankMsg', '/api/rewards/bank-details/delete': 'rwBankDeleteMsg' };
  try {
    await postJSON(pending.url, pending.body, 20000, true);
    if (pending.url === '/api/billing/card/remove') {
      await loadBilling();
      flashMsg(document.getElementById('billingMsg'), 'Card removed. Auto-renew has been turned off.', true);
      showToast('Card removed successfully.');
    } else if (pending.url === '/api/rewards/bank-details') {
      flashMsg(document.getElementById('rwBankMsg'), 'Bank details saved.', true);
      await loadRewardsSummary();
      showToast('Bank details saved successfully.');
    } else if (pending.url === '/api/rewards/bank-details/delete') {
      if (rewardsSummary) rewardsSummary.bankDetails = null;
      renderBankCard();
      await loadRewardsSummary();
      showToast('Saved bank card removed successfully.');
    } else {
      showToast('Your action is complete.');
    }
  } catch (err) {
    resetAccountAltchaWidgets();
    const el = document.getElementById(msgIds[pending.url] || '');
    if (el) flashMsg(el, err.message || 'Could not complete the action.', false);
    showToast(err.message || 'Email verified, but the action could not be completed. Please try again.');
  }
  async function loadBusinessAirtime(){ try { const d = await getJSON('/api/business/airtime'); if (!d.eligible && !d.registered) return; document.querySelectorAll('[data-airtime-view]').forEach(function(n){ n.style.display='inline-flex'; }); } catch(e){} }
  function openBusinessAirtime(){ const o=document.getElementById('businessAirtimeOverlay'); if(o)o.classList.add('show'); }
  document.addEventListener('click', function(e){ if(e.target.closest('[data-airtime-view]')) openBusinessAirtime(); if(e.target.id==='airtimeClose') document.getElementById('businessAirtimeOverlay')?.classList.remove('show'); });
  const airtimeProceed=document.getElementById('airtimeProceed'); if(airtimeProceed) airtimeProceed.addEventListener('click', async function(){ const msg=document.getElementById('airtimeMsg'); const cap=document.getElementById('businessAirtimeAltcha'); try { this.disabled=true; const d=await postJSON('/api/business/airtime/register',{phone:document.getElementById('airtimePhone').value,network:document.getElementById('airtimeNetwork').value,altcha:cap?.value||cap?.getPayload?.()}); await ESTEmailVerification.require({email:d.email,onVerified:()=>postJSON('/api/business/airtime/confirm',{})}); msg.textContent="Congratulations! You're now on the list!"; msg.className='bv-msg ok'; } catch(e){ msg.textContent=e.message||'Could not register.'; msg.className='bv-msg err'; } finally { this.disabled=false; } });
  loadBusinessAirtime();
})();
</script>
</body>
</html>`;
}
