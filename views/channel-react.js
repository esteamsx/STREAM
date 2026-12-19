import { siteHeadFor, ASSET_VERSION } from "../config/site.js";
import { VERIFICATION_PRICE_NGN, NGN_PER_USD } from "../services/paystack.js";

const PAGE_BUILD = "cr-16";

export function renderChannelReact(cfg) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
${cfg.devToolsBlock || ""}
<script nonce="__CSP_NONCE__">document.documentElement.setAttribute("data-theme", localStorage.getItem("theme")||"dark");</script>
<meta name="viewport" content="width=device-width,initial-scale=1">
${siteHeadFor("channelReact")}
<script nonce="__CSP_NONCE__">(function(){var m=document.getElementById("themeColorMeta");if(m)m.setAttribute("content",document.documentElement.getAttribute("data-theme")==="light"?"#F5F6FA":"#0A0A0F");})();</script>
<script nonce="__CSP_NONCE__" src="/interactive.js" defer></script>
<script nonce="__CSP_NONCE__" async defer src="https://cdn.jsdelivr.net/npm/altcha/dist/altcha.min.js" type="module"></script>
<script nonce="__CSP_NONCE__" src="/email-verification.js" defer></script>
<script nonce="__CSP_NONCE__" src="https://js.paystack.co/v2/inline.js"></script>
<script nonce="__CSP_NONCE__" src="/pay-method.js?v=${ASSET_VERSION}"></script>
<title>ES TEAMS TV</title>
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
.cr-support-fab{
  position:fixed;right:20px;bottom:24px;z-index:90;width:48px;height:48px;border-radius:50%;
  background:linear-gradient(135deg,var(--accent),var(--accent2));border:none;color:#04141a;
  display:flex;align-items:center;justify-content:center;box-shadow:0 10px 30px rgba(0,0,0,.4);
  cursor:pointer;transition:transform .15s var(--ease);
}
.cr-support-fab:active{transform:scale(.94)}
.cr-support-fab svg{width:21px;height:21px}
:root[data-theme="light"] .blob{filter:blur(70px);mix-blend-mode:normal}
:root[data-theme="light"] .blob-1{background:radial-gradient(circle,rgba(0,224,255,.5),transparent 70%);opacity:1}
:root[data-theme="light"] .blob-2{background:radial-gradient(circle,rgba(124,92,255,.45),transparent 70%);opacity:1}
:root[data-theme="light"] .blob-3{background:radial-gradient(circle,rgba(255,92,184,.35),transparent 70%);opacity:1}
button{font-family:inherit;cursor:pointer}
input{font-family:inherit}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:4px}

.cr-nav{
  position:sticky;top:0;z-index:10;height:58px;display:flex;align-items:center;gap:14px;padding:0 18px;
  background:var(--nav-bg);border-bottom:1px solid var(--border);backdrop-filter:blur(20px);
}
.cr-back{
  display:inline-flex;align-items:center;gap:5px;background:none;border:none;color:var(--muted);
  font-size:.83rem;font-weight:600;padding:6px 2px;transition:color .2s var(--ease);
}
.cr-back:hover{color:var(--accent)}
.cr-back svg{width:18px;height:18px}
.cr-nav-title{font-family:var(--font-display);font-weight:700;font-size:.95rem;flex:1}
.cr-hero-top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}
.cr-coin{display:inline-flex;align-items:center;gap:7px;padding:5px 12px 5px 6px;border-radius:20px;
  text-decoration:none;flex-shrink:0;
  background:rgba(0,224,255,.09);border:1px solid rgba(0,224,255,.28);
  font-size:.8rem;font-weight:700;color:var(--accent);font-family:var(--font-mono);
  transition:border-color .2s var(--ease),background .2s var(--ease)}
.cr-coin:hover{background:rgba(0,224,255,.16);border-color:rgba(0,224,255,.5)}
.cr-coin-ico{width:21px;height:21px;position:relative;flex-shrink:0}
.cr-coin-ico i{position:absolute;left:0;width:21px;height:14px;border-radius:50%;
  background:linear-gradient(135deg,var(--accent),var(--accent2));
  box-shadow:inset 0 0 0 1.2px rgba(255,255,255,.32)}
.cr-coin-ico i:nth-child(1){top:7px;opacity:.5}
.cr-coin-ico i:nth-child(2){top:3.5px;opacity:.75}
.cr-coin-ico i:nth-child(3){top:0;box-shadow:inset 0 0 0 1.2px rgba(255,255,255,.4),0 0 8px rgba(0,224,255,.3)}
.cr-coin-ico i:nth-child(3)::after{content:"";position:absolute;inset:3.5px 6px;border-radius:50%;
  border:1.2px solid rgba(4,18,26,.45)}
.cr-coin.bump{animation:coinBump .5s var(--ease)}
@keyframes coinBump{0%{transform:scale(1)}40%{transform:scale(1.18)}100%{transform:scale(1)}}
.cr-build{font-family:var(--font-mono);font-size:.62rem;color:var(--muted2);letter-spacing:.04em}

.cr-tabs{display:flex;gap:6px;padding:4px;border-radius:14px;background:var(--card2);border:1px solid var(--border);margin-bottom:14px}
.cr-tab{flex:1;padding:10px 8px;border-radius:11px;border:none;background:transparent;color:var(--muted);font-weight:700;font-size:.84rem;font-family:var(--font-display);transition:background .2s var(--ease),color .2s var(--ease)}
.cr-tab.on{background:linear-gradient(135deg,var(--accent),var(--accent2));color:#04141a}
.cr-prev{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:14px;background:var(--card2);border:1px solid var(--border);margin-top:12px}
.cr-prev img{width:48px;height:48px;border-radius:50%;object-fit:cover;flex-shrink:0;background:var(--card)}
.cr-prev b{display:block;font-family:var(--font-display);font-size:.9rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cr-prev small{display:block;color:var(--muted);font-size:.74rem;margin-top:2px}.cr-prev .cr-prev-desc{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted2)}
.cr-emojis{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
.cr-emoji{width:46px;height:46px;border-radius:13px;border:1px solid var(--border-strong);background:var(--card2);font-size:1.4rem;line-height:1;display:flex;align-items:center;justify-content:center;transition:transform .15s var(--ease),border-color .2s var(--ease),background .2s var(--ease)}
.cr-emoji:active{transform:scale(.92)}
.cr-emoji.on{border-color:var(--accent);background:rgba(0,224,255,.14);box-shadow:0 0 0 2px rgba(0,224,255,.22)}
.cr-pollq{font-family:var(--font-display);font-weight:700;font-size:.92rem;margin:10px 0 8px;line-height:1.4;word-break:break-word}
.cr-options{display:flex;flex-direction:column;gap:8px}
.cr-option{text-align:left;padding:12px 14px;border-radius:13px;border:1px solid var(--border-strong);background:var(--card2);color:var(--text);font-size:.86rem;font-weight:600;word-break:break-word;transition:border-color .2s var(--ease),background .2s var(--ease)}
.cr-option.on{border-color:var(--accent);background:rgba(0,224,255,.12)}
.cr-hint2{font-size:.76rem;color:var(--muted);margin-top:6px;line-height:1.5}
.cr-wrap{position:relative;z-index:1;max-width:660px;margin:0 auto;padding:22px 18px 60px;display:flex;flex-direction:column;gap:16px}

.cr-card{
  background:linear-gradient(155deg,rgba(255,255,255,.06),rgba(255,255,255,.02) 60%);
  border:1px solid var(--border);border-radius:16px;padding:18px;backdrop-filter:blur(12px);
}
:root[data-theme="light"] .cr-card{background:var(--card);box-shadow:0 2px 14px rgba(20,20,28,.06)}
.cr-card-title{font-family:var(--font-display);font-size:1rem;font-weight:700;margin-bottom:5px}
.cr-card-sub{font-size:.79rem;color:var(--muted);line-height:1.55;margin-bottom:16px}

.cr-field{margin-bottom:14px}
.cr-label{display:block;font-size:.68rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin-bottom:7px}
.cr-input{
  width:100%;padding:12px 13px;border-radius:11px;background:rgba(255,255,255,.05);
  border:1px solid var(--border-strong);color:var(--text);font-size:.85rem;outline:none;
  transition:border-color .2s var(--ease);
}
:root[data-theme="light"] .cr-input{background:var(--dark3)}
.cr-input:focus{border-color:rgba(0,224,255,.55)}
.cr-input::placeholder{color:var(--muted2)}

.cr-btn{
  width:100%;padding:13px;border:none;border-radius:12px;font-size:.87rem;font-weight:700;color:#04121a;
  background:linear-gradient(90deg,var(--accent),var(--accent2));
  display:flex;align-items:center;justify-content:center;gap:8px;transition:opacity .2s var(--ease);
}
.cr-btn:disabled{opacity:.5;cursor:not-allowed}
.cr-btn svg{width:16px;height:16px}

.cr-spin{
  width:15px;height:15px;border-radius:50%;border:2px solid rgba(4,18,26,.28);border-top-color:#04121a;
  animation:crSpin .7s linear infinite;
}
@keyframes crSpin{to{transform:rotate(360deg)}}

.cr-msg{margin-top:13px;font-size:.79rem;text-align:center;line-height:1.55;min-height:1.1em}
.cr-msg.err{color:var(--red)}
.cr-msg.ok{color:var(--green)}

.cr-bots{display:flex;flex-direction:column;gap:9px}
.cr-bot{
  display:flex;align-items:center;gap:11px;padding:12px;border-radius:12px;
  background:rgba(255,255,255,.04);border:1px solid var(--border);
}
:root[data-theme="light"] .cr-bot{background:var(--dark3)}
.cr-bot-body{flex:1;min-width:0}
.cr-bot-name{font-size:.85rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cr-bot-meta{font-size:.71rem;color:var(--muted);margin-top:3px}
.cr-dot{width:9px;height:9px;border-radius:50%;background:var(--muted2);flex-shrink:0}
.cr-dot.on{background:var(--green);box-shadow:0 0 0 3px rgba(18,196,139,.18)}
.cr-dot.off{background:var(--red);box-shadow:0 0 0 3px rgba(255,59,92,.16)}
.cr-role{
  font-size:.63rem;font-weight:700;letter-spacing:.05em;text-transform:uppercase;
  padding:3px 8px;border-radius:20px;background:rgba(0,224,255,.14);color:var(--accent);
  border:1px solid rgba(0,224,255,.28);flex-shrink:0;
}
.cr-role.recv{background:rgba(124,92,255,.14);color:var(--accent2);border-color:rgba(124,92,255,.3)}

.cr-flow{
  display:flex;align-items:center;gap:10px;padding:12px 14px;border-radius:12px;margin-bottom:14px;
  background:rgba(0,224,255,.06);border:1px solid rgba(0,224,255,.18);font-size:.75rem;color:var(--muted);
}
.cr-flow b{color:var(--text);font-weight:600}
.cr-flow-arrow{color:var(--accent);font-weight:700}

.cr-empty{text-align:center;padding:26px 14px;font-size:.82rem;color:var(--muted);line-height:1.6}
.cr-empty a{color:var(--accent);text-decoration:none;font-weight:600}

.cr-cmd{
  margin-top:12px;padding:11px 13px;border-radius:10px;background:rgba(0,0,0,.28);
  border:1px solid var(--border);font-family:var(--font-mono);font-size:.72rem;
  color:var(--muted);word-break:break-all;line-height:1.5;
}
:root[data-theme="light"] .cr-cmd{background:var(--dark3);color:var(--text)}
.cr-diag{margin-top:12px;padding:12px 13px;border-radius:11px;background:rgba(255,59,92,.07);
  border:1px solid rgba(255,59,92,.22);font-size:.75rem;line-height:1.6}
.cr-diag-row{display:flex;gap:8px;align-items:flex-start;margin-bottom:6px}
.cr-diag-row:last-child{margin-bottom:0}
.cr-diag-mark{font-weight:700;flex-shrink:0}
.cr-diag-mark.on{color:var(--green)}
.cr-diag-mark.off{color:var(--red)}
.cr-diag-detail{color:var(--muted);display:block;margin-top:2px}
.cr-block{color:var(--amber);margin:0 0 10px}
altcha-widget{--altcha-max-width:100%}
.altcha-row{margin:14px 0}
.cr-hint{font-size:.72rem;color:var(--muted);margin-top:7px;line-height:1.5}
.cr-quota{font-size:.73rem;color:var(--muted);margin:-8px 0 14px;line-height:1.5}
.cr-quota a,.cr-quota button{color:var(--accent);text-decoration:none;font-weight:600}
.cr-quota button{border:0;background:transparent;padding:0;font:inherit;cursor:pointer}
.cr-hero{padding:4px 2px 2px}
.cr-hero-badge{display:inline-block;flex-shrink:0;font-size:.62rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;
  padding:5px 10px;border-radius:20px;background:rgba(0,224,255,.12);color:var(--accent);
  border:1px solid rgba(0,224,255,.26)}
.cr-hero-title{font-family:var(--font-display);font-size:1.5rem;font-weight:700;line-height:1.2;letter-spacing:-.02em}
.cr-hero-sub{font-size:.82rem;color:var(--muted);line-height:1.6;margin-top:8px}
.cr-steps{display:flex;flex-direction:column;gap:10px}
.cr-step{display:flex;gap:12px;align-items:flex-start;padding:13px 14px;border-radius:13px;
  background:rgba(255,255,255,.035);border:1px solid var(--border)}
:root[data-theme="light"] .cr-step{background:var(--card)}
.cr-step b{display:block;font-size:.82rem;font-weight:600;margin-bottom:3px}
.cr-step span{font-size:.74rem;color:var(--muted);line-height:1.55}
.cr-step-n{width:24px;height:24px;border-radius:50%;flex-shrink:0;display:flex;align-items:center;justify-content:center;
  font-size:.7rem;font-weight:700;color:#04121a;background:linear-gradient(135deg,var(--accent),var(--accent2))}
.cr-rules{list-style:none;display:flex;flex-direction:column;gap:10px}
.cr-rules li{position:relative;padding-left:18px;font-size:.77rem;color:var(--muted);line-height:1.6}
.cr-rules li::before{content:"";position:absolute;left:0;top:8px;width:6px;height:6px;border-radius:50%;
  background:linear-gradient(135deg,var(--accent),var(--accent2))}
.cr-rules b{color:var(--text);font-weight:600}
.cr-rules a{color:var(--accent);text-decoration:none;font-weight:600}
.cr-foot{text-align:center;font-size:.68rem;color:var(--muted2);line-height:1.6;padding:4px 0 10px}
.cr-history-list{max-height:420px;overflow-y:auto;display:flex;flex-direction:column;gap:10px;margin-top:4px}
.cr-history-empty{padding:16px 4px;text-align:center;font-size:.76rem;color:var(--muted)}
.cr-history-item{padding:12px 13px;border-radius:12px;background:rgba(255,255,255,.035);border:1px solid var(--border)}
:root[data-theme="light"] .cr-history-item{background:var(--card)}
.cr-history-head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px}
.cr-history-status{font-size:.68rem;font-weight:700;padding:3px 9px;border-radius:20px;flex-shrink:0}
.cr-history-status.pending{background:rgba(245,166,35,.15);color:var(--amber)}
.cr-history-status.confirmed{background:rgba(18,196,139,.15);color:var(--green)}
.cr-history-status.declined{background:rgba(255,59,92,.15);color:var(--red)}
.cr-history-status.expired{background:rgba(255,255,255,.08);color:var(--muted)}
.cr-history-link{font-size:.73rem;color:var(--muted);word-break:break-all;font-family:var(--font-mono);line-height:1.5}
.cr-history-time{font-size:.68rem;color:var(--muted2);margin-top:4px}
.cr-history-actions{display:flex;gap:8px;margin-top:9px}
.cr-history-btn{flex:1;padding:8px 10px;border-radius:9px;border:1px solid var(--border-strong);background:transparent;
  color:var(--text);font-size:.72rem;font-weight:600;cursor:pointer}
.cr-history-btn:disabled{opacity:.4;cursor:not-allowed}
.cr-hide{display:none}
.cr-verify-overlay{position:fixed;inset:0;background:rgba(10,10,15,.75);backdrop-filter:blur(8px);display:none;align-items:center;justify-content:center;z-index:100;padding:24px}
.cr-verify-overlay.show{display:flex}
body:has(.cr-verify-overlay.show){overflow:hidden}
.cr-premium-overlay{position:fixed;inset:0;background:rgba(10,10,15,.75);backdrop-filter:blur(8px);display:none;align-items:center;justify-content:center;z-index:120;padding:24px}
.cr-premium-overlay.show{display:flex}
body:has(.cr-premium-overlay.show){overflow:hidden}
.cr-premium-card{position:relative;width:min(100%,440px);max-height:min(88dvh,640px);overflow-y:auto;overscroll-behavior:contain;padding:26px 22px;border-radius:16px;border:1px solid rgba(255,255,255,.22);background:linear-gradient(155deg,rgba(255,255,255,.14),rgba(255,255,255,.03) 40%,rgba(255,255,255,.05) 100%),rgba(255,255,255,.06);box-shadow:0 20px 60px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.3);display:flex;flex-direction:column;gap:14px}
:root[data-theme="light"] .cr-premium-card{background:linear-gradient(155deg,rgba(255,255,255,.6),rgba(255,255,255,.2) 40%,rgba(255,255,255,.3) 100%);border-color:rgba(255,255,255,.65);box-shadow:0 20px 60px rgba(20,20,28,.16),inset 0 1px 0 rgba(255,255,255,.7)}
.cr-premium-kicker{text-align:center;color:var(--accent);font-size:.68rem;font-weight:800;letter-spacing:.16em}
.cr-premium-heading{text-align:center;font-family:var(--font-display);font-weight:800;font-size:1.25rem;line-height:1.3;margin-top:2px}
.cr-premium-copy{text-align:center;color:var(--muted);font-size:.8rem;line-height:1.55;margin:0}
.cr-premium-benefits{display:flex;flex-direction:column;gap:12px;padding:4px 7px 4px 0;max-height:min(23dvh,170px);overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin}
.cr-premium-benefit{display:flex;align-items:flex-start;gap:10px;font-size:.86rem;line-height:1.5;color:var(--text)}
.cr-premium-check{width:16px;height:16px;color:var(--green);flex-shrink:0;margin-top:2px}
.cr-premium-cta{display:block;text-align:center;text-decoration:none;padding:12px 15px;border-radius:12px;background:linear-gradient(100deg,var(--accent),#4b78ff);color:#04141a;font-weight:900;font-size:.83rem;letter-spacing:.045em;box-shadow:0 0 20px rgba(0,224,255,.34),0 0 38px rgba(75,120,255,.24);transition:transform .16s ease,box-shadow .16s ease}
.cr-premium-cta:hover{transform:translateY(-1px);box-shadow:0 0 25px rgba(0,224,255,.48),0 0 46px rgba(75,120,255,.34)}
.cr-premium-skip{align-self:center;margin-top:-7px;padding:7px 18px;border:1px solid var(--border-strong);border-radius:10px;background:rgba(0,0,0,.32);color:var(--muted);font-size:.76rem;font-weight:700;cursor:not-allowed;opacity:.58;transition:opacity .16s ease,color .16s ease,border-color .16s ease}
.cr-premium-skip:not(:disabled){background:rgba(255,255,255,.07);color:var(--text);cursor:pointer;opacity:1}
.cr-verify-card{width:100%;max-width:380px;max-height:90vh;overflow-y:auto;background:linear-gradient(155deg,rgba(255,255,255,.14),rgba(255,255,255,.03) 40%,rgba(255,255,255,.05) 100%),rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.22);border-radius:16px;padding:26px 22px;display:flex;flex-direction:column;gap:14px;box-shadow:0 20px 60px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.3)}
:root[data-theme="light"] .cr-verify-card{background:linear-gradient(155deg,rgba(255,255,255,.6),rgba(255,255,255,.2) 40%,rgba(255,255,255,.3) 100%);border-color:rgba(255,255,255,.65);box-shadow:0 20px 60px rgba(20,20,28,.16),inset 0 1px 0 rgba(255,255,255,.7)}
.cr-verify-step{display:none;flex-direction:column;gap:14px}.cr-verify-step.active{display:flex}
.overlay-title{font-family:var(--font-display);font-weight:700;font-size:1.05rem}.overlay-sub{font-size:.82rem;color:var(--muted);line-height:1.5}
.overlay-cancel{background:transparent;border:none;color:var(--muted);font-size:.78rem;align-self:center;text-decoration:underline}
.verify-icon-wrap{width:56px;height:56px;border-radius:16px;margin:0 auto;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,var(--accent),var(--accent2));color:#04141a}.verify-icon-wrap svg{width:28px;height:28px}
.verify-benefits{display:flex;flex-direction:column;gap:9px;margin:2px 0}.verify-benefit{display:flex;align-items:center;gap:9px;font-size:.82rem;color:var(--text)}.verify-benefit svg{width:16px;height:16px;color:var(--green);flex-shrink:0}
.verify-price-row{display:flex;align-items:baseline;justify-content:center;gap:6px;padding:14px 0;border-top:1px dashed var(--border-strong);border-bottom:1px dashed var(--border-strong)}.verify-price{font-family:var(--font-display);font-size:1.9rem;font-weight:700;color:var(--text)}.verify-price-usd,.verify-price-period{font-size:.78rem;color:var(--muted)}
.cr-verify-hint{font-size:.72rem;line-height:1.55;color:var(--muted)}.cr-verify-msg{font-size:.78rem;line-height:1.4;color:var(--red);min-height:1.1em}.cr-verify-msg.ok{color:var(--green)}
.acc-btn{background:linear-gradient(90deg,var(--accent),var(--accent2));border:none;color:#04141a;font-weight:700;font-size:.85rem;padding:11px 16px;border-radius:10px;transition:transform .15s var(--ease),box-shadow .15s var(--ease)}.acc-btn:hover{transform:translateY(-1px);box-shadow:0 8px 20px rgba(0,224,255,.25)}.acc-btn:disabled{opacity:.5;cursor:not-allowed;transform:none;box-shadow:none}
.acc-loader-ring{width:28px;height:28px;border-radius:50%;border:3px solid rgba(0,224,255,.2);border-top-color:var(--accent);animation:crSpin .8s linear infinite}.verify-success-icon{width:64px;height:64px;border-radius:50%;margin:4px auto 0;display:flex;align-items:center;justify-content:center;background:rgba(18,196,139,.12);color:var(--green)}.verify-success-icon svg{width:32px;height:32px}
</style>
</head>
<body>

<div class="aurora">
  <div class="blob blob-1"></div>
  <div class="blob blob-2"></div>
  <div class="blob blob-3"></div>
</div>

<div class="cr-nav">
  <button class="cr-back" id="crBackBtn">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M15 18l-6-6 6-6"/></svg>
    Back
  </button>
  <div class="cr-nav-title">Channel Reaction</div>
  <div class="cr-build">${PAGE_BUILD}</div>
</div>

<a href="/account?openSupport=1" class="cr-support-fab" aria-label="Customer Care" title="Customer Care">
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 13v-1a8 8 0 0116 0v1"/><rect x="2" y="13" width="5" height="7" rx="2"/><rect x="17" y="13" width="5" height="7" rx="2"/><path d="M20 20a4 4 0 01-4 4h-2"/></svg>
</a>

<div class="cr-wrap">

  <div class="cr-hero">
    <div class="cr-hero-top">
      <div class="cr-hero-badge">WhatsApp Tool</div>
      <a class="cr-coin cr-hide" id="coinChip" href="/account#rewards">
        <span class="cr-coin-ico"><i></i><i></i><i></i></span><span id="coinValue">0</span>
      </a>
    </div>
    <h1 class="cr-hero-title">WhatsApp Channel Reaction</h1>
    <p class="cr-hero-sub">Drop a channel post link and reactions or poll votes land on it in seconds. Nothing manual, nothing to wait for.</p>
  </div>

  <div id="crSkeleton" class="cr-card">
    <div class="sk-stack">
      <div class="sk-title"></div>
      <div class="sk-line w80"></div>
      <div class="sk-pill"></div>
      <div class="sk-line w30"></div>
      <div class="sk-input"></div>
      <div class="sk-btn full"></div>
    </div>
  </div>

  <script nonce="__CSP_NONCE__">
  setTimeout(function(){
    var sk = document.getElementById('crSkeleton');
    var mn = document.getElementById('crMain');
    if (mn && mn.classList.contains('cr-hide')) {
      mn.classList.remove('cr-hide');
      if (sk) sk.classList.add('cr-hide');
    }
  }, 6000);
  </script>

  <div class="cr-card cr-hide" id="crMain">
    <div class="cr-tabs" id="crTabs">
      <button type="button" class="cr-tab on" data-mode="react">Channel react</button>
      <button type="button" class="cr-tab" data-mode="vote">Poll votes</button>
    </div>
    <div class="cr-card-title" id="crTitle">React to a channel post</div>
    <div class="cr-card-sub" id="crSub">Paste a WhatsApp channel post link. Reactions are sent straight away.</div>
    <div class="cr-quota" id="quotaNote"></div>

    <div id="flowBox" class="cr-flow cr-hide">
      <span id="flowText"></span>
    </div>

    <form id="reactForm">
      <div class="cr-field">
        <label class="cr-label" for="channelLink">Channel post link</label>
        <input class="cr-input" id="channelLink" placeholder="https://whatsapp.com/channel/.../123" autocomplete="off" spellcheck="false" inputmode="url">
      </div>
      <div class="cr-prev cr-hide" id="crPrev">
        <img id="crPrevImg" alt="" referrerpolicy="no-referrer">
        <div><b id="crPrevName"></b><small id="crPrevPost"></small><small class="cr-prev-desc" id="crPrevDesc"></small></div>
      </div>

      <div id="reactBox" class="cr-field" style="margin-top:14px">
        <label class="cr-label">Emojis (pick up to 5, or leave empty for random)</label>
        <div class="cr-emojis" id="crEmojis"><button type="button" class="cr-emoji" data-emoji="❤️" aria-label="❤️">❤️</button><button type="button" class="cr-emoji" data-emoji="👍" aria-label="👍">👍</button><button type="button" class="cr-emoji" data-emoji="😂" aria-label="😂">😂</button><button type="button" class="cr-emoji" data-emoji="😮" aria-label="😮">😮</button><button type="button" class="cr-emoji" data-emoji="😢" aria-label="😢">😢</button><button type="button" class="cr-emoji" data-emoji="🙏" aria-label="🙏">🙏</button><button type="button" class="cr-emoji" data-emoji="🔥" aria-label="🔥">🔥</button><button type="button" class="cr-emoji" data-emoji="🎉" aria-label="🎉">🎉</button><button type="button" class="cr-emoji" data-emoji="💯" aria-label="💯">💯</button><button type="button" class="cr-emoji" data-emoji="👏" aria-label="👏">👏</button><button type="button" class="cr-emoji" data-emoji="😍" aria-label="😍">😍</button><button type="button" class="cr-emoji" data-emoji="🤔" aria-label="🤔">🤔</button></div>
      </div>

      <div id="pollBox" class="cr-field cr-hide" style="margin-top:14px">
        <label class="cr-label">Poll</label>
        <div class="cr-pollq" id="crPollQ"></div>
        <div class="cr-options" id="crOptions"></div>
        <div class="cr-hint2" id="crPollHint">Paste a poll post link to see its options.</div>
      </div>

      <div class="cr-field" style="margin-top:14px">
        <label class="cr-label" for="crAmount">Amount <span style="font-weight:500;color:var(--muted)">(optional, empty = as many as possible)</span></label>
        <input class="cr-input" id="crAmount" type="number" min="1" step="1" inputmode="numeric" placeholder="Leave empty for the maximum">
      </div>

      <div class="altcha-row"><altcha-widget id="crAltcha" challengeurl="/api/captcha/challenge" workers="4"></altcha-widget></div>
      <div class="cr-hint cr-block cr-hide" id="blockNote"></div>
      <button class="cr-btn" id="sendBtn" type="submit">
        <span class="cr-spin cr-hide" id="sendSpin"></span>
        <svg id="sendIcon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/></svg>
        <span id="sendLabel">Send reactions</span>
      </button>
    </form>
    <div class="cr-msg" id="msg"></div>
  </div>

  <div class="cr-card" id="crHistoryCard">
    <div class="cr-card-title">History</div>
    <div class="cr-card-sub">Your last 5 requests.</div>
    <div class="cr-history-list" id="crHistoryList"></div>
  </div>

  <div class="cr-steps">
    <div class="cr-step">
      <span class="cr-step-n">1</span>
      <div><b>Copy the post link</b><span>Open the channel post, tap the menu and choose Copy link.</span></div>
    </div>
    <div class="cr-step">
      <span class="cr-step-n">2</span>
      <div><b>Paste it above</b><span>The link ends with the post number, like /5749. For polls, pick the option you want.</span></div>
    </div>
    <div class="cr-step">
      <span class="cr-step-n">3</span>
      <div><b>Send</b><span>It is sent automatically and you see the result right here.</span></div>
    </div>
  </div>

  <div class="cr-card">
    <div class="cr-card-title">Before you send</div>
    <ul class="cr-rules">
      <li><a href="/account#rewards" id="ruleCost">Coins</a> are deducted from your balance when you send, and returned if it could not be done.</li>
      <li>Free accounts get <b>3 uses a day</b>. Verified accounts get unlimited uses.</li>
      <li>The link must be a channel <b>post</b> link, ending with the post number.</li>
      <li>Reactions and votes are sent automatically. Some may take a moment to arrive.</li>
    </ul>
  </div>

</div>

<div class="cr-premium-overlay" id="crPremiumBenefitsOverlay" aria-hidden="true">
  <section class="cr-premium-card" role="dialog" aria-modal="true" aria-labelledby="crPremiumBenefitsTitle">
    <div class="cr-premium-kicker">ES TEAMS TV</div>
    <div class="cr-premium-heading" id="crPremiumBenefitsTitle">PREMIUM BENEFITS</div>
    <p class="cr-premium-copy">Lower channel costs and unlimited reactions and votes.</p>
    <div class="cr-premium-benefits">
      <div class="cr-premium-benefit"><svg class="cr-premium-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg><span>Channel reactions cost 5 coins instead of 8</span></div>
      <div class="cr-premium-benefit"><svg class="cr-premium-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg><span>Poll votes cost 5 coins instead of 10</span></div>
      <div class="cr-premium-benefit"><svg class="cr-premium-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg><span>Unlimited channel reactions and poll votes</span></div>
    </div>
    <a class="cr-premium-cta" id="crPremiumBenefitsCta" href="/account?premium=1">GET PREMIUM</a>
    <button class="cr-premium-skip" id="crPremiumBenefitsSkip" type="button" disabled>Skip (15)</button>
  </section>
</div>

<div class="cr-verify-overlay" id="crVerifyOverlay" aria-hidden="true">
  <div class="cr-verify-card">
    <div class="cr-verify-step active" id="crVerifyStepIntro">
      <div class="verify-icon-wrap">
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l2.2 1.8 2.9-.6.9 2.8 2.8.9-.6 2.9L22 12l-1.8 2.2.6 2.9-2.8.9-.9 2.8-2.9-.6L12 22l-2.2-1.8-2.9.6-.9-2.8-2.8-.9.6-2.9L2 12l1.8-2.2-.6-2.9 2.8-.9.9-2.8 2.9.6z"/><path stroke-linecap="round" stroke-linejoin="round" d="M8.3 12.2l2.4 2.3 4.7-5.1"/></svg>
      </div>
      <div class="overlay-title" style="text-align:center">Get Verified</div>
      <div class="overlay-sub" style="text-align:center">Stand out with a verified badge, a personal ES TEAMS TV certificate, and 15% off paid services and coin charges while verified.</div>
      <div class="verify-benefits">
        <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>Verified badge on your profile</div>
        <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>Unlimited use of every free tool</div>
        <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>+3 Daily Coins Claim</div>
        <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>A downloadable verification certificate</div>
        <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>No ads on your account</div>
        <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>Free bot deployment</div>
        <div class="verify-benefit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>15% off paid services and coin charges while verified</div>
      </div>
      <div class="verify-price-row"><span class="verify-price" id="crVerifyPriceLabel">₦${VERIFICATION_PRICE_NGN.toLocaleString("en-US")}</span><span class="verify-price-usd">≈ $${(VERIFICATION_PRICE_NGN / NGN_PER_USD).toFixed(2)}</span><span class="verify-price-period">/ 30 days</span></div>
      <div class="cr-verify-hint">Your card is saved securely for renewals. Auto-renew stays off until you switch it on in Account settings, and you can remove the card there any time.</div>
      <div class="cr-verify-msg" id="crVerifyIntroMsg"></div>
      <button class="acc-btn" id="crVerifyPayBtn" type="button">Pay &amp; Verify</button>
      <button class="overlay-cancel" id="crVerifyCancel1" type="button">Cancel</button>
    </div>
    <div class="cr-verify-step" id="crVerifyStepProcessing">
      <div class="acc-loader-ring" style="margin:24px auto"></div>
      <div class="overlay-sub" style="text-align:center">Confirming your payment…</div>
    </div>
    <div class="cr-verify-step" id="crVerifyStepSuccess">
      <div class="verify-success-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg></div>
      <div class="overlay-title" style="text-align:center">You are now Verified</div>
      <div class="overlay-sub" style="text-align:center">Your certificate is ready, valid for 30 days.</div>
      <button class="acc-btn" id="crVerifyCloseSuccess" type="button">Continue</button>
    </div>
  </div>
</div>

<script nonce="__CSP_NONCE__">
  const PAYSTACK_PUBLIC_KEY = ${JSON.stringify(cfg.paystackPublicKey || "")};
  const VERIFICATION_PRICE_NGN = ${Number(VERIFICATION_PRICE_NGN)};
  const NGN_PER_USD = ${Number(NGN_PER_USD)};
  const LINK_RE = /^https:[/][/](www[.])?whatsapp[.]com[/]channel[/][A-Za-z0-9]{10,40}[/][0-9]{1,12}[/]?([?].*)?$/;
  const DEFAULT_IMG = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="24" fill="#12C48B"/><path d="M24 11a13 13 0 00-11.2 19.6L11 37l6.6-1.7A13 13 0 1024 11z" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"/></svg>');

  const linkInput = document.getElementById('channelLink');
  const sendBtn = document.getElementById('sendBtn');
  const sendLabel = document.getElementById('sendLabel');
  const msg = document.getElementById('msg');
  const flowBox = document.getElementById('flowBox');
  const flowText = document.getElementById('flowText');
  const quotaNote = document.getElementById('quotaNote');
  const blockNote = document.getElementById('blockNote');
  const crSkeleton = document.getElementById('crSkeleton');
  const crMain = document.getElementById('crMain');
  const sendSpin = document.getElementById('sendSpin');
  const sendIcon = document.getElementById('sendIcon');
  const coinChip = document.getElementById('coinChip');
  const coinValue = document.getElementById('coinValue');
  const crPrev = document.getElementById('crPrev');
  const crPrevImg = document.getElementById('crPrevImg');
  const crPrevName = document.getElementById('crPrevName');
  const crPrevPost = document.getElementById('crPrevPost');
  const crPrevDesc = document.getElementById('crPrevDesc');
  const reactBox = document.getElementById('reactBox');
  const pollBox = document.getElementById('pollBox');
  const crPollQ = document.getElementById('crPollQ');
  const crOptions = document.getElementById('crOptions');
  const crPollHint = document.getElementById('crPollHint');
  const crAmount = document.getElementById('crAmount');

  function setCoins(value, bump){
    if (typeof value !== 'number' || !isFinite(value)) return;
    coinValue.textContent = String(value);
    coinChip.classList.remove('cr-hide');
    if (bump) {
      coinChip.classList.remove('bump');
      void coinChip.offsetWidth;
      coinChip.classList.add('bump');
    }
  }
  const crAltcha = document.getElementById('crAltcha');
  let altchaValue = '';
  let altchaPassed = false;
  crAltcha.addEventListener('statechange', function(ev){
    altchaPassed = ev.detail.state === 'verified';
    altchaValue = altchaPassed ? ev.detail.payload : '';
    syncButton();
  });

  let state = { ready: false, free: false, loaded: false, sending: false, mode: 'react', config: null, option: null, pollOk: false, emojis: [] };

  document.getElementById('crBackBtn').addEventListener('click', function(){
    if (window.history.length > 1) window.history.back();
    else location.href = '/tools';
  });

  function escapeHtml(s){ const d = document.createElement('div'); d.textContent = s || ''; return d.innerHTML; }

  async function getJSON(url){
    const r = await fetch(url, { credentials: 'same-origin' });
    const d = await r.json().catch(function(){ return {}; });
    if(!r.ok) throw new Error(d.error || 'Request failed');
    return d;
  }
  async function postJSON(url, body){
    const r = await fetch(url, { method:'POST', credentials: 'same-origin', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body || {}) });
    const d = await r.json().catch(function(){ return {}; });
    if(!r.ok) throw Object.assign(new Error(d.error || 'Request failed'), { code: d.code || '', email: d.email || '' });
    return d;
  }

  function setMsg(text, kind){
    msg.textContent = text || '';
    msg.className = 'cr-msg' + (kind ? ' ' + kind : '');
    if (text && (kind === 'ok' || kind === 'err') && window.ESIOSFeedback) window.ESIOSFeedback.result(kind === 'ok' ? 'success' : 'error');
  }

  function blockedReason(){
    if(!state.loaded) return 'Checking availability\u2026';
    if(!state.ready) return 'This service is not available right now.';
    if(state.mode === 'vote' && !state.pollOk) return 'Paste a poll post link and pick an option.';
    if(!altchaPassed) return 'Complete the verification above first.';
    return '';
  }

  function syncButton(){
    const voteReady = state.mode !== 'vote' || (state.pollOk && state.option !== null);
    sendBtn.disabled = state.sending || !state.ready || !altchaPassed || !voteReady;
    const why = state.sending ? '' : (state.mode === 'vote' && state.pollOk && state.option === null ? 'Pick an option to vote for.' : blockedReason());
    blockNote.textContent = why;
    blockNote.className = why ? 'cr-hint cr-block' : 'cr-hint cr-block cr-hide';
  }

  function costFor(mode){
    const c = state.config || {};
    return mode === 'vote' ? (c.voteCost || 5) : (c.reactCost || 5);
  }

  function showCrVerifyStep(id){
    document.querySelectorAll('#crVerifyOverlay .cr-verify-step').forEach(function(el){ el.classList.remove('active'); });
    document.getElementById(id).classList.add('active');
  }
  function closeCrVerifyOverlay(){
    document.getElementById('crVerifyOverlay').classList.remove('show');
    document.getElementById('crVerifyOverlay').setAttribute('aria-hidden', 'true');
  }
  function openCrVerifyOverlay(){
    const overlay = document.getElementById('crVerifyOverlay');
    const msgEl = document.getElementById('crVerifyIntroMsg');
    showCrVerifyStep('crVerifyStepIntro');
    msgEl.textContent = '';
    overlay.classList.add('show');
    overlay.setAttribute('aria-hidden', 'false');
    const config = state.config || {};
    if (config.isPremium || config.isAdmin) {
      msgEl.textContent = 'Your account is already verified.';
      document.getElementById('crVerifyPayBtn').disabled = true;
      return;
    }
  }
  let premiumSkipTimer = null;
  let premiumSkipRemaining = 15;
  function stopPremiumSkipCountdown(){
    if (premiumSkipTimer !== null) {
      window.clearInterval(premiumSkipTimer);
      premiumSkipTimer = null;
    }
  }
  function startPremiumSkipCountdown(){
    stopPremiumSkipCountdown();
    const skipButton = document.getElementById('crPremiumBenefitsSkip');
    if (!skipButton) return;
    if (premiumSkipRemaining <= 0) {
      skipButton.textContent = 'Skip';
      skipButton.disabled = false;
      return;
    }
    skipButton.textContent = 'Skip (' + premiumSkipRemaining + ')';
    skipButton.disabled = true;
    premiumSkipTimer = window.setInterval(function(){
      if (premiumSkipRemaining > 1) {
        premiumSkipRemaining -= 1;
        skipButton.textContent = 'Skip (' + premiumSkipRemaining + ')';
        return;
      }
      premiumSkipRemaining = 0;
      stopPremiumSkipCountdown();
      skipButton.textContent = 'Skip';
      skipButton.disabled = false;
    }, 1000);
  }
  function openPremiumBenefits(){
    const overlay = document.getElementById('crPremiumBenefitsOverlay');
    if (overlay.classList.contains('show')) return;
    premiumSkipRemaining = 15;
    overlay.classList.add('show');
    overlay.setAttribute('aria-hidden', 'false');
    startPremiumSkipCountdown();
  }
  function closePremiumBenefits(){
    const overlay = document.getElementById('crPremiumBenefitsOverlay');
    const skipButton = document.getElementById('crPremiumBenefitsSkip');
    if (skipButton && skipButton.disabled) return;
    stopPremiumSkipCountdown();
    overlay.classList.remove('show');
    overlay.setAttribute('aria-hidden', 'true');
  }
  document.getElementById('crPremiumBenefitsSkip').addEventListener('click', closePremiumBenefits);
  window.addEventListener('pagehide', stopPremiumSkipCountdown);
  window.addEventListener('pageshow', function(){
    const overlay = document.getElementById('crPremiumBenefitsOverlay');
    const skipButton = document.getElementById('crPremiumBenefitsSkip');
    if (overlay.classList.contains('show') && skipButton.disabled && premiumSkipTimer === null) startPremiumSkipCountdown();
  });
  document.getElementById('crPremiumBenefitsOverlay').addEventListener('click', function(e){
    if (e.target.id === 'crPremiumBenefitsOverlay') closePremiumBenefits();
  });
  document.addEventListener('keydown', function(e){
    if (e.key === 'Escape') closePremiumBenefits();
  });
  document.getElementById('crVerifyCancel1').addEventListener('click', closeCrVerifyOverlay);
  document.getElementById('crVerifyCloseSuccess').addEventListener('click', closeCrVerifyOverlay);
  document.getElementById('crVerifyOverlay').addEventListener('click', function(e){
    if (e.target.id === 'crVerifyOverlay') closeCrVerifyOverlay();
  });
  document.getElementById('crVerifyPayBtn').addEventListener('click', async function(){
    const btn = document.getElementById('crVerifyPayBtn');
    const msgEl = document.getElementById('crVerifyIntroMsg');
    if (!PAYSTACK_PUBLIC_KEY || typeof PaystackPop === 'undefined') {
      msgEl.textContent = 'Payments are temporarily unavailable. Please try again later.';
      return;
    }
    const payMethod = await esPay.choose({ ngn: VERIFICATION_PRICE_NGN });
    if (!payMethod) return;
    btn.disabled = true;
    btn.innerHTML = '<span class="btn-spinner"></span>Starting…';
    let data;
    try {
      data = await postJSON('/api/verification/initialize', { method: payMethod });
    } catch (err) {
      btn.disabled = false;
      btn.textContent = 'Pay & Verify';
      msgEl.textContent = err.message || 'Could not start payment.';
      return;
    }
    btn.disabled = false;
    btn.textContent = 'Pay & Verify';
    esPay.open(data, {
      onSuccess: function(reference){
        showCrVerifyStep('crVerifyStepProcessing');
        confirmCrVerificationPayment(reference);
      },
      onError: function(err){ msgEl.textContent = (err && err.message) || 'Could not open payment.'; },
      onClose: function(){ if (!document.getElementById('crVerifyStepProcessing').classList.contains('active')) msgEl.textContent = 'Payment cancelled.'; },
    });
  });
  async function confirmCrVerificationPayment(reference){
    try {
      const result = await postJSON('/api/verification/confirm', { reference: reference });
      showCrVerifyStep('crVerifyStepSuccess');
      loadStatus();
      return result;
    } catch (err) {
      showCrVerifyStep('crVerifyStepIntro');
      document.getElementById('crVerifyIntroMsg').textContent = err.message || 'Could not confirm your payment. If you were charged, please contact support.';
      document.getElementById('crVerifyPayBtn').disabled = false;
    }
  }

  function paintMode(){
    const vote = state.mode === 'vote';
    document.querySelectorAll('.cr-tab').forEach(function(t){ t.classList.toggle('on', t.getAttribute('data-mode') === state.mode); });
    reactBox.classList.toggle('cr-hide', vote);
    pollBox.classList.toggle('cr-hide', !vote);
    document.getElementById('crTitle').textContent = vote ? 'Vote on a channel poll' : 'React to a channel post';
    document.getElementById('crSub').textContent = vote
      ? 'Paste a WhatsApp channel poll link, pick an option, and the votes are sent straight away.'
      : 'Paste a WhatsApp channel post link. Reactions are sent straight away.';
    sendLabel.textContent = vote ? 'Send votes' : 'Send reactions';
    const c = state.config;
    if (c) {
      flowText.textContent = c.free
        ? 'Admin access, no coins and no daily limit'
        : costFor(state.mode) + ' coins per ' + (vote ? 'vote request' : 'reaction request') + (c.unlimited ? ', unlimited uses' : ', ' + (c.dailyLimit || 3) + ' a day');
      document.getElementById('ruleCost').textContent = costFor(state.mode) + ' coins';
    }
    syncButton();
  }

  async function loadStatus(){
    try {
      const data = await getJSON('/api/wa/config');
      state.config = data;
      state.ready = !!data.ready;
      state.free = !!data.free;
      state.loaded = true;
      setCoins(data.coinBalance, false);
      crSkeleton.classList.add('cr-hide');
      crMain.classList.remove('cr-hide');
      flowBox.classList.remove('cr-hide');
      quotaNote.innerHTML = data.unlimited || data.free ? '' : '<button type="button" id="crGetVerifiedBtn">Get verified</button> for unlimited uses.';
      const getVerifiedBtn = document.getElementById('crGetVerifiedBtn');
      if (getVerifiedBtn) getVerifiedBtn.addEventListener('click', openCrVerifyOverlay);
      paintMode();
      if (!data.isPremium && !data.isAdmin) {
        openPremiumBenefits();
      }
    } catch (err) {
      state.loaded = true;
      state.ready = false;
      crSkeleton.classList.add('cr-hide');
      crMain.classList.remove('cr-hide');
      syncButton();
    }
  }

  document.querySelectorAll('.cr-tab').forEach(function(t){
    t.addEventListener('click', function(){
      state.mode = t.getAttribute('data-mode');
      setMsg('');
      paintMode();
      if (state.mode === 'vote' && LINK_RE.test(linkInput.value.trim())) loadPoll(linkInput.value.trim());
    });
  });

  document.querySelectorAll('.cr-emoji').forEach(function(b){
    b.addEventListener('click', function(){
      const e = b.getAttribute('data-emoji');
      const at = state.emojis.indexOf(e);
      if (at >= 0) state.emojis.splice(at, 1);
      else if (state.emojis.length < 5) state.emojis.push(e);
      else { setMsg('You can pick up to 5 emojis.', 'err'); return; }
      setMsg('');
      b.classList.toggle('on', state.emojis.indexOf(e) >= 0);
    });
  });

  /* ---- the channel's name and picture ---- */
  let previewTimer = null;
  let previewSeq = 0;
  async function loadPreview(){
    const link = linkInput.value.trim();
    const my = ++previewSeq;
    crPrev.classList.add('cr-hide');
    state.option = null; state.pollOk = false;
    crOptions.innerHTML = ''; crPollQ.textContent = '';
    crPollHint.textContent = 'Paste a poll post link to see its options.';
    syncButton();
    if (!LINK_RE.test(link)) return;
    crPrevName.textContent = 'Loading channel…';
    crPrevPost.textContent = 'Looking up channel information…';
    crPrevDesc.textContent = '';
    crPrev.classList.remove('cr-hide');
    try {
      const p = await getJSON('/api/wa/preview?link=' + encodeURIComponent(link));
      if (my !== previewSeq) return;
      crPrevImg.onerror = function(){ crPrevImg.onerror = null; crPrevImg.src = DEFAULT_IMG; };
      crPrevImg.src = p.image || DEFAULT_IMG;
      crPrevName.textContent = p.name || 'WhatsApp Channel';
      crPrevPost.textContent = 'Post #' + p.postId;
      crPrevDesc.textContent = p.description || '';
    } catch (err) { crPrev.classList.add('cr-hide'); }
    if (state.mode === 'vote') loadPoll(link);
  }

  async function loadPoll(link){
    const my = previewSeq;
    crPollHint.textContent = 'Loading the poll\u2026';
    try {
      const p = await postJSON('/api/wa/poll-info', { link: link });
      if (my !== previewSeq) return;
      crPollQ.textContent = p.question || '';
      crOptions.innerHTML = '';
      (p.options || []).forEach(function(o){
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'cr-option'; b.textContent = o.text;
        b.addEventListener('click', function(){
          state.option = o.index;
          Array.prototype.forEach.call(crOptions.children, function(c){ c.classList.remove('on'); });
          b.classList.add('on');
          syncButton();
        });
        crOptions.appendChild(b);
      });
      state.pollOk = true;
      crPollHint.textContent = 'Pick the option you want to vote for.';
    } catch (err) {
      if (my !== previewSeq) return;
      state.pollOk = false;
      crPollHint.textContent = err.message || 'Could not read that poll.';
    }
    syncButton();
  }

  linkInput.addEventListener('input', function(){
    setMsg('');
    clearTimeout(previewTimer);
    previewTimer = setTimeout(loadPreview, 450);
  });

  document.getElementById('reactForm').addEventListener('submit', async function(e){
    e.preventDefault();
    if(state.sending) return;

    const link = linkInput.value.trim();
    if(!link){ setMsg('Paste a channel post link first.', 'err'); return; }
    if(!/^https:[/][/](www[.])?whatsapp[.]com[/]channel[/]/i.test(link)){
      setMsg('The link must start with https://whatsapp.com/channel/', 'err');
      return;
    }
    if(!LINK_RE.test(link)){
      setMsg('That link is missing the post number at the end, like /5749.', 'err');
      return;
    }
    const blocked = blockedReason();
    if(blocked){ setMsg(blocked, 'err'); return; }
    const amountRaw = crAmount.value.trim();
    const amount = amountRaw ? Number(amountRaw) : undefined;
    if (amountRaw && (!isFinite(amount) || amount < 1 || Math.floor(amount) !== amount)) { setMsg('Amount must be a whole number, or leave it empty.', 'err'); return; }

    const vote = state.mode === 'vote';
    state.sending = true;
    syncButton();
    sendLabel.textContent = 'Sending\u2026';
    sendSpin.classList.remove('cr-hide');
    sendIcon.classList.add('cr-hide');
    setMsg('');
    try {
      const body = { link: link, altcha: altchaValue, amount: amount };
      const endpoint = vote ? '/api/wa/vote' : '/api/wa/react';
      if (vote) body.option = state.option;
      else body.emojis = state.emojis.slice();
      const submit = () => postJSON(endpoint, body);
      let res;
      try {
        res = await submit();
      } catch (err) {
        if (err.code !== 'EMAIL_VERIFICATION_REQUIRED' || !window.ESTEmailVerification) throw err;
        await window.ESTEmailVerification.require({ email: err.email, purpose: 'protected_action_email' });
        return;
      }
      const n = Number(res.sent || 0).toLocaleString();
      setMsg(vote
        ? n + ' vote' + (res.sent === 1 ? '' : 's') + ' sent' + (res.option ? ' for ' + res.option : '') + '.'
        : n + ' reaction' + (res.sent === 1 ? '' : 's') + ' sent' + (res.processing ? '. Some are still arriving, it may take a moment.' : '.'), 'ok');
      setCoins(res.coinBalance, true);
      if (crAltcha.reset) crAltcha.reset();
      altchaPassed = false; altchaValue = '';
      loadHistory();
    } catch (err) {
      setMsg(err.message || 'Could not send that.', 'err');
      if (err.code === 'CAPTCHA') {
        if (crAltcha.reset) crAltcha.reset();
        altchaPassed = false; altchaValue = '';
      }
    } finally {
      state.sending = false;
      sendLabel.textContent = vote ? 'Send votes' : 'Send reactions';
      sendSpin.classList.add('cr-hide');
      sendIcon.classList.remove('cr-hide');
      syncButton();
    }
  });

  const STATUS_TEXT = { pending: 'Pending', confirmed: 'Confirmed', declined: 'Declined', expired: 'Expired' };
  const crHistoryList = document.getElementById('crHistoryList');

  function fmtHistoryTime(ts){
    const d = new Date(ts);
    return d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' }) + ' at ' + d.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' });
  }

  function historyItemHtml(entry){
    const status = entry.status || 'pending';
    const auto = !!entry.auto;
    const label = auto ? 'Sent' : (STATUS_TEXT[status] || status);
    const kind = entry.kind === 'vote' ? 'Poll vote' : 'Reaction';
    const sent = auto && entry.sent ? ' | ' + Number(entry.sent).toLocaleString() + ' sent' : '';
    return '<div class="cr-history-item">' +
      '<div class="cr-history-head">' +
        '<span class="cr-history-status ' + status + '">' + label + '</span>' +
        '<span class="cr-history-time" style="margin-left:8px">' + escapeHtml(kind) + sent + '</span>' +
      '</div>' +
      '<div class="cr-history-link">' + escapeHtml(entry.link || '') + '</div>' +
      '<div class="cr-history-time">' + fmtHistoryTime(entry.createdAt) + '</div>' +
      '<div class="cr-history-actions">' +
        '<button type="button" class="cr-history-btn" data-copy-link="' + escapeHtml(entry.link || '') + '">Copy Link</button>' +
        '<button type="button" class="cr-history-btn" data-again-link="' + escapeHtml(entry.link || '') + '" data-again-kind="' + (entry.kind === 'vote' ? 'vote' : 'react') + '">Use again</button>' +
      '</div>' +
    '</div>';
  }

  function renderHistory(list){
    if(!list.length){ crHistoryList.innerHTML = '<div class="cr-history-empty">No requests yet. Your sent links will show up here.</div>'; return; }
    crHistoryList.innerHTML = list.map(historyItemHtml).join('');
    crHistoryList.querySelectorAll('[data-copy-link]').forEach(function(btn){
      btn.addEventListener('click', function(){
        const link = btn.getAttribute('data-copy-link');
        navigator.clipboard.writeText(link).then(function(){ setMsg('Link copied.', 'ok'); }).catch(function(){ setMsg('Could not copy link.', 'err'); });
      });
    });
    crHistoryList.querySelectorAll('[data-again-link]').forEach(function(btn){
      btn.addEventListener('click', function(){
        state.mode = btn.getAttribute('data-again-kind') === 'vote' ? 'vote' : 'react';
        linkInput.value = btn.getAttribute('data-again-link');
        paintMode();
        loadPreview();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  async function loadHistory(){
    try {
      const data = await getJSON('/api/channel-react/history');
      renderHistory(data.entries || []);
    } catch (err) {
      crHistoryList.innerHTML = '<div class="cr-history-empty">Could not load your history right now.</div>';
    }
  }

  loadStatus();
  loadHistory();
  setInterval(() => { if (!document.hidden) { loadStatus(); loadHistory(); } }, 30000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { loadStatus(); loadHistory(); }
  });
</script>
</body>
</html>`;
}
