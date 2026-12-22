import { siteHeadFor } from "../config/site.js";

export function renderAdmin(cfg) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
${cfg.devToolsBlock || ""}
<script nonce="__CSP_NONCE__">document.documentElement.setAttribute("data-theme", localStorage.getItem("theme")||"dark");</script>
<meta name="viewport" content="width=device-width,initial-scale=1">
${siteHeadFor("admin")}
<script nonce="__CSP_NONCE__">(function(){var m=document.getElementById("themeColorMeta");if(m)m.setAttribute("content",document.documentElement.getAttribute("data-theme")==="light"?"#F5F6FA":"#0A0A0F");})();</script>
<script nonce="__CSP_NONCE__" src="/interactive.js" defer></script>
<script nonce="__CSP_NONCE__" src="/admin-ads.js" defer></script>
<script nonce="__CSP_NONCE__" type="module" src="/admin-achievements.js"></script>
<title>ES TEAMS TV</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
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
  --ease:cubic-bezier(.22,1,.36,1);
}
:root[data-theme="light"]{
  --dark:#F5F6FA;--dark3:#ECEEF3;--card:#FFFFFF;--card2:#F0F1F5;
  --border:rgba(0,0,0,.08);--border-strong:rgba(0,0,0,.14);
  --text:#14141C;--muted:rgba(20,20,28,.55);--muted2:rgba(20,20,28,.3);
  --nav-bg:rgba(255,255,255,.92);
}
*,*::before,*::after{margin:0;padding:0;box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{height:100%}
body{background:var(--dark);color:var(--text);font-family:var(--font-body);min-height:100%;overflow-x:hidden;position:relative}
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

.ad-nav{
  position:sticky;top:0;z-index:10;height:58px;display:flex;align-items:center;gap:14px;padding:0 18px;
  background:var(--nav-bg);border-bottom:1px solid var(--border);backdrop-filter:blur(20px);
}
.ad-back{display:flex;align-items:center;gap:6px;color:var(--muted);text-decoration:none;font-size:.85rem;font-weight:600;background:transparent;border:none;cursor:pointer;font-family:inherit;padding:0}
.ad-back:hover{color:var(--accent)}
.ad-back svg{width:18px;height:18px}
.ad-nav-title{font-family:var(--font-display);font-weight:700;font-size:.95rem}

.ad-dashboard{width:min(1480px,100%);margin:0 auto;padding:14px 24px 36px;display:grid;grid-template-columns:minmax(0,1fr);gap:22px;align-items:start;position:relative;z-index:1}
.ad-sidebar{
  position:sticky;top:78px;align-self:start;display:flex;flex-direction:column;gap:6px;padding:12px;border-radius:18px;
  background:linear-gradient(155deg,rgba(255,255,255,.13),rgba(255,255,255,.025) 44%,rgba(255,255,255,.06)),rgba(18,20,32,.58);
  border:1px solid rgba(255,255,255,.2);box-shadow:0 16px 40px rgba(0,0,0,.28),inset 0 1px 0 rgba(255,255,255,.2);
  -webkit-backdrop-filter:blur(14px) saturate(135%);backdrop-filter:blur(14px) saturate(135%);
}
:root[data-theme="light"] .ad-sidebar{background:linear-gradient(155deg,rgba(255,255,255,.78),rgba(255,255,255,.44) 44%,rgba(255,255,255,.62)),rgba(255,255,255,.7);border-color:rgba(255,255,255,.72);box-shadow:0 16px 40px rgba(20,20,28,.1),inset 0 1px 0 rgba(255,255,255,.82)}
.ad-sidebar-label{padding:5px 10px 9px;color:var(--muted);font-size:.64rem;font-weight:800;letter-spacing:.12em;text-transform:uppercase}
.ad-sidebar-link{display:flex;align-items:center;min-height:42px;padding:9px 11px;border-radius:12px;border:1px solid transparent;color:var(--muted);font-size:.78rem;font-weight:700;text-decoration:none;white-space:nowrap;transition:color .18s var(--ease),background .18s var(--ease),border-color .18s var(--ease)}
.ad-sidebar-link:hover,.ad-sidebar-link:focus-visible{color:var(--text);background:rgba(255,255,255,.09);border-color:var(--border-strong)}
.ad-dashboard-main{min-width:0}
.ad-wrap{max-width:none;margin:0;padding:14px 0 60px;position:relative;z-index:1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:start}
.ad-hero,.ad-section-label{grid-column:1/-1;scroll-margin-top:84px}
.ad-wrap>.ad-section-label{margin:8px 0 0}
.ad-wrap>.ad-card{min-width:0;margin-bottom:0}
#weeklyActivityReviewCard,#adsCard,#promoReviewsCard,#botsCard{grid-column:1/-1}
@media(max-width:1080px){.ad-dashboard{gap:16px;padding-right:16px;padding-left:16px}}
@media(max-width:820px){
  .ad-dashboard{display:block;padding:0 14px 24px}
  .ad-sidebar{position:sticky;top:58px;z-index:9;flex-direction:row;align-items:center;gap:6px;margin:8px 0 0;padding:7px;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;border-radius:15px}
  .ad-sidebar::-webkit-scrollbar{display:none}
  .ad-sidebar-label{display:none}
  .ad-sidebar-link{flex:0 0 auto;min-height:36px;padding:8px 11px;font-size:.72rem}
  .ad-wrap{padding-top:16px}
}
@media(max-width:620px){.ad-dashboard{padding-right:10px;padding-left:10px}.ad-wrap{grid-template-columns:minmax(0,1fr);gap:13px;padding-top:13px}.ad-hero,.ad-section-label,.ad-card,#weeklyActivityReviewCard,#adsCard,#promoReviewsCard,#botsCard{grid-column:1/-1}}

.ad-hero{
  display:flex;align-items:center;gap:14px;
  background:linear-gradient(155deg,rgba(255,255,255,.1),rgba(255,255,255,.02) 40%,rgba(255,255,255,.04) 100%),rgba(255,255,255,.045);
  border:1px solid rgba(255,255,255,.16);
  box-shadow:0 16px 40px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.12);
  border-radius:18px;padding:18px;margin-bottom:0;
}
:root[data-theme="light"] .ad-hero{
  background:linear-gradient(155deg,rgba(255,255,255,.5),rgba(255,255,255,.16) 40%,rgba(255,255,255,.24) 100%);
  border:1px solid rgba(255,255,255,.55);
  box-shadow:0 16px 40px rgba(20,20,28,.1),inset 0 1px 0 rgba(255,255,255,.6);
}
.ad-avatar{
  width:54px;height:54px;border-radius:50%;background:linear-gradient(135deg,var(--accent),var(--accent2));
  display:flex;align-items:center;justify-content:center;font-family:var(--font-display);font-weight:700;
  font-size:1.2rem;color:#04141a;background-size:cover;background-position:center;flex-shrink:0;
}
.ad-hero-name{font-family:var(--font-display);font-weight:700;font-size:1.05rem;display:flex;align-items:center;gap:4px}
.ad-hero-sub{font-size:.8rem;color:var(--muted);margin-top:2px}
.ad-verified{display:inline-flex}

.ad-card{
  background:linear-gradient(155deg,rgba(255,255,255,.1),rgba(255,255,255,.02) 40%,rgba(255,255,255,.04) 100%),rgba(255,255,255,.045);
  border:1px solid rgba(255,255,255,.16);
  box-shadow:0 16px 40px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.12);
  border-radius:16px;margin-bottom:0;overflow:hidden;border-left-width:3px;
}
.ad-card.accent-blue{border-left-color:var(--accent)}
.ad-card.accent-purple{border-left-color:var(--accent2)}
.ad-card.accent-green{border-left-color:#3DDC84}
.ad-card.accent-gold{border-left-color:#F5B700}
.ad-card.accent-red{border-left-color:#ff3b5c}
.ad-section-label{
  display:flex;align-items:center;gap:10px;margin:28px 0 12px;font-family:var(--font-display);
  font-size:.72rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);
}
.ad-section-label::after{content:'';flex:1;height:1px;background:var(--border)}
.ad-section-label:first-child{margin-top:0}
.api-aa-toolbar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px}
.api-aa-range{display:flex;gap:6px;flex-wrap:wrap}
.api-aa-range button{padding:7px 11px;border-radius:999px;border:1px solid var(--border-strong);background:var(--card2);color:var(--muted);font-size:.7rem;font-weight:800}
.api-aa-range button.active{background:linear-gradient(135deg,var(--accent),var(--accent2));color:#04141a;border-color:transparent}
.api-aa-note{font-size:.68rem;line-height:1.4;color:var(--muted);margin:6px 0 10px;padding:7px 10px;border:1px solid var(--border);border-radius:11px;background:rgba(255,255,255,.025)}
.api-aa-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:12px}
.api-aa-stat{min-width:0;padding:11px 12px;border-radius:12px;border:1px solid var(--border);background:var(--card2)}
.api-aa-stat-label{font-size:.61rem;letter-spacing:.07em;text-transform:uppercase;color:var(--muted);font-weight:800}
.api-aa-stat-value{font-family:var(--font-display);font-weight:800;font-size:1.08rem;margin-top:4px;overflow-wrap:anywhere}
.api-aa-product-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin-bottom:14px}
.api-aa-product{border:1px solid var(--border-strong);border-radius:13px;padding:12px;background:linear-gradient(155deg,rgba(255,255,255,.07),rgba(255,255,255,.015))}
.api-aa-product h4{margin:0 0 10px;font:700 .82rem var(--font-display);color:var(--accent)}
.api-aa-product-grid .api-aa-product:nth-child(2) h4{color:var(--accent2)}
.api-aa-product-grid .api-aa-product:nth-child(3) h4{color:#a78bfa}
.api-aa-mini{display:flex;justify-content:space-between;gap:8px;padding:5px 0;border-top:1px solid var(--border);font-size:.68rem;color:var(--muted)}
.api-aa-mini b{color:var(--text);font-variant-numeric:tabular-nums}
.api-aa-chart{border:1px solid var(--border);border-radius:13px;padding:12px;background:var(--card2);margin-bottom:14px}
.api-aa-chart svg{display:block;width:100%;height:170px;overflow:visible}
.api-aa-chart text{font:10px system-ui,sans-serif;fill:var(--muted)}
.api-aa-legend{display:flex;gap:14px;font-size:.66rem;color:var(--muted);margin-top:6px}
.api-aa-legend span{display:flex;align-items:center;gap:5px}.api-aa-legend i{width:8px;height:8px;border-radius:50%;display:inline-block}
.api-aa-columns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-bottom:14px}
.api-aa-list{border:1px solid var(--border);border-radius:12px;background:rgba(0,0,0,.08);padding:10px;min-width:0}
.api-aa-list-title{font:700 .76rem var(--font-display);margin:0 0 6px}
.api-aa-row{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;padding:8px 0;border-bottom:1px solid var(--border);font-size:.67rem}
.api-aa-row:last-child{border-bottom:0}.api-aa-path{min-width:0;overflow-wrap:anywhere;color:var(--muted)}
.api-aa-count{flex-shrink:0;color:var(--accent);font-weight:800;font-variant-numeric:tabular-nums}
.api-aa-error{color:#ff758d}.api-aa-activity{margin-top:4px}.api-aa-scroll{max-height:144px;overflow-y:auto;overscroll-behavior:contain}
.api-aa-load{width:100%;margin-top:9px;padding:9px 12px;border:1px solid var(--border-strong);border-radius:10px;background:var(--card2);color:var(--text);font-weight:700;font-size:.72rem}
@media(max-width:430px){.api-aa-product-grid,.api-aa-columns{grid-template-columns:1fr}.api-aa-stat-value{font-size:1rem}}
:root[data-theme="light"] .ad-card{
  background:linear-gradient(155deg,rgba(255,255,255,.5),rgba(255,255,255,.16) 40%,rgba(255,255,255,.24) 100%);
  border:1px solid rgba(255,255,255,.55);
  box-shadow:0 16px 40px rgba(20,20,28,.1),inset 0 1px 0 rgba(255,255,255,.6);
}
.ad-card-header{
  display:flex;align-items:center;gap:10px;padding:16px 18px;cursor:pointer;user-select:none;
}
.ad-card-header svg.ad-icon{width:19px;height:19px;color:var(--accent);flex-shrink:0}
.ad-card-header-title{font-family:var(--font-display);font-weight:700;font-size:.92rem;flex:1}
.ad-card-count{font-size:.72rem;color:var(--muted);font-weight:700;background:var(--card2);padding:2px 9px;border-radius:20px;margin-right:2px}
.ad-chevron{width:16px;height:16px;color:var(--muted);transition:transform .25s var(--ease);flex-shrink:0}
.ad-card.open .ad-chevron{transform:rotate(180deg)}
.ad-card-body{max-height:0;overflow:hidden;transition:max-height .35s var(--ease)}
.ad-card.open .ad-card-body{max-height:2400px}
.ad-card-body-inner{padding:0 18px 18px}

@keyframes adSpin{to{transform:rotate(360deg)}}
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
.tfa-switch.busy .tfa-switch-dot{border:2px solid rgba(4,20,26,.35);border-top-color:#04141a;background:#fff;animation:adSpin .6s linear infinite}

.ad-search-wrap{position:relative;margin-bottom:14px}
.ad-search-wrap svg{position:absolute;left:12px;top:50%;transform:translateY(-50%);width:15px;height:15px;opacity:.4;pointer-events:none}
.ad-search-wrap input{
  width:100%;background:var(--dark3);border:1px solid var(--border-strong);border-radius:10px;
  padding:11px 12px 11px 36px;color:var(--text);font-size:.85rem;outline:none;transition:border-color .2s var(--ease);
}
.ad-search-wrap input:focus{border-color:var(--accent)}

.ad-list{display:flex;flex-direction:column;gap:8px;min-height:20px}
.ad-row{
  display:flex;align-items:center;gap:10px;padding:10px;border-radius:12px;background:var(--card2);
  border:1px solid var(--border);transition:opacity .25s var(--ease),transform .25s var(--ease);
}
.ad-row.removing{opacity:0;transform:scale(.96)}
.ad-row-avatar{
  width:38px;height:38px;border-radius:50%;background:linear-gradient(135deg,var(--accent),var(--accent2));
  display:flex;align-items:center;justify-content:center;font-size:.8rem;font-weight:700;color:#04141a;
  flex-shrink:0;background-size:cover;background-position:center;
}
.ad-row-info{flex:1;min-width:0}
.ad-row-name{font-size:.85rem;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;align-items:center;gap:4px}
.ad-row-email{font-size:.72rem;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ad-row-actions{display:flex;align-items:center;gap:6px;flex-shrink:0}
.ad-act-btn{
  width:33px;height:33px;border-radius:50%;border:1px solid var(--border-strong);background:var(--dark3);
  color:var(--muted);display:flex;align-items:center;justify-content:center;flex-shrink:0;
  transition:all .18s var(--ease);
}
.ad-act-btn svg{width:15px;height:15px}
.ad-act-btn:hover{color:var(--accent);border-color:var(--accent)}
.ad-act-btn:disabled{opacity:.55;cursor:default}
.ad-act-btn.reset:hover{color:var(--accent2);border-color:var(--accent2)}
.ad-act-btn.ban:hover{color:#FFB020;border-color:#FFB020}
.ad-act-btn.delete:hover{color:var(--red);border-color:var(--red)}
.ad-act-btn.unban:hover{color:#3DDC84;border-color:#3DDC84}
.ad-act-btn.verify{background:linear-gradient(135deg,var(--accent),var(--accent2));color:#04141a;border-color:transparent}
.ad-act-btn.verify:hover{color:#04141a;border-color:transparent;opacity:.9}
.ad-act-btn.verified{color:var(--muted2);border-color:var(--border);background:var(--dark3);opacity:.85}
.ad-act-btn.verified:hover{color:#FFB020;border-color:#FFB020}
.ad-act-btn.done{color:#3DDC84;border-color:#3DDC84;background:rgba(61,220,132,.12)}
.ad-act-btn.done.danger-done{color:var(--red);border-color:var(--red);background:rgba(255,59,92,.12)}

.ad-spinner{width:14px;height:14px;border:2px solid rgba(255,255,255,.2);border-top-color:currentColor;border-radius:50%;display:inline-block;animation:adSpin .6s linear infinite}
@keyframes adSpin{to{transform:rotate(360deg)}}

.ad-empty,.ad-hint{font-size:.8rem;color:var(--muted);text-align:center;padding:18px 8px}
.promo-review-list{max-height:560px;overflow-y:auto;padding-right:4px;overscroll-behavior:contain;scrollbar-width:thin}
.ad-loadmore{
  width:100%;padding:10px;border-radius:10px;border:1px solid var(--border-strong);background:transparent;
  color:var(--accent);font-size:.8rem;font-weight:700;margin-top:10px;
}
.ad-loadmore:disabled{opacity:.5}

.ad-overlay{
  position:fixed;inset:0;background:rgba(0,0,0,.65);backdrop-filter:blur(6px);z-index:60;
  display:flex;align-items:center;justify-content:center;padding:20px;opacity:0;pointer-events:none;
  transition:opacity .25s var(--ease);
}
.ad-overlay.show{opacity:1;pointer-events:auto}
body:has(.ad-overlay.show){overflow:hidden}

.ad-storage-row{margin-bottom:16px}
.ad-storage-row:last-child{margin-bottom:0}
.ad-storage-label{display:flex;justify-content:space-between;align-items:baseline;font-size:.85rem;font-weight:700;margin-bottom:7px}
.ad-storage-amt{font-size:.74rem;color:var(--muted);font-weight:600}
.ad-storage-track{height:10px;border-radius:6px;background:var(--card2);overflow:hidden;border:1px solid var(--border)}
.ad-storage-fill{height:100%;border-radius:6px;transition:width .4s var(--ease);background:linear-gradient(90deg,var(--accent),var(--accent2))}
.ad-storage-fill.warn{background:var(--red)}
.ad-storage-err{font-size:.78rem;color:var(--muted)}

.dbu-mini{display:flex;align-items:center;gap:14px}
.dbu-mini-ring{position:relative;width:64px;height:64px;flex-shrink:0}
.dbu-mini-ring svg{width:100%;height:100%;transform:rotate(-90deg)}
.dbu-mini-pct{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-family:var(--font-mono);font-size:.78rem;font-weight:700}
.dbu-open-btn{margin-top:12px;width:100%}
.dbu-gauge{position:relative;width:210px;height:210px;margin:6px auto 18px}
.dbu-gauge svg{position:absolute;inset:0;width:100%;height:100%}
.dbu-spin{transform-origin:100px 100px;animation:dbuSpin 16s linear infinite}
.dbu-orbit{transform-origin:100px 100px;animation:dbuSpin 5s linear infinite}
.dbu-prog{transform:rotate(-90deg);transform-origin:100px 100px;transition:stroke-dasharray .9s var(--ease),stroke .3s}
.dbu-center{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.dbu-pct{font-family:var(--font-display);font-weight:800;font-size:2.1rem;line-height:1}
.dbu-pct-sub{font-size:.62rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);margin-top:6px}
.dbu-stats{display:flex;gap:8px;margin-bottom:16px}
.dbu-stat{flex:1;padding:10px 6px;border-radius:12px;text-align:center;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14)}
.dbu-stat b{display:block;font-family:var(--font-mono);font-size:.95rem}
.dbu-stat span{font-size:.58rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}
.dbu-reset{text-align:center;font-size:.74rem;color:var(--muted);margin:2px 0 10px}
.dbu-reset b{color:var(--accent);font-family:var(--font-mono)}
@keyframes dbuSpin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.dbu-spin,.dbu-orbit{animation:none}}
.mt-row{display:flex;align-items:center;gap:14px}

.cn-input{width:100%;padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:var(--bg2,transparent);color:inherit;font-family:inherit;font-size:.85rem}
.cn-results{display:flex;flex-direction:column;gap:6px;margin-top:8px;max-height:220px;overflow-y:auto}
.cn-user{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;text-align:left;padding:10px 12px;border-radius:12px;border:1px solid var(--border);background:var(--card2);color:var(--text);font-family:inherit;font-size:.82rem;cursor:pointer}
.cn-user small{color:var(--muted)}
.cn-link{margin-top:10px;background:none;border:none;color:var(--accent);font-family:inherit;font-size:.78rem;font-weight:600;cursor:pointer;padding:0}
.cn-ov{position:fixed;inset:0;z-index:600;background:rgba(10,10,15,.75);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);display:none;align-items:center;justify-content:center;padding:24px}
.cn-ov.show{display:flex}
.cn-card{width:100%;max-width:380px;max-height:88vh;overflow-y:auto;border-radius:16px;padding:22px 20px;background:linear-gradient(155deg,rgba(255,255,255,.16),rgba(255,255,255,.03) 40%,rgba(255,255,255,.06) 100%),rgba(255,255,255,.06);backdrop-filter:blur(22px);-webkit-backdrop-filter:blur(22px);border:1px solid rgba(255,255,255,.22);box-shadow:0 20px 60px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.3)}
:root[data-theme="light"] .cn-card{background:linear-gradient(155deg,rgba(255,255,255,.7),rgba(255,255,255,.3)),rgba(255,255,255,.55);backdrop-filter:blur(22px);-webkit-backdrop-filter:blur(22px);border:1px solid rgba(255,255,255,.65)}
.cn-title{font-family:var(--font-display);font-size:1.05rem;font-weight:700;text-align:center}
.biz-av{width:42px;height:42px;border-radius:50%;object-fit:cover;background:rgba(255,255,255,.08);flex:none}
.biz-item{display:flex;align-items:center;gap:12px;padding:12px;border-radius:14px;border:1px solid var(--border);background:rgba(255,255,255,.04);margin-bottom:8px;cursor:pointer}
.biz-item-body{flex:1;min-width:0}.biz-item-name{font-weight:700;font-size:.9rem}.biz-item-meta{font-size:.74rem;color:var(--muted);margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.biz-tag{font-size:.66rem;font-weight:800;letter-spacing:.4px;padding:3px 8px;border-radius:999px;border:1px solid var(--border-strong)}
.biz-tag.pending{color:#f5c842;border-color:rgba(245,200,66,.5)}.biz-tag.approved,.biz-tag.restored{color:#3DDC84;border-color:rgba(61,220,132,.5)}.biz-tag.rejected,.biz-tag.kept_suspended{color:#FF3B5C;border-color:rgba(255,59,92,.5)}
.biz-sec{margin-top:14px;font-size:.7rem;font-weight:800;letter-spacing:.6px;text-transform:uppercase;color:var(--muted)}
.biz-kv{display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-bottom:1px solid var(--border);font-size:.82rem}.biz-kv b{text-align:right;word-break:break-all}
.biz-kv.changed b{color:#f5c842}
.biz-cmp{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px}.biz-cmp div{padding:10px;border-radius:12px;border:1px solid var(--border);font-size:.78rem;word-break:break-all}
.biz-cmp img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px;margin-top:6px;background:rgba(255,255,255,.06)}
.biz-face{width:120px;height:120px;border-radius:14px;object-fit:cover;margin-top:8px;border:1px solid var(--border-strong)}
.biz-acts{display:flex;gap:8px;margin-top:16px}.biz-acts button{flex:1;height:44px;border-radius:12px;border:none;font-weight:800;cursor:pointer}

.cn-sub{font-size:.76rem;color:var(--muted);text-align:center;margin:4px 0 14px;line-height:1.5}
.cn-h{font-size:.68rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin:16px 0 8px}
.cn-amts{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.cn-amt{padding:12px 0;border-radius:12px;border:1px solid var(--border-strong);background:var(--card2);color:var(--text);font-family:inherit;font-weight:700;font-size:.95rem;cursor:pointer}
.cn-amt:disabled,.cn-refund:disabled{opacity:.5;cursor:default}
.cn-p{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:12px;border:1px solid var(--border);background:var(--card2);margin-bottom:6px;font-size:.78rem}
.cn-p small{display:block;color:var(--muted);margin-top:2px;font-size:.68rem;line-height:1.4}
.weekly-signal-list{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:minmax(76px,auto);gap:8px;max-height:252px;overflow-y:auto;overscroll-behavior:contain;padding:2px 6px 2px 0;align-content:start}
.weekly-signal-list .cn-p{align-items:flex-start;justify-content:flex-start;min-width:0;min-height:76px;margin:0;overflow-wrap:anywhere}
.weekly-signal-list .cn-p>div{min-width:0}
@media(max-width:720px){.weekly-signal-list{grid-template-columns:repeat(2,minmax(0,1fr));max-height:252px}}
@media(max-width:430px){.weekly-signal-list{grid-template-columns:minmax(0,1fr);max-height:252px}}
.cn-refund{flex-shrink:0;padding:8px 12px;border-radius:10px;border:none;background:linear-gradient(90deg,var(--accent),var(--accent2));color:#04141a;font-family:inherit;font-weight:700;font-size:.74rem;cursor:pointer}
.cn-busy{position:relative!important;pointer-events:none!important;color:transparent!important}
.cn-busy::after{content:"";position:absolute;left:50%;top:50%;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;border:2px solid rgba(255,255,255,.3);border-top-color:#fff;animation:adSpin .6s linear infinite;box-sizing:border-box}
.cn-refund.cn-busy::after{border-color:rgba(4,20,26,.3);border-top-color:#04141a}
:root[data-theme="light"] .cn-amt.cn-busy::after{border-color:rgba(20,20,28,.25);border-top-color:#111}
.cn-load{display:flex;align-items:center;justify-content:center;gap:8px;padding:12px;font-size:.78rem;color:var(--muted)}
.cn-confirm-actions{display:flex;flex-direction:column;gap:8px;margin-top:16px}
.cn-confirm-actions .cn-refund{padding:13px;font-size:.88rem;border-radius:12px}
.chess-fairplay-scroll{max-height:min(78vh,820px);overflow-y:auto;overscroll-behavior:contain;padding:0 4px 8px 0;scrollbar-gutter:stable}
.chess-fairplay-table{width:100%;min-width:840px;border-collapse:separate;border-spacing:0 7px;font-size:.76rem}
.chess-fairplay-table th{position:sticky;top:0;z-index:2;padding:9px 11px;text-align:left;color:var(--muted);background:var(--card);font-size:.64rem;letter-spacing:.07em;text-transform:uppercase}
.chess-fairplay-table td{padding:10px 11px;vertical-align:top;background:var(--card2);border-top:1px solid var(--border);border-bottom:1px solid var(--border)}
.fc-row .fc-main td:first-child{border-left:1px solid var(--border);border-radius:11px 0 0 0}
.fc-row .fc-main td:last-child{border-right:1px solid var(--border);border-radius:0 11px 0 0}
.fc-row .fc-detail td{padding:0 12px 11px;border-top:0;border-right:1px solid var(--border);border-bottom:1px solid var(--border);border-left:1px solid var(--border);border-radius:0 0 11px 11px}
.chess-fairplay-evidence{font-size:.7rem;line-height:1.55;color:var(--muted);overflow-wrap:anywhere}
.chess-fairplay-evidence summary{color:var(--accent);cursor:pointer;font-weight:700;padding:9px 0}
.fc-top{display:flex;align-items:center;justify-content:space-between;gap:10px}
.fc-name{font-weight:700;font-size:.88rem}
.fc-badge{font-size:.64rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;padding:3px 8px;border-radius:999px;background:rgba(255,107,107,.15);color:#ff6b6b}
.fc-badge.ok{background:rgba(0,224,255,.12);color:var(--accent)}
.fc-player-summary{margin:0 0 8px;padding-bottom:8px;border-bottom:1px solid var(--border)}
.fc-player-summary:last-child{margin-bottom:0;padding-bottom:0;border:0}
.fc-player-summary b{display:block;font-size:.72rem;overflow-wrap:anywhere}
.fc-player-summary small{display:block;margin-top:4px;color:var(--muted);font-size:.65rem;line-height:1.45}
.fc-player-evidence{padding:8px 0;border-bottom:1px solid var(--border)}
.fc-player-evidence:last-child{border-bottom:0}
.fc-player-evidence b{display:block;margin-bottom:3px;color:var(--text)}
.fc-acts{display:flex;flex-direction:column;gap:6px;min-width:150px}
.fc-acts button{width:100%;padding:8px 9px;border-radius:9px;border:1px solid var(--border-strong);background:transparent;color:var(--text);font-family:inherit;font-weight:700;font-size:.68rem;cursor:pointer;position:relative}
.fc-acts button.danger{border:none;background:linear-gradient(90deg,#ff6b6b,#ff4d8d);color:#fff}
.fc-time{font-size:.68rem;color:var(--muted);margin-top:2px}
@media(max-width:700px){.chess-fairplay-scroll{max-height:70vh}.chess-fairplay-table{min-width:780px}.chess-fairplay-table th,.chess-fairplay-table td{padding:8px}}
.fc-hours{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px}
#fakeCoinsCard.flash{animation:fcFlash 1.6s ease}
@keyframes fcFlash{0%,100%{box-shadow:none}30%{box-shadow:0 0 0 3px var(--accent)}}
.db-check{width:32px;height:32px;border-radius:50%;border:1px solid var(--accent);background:rgba(0,224,255,.1);color:var(--accent);display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;position:relative;flex-shrink:0}
.db-check svg{width:16px;height:16px}
.db-check.cn-busy::after{border-color:rgba(0,224,255,.3);border-top-color:var(--accent)}
.db-found{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;border:1px solid var(--border);background:var(--card2);margin-top:8px;text-align:left}
.db-found b{display:block;font-size:.86rem}
.db-found small{color:var(--muted);font-size:.72rem}
.cn-close{display:block;margin:16px auto 0;background:none;border:none;color:var(--muted);text-decoration:underline;font-family:inherit;font-size:.78rem;cursor:pointer}
.mt-icon-btn{
  width:46px;height:46px;flex-shrink:0;border-radius:14px;display:flex;align-items:center;justify-content:center;
  background:linear-gradient(155deg,rgba(255,255,255,.14),rgba(255,255,255,.03) 40%,rgba(255,255,255,.05) 100%),rgba(255,255,255,.06);
  border:1px solid rgba(255,255,255,.18);color:var(--accent);cursor:pointer;
  box-shadow:0 8px 20px rgba(0,0,0,.3),inset 0 1px 0 rgba(255,255,255,.2);
  transition:border-color .2s var(--ease),transform .15s var(--ease);
}
.mt-icon-btn:hover{border-color:var(--accent);transform:translateY(-1px)}
.mt-icon-btn svg{width:23px;height:23px}
:root[data-theme="light"] .mt-icon-btn{
  background:linear-gradient(155deg,rgba(255,255,255,.6),rgba(255,255,255,.2) 40%,rgba(255,255,255,.3) 100%);
  border-color:rgba(255,255,255,.65);
}
.mt-live-countdown{
  display:flex;align-items:center;gap:9px;margin-top:14px;padding:9px 13px;border-radius:12px;
  background:rgba(255,59,92,.09);border:1px solid rgba(255,59,92,.25);
  font-size:.76rem;font-weight:600;color:var(--red);flex-wrap:wrap;
}
.mt-live-dot{width:7px;height:7px;border-radius:50%;background:var(--red);flex-shrink:0}
.mt-live-countdown b{font-family:var(--font-mono);font-weight:700;letter-spacing:.02em}
.mt-end-btn{
  margin-left:auto;background:transparent;border:1px solid rgba(255,59,92,.4);color:var(--red);
  font-family:inherit;font-size:.7rem;font-weight:700;padding:5px 12px;border-radius:20px;cursor:pointer;
}
.mt-end-btn:hover{background:rgba(255,59,92,.14)}

.mt-clock-wrap{display:flex;flex-direction:column;align-items:center;gap:12px;margin:6px 0 16px}
.mt-clock{width:176px;height:176px;flex-shrink:0;touch-action:none;user-select:none}
.mt-clock-face{
  position:relative;width:100%;height:100%;border-radius:50%;
  background:linear-gradient(155deg,rgba(255,255,255,.12),rgba(255,255,255,.02) 45%,rgba(255,255,255,.05) 100%),rgba(255,255,255,.05);
  border:1px solid rgba(255,255,255,.2);
  box-shadow:0 14px 34px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.24);
}
:root[data-theme="light"] .mt-clock-face{
  background:linear-gradient(155deg,rgba(255,255,255,.7),rgba(255,255,255,.3) 45%,rgba(255,255,255,.4) 100%);
  border-color:rgba(255,255,255,.7);
}
.mt-tick{
  position:absolute;left:50%;top:6px;width:2px;height:8px;border-radius:2px;
  background:var(--muted2);transform-origin:50% 82px;
  transform:translateX(-50%) rotate(calc(var(--i) * 30deg));
}
.mt-tick:nth-child(3n+1){height:12px;background:var(--muted);width:2.5px}
.mt-hand{
  position:absolute;left:50%;bottom:50%;border-radius:4px;transform-origin:50% 100%;
  pointer-events:none;
}
.mt-hand-hour{width:4.5px;height:48px;margin-left:-2.25px;background:var(--text)}
.mt-hand-min{width:3px;height:68px;margin-left:-1.5px;background:var(--accent)}
.mt-pin{
  position:absolute;left:50%;top:50%;width:11px;height:11px;margin:-5.5px 0 0 -5.5px;
  border-radius:50%;background:var(--accent);box-shadow:0 0 0 3px rgba(0,224,255,.18);
}
.mt-hand-picker{display:flex;gap:6px;background:rgba(0,0,0,.22);border-radius:10px;padding:4px}
:root[data-theme="light"] .mt-hand-picker{background:rgba(20,20,28,.07)}
.mt-hand-tab{
  border:none;background:transparent;color:var(--muted);font-family:inherit;font-size:.72rem;font-weight:700;
  padding:6px 16px;border-radius:8px;cursor:pointer;transition:all .18s var(--ease);
}
.mt-hand-tab.active{background:var(--accent);color:#04141a}
.mt-digital{display:flex;align-items:center;gap:2px}
.mt-digital input{
  width:2.1ch;padding:4px 2px;border:none;background:transparent;text-align:center;
  font-family:var(--font-mono);font-size:1.5rem;font-weight:700;letter-spacing:-.01em;color:var(--text);
  border-radius:8px;outline:none;cursor:text;
  border-bottom:2px solid transparent;transition:border-color .18s var(--ease),background .18s var(--ease);
}
.mt-digital input:hover{background:rgba(0,224,255,.07)}
.mt-digital input:focus{border-bottom-color:var(--accent);background:rgba(0,224,255,.09)}
.mt-colon{font-family:var(--font-mono);font-size:1.5rem;font-weight:700;color:var(--text)}
.mt-meridiem{
  margin-left:6px;background:transparent;border:1px solid var(--border-strong);color:var(--muted);
  font-family:inherit;font-size:.72rem;font-weight:700;padding:5px 11px;border-radius:8px;cursor:pointer;
  transition:all .18s var(--ease);
}
.mt-meridiem:hover{border-color:var(--accent);color:var(--accent)}
.mt-hint{font-size:.68rem;color:var(--muted2);letter-spacing:.02em}
.mt-field{display:flex;flex-direction:column;gap:6px;margin-bottom:14px}
.mt-field label{font-size:.72rem;font-weight:600;color:var(--muted);letter-spacing:.02em}
.mt-field input,.mt-field select{
  width:100%;background:var(--dark3);border:1px solid var(--border-strong);border-radius:10px;
  padding:11px 13px;color:var(--text);font-size:.9rem;font-family:inherit;outline:none;
  transition:border-color .2s var(--ease);
}
.mt-field input:focus,.mt-field select:focus{border-color:var(--accent)}
.mt-preview{
  font-size:.76rem;color:var(--muted);line-height:1.55;margin-bottom:12px;text-align:center;
  min-height:38px;display:flex;flex-direction:column;justify-content:center;
}
.mt-preview b{color:var(--accent);font-family:var(--font-mono);font-weight:700}
.mt-preview.err{color:var(--red)}

.ad-modal{
  width:100%;max-width:340px;
  background:linear-gradient(155deg,rgba(255,255,255,.14),rgba(255,255,255,.03) 40%,rgba(255,255,255,.05) 100%),rgba(255,255,255,.06);
  border:1px solid rgba(255,255,255,.22);border-radius:18px;
  box-shadow:0 20px 60px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.3);
  padding:24px 22px;transform:translateY(10px) scale(.97);transition:transform .25s var(--ease);
}
:root[data-theme="light"] .ad-modal{
  background:linear-gradient(155deg,rgba(255,255,255,.6),rgba(255,255,255,.2) 40%,rgba(255,255,255,.3) 100%);
  border:1px solid rgba(255,255,255,.65);
  box-shadow:0 20px 60px rgba(20,20,28,.16),inset 0 1px 0 rgba(255,255,255,.7);
}
.ad-overlay.show .ad-modal{transform:translateY(0) scale(1)}
.ad-modal-title{font-family:var(--font-display);font-weight:700;font-size:1rem;margin-bottom:4px;display:flex;align-items:center;gap:8px}
.ad-modal-sub{font-size:.8rem;color:var(--muted);margin-bottom:18px;line-height:1.5}
.ad-coins-amount{font-family:var(--font-display);font-weight:800;font-size:2.4rem;text-align:center;margin:14px 0 22px;background:linear-gradient(90deg,#FFC53D,#FF9F1C);-webkit-background-clip:text;background-clip:text;color:transparent}
.ad-modal input{
  width:100%;background:var(--dark3);border:1px solid var(--border-strong);border-radius:10px;
  padding:11px 12px;color:var(--text);font-size:.85rem;outline:none;margin-bottom:10px;transition:border-color .2s var(--ease);
}
.ad-modal input:focus{border-color:var(--accent)}
.ad-modal-msg{font-size:.76rem;min-height:16px;margin-bottom:8px}
.ad-modal-msg.err{color:var(--red)}
.ad-modal-msg.ok{color:#3DDC84}
.ad-modal-actions{display:flex;gap:10px;margin-top:6px}
.ad-modal-actions.single{justify-content:center}
.ad-modal-actions.single .ad-modal-btn{flex:none;min-width:130px}
.ad-modal-btn{
  flex:1;padding:11px;border-radius:10px;border:none;font-weight:700;font-size:.84rem;
  display:flex;align-items:center;justify-content:center;gap:7px;
}
.ad-modal-btn.primary{background:linear-gradient(135deg,var(--accent),var(--accent2));color:#04141a}
.ad-modal-btn.danger{background:var(--red);color:#fff}
.ad-modal-btn.ghost{background:var(--card2);color:var(--text);border:1px solid var(--border-strong)}
.ad-modal-btn:disabled{opacity:.55}

.ad-modal-wide{max-width:460px}
.ad-bot-list{display:flex;flex-direction:column;gap:10px;max-height:52vh;overflow-y:auto;margin-bottom:4px}
.ad-bot-card{border:1px solid var(--border);border-radius:12px;padding:12px;background:var(--card2)}
.ad-bot-card-head{display:flex;align-items:center;gap:8px;margin-bottom:6px}
.ad-bot-card-name{font-weight:700;font-size:.86rem;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ad-bot-badge{
  font-size:.64rem;font-weight:800;letter-spacing:.04em;text-transform:uppercase;padding:3px 8px;border-radius:20px;
  flex-shrink:0;white-space:nowrap;
}
.ad-bot-badge.b-starting,.ad-bot-badge.b-installing,.ad-bot-badge.b-downloading,.ad-bot-badge.b-extracting{background:rgba(245,166,35,.15);color:#FFB020}
.ad-bot-badge.b-pairing{background:rgba(0,224,255,.15);color:var(--accent)}
.ad-bot-badge.b-connected{background:rgba(61,220,132,.15);color:#3DDC84}
.ad-bot-badge.b-reconnecting{background:rgba(245,166,35,.15);color:#FFB020}
.ad-bot-badge.b-stopped{background:rgba(255,255,255,.08);color:var(--muted)}
.ad-bot-badge.b-crashed,.ad-bot-badge.b-needs_repair,.ad-bot-badge.b-disconnected{background:rgba(255,59,92,.15);color:var(--red)}
.ad-bot-card-meta{font-size:.72rem;color:var(--muted);margin-bottom:8px}
.ad-bot-card-actions{display:flex;gap:6px}
.ad-bot-card-actions button{flex:1;padding:7px;font-size:.72rem;border-radius:8px}

.ad-tpl-status{
  display:flex;align-items:center;gap:10px;justify-content:space-between;margin-bottom:12px;
  padding:10px 12px;background:var(--card2);border:1px solid var(--border);border-radius:10px;
  font-size:.76rem;color:var(--muted);
}
.ad-tpl-status.stale{color:#FFB020}
.src-upload{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:10px 0}
.src-file-picker{display:inline-flex;align-items:center;gap:8px;min-width:190px;flex:1;padding:9px 12px;border:1px solid var(--border);border-radius:9px;background:var(--card2);color:var(--muted);font-size:.78rem;font-weight:600;cursor:pointer;transition:border-color .2s,background .2s,color .2s}
.src-file-picker:hover{border-color:var(--accent);color:var(--text);background:rgba(0,224,255,.08)}
.src-file-picker svg{width:17px;height:17px;flex-shrink:0;color:var(--accent)}
.src-file-picker.has-file{color:var(--text)}
.src-file-picker input[type=file]{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}
.src-check{display:inline-flex;align-items:center;gap:7px;font-size:.78rem;color:var(--muted);cursor:pointer;user-select:none}
.src-check input{position:absolute;opacity:0;pointer-events:none}
.src-check .src-box{width:17px;height:17px;display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--border-strong);border-radius:5px;background:var(--card2);box-shadow:inset 0 1px 0 rgba(255,255,255,.08);transition:all .18s ease}
.src-check .src-box::after{content:"";width:8px;height:4px;border-left:2px solid #071318;border-bottom:2px solid #071318;transform:rotate(-45deg) scale(0);transition:transform .15s ease}
.src-check input:checked + .src-box{background:var(--accent);border-color:var(--accent);box-shadow:0 0 0 3px rgba(0,224,255,.12)}
.src-check input:checked + .src-box::after{transform:rotate(-45deg) scale(1)}
.src-check input:focus-visible + .src-box{outline:2px solid var(--accent);outline-offset:2px}
.src-note{font-size:.74rem;color:var(--muted);margin-bottom:12px;line-height:1.4}
.src-sub{font-weight:700;font-size:.85rem;margin:16px 0 8px}
.src-ver{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--border);font-size:.8rem}
.src-ver small{display:block;color:var(--muted);font-size:.7rem}
.src-ver .ad-modal-btn{padding:6px 10px;font-size:.72rem}
.src-active{color:#3DDC84;font-weight:700;font-size:.7rem}
.fm-bar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:8px}
.fm-crumb{font-family:ui-monospace,monospace;font-size:.76rem;color:var(--muted);word-break:break-all}
.fm-row{display:flex;gap:10px;align-items:center;padding:7px 0;border-bottom:1px solid var(--border);font-size:.8rem}
.fm-row .fm-name{flex:1;min-width:0;word-break:break-all;cursor:default}
.fm-row .fm-name.folder{cursor:pointer;color:var(--accent,#00E0FF);font-weight:600}
.fm-row .fm-size{color:var(--muted);font-size:.7rem;white-space:nowrap}
.fm-row .ad-modal-btn{padding:4px 9px;font-size:.7rem}
.ad-tpl-status.current{color:#3DDC84}
.ad-tpl-check-btn{
  flex-shrink:0;background:transparent;border:1px solid var(--border);color:var(--text);
  border-radius:8px;padding:6px 12px;font-size:.72rem;font-weight:700;
}
.ad-tpl-check-btn svg{display:block;width:15px;height:15px}
.ad-tpl-check-btn:disabled{opacity:.5}
.bot-api-key-form{margin:0 0 12px;padding:13px;border:1px solid var(--border);border-radius:12px;background:rgba(255,255,255,.025)}
.bot-api-key-form[hidden]{display:none}
.bot-api-key-note{font-size:.68rem;line-height:1.45;color:var(--muted);margin:-3px 0 11px}
.bot-api-key-actions{display:flex;gap:8px}
.bot-api-key-actions button{padding:9px 12px;font-size:.74rem}

.bonus-form{display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap}
.tp-code-form{flex-direction:column;flex-wrap:nowrap}
.tp-code-form-row{display:flex;gap:8px}
.tp-code-form-row .custom-select{flex:1;min-width:0}
.tp-code-form-row input[type="number"]{width:100px;flex-shrink:0}
.tp-code-date{width:100%}
.tp-code-generate-btn{width:100%}
.bonus-form select,.bonus-form input{
  background:var(--dark3);border:1px solid var(--border-strong);border-radius:10px;
  padding:10px 12px;color:var(--text);font-size:.82rem;outline:none;transition:border-color .2s var(--ease);
  flex:1;min-width:110px;font-family:inherit;
}
.bonus-form select:focus,.bonus-form input:focus{border-color:var(--accent)}
.bonus-form button{
  flex-shrink:0;padding:10px 16px;border-radius:10px;border:none;font-weight:700;font-size:.82rem;
  background:linear-gradient(135deg,var(--accent),var(--accent2));color:#04141a;
}
.bonus-form button:disabled{opacity:.55}
.bonus-form .custom-select{flex:1;min-width:110px}
.custom-select{position:relative}
.custom-select-btn{
  width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;
  background:var(--dark3);border:1px solid var(--border-strong);border-radius:10px;
  padding:10px 12px;color:var(--text);font-size:.82rem;font-family:inherit;cursor:pointer;
  transition:border-color .2s var(--ease);
}
.custom-select-btn:hover,.custom-select.open .custom-select-btn{border-color:var(--accent)}
.custom-select-chevron{width:15px;height:15px;color:var(--muted);flex-shrink:0;transition:transform .2s var(--ease)}
.custom-select.open .custom-select-chevron{transform:rotate(180deg)}
.custom-select-list{
  display:none;position:fixed;z-index:200;max-height:220px;overflow-y:auto;overscroll-behavior:contain;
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
  font-size:.8rem;padding:9px 10px;border-radius:8px;cursor:pointer;
}
.custom-select-option:hover,.custom-select-option.active{background:var(--card2);color:var(--accent)}
.bonus-msg{font-size:.76rem;min-height:16px;margin-bottom:10px}
.bonus-msg.err{color:var(--red)}
.bonus-msg.ok{color:#3DDC84}
.bonus-list{display:flex;flex-direction:column;gap:8px;max-height:264px;overflow-y:auto}
.bonus-code-card{border:1px solid var(--border);border-radius:12px;padding:12px;background:var(--card2)}
.bonus-code-head{display:flex;align-items:center;gap:8px;margin-bottom:6px}
.bonus-code-text{font-family:monospace;font-weight:700;font-size:.92rem;flex:1;letter-spacing:.03em}
.bonus-copy-btn{
  flex-shrink:0;width:28px;height:28px;border-radius:8px;border:1px solid var(--border-strong);background:var(--dark3);
  color:var(--muted);display:flex;align-items:center;justify-content:center;
}
.bonus-copy-btn svg{width:13px;height:13px}
.bonus-copy-btn:hover{color:var(--accent);border-color:var(--accent)}
.status-pill{font-size:.64rem;font-weight:800;letter-spacing:.04em;text-transform:uppercase;padding:3px 8px;border-radius:20px;flex-shrink:0;white-space:nowrap}
.status-pill.ok{background:rgba(61,220,132,.15);color:#3DDC84}
.status-pill.bad{background:rgba(255,59,92,.15);color:var(--red)}
.status-pill.warn{background:rgba(245,166,35,.15);color:#F5A623}
.bonus-code-meta{font-size:.72rem;color:var(--muted)}

.withdrawal-item{border:1px solid var(--border);border-radius:12px;padding:12px;background:var(--card2)}
.withdrawal-item-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}
.withdrawal-item-amount{font-family:var(--font-display);font-weight:700;font-size:1rem}
.withdrawal-item-meta{font-size:.72rem;color:var(--muted);line-height:1.6;margin-bottom:10px}
.withdrawal-confirm-btn{
  width:100%;padding:9px;border-radius:10px;border:none;font-weight:700;font-size:.8rem;
  background:linear-gradient(135deg,var(--accent),var(--accent2));color:#04141a;
}
.withdrawal-confirm-btn:disabled{opacity:.55}
.withdrawal-actions{display:flex;gap:8px}.withdrawal-actions .withdrawal-confirm-btn{flex:1}

.cs-box{border:1px solid var(--border);border-radius:12px;padding:12px;background:var(--card2);margin-bottom:12px}
.cs-label{font-size:.7rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin-bottom:8px;display:flex;align-items:center;justify-content:space-between;gap:8px}
.cs-row{display:flex;align-items:center;gap:8px}
.cs-input{flex:1;min-width:0;background:var(--card);border:1px solid var(--border-strong);border-radius:10px;padding:10px 12px;color:var(--text);font-size:.82rem;outline:none;font-family:var(--font-mono,inherit)}
.cs-input:focus{border-color:var(--accent)}
.cs-input[readonly]{opacity:.8}
.cs-icon{width:34px;height:34px;flex-shrink:0;border-radius:10px;border:1px solid var(--border-strong);background:var(--card);color:var(--text);display:flex;align-items:center;justify-content:center}
.cs-icon svg{width:16px;height:16px}
.cs-icon.danger{color:var(--red)}
.cs-icon.on{color:var(--accent);border-color:var(--accent)}
.cs-btn{padding:9px 14px;border-radius:10px;border:none;font-weight:700;font-size:.78rem;background:linear-gradient(135deg,var(--accent),var(--accent2));color:#04141a;display:inline-flex;align-items:center;gap:6px}
.cs-btn.ghost{background:var(--card);border:1px solid var(--border-strong);color:var(--text)}
.cs-btn:disabled{opacity:.55}
.cs-token{border:1px solid var(--border);border-radius:12px;padding:10px 12px;background:var(--card);margin-bottom:8px}
.cs-token-scroll{height:292px;overflow-y:auto;padding-right:4px;scrollbar-width:thin}
.cs-token-head{display:flex;align-items:center;gap:8px}
.cs-token-name{font-family:var(--font-display);font-weight:700;font-size:.84rem;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cs-chip{font-size:.66rem;font-weight:700;padding:3px 8px;border-radius:999px;background:rgba(61,220,132,.14);color:#3DDC84}
.cs-chip.off{background:rgba(255,255,255,.08);color:var(--muted)}
.cs-chip.bad{background:rgba(255,59,92,.14);color:var(--red)}
.cs-token-meta{font-size:.72rem;color:var(--muted);margin-top:6px;line-height:1.5}
.cs-note{font-size:.72rem;color:var(--muted);line-height:1.5;margin-top:8px}
.cs-note.warn{color:#FFC93C}
.cs-edit{display:flex;flex-direction:column;gap:8px;margin-top:10px}
.crlog-item{border:1px solid var(--border);border-radius:12px;padding:12px;background:var(--card2)}
.crlog-item-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;gap:8px}
.crlog-item-user{font-family:var(--font-display);font-weight:700;font-size:.86rem}
.crlog-item-link{font-size:.72rem;color:var(--muted);line-height:1.5;margin-bottom:10px;word-break:break-all}
.crlog-item-actions{display:flex;gap:8px}
.crlog-copy-btn,.crlog-resend-btn,.crlog-confirm-btn,.crlog-decline-btn{
  flex:1;padding:8px;border-radius:10px;font-weight:700;font-size:.76rem;display:flex;align-items:center;justify-content:center;gap:6px;
}
.crlog-copy-btn{background:var(--card);border:1px solid var(--border-strong);color:var(--text)}
.crlog-resend-btn{background:linear-gradient(135deg,var(--accent),var(--accent2));border:none;color:#04141a}
.crlog-confirm-btn{background:#3DDC84;border:none;color:#04141a}
.crlog-decline-btn{background:transparent;border:1px solid var(--red);color:var(--red)}
.crlog-resend-btn:disabled,.crlog-copy-btn:disabled,.crlog-confirm-btn:disabled,.crlog-decline-btn:disabled{opacity:.55}
.ad-scroll-list{max-height:340px}

.ad-toast{
  position:fixed;bottom:26px;left:50%;transform:translateX(-50%) translateY(20px);background:var(--card2);
  border:1px solid var(--border-strong);color:var(--text);padding:11px 18px;border-radius:12px;font-size:.82rem;
  font-weight:600;z-index:80;opacity:0;transition:all .3s var(--ease);max-width:88vw;text-align:center;
  box-shadow:0 10px 30px rgba(0,0,0,.4);
}
.ad-toast.show{opacity:1;transform:translateX(-50%) translateY(0)}

.ad-analytics-fab{
  position:fixed;bottom:26px;right:20px;width:56px;height:56px;border-radius:50%;
  background:linear-gradient(135deg,var(--accent),var(--accent2));border:none;color:#04141a;
  display:flex;align-items:center;justify-content:center;box-shadow:0 12px 30px rgba(0,224,255,.35);
  z-index:75;
}
.ad-analytics-fab svg{width:24px;height:24px}

.ad-analytics-overlay{
  position:fixed;inset:0;background:#0A0A0F;z-index:200;display:none;flex-direction:column;
}
.ad-analytics-overlay.show{display:flex}
.ad-analytics-head{
  display:flex;align-items:center;justify-content:space-between;padding:16px 18px;
  border-bottom:1px solid var(--border-strong);flex-shrink:0;
}
.ad-analytics-title{font-family:var(--font-display);font-weight:800;font-size:1.05rem}
.ad-analytics-close{width:36px;height:36px;border-radius:50%;background:var(--card2);border:1px solid var(--border-strong);color:var(--text);display:flex;align-items:center;justify-content:center}
.ad-analytics-body{flex:1;overflow-y:auto;padding:16px 18px 40px}
.ad-analytics-tabs{display:flex;gap:8px;margin-bottom:16px}
.ad-analytics-tab{flex:1;padding:10px 12px;border-radius:11px;background:var(--card2);border:1px solid var(--border-strong);color:var(--muted);font-weight:800;font-size:.78rem}
.ad-analytics-tab.active{background:linear-gradient(135deg,var(--accent),var(--accent2));color:#04141a;border-color:transparent}

.ad-range-row{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;margin-bottom:18px}
.ad-range-pill{
  flex-shrink:0;padding:8px 16px;border-radius:20px;background:var(--card2);border:1px solid var(--border-strong);
  color:var(--muted);font-weight:700;font-size:.78rem;white-space:nowrap;
}
.ad-range-pill.active{background:linear-gradient(135deg,var(--accent),var(--accent2));color:#04141a;border-color:transparent}

.ad-analytics-summary{display:flex;gap:12px;margin-bottom:20px}
.ad-summary-card{
  flex:1;background:linear-gradient(155deg,rgba(255,255,255,.08),rgba(255,255,255,.02));
  border:1px solid var(--border-strong);border-radius:14px;padding:14px 16px;
}
.ad-summary-label{font-size:.7rem;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--muted);display:flex;align-items:center;gap:6px;margin-bottom:6px}
.ad-summary-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0}
.ad-summary-value{font-family:var(--font-display);font-weight:800;font-size:1.5rem}

.ad-chart-wrap{background:var(--card2);border:1px solid var(--border-strong);border-radius:16px;padding:14px 8px 8px;margin-bottom:22px;position:relative}
.ad-chart-empty{text-align:center;padding:40px 10px;color:var(--muted);font-size:.82rem}
#adAnalyticsCanvas{width:100%;display:block}
.ad-chart-tooltip{
  position:absolute;background:#04141a;border:1px solid var(--border-strong);border-radius:10px;padding:8px 10px;
  font-size:.72rem;pointer-events:none;display:none;white-space:nowrap;z-index:5;
}
.ad-chart-tooltip b{font-family:ui-monospace,'JetBrains Mono',monospace;font-size:.8rem}

.ad-analytics-sec-title{font-family:var(--font-display);font-weight:700;font-size:.86rem;margin-bottom:10px}
.ad-toppage-row{display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--border)}
.ad-toppage-row:last-child{border-bottom:none}
.ad-toppage-path{font-family:ui-monospace,'JetBrains Mono',monospace;font-size:.78rem;color:var(--text);word-break:break-all;padding-right:10px}
.ad-toppage-count{font-family:var(--font-display);font-weight:700;font-size:.82rem;color:var(--accent);flex-shrink:0}
.aa-stats{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-bottom:14px}
.aa-stat{background:var(--card2);border:1px solid var(--border);border-radius:12px;padding:11px 12px}
.aa-stat-label{font-size:.62rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.aa-stat-value{font-family:var(--font-display);font-weight:700;font-size:1.15rem;margin-top:4px;font-variant-numeric:tabular-nums}
.aa-tools{display:flex;flex-direction:column;gap:10px;margin-bottom:12px}
.aa-tools .ad-search-wrap{margin-bottom:0}
.aa-seg{display:flex;border:1px solid var(--border-strong);border-radius:10px;padding:2px;background:var(--dark3)}
.aa-seg button{flex:1;background:none;border:0;padding:8px 10px;border-radius:8px;font-size:.76rem;font-weight:700;color:var(--muted);font-family:inherit}
.aa-seg button span{margin-left:5px;color:var(--muted2);font-variant-numeric:tabular-nums}
.aa-seg button.on{background:var(--card2);color:var(--text)}
.aa-row{width:100%;text-align:left;color:inherit;font-family:inherit;cursor:pointer;transition:border-color .18s var(--ease)}
.aa-row:hover{border-color:var(--accent)}
.aa-thumb{width:44px;height:44px;border-radius:10px;background:var(--dark3) center/cover no-repeat;border:1px solid var(--border);flex-shrink:0}
.aa-side{display:flex;align-items:center;flex-shrink:0;align-self:flex-start}
.aa-row .ad-row-name{display:block}
.aa-nums{font-size:.7rem;color:var(--muted);font-variant-numeric:tabular-nums;white-space:nowrap;margin-top:3px}
.aa-pill{display:inline-flex;align-items:center;gap:5px;font-size:.6rem;font-weight:700;letter-spacing:.07em;text-transform:uppercase;padding:3px 8px;border-radius:999px;border:1px solid var(--border-strong);color:var(--muted);white-space:nowrap}
.aa-pill i{width:6px;height:6px;border-radius:50%;background:var(--muted2);display:block}
.aa-pill.live{color:#3DDC84;border-color:rgba(61,220,132,.4)}
.aa-pill.live i{background:#3DDC84}
.aa-pill.removed{color:var(--red);border-color:rgba(255,59,92,.4)}
.aa-pill.removed i{background:var(--red)}
.aa-modal{max-width:480px;max-height:88vh;overflow-y:auto;scrollbar-width:thin}
body:has(#adsOverlay.show) .ad-analytics-fab{opacity:0;pointer-events:none}
.aa-hero-img{width:100%;aspect-ratio:16/9;border-radius:12px;background:var(--dark3) center/cover no-repeat;border:1px solid var(--border);margin-bottom:14px}
.aa-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:6px}
.aa-head .ad-modal-title{margin-bottom:0;word-break:break-word}
.aa-x{background:none;border:0;color:var(--muted);font-size:1.4rem;line-height:1;padding:0 4px;font-family:inherit}
.aa-x:hover{color:var(--text)}
.aa-owner{font-size:.78rem;color:var(--muted);margin-bottom:10px;word-break:break-word}
.aa-copy{font-size:.82rem;line-height:1.5;margin-bottom:8px;word-break:break-word}
.aa-link{display:block;font-size:.72rem;color:var(--accent);text-decoration:none;word-break:break-all;margin-bottom:14px}
.aa-link:hover{text-decoration:underline}
.aa-metrics{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-bottom:14px}
.aa-facts{border:1px solid var(--border);border-radius:12px;background:var(--card2);padding:4px 12px;margin-bottom:14px}
.aa-fact{display:flex;justify-content:space-between;gap:12px;font-size:.78rem;padding:8px 0;border-bottom:1px solid var(--border)}
.aa-fact:last-child{border-bottom:0}
.aa-fact span:first-child{color:var(--muted)}
.aa-fact span:last-child{font-weight:600;text-align:right}
.aa-chart-top{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px}
.aa-chart-top .aa-stat-label{white-space:nowrap}
.aa-chart-top .aa-seg{width:190px}
.aa-chart{display:block;width:100%}
.aa-chart text{font-size:10px;fill:var(--muted)}
.aa-chart .grid{stroke:var(--border);stroke-width:1}
.aa-chart .bar{fill:url(#aaBar)}
.aa-chart .bar:hover{opacity:.8}
.aa-skel{height:64px;border-radius:12px;background:linear-gradient(90deg,var(--card2),var(--dark3),var(--card2));background-size:200% 100%;animation:aaSk 1.4s linear infinite}
@keyframes aaSk{to{background-position:-200% 0}}

/* ---- category navigation (replaces the long single-column scroll) ---- */
.ad-cats{grid-column:1/-1;display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px;scroll-margin-top:72px}
.ad-cat{
  --cat:var(--accent);position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:9px;text-align:left;color:var(--text);
  min-height:118px;padding:14px;border-radius:16px;border:1px solid rgba(255,255,255,.16);overflow:hidden;font-family:inherit;cursor:pointer;
  background:linear-gradient(155deg,rgba(255,255,255,.1),rgba(255,255,255,.02) 40%,rgba(255,255,255,.04) 100%),rgba(255,255,255,.045);
  box-shadow:0 12px 30px rgba(0,0,0,.3),inset 0 1px 0 rgba(255,255,255,.12);
  transition:transform .25s var(--ease),border-color .25s var(--ease),box-shadow .25s var(--ease);
}
:root[data-theme="light"] .ad-cat{background:linear-gradient(155deg,rgba(255,255,255,.5),rgba(255,255,255,.16) 40%,rgba(255,255,255,.24) 100%);border:1px solid rgba(255,255,255,.55);box-shadow:0 12px 30px rgba(20,20,28,.09),inset 0 1px 0 rgba(255,255,255,.6)}
.ad-cat::before{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(120% 90% at 0% 0%,color-mix(in srgb,var(--cat) 24%,transparent),transparent 62%);opacity:.8;transition:opacity .25s var(--ease)}
.ad-cat>*{position:relative}
.ad-cat:hover{transform:translateY(-2px);border-color:color-mix(in srgb,var(--cat) 55%,transparent)}
.ad-cat:active{transform:scale(.985)}
.ad-cat.active{border-color:var(--cat);box-shadow:0 12px 34px color-mix(in srgb,var(--cat) 28%,transparent),inset 0 1px 0 rgba(255,255,255,.16)}
.ad-cat.active::before{opacity:1}
.ad-cat-ico{width:36px;height:36px;border-radius:11px;display:flex;align-items:center;justify-content:center;flex-shrink:0;color:var(--cat);background:color-mix(in srgb,var(--cat) 16%,transparent);border:1px solid color-mix(in srgb,var(--cat) 40%,transparent)}
.ad-cat-ico svg{width:19px;height:19px}
.ad-cat-title{display:block;font-family:var(--font-display);font-weight:700;font-size:.95rem;line-height:1.2}
.ad-cat-sub{display:block;font-size:.72rem;color:var(--muted);line-height:1.35;margin-top:3px}
.ad-cat-count{margin-top:auto;font-size:.64rem;font-weight:800;letter-spacing:.05em;text-transform:uppercase;padding:2px 8px;border-radius:20px;background:rgba(255,255,255,.08);color:var(--muted)}
.ad-cat.active .ad-cat-count{background:color-mix(in srgb,var(--cat) 20%,transparent);color:var(--cat)}
.ad-cat-empty{grid-column:1/-1;text-align:center;color:var(--muted);font-size:.84rem;padding:26px 10px}
.ad-wrap.ad-cat-mode>.ad-section-label{display:none}
.ad-wrap.ad-cat-mode>.ad-card[data-ad-cat]:not([data-ad-active]){display:none}
@media(max-width:820px){.ad-cats{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.ad-cat{min-height:104px;padding:12px}}
@media(max-width:620px){
  /* once a category is open on a phone the boxes shrink to a swipeable strip so the content starts right below */
  .ad-cats.has-active{display:flex;overflow-x:auto;gap:8px;padding:2px 2px 6px;scrollbar-width:none;overscroll-behavior-x:contain;position:sticky;top:58px;z-index:9;margin:0 -2px}
  .ad-cats.has-active::-webkit-scrollbar{display:none}
  .ad-cats.has-active .ad-cat{flex:0 0 auto;min-height:0;flex-direction:row;align-items:center;gap:8px;padding:8px 12px;border-radius:13px}
  .ad-cats.has-active .ad-cat-sub,.ad-cats.has-active .ad-cat-count{display:none}
  .ad-cats.has-active .ad-cat-ico{width:26px;height:26px;border-radius:8px}
  .ad-cats.has-active .ad-cat-ico svg{width:15px;height:15px}
  .ad-cats.has-active .ad-cat-title{font-size:.78rem;white-space:nowrap}
}
@media(prefers-reduced-motion:reduce){.ad-cat{transition:none}}
</style>
</head>
<body>

<div class="aurora">
  <div class="blob blob-1"></div>
  <div class="blob blob-2"></div>
  <div class="blob blob-3"></div>
</div>

<div class="ad-nav">
  <button type="button" class="ad-back" id="adBackBtn">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M15 18l-6-6 6-6"/></svg>
    Back
  </button>
  <div class="ad-nav-title">Admin</div>
</div>

<div class="ad-dashboard">
  <main class="ad-dashboard-main">
<div class="ad-wrap">

  <div class="ad-hero" id="adminOverview">
    <div class="ad-avatar" id="adAvatar" data-es-uid="me">A</div>
    <div>
      <div class="ad-hero-name" id="adName"><span class="sk-line" style="display:inline-block;width:130px;height:15px;vertical-align:-2px"></span></div>
      <div class="ad-hero-sub">Admin / Control Panel account</div>
    </div>
  </div>

  <div class="ad-section-label" id="adminPlatform">Platform</div>

  <div class="ad-card open accent-blue" id="maintenanceCard">
    <div class="ad-card-header" style="cursor:default">
      <svg class="ad-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z"/></svg>
      <div class="ad-card-header-title">Maintenance Mode</div>
    </div>
    <div class="ad-card-body" style="max-height:none">
      <div class="ad-card-body-inner">
        <div class="mt-row">
          <button type="button" class="mt-icon-btn" id="maintenanceOpenBtn" aria-label="Schedule maintenance">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="9"/><path stroke-linecap="round" d="M12 7.4v5l3.2 2"/></svg>
          </button>
          <div style="min-width:0;flex:1">
            <div style="font-size:.85rem;font-weight:600" id="maintenanceStatusLabel">Site is live</div>
            <div style="font-size:.74rem;color:var(--muted);margin-top:3px;line-height:1.5" id="maintenanceStatusSub">Tap the clock to schedule maintenance. Verified users and you keep full access.</div>
          </div>
        </div>
        <div class="mt-live-countdown" id="maintenanceLiveCountdown" style="display:none">
          <span class="mt-live-dot"></span>
          <span>Ends in <b id="maintenanceLiveText">00d 00:00:00</b></span>
          <button type="button" class="mt-end-btn" id="maintenanceEndBtn">End now</button>
        </div>
      </div>
    </div>
  </div>

  <div class="ad-card open accent-blue" id="coinsCard">
    <div class="ad-card-header" style="cursor:default">
      <svg class="ad-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M8.5 9.5a2 2 0 013-1.7M15.5 14.5a2 2 0 01-3 1.7"/></svg>
      <div class="ad-card-header-title">Coins</div>
    </div>
    <div class="ad-card-body" style="max-height:none">
      <div class="ad-card-body-inner">
        <div style="font-size:.76rem;color:var(--muted);line-height:1.5;margin-bottom:10px">Search a username to give free coins or refund a store purchase.</div>
        <input type="text" class="cn-input" id="cnSearch" placeholder="Search a username" autocomplete="off">
        <div class="cn-results" id="cnResults"></div>
        <button type="button" class="cn-link" id="cnMine">Refund a purchase on my own account</button>
      </div>
    </div>
  </div>

  <div class="ad-card open accent-blue" id="fakeCoinsCard">
    <div class="ad-card-header" style="cursor:default">
      <svg class="ad-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l9 16H3z"/><path d="M12 10v4M12 17h.01"/></svg>
      <div class="ad-card-header-title">Fake Coins</div>
    </div>
    <div class="ad-card-body" style="max-height:none">
      <div class="ad-card-body-inner">
        <div style="font-size:.76rem;color:var(--muted);line-height:1.5;margin-bottom:10px">Once a day the site checks every account against its signed coin record. Coins that did not come from the site are removed and listed here. An account caught twice is restricted automatically.</div>
        <button type="button" class="cn-refund" id="fcScan" style="width:100%;padding:12px;border-radius:12px">Run the check now</button>
        <div id="fcList" style="margin-top:6px"></div>
        <div class="cn-h" style="margin-top:18px">Chess Anti-Cheat Investigations</div>
        <div style="font-size:.72rem;color:var(--muted);line-height:1.5;margin-bottom:8px">Server-side game review evidence. Classifications are advisory; engine correlation alone cannot confirm a case or change a result. Every decision requires manual evidence review.</div>
        <div id="chessFairPlayList"><div class="cn-load"><span class="ad-spinner"></span> Loading chess investigations</div></div>
        <div class="cn-h" style="margin-top:18px">Chess Account Review Signals</div>
        <div style="font-size:.72rem;color:var(--muted);line-height:1.5;margin-bottom:8px">Bounded, multi-game advisory signals for administrators. These never apply bans, restrictions, or rating changes automatically.</div>
        <div id="chessAccountReviewList"><div class="cn-load"><span class="ad-spinner"></span> Loading account review signals</div></div>
        <div class="cn-h" style="margin-top:18px">Player Game Appeals</div>
        <div style="font-size:.72rem;color:var(--muted);line-height:1.5;margin-bottom:8px">Review the submitted reason and full stored match record before deciding. Approving an appeal does not modify ratings or match results.</div>
        <div id="chessAppealsList"><div class="cn-load"><span class="ad-spinner"></span> Loading player appeals</div></div>
      </div>
    </div>
  </div>

  <div class="ad-card open accent-blue" id="weeklyActivityReviewCard">
    <div class="ad-card-header" style="cursor:default">
      <svg class="ad-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3v3M12 18v3M4.9 4.9l2.1 2.1m10 10 2.1 2.1M3 12h3m12 0h3M4.9 19.1 7 17m10-10 2.1-2.1"/><circle cx="12" cy="12" r="5"/></svg>
      <div class="ad-card-header-title">Weekly Activity Signals</div>
    </div>
    <div class="ad-card-body" style="max-height:none">
      <div class="ad-card-body-inner">
        <div style="font-size:.76rem;color:var(--muted);line-height:1.5;margin-bottom:10px">Review-only signals for rapid heartbeats, overlapping sessions, and unusually regular activity timing. These signals do not automatically restrict an account.</div>
        <button type="button" class="cn-refund" id="weeklyActivityRefresh" style="width:100%;padding:10px;border-radius:12px">Refresh activity signals</button>
        <div id="weeklyActivitySignalList" class="weekly-signal-list" aria-label="Weekly activity signals"></div>
      </div>
    </div>
  </div>

  <div class="ad-card open accent-blue" id="achAdminCard">
    <div class="ad-card-header" style="cursor:default">
      <svg class="ad-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>
      <div class="ad-card-header-title">Achievement Management</div>
    </div>
    <div class="ad-card-body" style="max-height:none">
      <div class="ad-card-body-inner">
        <div style="font-size:.76rem;color:var(--muted);line-height:1.5;margin-bottom:10px">Create and edit achievements, set XP and coin rewards, upload badge artwork, award or revoke badges (always with a reason), and run the historical migration. Archiving never removes badges players already earned.</div>
        <div id="achAdminRoot"><div class="cn-load">Loading achievements...</div></div>
      </div>
    </div>
  </div>

  <div class="cn-ov" id="cnOverlay"><div class="cn-card" id="cnCard"></div></div>
  <div class="cn-ov" id="bizOverlay" style="z-index:620"><div class="cn-card" id="bizCard" style="max-width:460px"></div></div>
  <div class="cn-ov" id="fcBanOverlay" style="z-index:640"><div class="cn-card" style="text-align:center">
    <div class="cn-title" id="fcBanTitle">Ban from coins</div>
    <div class="cn-sub" id="fcBanSub" style="margin-bottom:0">This account and its devices cannot earn, spend or send coins for the time you pick.</div>
    <div class="fc-hours">
      <button type="button" class="cn-amt" data-h="1">1 hour</button>
      <button type="button" class="cn-amt" data-h="24">24 hours</button>
      <button type="button" class="cn-amt" data-h="168">7 days</button>
      <button type="button" class="cn-amt" data-h="720">30 days</button>
    </div>
    <button type="button" class="cn-close" id="fcBanCancel">Cancel</button>
  </div></div>
  <div class="cn-ov" id="dbMatchOverlay" style="z-index:660"><div class="cn-card" style="text-align:center" id="dbMatchCard"></div></div>
  <div class="cn-ov" id="cnConfirm" style="z-index:650"><div class="cn-card" style="text-align:center">
    <div class="cn-title" id="cnConfirmTitle"></div>
    <div class="cn-sub" id="cnConfirmText" style="margin-bottom:0"></div>
    <div class="cn-confirm-actions">
      <button type="button" class="cn-refund" id="cnConfirmYes">Confirm</button>
      <button type="button" class="cn-close" id="cnConfirmNo" style="margin:0">Cancel</button>
    </div>
  </div></div>

  <div class="ad-card open accent-blue" id="pageLocksCard">
    <div class="ad-card-header" style="cursor:default">
      <svg class="ad-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 018 0v3"/></svg>
      <div class="ad-card-header-title">Page Locks</div>
    </div>
    <div class="ad-card-body" style="max-height:none">
      <div class="ad-card-body-inner">
        <div class="mt-row">
          <button type="button" class="mt-icon-btn" id="pageLockOpenBtn" aria-label="Lock a page">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="9"/><path stroke-linecap="round" d="M12 7.4v5l3.2 2"/></svg>
          </button>
          <div style="min-width:0;flex:1">
            <div style="font-size:.85rem;font-weight:600">Lock a single page</div>
            <div style="font-size:.74rem;color:var(--muted);margin-top:3px;line-height:1.5">Block one page and its requests without taking the whole site down.</div>
          </div>
        </div>
        <div id="pageLocksList" style="margin-top:12px;display:flex;flex-direction:column;gap:8px"></div>
      </div>
    </div>
  </div>

  <div class="ad-card open accent-blue" id="pushCard">
    <div class="ad-card-header" style="cursor:default">
      <svg class="ad-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 01-3.46 0"/></svg>
      <div class="ad-card-header-title">Push Broadcast</div>
    </div>
    <div class="ad-card-body" style="max-height:none">
      <div class="ad-card-body-inner">
        <div style="font-size:.74rem;color:var(--muted);margin-bottom:10px" id="pushStatusLine">Loading subscriber count...</div>
        <input type="text" id="pushTitleInput" placeholder="Notification title" maxlength="80" style="width:100%;margin-bottom:8px;padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:var(--bg2,transparent);color:inherit">
        <textarea id="pushBodyInput" placeholder="Message" maxlength="200" rows="3" style="width:100%;margin-bottom:8px;padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:var(--bg2,transparent);color:inherit;resize:vertical"></textarea>
        <input type="text" id="pushUrlInput" placeholder="Link to open on click (optional, default /)" style="width:100%;margin-bottom:10px;padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:var(--bg2,transparent);color:inherit">
        <div class="ad-modal-msg" id="pushMsg"></div>
        <button type="button" class="ad-modal-btn primary" id="pushSendBtn" style="width:100%">Send to all users</button>
      </div>
    </div>
  </div>

  <div class="ad-section-label" id="adminFinance">Finance &amp; Rewards</div>

  <div class="ad-card accent-gold" id="bonusCard">
    <div class="ad-card-header" id="bonusHeader">
      <svg class="ad-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 010-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 000-5C13 2 12 7 12 7z"/></svg>
      <div class="ad-card-header-title">Bonus Codes</div>
      <div class="ad-card-count" id="bonusCount" style="display:none">0</div>
      <svg class="ad-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
    </div>
    <div class="ad-card-body"><div class="ad-card-body-inner">
      <div class="bonus-form">
        <div class="custom-select" id="bonusAmountSelectWrap">
          <button type="button" class="custom-select-btn">
            <span>+5 requests</span>
            <svg class="custom-select-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
          </button>
          <input type="hidden" id="bonusAmountSelect" value="5">
          <div class="custom-select-list">
            <div class="custom-select-option active" data-value="5">+5 requests</div>
            <div class="custom-select-option" data-value="10">+10 requests</div>
            <div class="custom-select-option" data-value="25">+25 requests</div>
            <div class="custom-select-option" data-value="50">+50 requests</div>
            <div class="custom-select-option" data-value="100">+100 requests</div>
          </div>
        </div>
        <input type="number" id="bonusMaxRedemptions" placeholder="Max users" min="1" step="1" value="1">
        <button type="button" id="bonusGenerateBtn">Generate</button>
      </div>
      <div class="bonus-msg" id="bonusMsg"></div>
      <div class="bonus-list" id="bonusList"><div class="sk-stack"><div class="sk-row"><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div></div></div>
    </div></div>
  </div>

  <div class="ad-card accent-gold" id="tpCodeCard">
    <div class="ad-card-header" id="tpCodeHeader">
      <svg class="ad-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 9V6a2 2 0 012-2h12a2 2 0 012 2v3a2 2 0 000 4v3a2 2 0 01-2 2H6a2 2 0 01-2-2v-3a2 2 0 000-4z"/><path d="M13 5v2m0 3.5V13m0 3.5V19" stroke-linecap="round"/></svg>
      <div class="ad-card-header-title">Trading Plan Codes</div>
      <div class="ad-card-count" id="tpCodeCount" style="display:none">0</div>
      <svg class="ad-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
    </div>
    <div class="ad-card-body"><div class="ad-card-body-inner">
      <div class="bonus-form tp-code-form">
        <div class="tp-code-form-row">
          <div class="custom-select" id="tpCodePlanSelectWrap">
            <button type="button" class="custom-select-btn">
              <span>Standard</span>
              <svg class="custom-select-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
            </button>
            <input type="hidden" id="tpCodePlanSelect" value="standard">
            <div class="custom-select-list">
              <div class="custom-select-option active" data-value="standard">Standard</div>
              <div class="custom-select-option" data-value="pro">Pro</div>
              <div class="custom-select-option" data-value="max">Max</div>
            </div>
          </div>
          <input type="number" id="tpCodeMaxRedemptions" placeholder="Max users" min="1" step="1" value="1">
        </div>
        <input type="date" id="tpCodeExpiryDate" class="tp-code-date">
        <button type="button" id="tpCodeGenerateBtn" class="tp-code-generate-btn">Generate</button>
      </div>
      <div class="bonus-msg" id="tpCodeMsg"></div>
      <div class="bonus-list" id="tpCodeList"><div class="sk-stack"><div class="sk-row"><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div></div></div>
    </div></div>
  </div>

  <div class="ad-card accent-gold" id="movieApiCodeCard">
    <div class="ad-card-header" id="movieApiCodeHeader">
      <svg class="ad-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>
      <div class="ad-card-header-title">Movie API Plan Codes</div>
      <div class="ad-card-count" id="movieApiCodeCount" style="display:none">0</div>
      <svg class="ad-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
    </div>
    <div class="ad-card-body"><div class="ad-card-body-inner">
      <div class="bonus-form tp-code-form">
        <div class="tp-code-form-row">
          <div class="custom-select" id="movieApiCodePlanSelectWrap">
            <button type="button" class="custom-select-btn">
              <span>Standard</span>
              <svg class="custom-select-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
            </button>
            <input type="hidden" id="movieApiCodePlanSelect" value="standard">
            <div class="custom-select-list">
              <div class="custom-select-option" data-value="free">Free</div>
              <div class="custom-select-option" data-value="starter">Starter</div>
              <div class="custom-select-option active" data-value="standard">Standard</div>
              <div class="custom-select-option" data-value="pro">Pro</div>
              <div class="custom-select-option" data-value="max">Max</div>
            </div>
          </div>
          <input type="number" id="movieApiCodeMaxRedemptions" placeholder="Max users" min="1" step="1" value="1">
        </div>
        <input type="date" id="movieApiCodeExpiryDate" class="tp-code-date" aria-label="Plan expiry date">
        <input type="number" id="movieApiCodeBonusRequests" class="tp-code-date" placeholder="Monthly bonus requests (optional)" min="0" max="1000000" step="1" value="0" aria-label="Monthly bonus requests">
        <button type="button" id="movieApiCodeGenerateBtn" class="tp-code-generate-btn">Generate</button>
      </div>
      <div class="bonus-msg" id="movieApiCodeMsg" aria-live="polite"></div>
      <div class="bonus-list" id="movieApiCodeList"><div class="sk-stack"><div class="sk-row"><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div></div></div>
      <div style="font-size:.72rem;color:var(--muted);line-height:1.5">Choose a plan, the requested expiry date, and how many users can redeem the code. Monthly bonus requests are optional.</div>
    </div></div>
  </div>

  <div class="ad-card accent-gold" id="withdrawalsCard">
    <div class="ad-card-header" id="withdrawalsHeader">
      <svg class="ad-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 1v22M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/></svg>
      <div class="ad-card-header-title">Withdrawal Requests</div>
      <div class="ad-card-count" id="withdrawalsCount" style="display:none">0</div>
      <svg class="ad-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
    </div>
    <div class="ad-card-body"><div class="ad-card-body-inner">
      <div class="bonus-list" id="withdrawalsList"><div class="sk-stack"><div class="sk-row"><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div></div></div>
    </div></div>
  </div>

  <div class="ad-card accent-blue" id="cryptoDepositsCard">
    <div class="ad-card-header" id="cryptoDepositsHeader">
      <svg class="ad-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M8 12h8M12 8v8"/></svg>
      <div class="ad-card-header-title">Crypto Deposit</div>
      <div class="ad-card-count" id="cryptoDepositsCount" style="display:none">0</div>
      <svg class="ad-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
    </div>
    <div class="ad-card-body"><div class="ad-card-body-inner">
      <div class="bonus-list" id="cryptoDepositsList"><div class="ad-empty">Loading...</div></div>
    </div></div>
  </div>

  <div class="ad-card accent-blue" id="businessCard">
    <div class="ad-card-header" id="businessHeader">
      <svg class="ad-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M12 2l2.2 1.8 2.9-.6.9 2.8 2.8.9-.6 2.9L22 12l-1.8 2.2.6 2.9-2.8.9-.9 2.8-2.9-.6L12 22l-2.2-1.8-2.9.6-.9-2.8-2.8-.9.6-2.9L2 12l1.8-2.2-.6-2.9 2.8-.9.9-2.8 2.9.6z"/></svg>
      <div class="ad-card-header-title">Business Verification</div>
      <div class="ad-card-count" id="businessCount" style="display:none">0</div>
      <svg class="ad-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
    </div>
    <div class="ad-card-body"><div class="ad-card-body-inner">
      <div class="bonus-list" id="businessReviews"></div>
      <div class="bonus-list" id="businessList"><div class="ad-empty">Loading...</div></div>
    </div></div>
  </div>

  <div class="ad-card accent-gold open" id="businessPremiumUsers"><div class="ad-card-header" id="businessPremiumUsersHeader"><svg class="ad-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2l2.2 1.8 2.9-.6.9 2.8 2.8.9-.6 2.9L22 12l-1.8 2.2.6 2.9-.9 2.8-2.9-.6L12 22l-2.2-1.8-2.9.6-.9-2.8-2.8-.9.6-2.9L2 12l1.8-2.2-.6-2.9.9-2.8 2.9.6z"/></svg><div class="ad-card-header-title">Business Premium Users</div><div class="ad-card-count" id="businessPremiumUsersCount">0</div></div><div class="ad-card-body" style="max-height:none"><div class="ad-card-body-inner"><div class="bonus-list" id="businessPremiumUsersList"><div class="ad-empty">Loading...</div></div></div></div></div>

  <div class="ad-card accent-gold" id="faceIdsCard">
    <div class="ad-card-header" id="faceIdsHeader">
      <svg class="ad-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M4 8V6a2 2 0 012-2h2M16 4h2a2 2 0 012 2v2M20 16v2a2 2 0 01-2 2h-2M8 20H6a2 2 0 01-2-2v-2"/><circle cx="9.5" cy="10" r=".6"/><circle cx="14.5" cy="10" r=".6"/><path stroke-linecap="round" d="M9.5 15c.7.6 1.4.9 2.5.9s1.8-.3 2.5-.9"/></svg>
      <div class="ad-card-header-title">Face IDs</div>
      <div class="ad-card-count" id="faceIdsCount" style="display:none">0</div>
      <svg class="ad-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
    </div>
    <div class="ad-card-body"><div class="ad-card-body-inner">
      <div class="bonus-list" id="faceIdList" style="max-height:340px;overflow-y:auto;overscroll-behavior:contain"><div class="ad-empty">Loading...</div></div>
    </div></div>
  </div>

  <div class="ad-card accent-purple" id="giveawayCard">
    <div class="ad-card-header" id="giveawayHeader">
      <svg class="ad-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="8" width="18" height="4" rx="1"/><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v13M19 12v7a2 2 0 01-2 2H7a2 2 0 01-2-2v-7"/><path stroke-linecap="round" stroke-linejoin="round" d="M7.5 8a2.5 2.5 0 010-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 010 5"/></svg>
      <div class="ad-card-header-title">Giveaway</div>
      <div class="ad-card-count" id="giveawayCount" style="display:none">0</div>
      <svg class="ad-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
    </div>
    <div class="ad-card-body" style="max-height:none"><div class="ad-card-body-inner">
      <div id="giveawayBody"><div class="ad-empty">Loading...</div></div>
      <div style="font-size:.72rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin:16px 0 8px">Winner history</div>
      <div class="bonus-list" id="giveawayHistory" style="max-height:360px;overflow-y:auto;overscroll-behavior:contain"><div class="ad-empty">Loading...</div></div>
    </div></div>
  </div>

  <div class="ad-card accent-gold" id="deviceBansCard">
    <div class="ad-card-header" id="deviceBansHeader">
      <svg class="ad-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path stroke-linecap="round" d="M5.6 5.6l12.8 12.8"/></svg>
      <div class="ad-card-header-title">Flagged Devices</div>
      <div class="ad-card-count" id="deviceBansCount" style="display:none">0</div>
      <svg class="ad-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
    </div>
    <div class="ad-card-body"><div class="ad-card-body-inner">
      <div class="bonus-list" id="deviceBansList"><div class="ad-empty">Loading...</div></div>
    </div></div>
  </div>

  <div class="ad-card accent-gold" id="crlogCard">
    <div class="ad-card-header" id="crlogHeader">
      <svg class="ad-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="10"/><path d="M8 15s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/></svg>
      <div class="ad-card-header-title">Channel Reactions</div>
      <div class="ad-card-count" id="crlogCount" style="display:none">0</div>
      <svg class="ad-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
    </div>
    <div class="ad-card-body"><div class="ad-card-body-inner">
      <div class="bonus-list ad-scroll-list" id="crlogList"><div class="sk-stack"><div class="sk-row"><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div></div></div>
    </div></div>
  </div>

  <div class="ad-card accent-gold" id="csCard">
    <div class="ad-card-header" id="csHeader">
      <svg class="ad-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1m0-12.8-2.1 2.1m-8.6 8.6-2.1 2.1"/><circle cx="12" cy="12" r="3.5"/></svg>
      <div class="ad-card-header-title">Channel Service</div>
      <div class="ad-card-count" id="csCount" style="display:none">0</div>
      <svg class="ad-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
    </div>
    <div class="ad-card-body"><div class="ad-card-body-inner">
      <div class="cs-box">
        <div class="cs-label"><span>Base URL</span></div>
        <div class="cs-row">
          <input type="text" class="cs-input" id="csBaseUrl" readonly placeholder="Not set yet" autocomplete="off" spellcheck="false">
          <button type="button" class="cs-icon" id="csBaseEdit" aria-label="Edit base URL"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg></button>
          <button type="button" class="cs-icon on" id="csBaseSave" aria-label="Save base URL" style="display:none"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>
        </div>
        <div class="cs-note">Change this here if the provider's address ever changes. No redeploy needed.</div>
      </div>
      <div class="cs-box">
        <div class="cs-label"><span>Tokens</span><span id="csTokenCount"></span></div>
        <div class="cs-token-scroll" id="csTokens"><div class="ad-empty">Loading...</div></div>
        <div class="cs-edit" id="csAddForm">
          <input type="text" class="cs-input" id="csAddLabel" placeholder="Name (optional)" maxlength="40" autocomplete="off">
          <input type="password" class="cs-input" id="csAddToken" placeholder="Paste the provider API token" autocomplete="new-password" spellcheck="false">
          <div class="cs-row"><button type="button" class="cs-btn" id="csAddBtn">Add token</button><button type="button" class="cs-btn ghost" id="csPoolBtn">Refresh pool</button><button type="button" class="cs-btn ghost" id="csClaimBtn">Claim now</button></div>
        </div>
        <div class="cs-note" id="csEncNote"></div>
      </div>
    </div></div>
  </div>

  <div class="ad-card accent-gold" id="adsCard">
    <div class="ad-card-header" id="adsHeader">
      <svg class="ad-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m3 11 18-5v12L3 14v-3z" stroke-linejoin="round"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" stroke-linecap="round"/></svg>
      <div class="ad-card-header-title">Advertising</div>
      <div class="ad-card-count" id="adsCount" style="display:none">0</div>
      <svg class="ad-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
    </div>
    <div class="ad-card-body"><div class="ad-card-body-inner">
      <div class="aa-stats" id="adsStats"></div>
      <div class="aa-tools">
        <div class="aa-seg" id="adsFilter" role="group" aria-label="Filter ads"></div>
        <div class="ad-search-wrap">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path stroke-linecap="round" d="M21 21l-4.3-4.3"/></svg>
          <input type="text" id="adsSearch" placeholder="Search by title, user or link" autocomplete="off">
        </div>
      </div>
      <div class="ad-list" id="adsList"></div>
      <button type="button" class="ad-loadmore" id="adsMore" style="display:none">Show more</button>
    </div></div>
  </div>

  <div class="ad-section-label" id="adminModeration">Users &amp; Moderation</div>

  <div class="ad-card open accent-red" id="promoReviewsCard">
    <div class="ad-card-header" style="cursor:default">
      <svg class="ad-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l9 16H3z"/><path d="M12 9v4M12 16h.01"/></svg>
      <div class="ad-card-header-title">Promotional Post Reviews</div>
      <div class="ad-card-count" id="promoReviewsCount" style="display:none"></div>
    </div>
    <div class="ad-card-body" style="max-height:none"><div class="ad-card-body-inner">
      <div id="promoReviewsList" class="promo-review-list"><div class="ad-empty">Loading...</div></div>
    </div></div>
  </div>
  <div class="ad-card accent-purple" id="usersCard">
    <div class="ad-card-header" id="usersHeader">
      <svg class="ad-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>
      <div class="ad-card-header-title">User Accounts</div>
      <div class="ad-card-count" id="usersCount" style="display:none">0</div>
      <svg class="ad-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
    </div>
    <div class="ad-card-body"><div class="ad-card-body-inner">
      <div class="ad-search-wrap">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path stroke-linecap="round" d="M21 21l-4.3-4.3"/></svg>
        <input type="text" id="userSearchInput" placeholder="Search by username, Telegram ID, or GitHub…" autocomplete="off">
      </div>
      <div class="ad-list" id="usersList"></div>
      <button type="button" class="ad-loadmore" id="usersLoadMore" style="display:none">Load more</button>
    </div></div>
  </div>

  <div class="ad-card accent-purple" id="bannedCard">
    <div class="ad-card-header" id="bannedHeader">
      <svg class="ad-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8" stroke-linecap="round"/></svg>
      <div class="ad-card-header-title">Banned Users</div>
      <div class="ad-card-count" id="bannedCount" style="display:none">0</div>
      <svg class="ad-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
    </div>
    <div class="ad-card-body"><div class="ad-card-body-inner">
      <div class="ad-list" id="bannedList"></div>
    </div></div>
  </div>

  <div class="ad-card accent-purple" id="verifyCard">
    <div class="ad-card-header" id="verifyHeader">
      <svg class="ad-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2l2.2 1.8 2.9-.6.9 2.8 2.8.9-.6 2.9L22 12l-1.8 2.2.6 2.9-2.8.9-.9 2.8-2.9-.6L12 22l-2.2-1.8-2.9.6-.9-2.8-2.8-.9.6-2.9L2 12l1.8-2.2-.6-2.9 2.8-.9.9-2.8 2.9.6z"/><path stroke-linecap="round" stroke-linejoin="round" d="M8.3 12.2l2.4 2.3 4.7-5.1"/></svg>
      <div class="ad-card-header-title">Account Verification</div>
      <svg class="ad-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
    </div>
    <div class="ad-card-body"><div class="ad-card-body-inner">
      <div class="ad-search-wrap">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path stroke-linecap="round" d="M21 21l-4.3-4.3"/></svg>
        <input type="text" id="verifySearchInput" placeholder="Search by username, Telegram ID, or GitHub…" autocomplete="off">
      </div>
      <div class="ad-list" id="verifyList"></div>
      <button type="button" class="ad-loadmore" id="verifyLoadMore" style="display:none">Load more</button>
    </div></div>
  </div>
  <div class="ad-section-label" id="adminBots">Bot Deployments</div>

  <div class="ad-card accent-green" id="botsCard">
    <div class="ad-card-header" id="botsHeader">
      <svg class="ad-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="11" width="18" height="10" rx="2"/><circle cx="8.5" cy="16" r="1.2"/><circle cx="15.5" cy="16" r="1.2"/><path stroke-linecap="round" d="M12 11V7m-3 0h6"/></svg>
      <div class="ad-card-header-title">Bot Deployments</div>
      <div class="ad-card-count" id="botsUsersCount" style="display:none">0</div>
      <svg class="ad-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
    </div>
    <div class="ad-card-body"><div class="ad-card-body-inner">
      <div class="ad-tpl-status" id="botApiKeyStatusRow">
        <span id="botApiKeyStatusText">Checking developer API key…</span>
        <button type="button" class="ad-tpl-check-btn" id="botApiKeyEditBtn" aria-label="Edit developer API key" title="Edit developer API key">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 013 3L8 18l-4 1 1-4Z"/></svg>
        </button>
      </div>
      <form class="bot-api-key-form" id="botApiKeyForm" hidden>
        <div class="mt-field">
          <label for="botApiKeyInput">Developer API key</label>
          <input type="password" id="botApiKeyInput" autocomplete="new-password" spellcheck="false" maxlength="512" placeholder="Paste your developer API key">
        </div>
        <div class="bot-api-key-note">Saved on the server and never sent back to this page. New deployments and bot restarts will use the saved key.</div>
        <div class="bot-api-key-actions">
          <button type="button" class="ad-modal-btn ghost" id="botApiKeyCancelBtn">Cancel</button>
          <button type="submit" class="ad-modal-btn primary" id="botApiKeySaveBtn">Save changes</button>
        </div>
      </form>
      <div class="ad-tpl-status" id="srcStatusRow">
        <span id="srcStatusText">Checking bot source…</span>
      </div>
      <div class="ad-list" id="botsUsersList"></div>
    </div></div>
  </div>

  <div class="ad-card accent-green" id="srcCard">
  <div class="ad-card-header" id="srcHeader">
    <svg class="ad-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/></svg>
    <div class="ad-card-header-title">Bot Source Repository</div>
    <svg class="ad-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
  </div>
  <div class="ad-card-body"><div class="ad-card-body-inner">
    <div class="cs-box">
      <div class="cs-label"><label for="srcRepoUrl">GitHub Repository URL</label></div>
      <div class="cs-row">
        <input type="url" class="cs-input" id="srcRepoUrl" readonly placeholder="https://github.com/owner/repository" autocomplete="url" inputmode="url" spellcheck="false">
        <button type="button" class="cs-icon" id="srcRepoEdit" aria-label="Edit repository URL"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg></button>
        <button type="button" class="cs-icon on" id="srcRepoSave" aria-label="Validate and save repository URL" style="display:none"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>
      </div>
      <div class="cs-note" id="srcRepoStatus" role="status" aria-live="polite">New deployments will use the saved repository. The URL is checked for access before it is stored.</div>
      <div class="cs-note">Public repositories work without extra setup. To use a private repository, configure <code>BOT_GITHUB_TOKEN</code> on the bot service with read access.</div>
    </div>
  </div></div>
</div>

  <div class="ad-card accent-green" id="storageCard">
    <div class="ad-card-header" id="storageHeader">
      <svg class="ad-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5"/><path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3"/></svg>
      <div class="ad-card-header-title">Bot Deployment Storage</div>
      <svg class="ad-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
    </div>
    <div class="ad-card-body"><div class="ad-card-body-inner">
      <div id="storageList"><div class="sk-stack"><div class="sk-row"><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div></div></div>
    </div></div>
  </div>

  <div class="ad-card accent-blue" id="dbUsageCard">
    <div class="ad-card-header" id="dbUsageHeader">
      <svg class="ad-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5"/><path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3"/></svg>
      <div class="ad-card-header-title">Database Storage</div>
      <svg class="ad-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
    </div>
    <div class="ad-card-body"><div class="ad-card-body-inner">
      <div id="dbUsageMini"><div class="ad-empty">Loading usage...</div></div>
      <button type="button" class="ad-modal-btn ghost dbu-open-btn" id="dbUsageOpenBtn" style="width:100%">View live usage</button>
    </div></div>
  </div>

</div>
  </main>
</div>

<script nonce="__CSP_NONCE__">
/* Admin category navigation. It only decides which existing cards are visible; no card is moved, removed or re-rendered. */
(function(){
  var ICON = {
    platform:'<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>',
    coins:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v9M9.5 9.8c0-1 1.1-1.8 2.5-1.8s2.5.8 2.5 1.8-1.1 1.6-2.5 1.9-2.5.9-2.5 1.9S10.6 15.4 12 15.4s2.5-.8 2.5-1.8"/>',
    payments:'<rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M3 10.5h18M7 15h3"/>',
    business:'<rect x="3" y="7.5" width="18" height="12" rx="2"/><path d="M9 7.5V6a2 2 0 012-2h2a2 2 0 012 2v1.5M3 13h18"/>',
    moderation:'<path d="M12 3l7.5 3v5.5c0 4.5-3.2 8-7.5 9.5-4.3-1.500-7.5-5-7.5-9.500V6L12 3z"/><path d="M9 12l2.200 2.200L15.500 10"/>',
    channels:'<path d="M4 11v3a1 1 0 001 1h2l5 4V6L7 10H5a1 1 0 00-1 1z"/><path d="M16 9a4.500 4.500 0 010 6M18.500 6.500a8 8 0 010 11"/>',
    bots:'<rect x="4" y="8" width="16" height="11" rx="3"/><path d="M12 8V4.500M9 13h.01M15 13h.01M9.500 16.500h5"/><circle cx="12" cy="3.600" r=".9"/>'
  };
  var CATS = [
    { id:'platform',   title:'Platform',          sub:'Maintenance, page locks, push, activity and achievements', color:'#00E0FF', cards:['maintenanceCard','pageLocksCard','pushCard','weeklyActivityReviewCard','achAdminCard'] },
    { id:'coins',      title:'Coins & Rewards',   sub:'Coin balances, bonus codes and giveaways',                 color:'#F5C518', cards:['coinsCard','fakeCoinsCard','bonusCard','giveawayCard'] },
    { id:'payments',   title:'Payments & Codes',  sub:'Plan codes, withdrawals and crypto deposits',              color:'#12C48B', cards:['tpCodeCard','movieApiCodeCard','withdrawalsCard','cryptoDepositsCard'] },
    { id:'business',   title:'Business',          sub:'Business verification and Business Premium users',         color:'#a98bff', cards:['businessCard','businessPremiumUsers'] },
    { id:'moderation', title:'Users & Moderation',sub:'Accounts, bans, verification, reviews, face IDs, devices', color:'#FF3B5C', cards:['usersCard','bannedCard','verifyCard','promoReviewsCard','faceIdsCard','deviceBansCard'] },
    { id:'channels',   title:'Channels & Ads',    sub:'Channel reactions, channel service and advertising',       color:'#ff5cb8', cards:['crlogCard','csCard','adsCard'] },
    { id:'bots',       title:'Bot Deployments',   sub:'Servers, bot source, deployment and database storage',     color:'#7c5cff', cards:['botsCard','srcCard','storageCard','dbUsageCard'] }
  ];
  var wrap = document.querySelector('.ad-wrap'), hero = document.getElementById('adminOverview');
  if (!wrap || !hero) return;
  var KEY = 'esAdminCategory', cards = {}, boxes = {};
  var found = 0;
  CATS.forEach(function(c){
    c.els = c.cards.map(function(id){ return document.getElementById(id); }).filter(Boolean);
    c.els.forEach(function(el){ el.setAttribute('data-ad-cat', c.id); cards[el.id] = c.id; });
    found += c.els.length;
  });
  if (!found) return; // markup changed unexpectedly: leave every card visible

  var nav = document.createElement('div'); nav.className = 'ad-cats'; nav.id = 'adCats'; nav.setAttribute('role', 'group'); nav.setAttribute('aria-label', 'Admin categories');
  CATS.forEach(function(c){
    var b = document.createElement('button'); b.type = 'button'; b.className = 'ad-cat'; b.style.setProperty('--cat', c.color); b.setAttribute('aria-pressed', 'false'); b.dataset.cat = c.id;
    b.innerHTML = '<span class="ad-cat-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + ICON[c.id] + '</svg></span>' +
      '<span><span class="ad-cat-title"></span><span class="ad-cat-sub"></span></span><span class="ad-cat-count"></span>';
    b.querySelector('.ad-cat-title').textContent = c.title; b.querySelector('.ad-cat-sub').textContent = c.sub;
    b.querySelector('.ad-cat-count').textContent = c.els.length + (c.els.length === 1 ? ' section' : ' sections');
    b.addEventListener('click', function(){ setCat(active === c.id ? null : c.id, true); });
    nav.appendChild(b); boxes[c.id] = b;
  });
  var empty = document.createElement('div'); empty.className = 'ad-cat-empty'; empty.id = 'adCatEmpty'; empty.textContent = 'Choose a category above to open its tools.';
  hero.insertAdjacentElement('afterend', nav); nav.insertAdjacentElement('afterend', empty);
  wrap.classList.add('ad-cat-mode');

  var active = null;
  function setCat(id, scroll){
    if (id && !boxes[id]) id = null;
    active = id;
    Object.keys(cards).forEach(function(cid){ var el = document.getElementById(cid); if (!el) return; if (cards[cid] === id) el.setAttribute('data-ad-active', ''); else el.removeAttribute('data-ad-active'); });
    CATS.forEach(function(c){ var on = c.id === id; boxes[c.id].classList.toggle('active', on); boxes[c.id].setAttribute('aria-pressed', on ? 'true' : 'false'); });
    nav.classList.toggle('has-active', !!id); empty.hidden = !!id;
    if (id) requestAnimationFrame(function(){ var b = boxes[id]; if (nav.scrollWidth > nav.clientWidth + 2) nav.scrollLeft = Math.max(0, b.offsetLeft - (nav.clientWidth - b.offsetWidth) / 2); });
    try { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY); } catch (e) {}
    if (scroll && id) { var first = document.querySelector('.ad-wrap > .ad-card[data-ad-active]'); if (first) setTimeout(function(){ var r = nav.getBoundingClientRect(); window.scrollTo({ top: Math.max(0, window.scrollY + r.top - 66), behavior: 'smooth' }); }, 30); }
  }

  var ANCHORS = { adminPlatform:'platform', adminFinance:'coins', adminModeration:'moderation', adminBots:'bots', businessPremiumUsers:'business', 'fake-coins':'coins' };
  function catFromHash(){
    var h = (location.hash || '').replace(/^#/, '');
    if (!h) return undefined;
    if (/^business=/.test(h) || h.indexOf('business-premium-users') !== -1) return 'business';
    if (h === 'adminOverview') return null;
    if (ANCHORS[h]) return ANCHORS[h];
    if (cards[h]) return cards[h];
    return undefined;
  }
  function fromHash(){ var c = catFromHash(); if (c === undefined) return false; setCat(c, false); return true; }
  window.addEventListener('hashchange', fromHash);
  if (!fromHash()) { var saved = null; try { saved = localStorage.getItem(KEY); } catch (e) {} setCat(saved && boxes[saved] ? saved : null, false); }
  window.__adminSetCategory = setCat;
})();
</script>

<div class="ad-overlay" id="dbUsageOverlay" role="dialog" aria-modal="true" aria-label="Database usage">
  <div class="ad-modal ad-modal-wide">
    <div class="ad-modal-title">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5"/><path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3"/></svg>
      <span>Database Storage</span>
    </div>
    <div class="ad-modal-sub">Today's Firestore daily limit. Resets at midnight Pacific time.</div>
    <div id="dbUsageBody"><div class="ad-empty">Loading usage...</div></div>
    <div class="ad-modal-actions single">
      <button type="button" class="ad-modal-btn ghost" id="dbUsageCloseBtn">Close</button>
    </div>
  </div>
</div>

<div class="ad-overlay" id="adsOverlay" role="dialog" aria-modal="true" aria-label="Ad engagement">
  <div class="ad-modal aa-modal" id="adsModal"></div>
</div>

<div class="ad-overlay" id="maintenanceOverlay">
  <div class="ad-modal" style="max-width:344px">
    <div class="ad-modal-title">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path stroke-linecap="round" d="M12 7.4v5l3.2 2"/></svg>
      <span id="mtModalTitle">Schedule Maintenance</span>
    </div>
    <div class="ad-modal-sub" id="mtModalSub">Drag the hands to set the time the site should come back, then pick the date.</div>

    <div class="mt-field" id="mtPageFieldWrap" style="display:none">
      <label for="mtPageSelectBtn">Page to lock</label>
      <div class="custom-select" id="mtPageSelectWrap">
        <button type="button" class="custom-select-btn" id="mtPageSelectBtn">
          <span>Choose a page</span>
          <svg class="custom-select-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"/></svg>
        </button>
        <input type="hidden" id="mtPageSelect" value="">
        <div class="custom-select-list" id="mtPageSelectList"></div>
      </div>
    </div>

    <div class="mt-clock-wrap">
      <div class="mt-clock" id="mtClock">
        <div class="mt-clock-face">
          <span class="mt-tick" style="--i:0"></span><span class="mt-tick" style="--i:1"></span>
          <span class="mt-tick" style="--i:2"></span><span class="mt-tick" style="--i:3"></span>
          <span class="mt-tick" style="--i:4"></span><span class="mt-tick" style="--i:5"></span>
          <span class="mt-tick" style="--i:6"></span><span class="mt-tick" style="--i:7"></span>
          <span class="mt-tick" style="--i:8"></span><span class="mt-tick" style="--i:9"></span>
          <span class="mt-tick" style="--i:10"></span><span class="mt-tick" style="--i:11"></span>
          <div class="mt-hand mt-hand-hour" id="mtHandHour"></div>
          <div class="mt-hand mt-hand-min" id="mtHandMin"></div>
          <div class="mt-pin"></div>
        </div>
      </div>
      <div class="mt-hand-picker">
        <button type="button" class="mt-hand-tab active" id="mtPickHour" data-hand="hour">Hour</button>
        <button type="button" class="mt-hand-tab" id="mtPickMin" data-hand="min">Minute</button>
      </div>
      <div class="mt-digital">
        <input type="text" inputmode="numeric" maxlength="2" id="mtDigHour" aria-label="Hour" value="12">
        <span class="mt-colon">:</span>
        <input type="text" inputmode="numeric" maxlength="2" id="mtDigMin" aria-label="Minute" value="00">
        <button type="button" class="mt-meridiem" id="mtMeridiem">AM</button>
      </div>
      <div class="mt-hint">Drag a hand, or tap the numbers to type</div>
    </div>

    <div class="mt-field">
      <label for="mtDate">End date</label>
      <input type="date" id="mtDate">
    </div>

    <div class="mt-preview" id="mtPreview">Set a date to see the countdown.</div>
    <div class="ad-modal-msg" id="maintenanceMsg"></div>
    <div class="ad-modal-actions">
      <button type="button" class="ad-modal-btn ghost" id="maintenanceCancelBtn">Cancel</button>
      <button type="button" class="ad-modal-btn primary" id="maintenanceSetBtn">Set</button>
    </div>
  </div>
</div>

<div class="ad-overlay" id="resetOverlay">
  <div class="ad-modal">
    <div class="ad-modal-title">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 018 0v3"/></svg>
      Reset Password
    </div>
    <div class="ad-modal-sub" id="resetModalSub">Set a new password for this account.</div>
    <input type="password" id="resetNewPw" placeholder="New password" autocomplete="new-password">
    <input type="password" id="resetConfirmPw" placeholder="Confirm new password" autocomplete="new-password">
    <div class="ad-modal-msg" id="resetMsg"></div>
    <div class="ad-modal-actions">
      <button type="button" class="ad-modal-btn ghost" id="resetCancelBtn">Cancel</button>
      <button type="button" class="ad-modal-btn primary" id="resetApplyBtn">Apply Changes</button>
    </div>
  </div>
</div>

<div class="ad-overlay" id="coinsOverlay">
  <div class="ad-modal">
    <div class="ad-modal-title">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 015 0c0 1.7-2.5 1.7-2.5 3.5m0 3.2h.01" stroke-linecap="round"/></svg>
      <span id="coinsModalUser">Coin Balance</span>
    </div>
    <div class="ad-coins-amount" id="coinsModalAmount">0</div>
    <div class="ad-modal-actions">
      <button type="button" class="ad-modal-btn ghost" id="coinsCancelBtn">Cancel</button>
    </div>
  </div>
</div>

<div class="ad-overlay" id="faceOverlay">
  <div class="ad-modal">
    <div class="ad-modal-title">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M4 8V6a2 2 0 012-2h2M16 4h2a2 2 0 012 2v2M20 16v2a2 2 0 01-2 2h-2M8 20H6a2 2 0 01-2-2v-2"/></svg>
      <span id="faceModalName">Face ID</span>
    </div>
    <div id="faceModalBody" style="text-align:center"></div>
    <div class="ad-modal-actions">
      <button type="button" class="ad-modal-btn ghost" id="faceCloseBtn">Close</button>
    </div>
  </div>
</div>

<button type="button" class="ad-analytics-fab" id="analyticsFabBtn" aria-label="Analytics">
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19V5m0 14h16M8 19v-6m4 6V9m4 10v-4" stroke-linecap="round" stroke-linejoin="round"/></svg>
</button>

<div class="ad-analytics-overlay" id="analyticsOverlay">
  <div class="ad-analytics-head">
    <div class="ad-analytics-title">Analytics</div>
    <button type="button" class="ad-analytics-close" id="analyticsCloseBtn" aria-label="Close">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" d="M18 6L6 18M6 6l12 12"/></svg>
    </button>
  </div>
  <div class="ad-analytics-body">
    <div class="ad-analytics-tabs" role="tablist" aria-label="Analytics type">
      <button type="button" class="ad-analytics-tab active" id="analyticsApiTab" role="tab" aria-selected="true" aria-controls="apiAnalyticsPanel">API Analytics</button>
      <button type="button" class="ad-analytics-tab" id="analyticsSiteTab" role="tab" aria-selected="false" aria-controls="siteAnalyticsPanel">Site Views</button>
    </div>

    <div id="apiAnalyticsPanel" role="tabpanel" aria-labelledby="analyticsApiTab">
      <div class="api-aa-toolbar">
        <div style="font-size:.7rem;color:var(--muted)">Request telemetry · UTC</div>
        <div class="api-aa-range" id="apiAnalyticsRange" role="group" aria-label="API analytics date range">
          <button type="button" data-range="7d">7 days</button>
          <button type="button" class="active" data-range="30d">30 days</button>
          <button type="button" data-range="90d">90 days</button>
          <button type="button" data-range="lifetime">Lifetime</button>
        </div>
      </div>
      <div class="api-aa-note" id="apiAnalyticsNotice">Loading API request records…</div>
      <div class="api-aa-grid" id="apiAnalyticsTotals"></div>
      <div class="api-aa-product-grid" id="apiAnalyticsProducts"></div>
      <div class="api-aa-sec-title" style="font:700 .78rem var(--font-display);margin:2px 0 8px">Daily / weekly / monthly requests</div>
      <div class="api-aa-grid" id="apiAnalyticsPeriods"></div>
      <div class="api-aa-sec-title" id="apiAnalyticsTrendTitle" style="font:700 .78rem var(--font-display);margin:14px 0 8px">Request trend</div>
      <div class="api-aa-chart" id="apiAnalyticsChart"><div class="ad-empty">Loading…</div></div>
      <div class="api-aa-columns">
        <div class="api-aa-list"><div class="api-aa-list-title">Most-used Developer API endpoints</div><div id="apiAnalyticsTopDev"></div></div>
        <div class="api-aa-list"><div class="api-aa-list-title">Most-used Live TV API endpoints</div><div id="apiAnalyticsTopTv"></div></div>
        <div class="api-aa-list"><div class="api-aa-list-title">Most-used Movie API endpoints</div><div id="apiAnalyticsTopMovie"></div></div>
      </div>
      <div class="api-aa-columns">
        <div class="api-aa-list"><div class="api-aa-list-title">Recent errors</div><div class="api-aa-scroll" id="apiAnalyticsErrors"></div></div>
        <div class="api-aa-list"><div class="api-aa-list-title">Recent API activity</div><div class="api-aa-scroll api-aa-activity" id="apiAnalyticsActivity"></div><button type="button" class="api-aa-load" id="apiAnalyticsMore" style="display:none">Load older activity</button></div>
      </div>
    </div>

    <div id="siteAnalyticsPanel" role="tabpanel" aria-labelledby="analyticsSiteTab" style="display:none">
      <div class="ad-range-row" id="analyticsRangeRow">
        <button type="button" class="ad-range-pill" data-range="24h">24 Hours</button>
        <button type="button" class="ad-range-pill active" data-range="7d">7 Days</button>
        <button type="button" class="ad-range-pill" data-range="30d">30 Days</button>
        <button type="button" class="ad-range-pill" data-range="60d">60 Days</button>
        <button type="button" class="ad-range-pill" data-range="180d">180 Days</button>
        <button type="button" class="ad-range-pill" data-range="lifetime">Lifetime</button>
      </div>

      <div class="ad-analytics-summary">
        <div class="ad-summary-card">
          <div class="ad-summary-label"><span class="ad-summary-dot" style="background:#00E0FF"></span>Views</div>
          <div class="ad-summary-value" id="analyticsViewsTotal">--</div>
        </div>
        <div class="ad-summary-card">
          <div class="ad-summary-label"><span class="ad-summary-dot" style="background:#12C48B"></span>Visitors</div>
          <div class="ad-summary-value" id="analyticsVisitorsTotal">--</div>
        </div>
      </div>

      <div class="ad-chart-wrap">
        <canvas id="adAnalyticsCanvas" height="220"></canvas>
        <div class="ad-chart-tooltip" id="analyticsTooltip"></div>
        <div class="ad-chart-empty" id="analyticsChartEmpty" style="display:none">No traffic recorded for this range yet.</div>
      </div>

      <div class="ad-analytics-sec-title">Top Pages</div>
      <div id="analyticsTopPages"></div>
    </div>
  </div>
</div>

<div class="ad-overlay" id="confirmOverlay">
  <div class="ad-modal">
    <div class="ad-modal-title" id="confirmTitle">Are you sure?</div>
    <div class="ad-modal-sub" id="confirmSub"></div>
    <div class="ad-modal-actions">
      <button type="button" class="ad-modal-btn ghost" id="confirmCancelBtn">Cancel</button>
      <button type="button" class="ad-modal-btn danger" id="confirmOkBtn">Confirm</button>
    </div>
  </div>
</div>

<div class="ad-overlay" id="botsOverlay">
  <div class="ad-modal ad-modal-wide">
    <div class="ad-modal-title">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="11" width="18" height="10" rx="2"/><circle cx="8.5" cy="16" r="1.2"/><circle cx="15.5" cy="16" r="1.2"/><path stroke-linecap="round" d="M12 11V7m-3 0h6"/></svg>
      Bot instances
    </div>
    <div class="ad-modal-sub" id="botsModalSub"></div>
    <div class="ad-bot-list" id="botsModalList"><div class="sk-stack"><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div></div></div>
    <div class="ad-modal-actions single">
      <button type="button" class="ad-modal-btn ghost" id="botsModalCloseBtn">Close</button>
    </div>
  </div>
</div>

<script nonce="__CSP_NONCE__">
(function(){

function showToast(message){
  const toast = document.createElement('div');
  toast.className = 'ad-toast';
  toast.textContent = message;
  document.body.appendChild(toast);
  requestAnimationFrame(() => requestAnimationFrame(() => toast.classList.add('show')));
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 400);
  }, 2800);
}

async function getJSON(url){
  const res = await fetch(url);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed.');
  return data;
}
async function postJSON(url, body){
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed.');
  return data;
}
async function deleteReq(url){
  const res = await fetch(url, { method: 'DELETE' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed.');
  return data;
}

document.getElementById('adBackBtn').addEventListener('click', () => {
  if (window.history.length > 1) window.history.back();
  else window.location.href = '/';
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
window.addEventListener('scroll', (e) => {
  if (e.target && e.target.nodeType === 1 && e.target.closest && e.target.closest('.custom-select-list')) return;
  document.querySelectorAll('.custom-select.open').forEach((w) => w.classList.remove('open'));
}, true);

document.getElementById('bonusHeader').addEventListener('click', () => {
  document.getElementById('bonusCard').classList.toggle('open');
});
document.getElementById('tpCodeHeader').addEventListener('click', () => {
  document.getElementById('tpCodeCard').classList.toggle('open');
});
document.getElementById('movieApiCodeHeader').addEventListener('click', () => {
  document.getElementById('movieApiCodeCard').classList.toggle('open');
});
(() => {
  const dateInput = document.getElementById('tpCodeExpiryDate');
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  dateInput.min = tomorrow.toISOString().slice(0, 10);
})();
(() => {
  const dateInput = document.getElementById('movieApiCodeExpiryDate');
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  dateInput.min = tomorrow.toISOString().slice(0, 10);
})();
document.getElementById('withdrawalsHeader').addEventListener('click', () => {
  document.getElementById('withdrawalsCard').classList.toggle('open');
});
document.getElementById('usersHeader').addEventListener('click', () => {
  document.getElementById('usersCard').classList.toggle('open');
});
document.getElementById('bannedHeader').addEventListener('click', () => {
  document.getElementById('bannedCard').classList.toggle('open');
});
document.getElementById('verifyHeader').addEventListener('click', () => {
  document.getElementById('verifyCard').classList.toggle('open');
});
document.getElementById('botsHeader').addEventListener('click', () => {
  document.getElementById('botsCard').classList.toggle('open');
});
document.getElementById('srcHeader').addEventListener('click', () => {
  document.getElementById('srcCard').classList.toggle('open');
});
document.getElementById('storageHeader').addEventListener('click', () => {
  document.getElementById('storageCard').classList.toggle('open');
});

const COPY_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>';
const RESET_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 018 0v3"/></svg>';
const BAN_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="10"/><path d="M4.9 4.9l14.2 14.2" stroke-linecap="round"/></svg>';
const DELETE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0l-1 14a2 2 0 01-2 2H7a2 2 0 01-2-2L4 6"/></svg>';
const UNBAN_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 12a9 9 0 109-9" stroke-linecap="round"/><path d="M3 4v5h5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CHECK_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>';
const VERIFIED_BADGE = '<svg width="15" height="15" viewBox="0 0 24 24" aria-label="Admin"><path fill="#00E0FF" d="M12 2l2.2 1.8 2.9-.6.9 2.8 2.8.9-.6 2.9L22 12l-1.8 2.2.6 2.9-2.8.9-.9 2.8-2.9-.6L12 22l-2.2-1.8-2.9.6-.9-2.8-2.8-.9.6-2.9L2 12l1.8-2.2-.6-2.9 2.8-.9.9-2.8 2.9.6z"/><path fill="none" stroke="#04141a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M8.3 12.2l2.4 2.3 4.7-5.1"/></svg>';
function esVbMark(svg, u){ return (typeof window !== 'undefined' && window.EsBadges) ? window.EsBadges.mark(svg, u) : svg; }
function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]; }); }

const bonusList = document.getElementById('bonusList');
const bonusCount = document.getElementById('bonusCount');
const bonusMsg = document.getElementById('bonusMsg');

function bonusCodeCardHtml(c){
  const used = c.redemptionsCount || 0;
  const max = c.maxRedemptions || 0;
  const active = used < max;
  const created = c.createdAt ? new Date(c.createdAt).toLocaleDateString() : '';
  return '<div class="bonus-code-card">' +
    '<div class="bonus-code-head">' +
      '<div class="bonus-code-text">' + esc(c.code) + '</div>' +
      '<button type="button" class="bonus-copy-btn" data-code="' + esc(c.code) + '" aria-label="Copy code">' + COPY_ICON + '</button>' +
      '<span class="status-pill ' + (active ? 'ok' : 'bad') + '">' + (active ? 'Active' : 'Expired') + '</span>' +
    '</div>' +
    '<div class="bonus-code-meta">+' + c.amount + ' requests · ' + used + '/' + max + ' used' + (created ? ' · ' + created : '') + '</div>' +
  '</div>';
}

function renderBonusList(codes){
  if(!codes.length){ bonusList.innerHTML = '<div class="ad-empty">No bonus codes generated yet.</div>'; return; }
  bonusList.innerHTML = codes.map(bonusCodeCardHtml).join('');
  bonusList.querySelectorAll('.bonus-copy-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      navigator.clipboard.writeText(btn.getAttribute('data-code')).then(() => showToast('Code copied.')).catch(() => {});
    });
  });
}

function loadBonusCodes(){
  getJSON('/api/admin/bonus-codes').then((data) => {
    const codes = data.codes || [];
    bonusCount.style.display = codes.length ? '' : 'none';
    bonusCount.textContent = String(codes.length);
    renderBonusList(codes);
  }).catch(() => { bonusList.innerHTML = '<div class="ad-empty">Could not load bonus codes.</div>'; });
}

const TP_PLAN_LABELS = { standard: 'Standard', pro: 'Pro', max: 'Max' };
const tpCodeList = document.getElementById('tpCodeList');
const tpCodeCount = document.getElementById('tpCodeCount');
const tpCodeMsg = document.getElementById('tpCodeMsg');

function tpCodeCardHtml(c){
  const used = c.redemptionsCount || 0;
  const max = c.maxRedemptions || 0;
  const active = used < max;
  const created = c.createdAt ? new Date(c.createdAt).toLocaleDateString() : '';
  const planLabel = TP_PLAN_LABELS[c.plan] || c.plan;
  return '<div class="bonus-code-card">' +
    '<div class="bonus-code-head">' +
      '<div class="bonus-code-text">' + esc(c.code) + '</div>' +
      '<button type="button" class="bonus-copy-btn" data-code="' + esc(c.code) + '" aria-label="Copy code">' + COPY_ICON + '</button>' +
      '<span class="status-pill ' + (active ? 'ok' : 'bad') + '">' + (active ? 'Active' : 'Expired') + '</span>' +
    '</div>' +
    '<div class="bonus-code-meta">' + esc(planLabel) + ' plan &middot; ' + (c.durationDays || 0) + ' days &middot; ' + used + '/' + max + ' used' + (created ? ' · ' + created : '') + '</div>' +
  '</div>';
}

function renderTpCodeList(codes){
  if(!codes.length){ tpCodeList.innerHTML = '<div class="ad-empty">No trading plan codes generated yet.</div>'; return; }
  tpCodeList.innerHTML = codes.map(tpCodeCardHtml).join('');
  tpCodeList.querySelectorAll('.bonus-copy-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      navigator.clipboard.writeText(btn.getAttribute('data-code')).then(() => showToast('Code copied.')).catch(() => {});
    });
  });
}

function loadTpCodes(){
  getJSON('/api/admin/trading-plan-codes').then((data) => {
    const codes = data.codes || [];
    tpCodeCount.style.display = codes.length ? '' : 'none';
    tpCodeCount.textContent = String(codes.length);
    renderTpCodeList(codes);
  }).catch(() => { tpCodeList.innerHTML = '<div class="ad-empty">Could not load trading plan codes.</div>'; });
}

const MOVIE_API_PLAN_LABELS = { free: 'Free', starter: 'Starter', standard: 'Standard', pro: 'Pro', max: 'Max' };
const movieApiCodeList = document.getElementById('movieApiCodeList');
const movieApiCodeCount = document.getElementById('movieApiCodeCount');

function movieApiCodeCardHtml(c){
  const used = c.redemptionsCount || 0;
  const max = c.maxRedemptions || 0;
  const active = used < max;
  const created = c.createdAt ? new Date(c.createdAt).toLocaleDateString() : '';
  const planLabel = MOVIE_API_PLAN_LABELS[c.plan] || c.plan;
  const bonus = Number(c.bonusRequests) || 0;
  return '<div class="bonus-code-card">' +
    '<div class="bonus-code-head">' +
      '<div class="bonus-code-text">' + esc(c.code) + '</div>' +
      '<button type="button" class="bonus-copy-btn" data-code="' + esc(c.code) + '" aria-label="Copy code">' + COPY_ICON + '</button>' +
      '<span class="status-pill ' + (active ? 'ok' : 'bad') + '">' + (active ? 'Active' : 'Expired') + '</span>' +
    '</div>' +
    '<div class="bonus-code-meta">' + esc(planLabel) + ' plan · ' + (c.durationDays || 0) + ' days' + (bonus ? ' · +' + bonus.toLocaleString() + ' monthly requests' : '') + ' · ' + used + '/' + max + ' used' + (created ? ' · ' + created : '') + '</div>' +
  '</div>';
}

function loadMovieApiCodes(){
  getJSON('/api/admin/movie-api/plan-codes').then((data) => {
    const codes = data.codes || [];
    movieApiCodeCount.style.display = codes.length ? '' : 'none';
    movieApiCodeCount.textContent = String(codes.length);
    movieApiCodeList.innerHTML = codes.length ? codes.map(movieApiCodeCardHtml).join('') : '<div class="ad-empty">No Movie API codes generated yet.</div>';
    movieApiCodeList.querySelectorAll('.bonus-copy-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        navigator.clipboard.writeText(btn.getAttribute('data-code')).then(() => showToast('Code copied.')).catch(() => {});
      });
    });
  }).catch(() => { movieApiCodeList.innerHTML = '<div class="ad-empty">Could not load Movie API codes.</div>'; });
}

document.getElementById('tpCodeGenerateBtn').addEventListener('click', () => {
  const btn = document.getElementById('tpCodeGenerateBtn');
  const plan = document.getElementById('tpCodePlanSelect').value;
  const expiryDateStr = document.getElementById('tpCodeExpiryDate').value;
  const maxRedemptions = Number(document.getElementById('tpCodeMaxRedemptions').value);
  tpCodeMsg.className = 'bonus-msg';
  tpCodeMsg.textContent = '';
  if (!expiryDateStr) {
    tpCodeMsg.className = 'bonus-msg err';
    tpCodeMsg.textContent = 'Pick how long the plan should stay active.';
    return;
  }
  const durationDays = Math.ceil((new Date(expiryDateStr + 'T23:59:59').getTime() - Date.now()) / (24 * 60 * 60 * 1000));
  if (!Number.isFinite(durationDays) || durationDays < 1) {
    tpCodeMsg.className = 'bonus-msg err';
    tpCodeMsg.textContent = 'Pick a date in the future.';
    return;
  }
  if (!maxRedemptions || maxRedemptions < 1) {
    tpCodeMsg.className = 'bonus-msg err';
    tpCodeMsg.textContent = 'Enter how many users can use this code.';
    return;
  }
  btn.disabled = true;
  btn.innerHTML = '<span class="ad-spinner"></span> Generating…';
  postJSON('/api/admin/trading-plan-codes', { plan, durationDays, maxRedemptions }).then((data) => {
    tpCodeMsg.className = 'bonus-msg ok';
    tpCodeMsg.textContent = 'Generated code: ' + data.code.code;
    loadTpCodes();
  }).catch((err) => {
    tpCodeMsg.className = 'bonus-msg err';
    tpCodeMsg.textContent = err.message || 'Could not generate trading plan code.';
  }).finally(() => { btn.disabled = false; btn.textContent = 'Generate'; });
});

const withdrawalsList = document.getElementById('withdrawalsList');
const withdrawalsCount = document.getElementById('withdrawalsCount');

function fmtNgnAdmin(n){ return '₦' + Number(n || 0).toLocaleString('en-NG'); }

function withdrawalItemHtml(w){
  const payout = w.payoutAmountNgn != null ? w.payoutAmountNgn : Math.round(w.amountNgn * 0.85);
  return '<div class="withdrawal-item" data-wd-id="' + esc(w.id) + '">' +
    '<div class="withdrawal-item-head">' +
      '<div class="withdrawal-item-amount">' + fmtNgnAdmin(w.amountNgn) + '</div>' +
      '<span class="status-pill bad">Pending</span>' +
    '</div>' +
    '<div class="withdrawal-item-meta">' +
      '@' + esc(w.username || 'user') + (w.email ? ' &middot; ' + esc(w.email) : '') + '<br>' +
      esc((w.bankDetails && w.bankDetails.bankName) || '') + ' &middot; ' +
      esc((w.bankDetails && w.bankDetails.accountNumber) || '') + ' &middot; ' +
      esc((w.bankDetails && w.bankDetails.accountName) || '') + '<br>' +
      'Pay out <strong>' + fmtNgnAdmin(payout) + '</strong> (after 15% fee, requested ' + fmtNgnAdmin(w.amountNgn) + ')' +
    '</div>' +
    '<button type="button" class="withdrawal-confirm-btn" data-confirm-wd="' + esc(w.id) + '">Confirm Paid</button>' +
  '</div>';
}

function renderWithdrawalsList(list){
  if(!list.length){ withdrawalsList.innerHTML = '<div class="ad-empty">No pending withdrawal requests.</div>'; return; }
  withdrawalsList.innerHTML = list.map(withdrawalItemHtml).join('');
  withdrawalsList.querySelectorAll('[data-confirm-wd]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-confirm-wd');
      btn.disabled = true;
      btn.innerHTML = '<span class="ad-spinner"></span> Confirming…';
      try {
        await postJSON('/api/admin/withdrawals/' + encodeURIComponent(id) + '/confirm', {});
        showToast('Marked as paid.');
        loadWithdrawals();
      } catch (err) {
        showToast(err.message || 'Could not confirm this withdrawal.');
        btn.disabled = false;
        btn.textContent = 'Confirm Paid';
      }
    });
  });
}

function loadWithdrawals(){
  getJSON('/api/admin/withdrawals').then((data) => {
    const list = data.withdrawals || [];
    withdrawalsCount.style.display = list.length ? '' : 'none';
    withdrawalsCount.textContent = String(list.length);
    renderWithdrawalsList(list);
  }).catch(() => { withdrawalsList.innerHTML = '<div class="ad-empty">Could not load withdrawal requests.</div>'; });
}

document.getElementById('cryptoDepositsHeader').addEventListener('click', () => document.getElementById('cryptoDepositsCard').classList.toggle('open'));
const cryptoDepositsList = document.getElementById('cryptoDepositsList');
const cryptoDepositsCount = document.getElementById('cryptoDepositsCount');
function cryptoDepositAdminHtml(d){
  const snapshot = d.verificationSnapshot || {};
  return '<div class="withdrawal-item" data-crypto-admin-id="' + esc(d.id) + '">' +
    '<div class="withdrawal-item-head"><div class="withdrawal-item-amount">' + Number(d.coins || 0).toLocaleString() + ' coins</div><span class="status-pill">' + esc(String(d.status || 'pending').toUpperCase()) + '</span></div>' +
    '<div class="withdrawal-item-meta">' + esc(d.asset || '') + ' · ' + esc(d.network || '') + ' · ' + Number(d.cryptoAmount || 0).toLocaleString(undefined, { maximumFractionDigits: 10 }) + ' · created ' + esc(new Date(d.createdAt || Date.now()).toLocaleString()) + '<br>Hash: <b style="word-break:break-all">' + esc(d.txHash || 'not submitted') + '</b><br>Returned: ' + esc(snapshot.address || snapshot.toAddress || 'not verified') + '</div>' +
    '<div class="withdrawal-actions"><button type="button" class="withdrawal-confirm-btn" data-crypto-accept="' + esc(d.id) + '" style="background:#3DDC84;color:#04141a">Accept</button><button type="button" class="withdrawal-confirm-btn" data-crypto-decline="' + esc(d.id) + '" style="background:var(--red);color:#fff">Decline</button></div></div>';
}

document.getElementById('businessHeader').addEventListener('click', () => document.getElementById('businessCard').classList.toggle('open'));
const bizOverlay = document.getElementById('bizOverlay');
const bizCard = document.getElementById('bizCard');
bizOverlay.addEventListener('click', (e) => { if (e.target === bizOverlay) bizOverlay.classList.remove('show'); });
function bizWhen(ms){ return ms ? new Date(ms).toLocaleString() : '-'; }
function bizItemHtml(a, review){
  const uid = esc(a.uid);
  const tag = esc(review ? a.status : a.status);
  const sub = review
    ? 'Re-verification: ' + esc((a.changed || []).join(', ') || 'details') + ' changed \u00b7 ' + esc(bizWhen(a.changedAt))
    : esc(a.fullName || '') + ' \u00b7 ' + esc(a.website || '') + ' \u00b7 ' + esc(a.paymentMethod || '') + ' \u00b7 ' + esc(bizWhen(a.submittedAt));
  return '<div class="biz-item" data-biz="' + uid + '"><img class="biz-av" alt="" loading="lazy" src="/api/admin/business/avatar/' + uid + '/current">' +
    '<div class="biz-item-body"><div class="biz-item-name">@' + esc(a.username || '') + '</div><div class="biz-item-meta">' + sub + '</div></div>' +
    '<span class="biz-tag ' + tag + '">' + (review ? 'RE-VERIFY \u00b7 ' : '') + tag.toUpperCase() + '</span></div>';
}
let bizLoaded = false;
function loadBusinessPremiumUsers(){ return getJSON('/api/admin/business-premium-users').then(function(data){ var rows=data.users||[]; document.getElementById('businessPremiumUsersCount').textContent=rows.length; document.getElementById('businessPremiumUsersList').innerHTML=rows.length?rows.map(function(u){ var initials=(u.fullName||u.username||'U').slice(0,2).toUpperCase(); var avatar=u.photoURL?'<img class="biz-av" src="'+esc(u.photoURL)+'" alt="">':'<div class="biz-av" style="display:grid;place-items:center">'+esc(initials)+'</div>'; return '<div class="biz-item" data-airtime-user="'+esc(u.uid)+'">'+avatar+'<div class="biz-item-body"><div class="biz-item-name">@'+esc(u.username)+'</div><div class="biz-item-meta">'+esc(u.fullName)+' · '+esc(u.network)+' · '+(u.checkins||[]).length+'/7 paid</div></div></div>'; }).join(''):'<div class="ad-empty">No active Business Premium Users.</div>'; document.querySelectorAll('[data-airtime-user]').forEach(function(el){el.addEventListener('click',function(){openAirtimeUser(el.dataset.airtimeUser);});}); }).catch(function(){document.getElementById('businessPremiumUsersList').innerHTML='<div class="ad-empty">Could not load Business Premium Users.</div>';}); }
async function openAirtimeUser(uid){ try { var d=await getJSON('/api/admin/business-premium-users/'+encodeURIComponent(uid)); var days=''; for(var i=1;i<=7;i++){var done=(d.checkins||[]).includes(i); days+='<button class="cn-amt" '+(done?'disabled':'')+' data-airtime-day="'+i+'">Day '+i+(done?' ✓':'')+'</button>';} bizOverlay.classList.add('show'); bizOverlay.querySelector('.cn-card').innerHTML='<div class="cn-title">Business Premium User</div><div class="cn-sub">@'+esc(d.username)+' · '+esc(d.fullName)+'</div><div class="biz-kv"><span>Phone</span><b>'+esc(d.phone)+'</b></div><div class="biz-kv"><span>Network</span><b>'+esc(d.network)+'</b></div><div class="cn-h">Seven-day check-in tracker</div><div class="cn-amts">'+days+'</div><button class="cn-close" type="button">Close</button>'; bizOverlay.querySelectorAll('[data-airtime-day]').forEach(function(btn){btn.addEventListener('click',async function(){await postJSON('/api/admin/business-premium-users/'+encodeURIComponent(uid)+'/checkin',{day:Number(btn.dataset.airtimeDay)}); openAirtimeUser(uid); loadBusinessPremiumUsers();});}); bizOverlay.querySelector('.cn-close').addEventListener('click',function(){bizOverlay.classList.remove('show');}); } catch(e){showToast(e.message||'Could not load user.');} }
function loadBusiness(){
  return getJSON('/api/admin/business').then((data) => {
    bizLoaded = true;
    const apps = data.applications || [], reviews = (data.reviews || []).filter((r) => r.status !== 'restored');
    const open = apps.filter((a) => a.status === 'pending').length + reviews.filter((r) => r.status === 'pending').length;
    const cnt = document.getElementById('businessCount');
    cnt.style.display = open ? '' : 'none'; cnt.textContent = String(open);
    document.getElementById('businessReviews').innerHTML = reviews.length ? '<div class="biz-sec">Re-verification requests</div>' + reviews.map((r) => bizItemHtml(r, true)).join('') : '';
    document.getElementById('businessList').innerHTML = apps.length ? '<div class="biz-sec">Applications</div>' + apps.map((a) => bizItemHtml(a, false)).join('') : '<div class="ad-empty">No paid applications yet.</div>';
    document.querySelectorAll('#businessCard [data-biz]').forEach((el) => el.addEventListener('click', () => openBusinessDetail(el.getAttribute('data-biz'))));
  }).catch(() => { document.getElementById('businessList').innerHTML = '<div class="ad-empty">Could not load Business Verification.</div>'; });
}
function bizKv(k, v, changed){ return '<div class="biz-kv' + (changed ? ' changed' : '') + '"><span>' + esc(k) + '</span><b>' + v + '</b></div>'; }
function bizLink(url){ try { const u = new URL(url); if (u.protocol !== 'https:' && u.protocol !== 'http:') throw 0; return '<a href="' + esc(u.toString()) + '" target="_blank" rel="noopener noreferrer" style="color:var(--accent)">' + esc(u.toString()) + '</a>'; } catch (e) { return esc(url || '-'); } }
async function openBusinessDetail(uid){
  bizCard.innerHTML = '<div class="ad-empty">Loading...</div>'; bizOverlay.classList.add('show');
  let d;
  try { d = await getJSON('/api/admin/business/' + encodeURIComponent(uid)); }
  catch (err) { bizCard.innerHTML = '<div class="ad-empty">' + esc(err.message || 'Could not load.') + '</div><div class="biz-acts"><button id="bizX" style="background:rgba(255,255,255,.1);color:var(--text)">Close</button></div>'; document.getElementById('bizX').onclick = () => bizOverlay.classList.remove('show'); return; }
  const a = d.application, r = d.review, cur = d.current || {};
  let h = '<div class="cn-title">' + (r && !a ? 'Re-verification' : 'Business Verification') + '</div>';
  if (a) {
    const loc = a.location || {};
    h += '<div style="display:flex;align-items:center;gap:12px;margin-top:12px"><img class="biz-av" style="width:54px;height:54px" src="/api/admin/business/avatar/' + esc(uid) + '/current" alt=""><div><b>@' + esc(a.username) + '</b><div style="font-size:.78rem;color:var(--muted)">' + esc(a.fullName) + '</div></div><span class="biz-tag ' + esc(a.status) + '" style="margin-left:auto">' + esc(String(a.status).toUpperCase()) + '</span></div>';
    h += '<div class="biz-sec">Applicant</div>' + bizKv('Full name', esc(a.fullName)) + bizKv('Submitted', esc(bizWhen(a.submittedAt)));
    h += '<div class="biz-sec">Location</div>' + bizKv('Coordinates', esc(loc.lat) + ', ' + esc(loc.lng)) + bizKv('Accuracy', esc(loc.accuracy == null ? '-' : loc.accuracy + ' m')) + '<div class="biz-kv"><span>Map</span><b><a style="color:var(--accent)" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps?q=' + encodeURIComponent(loc.lat + ',' + loc.lng) + '">Open in Maps</a></b></div>';
    h += '<div class="biz-sec">Face verification</div>' + bizKv('Result', a.face && a.face.verified ? 'Matched enrolled Face ID' : 'Not verified') + bizKv('Checked', esc(bizWhen(a.face && a.face.at)));
    if (d.facePreview) h += '<img class="biz-face" alt="Submitted face" src="' + esc(d.facePreview) + '">';
    h += '<div class="biz-sec">Website and social</div>' + bizKv('Website', bizLink(a.website)) + bizKv('Website check', 'HTTP ' + esc(a.websiteCheck && a.websiteCheck.status)) + bizKv(a.social ? String(a.social.platform).replace(/^./, (c) => c.toUpperCase()) : 'Social', a.social ? bizLink(a.social.url) : '-');
    h += '<div class="biz-sec">Payment</div>' + bizKv('Method', esc(a.payment && a.payment.method)) + bizKv('Status', esc(a.payment && a.payment.status)) + bizKv('Reference', esc(a.payment && a.payment.reference)) + (a.payment && a.payment.txHash ? bizKv('Tx hash', esc(a.payment.txHash)) : '') + bizKv('Amount', a.payment && a.payment.amountNgn ? '\u20A6' + Number(a.payment.amountNgn).toLocaleString() : '$' + esc(a.payment && a.payment.amountUsd));
    h += '<div class="biz-sec">Application status</div>' + bizKv('Status', esc(a.status)) + (a.decidedAt ? bizKv('Decided', esc(bizWhen(a.decidedAt))) : '') + (a.refund && a.refund.status !== 'none' ? bizKv('Refund', esc(a.refund.status) + (a.refund.note ? ' (' + esc(a.refund.note) + ')' : '')) : '');
  }
  if (r) {
    const ch = r.changed || [];
    h += '<div class="biz-sec">Re-verification (' + esc(r.status) + ')</div>';
    h += bizKv('Changed at', esc(bizWhen(r.changedAt))) + bizKv('Verified website', bizLink(r.website || cur.website));
    h += '<div class="biz-cmp"><div><b>Previously approved</b><br>@' + esc(r.approved && r.approved.username) + '<br>' + esc(r.approved && r.approved.fullName) + '<img alt="" src="/api/admin/business/avatar/' + esc(uid) + '/approved"></div><div><b>Updated</b><br>@' + esc(r.updated && r.updated.username) + '<br>' + esc(r.updated && r.updated.fullName) + '<img alt="" src="/api/admin/business/avatar/' + esc(uid) + '/updated"></div></div>';
    h += bizKv('Username', ch.includes('username') ? 'CHANGED' : 'same', ch.includes('username')) + bizKv('Full name', ch.includes('fullName') ? 'CHANGED' : 'same', ch.includes('fullName')) + bizKv('Profile picture', ch.includes('photo') ? 'CHANGED' : 'same', ch.includes('photo'));
    h += '<div class="biz-sec">Current profile</div>' + bizKv('Username', '@' + esc(cur.username)) + bizKv('Full name', esc(cur.fullName)) + bizKv('Subscription', cur.subscriptionActive ? 'Active until ' + esc(bizWhen(cur.expiresAt)) : 'Not active');
  }
  h += '<div class="biz-acts">';
  if (a && a.status === 'pending') h += '<button id="bizApprove" style="background:#3DDC84;color:#04141a">Approve Application</button><button id="bizReject" style="background:#FF3B5C;color:#fff">Reject Application</button>';
  if (r && r.status !== 'restored') h += '<button id="bizRestore" style="background:#3DDC84;color:#04141a">Re-approve and restore</button><button id="bizKeep" style="background:rgba(255,255,255,.12);color:var(--text)">Keep suspended</button>';
  if (a && a.status === 'rejected' && a.refund && a.refund.status !== 'processed') h += '<button id="bizRefundDone" style="background:#3DDC84;color:#04141a">Mark refund processed</button>';
  h += '<button id="bizClose" style="background:rgba(255,255,255,.1);color:var(--text)">Close</button></div><div class="ad-empty" id="bizMsg" style="margin-top:8px"></div>';
  bizCard.innerHTML = h;
  const act = async (path, body, ok) => {
    const msgEl = document.getElementById('bizMsg'); msgEl.textContent = 'Working...';
    try { await postJSON('/api/admin/business/' + encodeURIComponent(uid) + '/' + path, body || {}); msgEl.textContent = ok; await loadBusiness(); setTimeout(() => bizOverlay.classList.remove('show'), 700); }
    catch (err) { msgEl.textContent = err.message || 'Action failed.'; }
  };
  const on = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };
  on('bizApprove', () => act('approve', {}, 'Approved. Benefits activated.'));
  on('bizReject', () => { const reason = window.prompt('Optional note for the record (not sent to the user):', '') || ''; act('reject', { reason }, 'Rejected. Refund workflow started.'); });
  on('bizRestore', () => act('restore', {}, 'Badge restored.'));
  on('bizKeep', () => act('keep-suspended', {}, 'Badge kept suspended.'));
  on('bizRefundDone', () => act('refund', { status: 'processed' }, 'Refund marked processed.'));
  on('bizClose', () => bizOverlay.classList.remove('show'));
}
function bizDeepLink(){
  const m = /business=([A-Za-z0-9_-]+)/.exec(window.location.hash || '');
  if (!m) return;
  document.getElementById('businessCard').classList.add('open');
  loadBusiness().then(() => openBusinessDetail(m[1]));
}

function loadCryptoDeposits(){
  getJSON('/api/admin/crypto-deposits').then((data) => {
    const list = data.deposits || [];
    cryptoDepositsCount.style.display = list.length ? '' : 'none'; cryptoDepositsCount.textContent = String(list.length);
    cryptoDepositsList.innerHTML = list.length ? list.map(cryptoDepositAdminHtml).join('') : '<div class="ad-empty">No pending or held crypto deposits.</div>';
    cryptoDepositsList.querySelectorAll('[data-crypto-accept]').forEach((btn) => btn.addEventListener('click', async () => {
      btn.disabled = true;
      try { await postJSON('/api/admin/crypto-deposits/' + encodeURIComponent(btn.getAttribute('data-crypto-accept')) + '/decision', { decision: 'accepted' }); showToast('Deposit accepted and coins credited.'); loadCryptoDeposits(); }
      catch (err) { btn.disabled = false; showToast(err.message || 'Could not accept this deposit.'); }
    }));
    cryptoDepositsList.querySelectorAll('[data-crypto-decline]').forEach((btn) => btn.addEventListener('click', async () => {
      btn.disabled = true;
      try { await postJSON('/api/admin/crypto-deposits/' + encodeURIComponent(btn.getAttribute('data-crypto-decline')) + '/decision', { decision: 'declined' }); showToast('Deposit declined.'); loadCryptoDeposits(); }
      catch (err) { btn.disabled = false; showToast(err.message || 'Could not decline this deposit.'); }
    }));
  }).catch(() => { cryptoDepositsList.innerHTML = '<div class="ad-empty">Could not load crypto deposits.</div>'; });
}

document.getElementById('faceIdsHeader').addEventListener('click', () => {
  document.getElementById('faceIdsCard').classList.toggle('open');
});

const faceIdList = document.getElementById('faceIdList');
const faceIdsCount = document.getElementById('faceIdsCount');

function faceIdItemHtml(u){
  return '<div class="withdrawal-item" data-face="' + esc(u.uid) + '" style="cursor:pointer;margin-bottom:8px">' +
    '<div class="withdrawal-item-head">' +
      '<div class="withdrawal-item-amount" style="font-size:.95rem">' + esc(u.name) + '</div>' +
      '<span class="status-pill">' + (u.hasPhoto ? 'Photo saved' : 'No photo') + '</span>' +
    '</div>' +
    '<div class="withdrawal-item-meta">@' + esc(u.username || 'user') + ' &middot; enrolled ' + esc(new Date(u.enrolledAt).toLocaleDateString()) + '</div>' +
  '</div>';
}

let faceIdUsers = [];

function renderFaceIds(){
  if (!faceIdUsers.length) { faceIdList.innerHTML = '<div class="ad-empty">No one has set up Face ID yet.</div>'; return; }
  faceIdList.innerHTML = faceIdUsers.map(faceIdItemHtml).join('');
  faceIdList.querySelectorAll('[data-face]').forEach((row) => {
    row.addEventListener('click', () => openFaceOverlay(faceIdUsers.find((u) => u.uid === row.getAttribute('data-face'))));
  });
}

function loadFaceIds(){
  getJSON('/api/admin/face-ids').then((data) => {
    faceIdUsers = data.users || [];
    faceIdsCount.style.display = faceIdUsers.length ? '' : 'none';
    faceIdsCount.textContent = String(faceIdUsers.length);
    renderFaceIds();
  }).catch(() => { faceIdList.innerHTML = '<div class="ad-empty">Could not load Face IDs.</div>'; });
}

function openFaceOverlay(u){
  if (!u) return;
  const body = document.getElementById('faceModalBody');
  document.getElementById('faceModalName').textContent = u.name;
  body.textContent = 'Loading...';
  document.getElementById('faceOverlay').classList.add('show');
  getJSON('/api/admin/face-ids/' + encodeURIComponent(u.uid) + '/photo').then((d) => {
    body.textContent = '';
    if (d.snapshot) {
      const img = document.createElement('img');
      img.src = d.snapshot;
      img.alt = 'Face scan of ' + u.name;
      img.style.cssText = 'width:100%;max-width:280px;border-radius:16px;border:1px solid var(--border-strong);box-shadow:0 8px 28px rgba(0,0,0,.45)';
      body.appendChild(img);
    } else {
      const none = document.createElement('div');
      none.className = 'ad-empty';
      none.textContent = 'No photo was saved for this scan. Photos are only saved for Face Scans set up after this update. The user can remove and set up Face Scan again to add one.';
      body.appendChild(none);
    }
    const meta = document.createElement('div');
    meta.style.cssText = 'margin-top:12px;font-size:.85rem;color:var(--muted)';
    meta.textContent = '@' + (u.username || 'user') + ' \u00b7 enrolled ' + new Date(u.enrolledAt).toLocaleString();
    body.appendChild(meta);
  }).catch((err) => { body.textContent = err.message || 'Could not load the photo.'; });
}

document.getElementById('faceCloseBtn').addEventListener('click', () => document.getElementById('faceOverlay').classList.remove('show'));
document.getElementById('faceOverlay').addEventListener('click', (e) => {
  if (e.target.id === 'faceOverlay') document.getElementById('faceOverlay').classList.remove('show');
});


const gvCardEl = document.getElementById('giveawayCard');
const gvBodyEl = document.getElementById('giveawayBody');
const gvHistEl = document.getElementById('giveawayHistory');
const gvCountEl = document.getElementById('giveawayCount');
let gvState = null;
let gvOffset = 0;
let gvRenderKey = '';
let gvLastWinnerId = null;
let gvFirstLoad = true;
let gvDrawPokedFor = '';
const GV_INPUT = 'width:100%;margin-bottom:8px;padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:var(--bg2,transparent);color:inherit';
const GV_PENCIL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>';

let gvLastLoad = 0;
document.getElementById('giveawayHeader').addEventListener('click', () => {
  gvCardEl.classList.toggle('open');
  if (gvCardEl.classList.contains('open')) gvLoad();
});

function gvUnitMs(unit){ return unit === 'days' ? 86400000 : (unit === 'hours' ? 3600000 : 60000); }

function gvFmt(ms){
  const t = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(t / 86400), h = Math.floor((t % 86400) / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60;
  return (d ? d + 'd ' : '') + mtPad(h) + ':' + mtPad(m) + ':' + mtPad(sec);
}

function gvNow(){ return Date.now() + gvOffset; }

function gvFormHtml(){
  return '<input type="text" id="gvTitleIn" placeholder="Giveaway title (optional)" maxlength="80" style="' + GV_INPUT + '">' +
    '<input type="text" id="gvPrizeIn" placeholder="Prize, e.g. N500 MTN airtime" maxlength="80" style="' + GV_INPUT + '">' +
    '<input type="text" id="gvPinIn" placeholder="Recharge card PIN" maxlength="60" autocomplete="off" style="' + GV_INPUT + '">' +
    '<div style="font-size:.74rem;color:var(--muted);margin:4px 0 6px">Giveaway page closes at</div>' +
    '<button type="button" class="ad-modal-btn ghost" id="gvCloseAtBtn" style="width:100%;margin-bottom:10px"></button>' +
    '<div style="font-size:.74rem;color:var(--muted);margin:4px 0 6px">Winner is picked at</div>' +
    '<button type="button" class="ad-modal-btn ghost" id="gvDrawAtBtn" style="width:100%;margin-bottom:10px"></button>' +
    '<div class="ad-modal-msg" id="gvMsg"></div>' +
    '<button type="button" class="ad-modal-btn primary" id="gvStartBtn" style="width:100%">Start giveaway</button>';
}

function gvActiveHtml(c){
  const pill = c.status === 'drawing' ? 'Drawing...' : (c.phase === 'open' ? 'Open' : 'Waiting for draw');
  const editButton = c.status === 'open' && c.phase === 'open'
    ? '<button type="button" class="cs-icon" id="gvEditBtn" aria-label="Edit giveaway" title="Edit giveaway">' + GV_PENCIL + '</button>'
    : '';
  return '<div class="withdrawal-item" style="margin-bottom:10px">' +
    '<div class="withdrawal-item-head"><div class="withdrawal-item-amount" style="font-size:.95rem">' + esc(c.title) + '</div><span style="display:flex;align-items:center;gap:7px">' + editButton + '<span class="status-pill">' + pill + '</span></span></div>' +
    '<div class="withdrawal-item-meta">Prize: ' + esc(c.prize) + '</div>' +
    '<div class="withdrawal-item-meta">PIN: <b>' + esc(c.pin) + '</b></div>' +
    '<div class="withdrawal-item-meta">Entries: <b id="gvEntries">' + c.entriesCount + '</b></div>' +
    '<div class="withdrawal-item-meta">Entries close in: <b id="gvLeftOpen"></b></div>' +
    '<div class="withdrawal-item-meta">Winner picked in: <b id="gvLeftDraw"></b></div>' +
  '</div>' +
  '<div class="ad-modal-msg" id="gvMsg"></div>' +
  '<div id="gvEditForm" style="display:none;border:1px solid var(--border);border-radius:11px;padding:10px;margin-bottom:10px">' +
    '<div style="font-size:.74rem;color:var(--muted);margin-bottom:7px">Edit entry closing time, winner time and airtime PIN</div>' +
    '<input type="text" id="gvEditPinIn" maxlength="60" autocomplete="off" style="' + GV_INPUT + '" placeholder="Recharge card PIN" value="' + esc(c.pin) + '">' +
    '<button type="button" class="ad-modal-btn ghost" id="gvEditCloseAtBtn" style="width:100%;margin-bottom:8px"></button>' +
    '<button type="button" class="ad-modal-btn ghost" id="gvEditDrawAtBtn" style="width:100%;margin-bottom:8px"></button>' +
    '<div style="display:flex;gap:8px"><button type="button" class="ad-modal-btn primary" id="gvEditSaveBtn" style="flex:1">Save changes</button><button type="button" class="ad-modal-btn ghost" id="gvEditCancelBtn" style="flex:1">Cancel</button></div>' +
  '</div>' +
  '<div style="display:flex;flex-wrap:wrap;gap:8px">' +
    (c.phase === 'open' ? '<button type="button" class="ad-modal-btn ghost" id="gvCloseBtn" style="flex:1">End entries now</button>' : '') +
    '<button type="button" class="ad-modal-btn primary" id="gvDrawBtn" style="flex:1">Pick winner now</button>' +
    '<button type="button" class="ad-modal-btn ghost" id="gvCancelBtn" style="flex:1">Cancel</button>' +
  '</div>';
}

function gvSetMsg(text){
  const el = document.getElementById('gvMsg');
  if (!el) return;
  el.textContent = text || '';
  el.className = 'ad-modal-msg' + (text ? ' err' : '');
}

async function gvRun(btn, fn, rolling){
  const original = btn.textContent;
  btn.disabled = true;
  btn.innerHTML = rolling ? '<span class="btn-spinner"></span>Please wait...' : 'Please wait...';
  try {
    gvApply(await fn());
  } catch (err) {
    gvSetMsg(err.message || 'Something went wrong.');
    btn.disabled = false;
    btn.textContent = original;
  }
}

let gvCloseAt = null;
let gvDrawAt = null;
let gvEditCloseAt = null;
let gvEditDrawAt = null;

function gvTimeLabel(ts, empty){
  return ts ? new Date(ts).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : empty;
}

function gvRefreshTimeButtons(){
  const a = document.getElementById('gvCloseAtBtn');
  const b = document.getElementById('gvDrawAtBtn');
  if (a) a.textContent = gvTimeLabel(gvCloseAt, 'Tap to set the closing time');
  if (b) b.textContent = gvTimeLabel(gvDrawAt, 'Same time as closing (tap to change)');
}

function gvRefreshEditTimeButtons(){
  const a = document.getElementById('gvEditCloseAtBtn');
  const b = document.getElementById('gvEditDrawAtBtn');
  if (a) a.textContent = gvTimeLabel(gvEditCloseAt, 'Tap to set the closing time');
  if (b) b.textContent = gvTimeLabel(gvEditDrawAt, 'Same time as closing (tap to change)');
}

function gvOpenClock(mode){
  if ((mode === 'giveawayDraw' && !gvCloseAt) || (mode === 'giveawayEditDraw' && !gvEditCloseAt)) { gvSetMsg('Set the closing time first.'); return; }
  gvSetMsg('');
  mtMode = mode;
  const isEdit = mode === 'giveawayEditClose' || mode === 'giveawayEditDraw';
  const isClose = mode === 'giveawayClose' || mode === 'giveawayEditClose';
  document.getElementById('mtModalTitle').textContent = isClose ? 'Giveaway closing time' : 'Pick the winner at';
  document.getElementById('mtModalSub').textContent = isClose
    ? 'Drag the hands to set the time the giveaway page should close, then pick the date.'
    : 'Drag the hands to set when the winner is picked, then pick the date.';
  document.getElementById('mtPageFieldWrap').style.display = 'none';
  const base = new Date(isEdit
    ? (isClose ? (gvEditCloseAt || Date.now() + 3600000) : (gvEditDrawAt || gvEditCloseAt))
    : (mode === 'giveawayDraw' ? (gvDrawAt || gvCloseAt) : (gvCloseAt || Date.now() + 3600000)));
  const now = new Date();
  mtHour = base.getHours();
  mtMinute = base.getMinutes();
  mtSetActiveHand('hour');
  mtDateInput.value = base.getFullYear() + '-' + mtPad(base.getMonth() + 1) + '-' + mtPad(base.getDate());
  mtDateInput.min = now.getFullYear() + '-' + mtPad(now.getMonth() + 1) + '-' + mtPad(now.getDate());
  maintenanceMsg.className = 'ad-modal-msg';
  maintenanceMsg.textContent = '';
  mtRenderHands();
  maintenanceOverlay.classList.add('show');
}

function gvRenderControls(){
  const c = gvState && gvState.current;
  const active = !!(c && (c.status === 'open' || c.status === 'drawing'));
  const key = active ? (c.roundId + ':' + c.status + ':' + c.phase) : 'form';
  if (key === gvRenderKey) return;
  gvRenderKey = key;
  if (!active) {
    gvBodyEl.innerHTML = gvFormHtml();
    gvRefreshTimeButtons();
    document.getElementById('gvCloseAtBtn').addEventListener('click', () => gvOpenClock('giveawayClose'));
    document.getElementById('gvDrawAtBtn').addEventListener('click', () => gvOpenClock('giveawayDraw'));
    document.getElementById('gvStartBtn').addEventListener('click', function(){
      const now = Date.now();
      if (!gvCloseAt || gvCloseAt - now < 60000) { gvSetMsg('Set a closing time at least a minute from now.'); return; }
      const drawAt = gvDrawAt && gvDrawAt > gvCloseAt ? gvDrawAt : gvCloseAt;
      gvRun(this, () => postJSON('/api/admin/giveaway/start', {
        title: document.getElementById('gvTitleIn').value,
        prize: document.getElementById('gvPrizeIn').value,
        pin: document.getElementById('gvPinIn').value,
        openMinutes: Math.max(1, Math.round((gvCloseAt - now) / 60000)),
        drawDelayMinutes: Math.round((drawAt - gvCloseAt) / 60000),
      }).then((state) => { gvCloseAt = null; gvDrawAt = null; return state; }));
    });
    return;
  }
  gvBodyEl.innerHTML = gvActiveHtml(c);
  gvEditCloseAt = c.endsAt;
  gvEditDrawAt = c.drawAt || c.endsAt;
  gvRefreshEditTimeButtons();
  const editBtn = document.getElementById('gvEditBtn');
  if (editBtn) editBtn.addEventListener('click', function(){
    document.getElementById('gvEditForm').style.display = '';
    gvEditCloseAt = c.endsAt;
    gvEditDrawAt = c.drawAt || c.endsAt;
    gvRefreshEditTimeButtons();
  });
  const editCloseBtn = document.getElementById('gvEditCloseAtBtn');
  const editDrawBtn = document.getElementById('gvEditDrawAtBtn');
  const editCancelBtn = document.getElementById('gvEditCancelBtn');
  const editSaveBtn = document.getElementById('gvEditSaveBtn');
  if (editCloseBtn) editCloseBtn.addEventListener('click', () => gvOpenClock('giveawayEditClose'));
  if (editDrawBtn) editDrawBtn.addEventListener('click', () => gvOpenClock('giveawayEditDraw'));
  if (editCancelBtn) editCancelBtn.addEventListener('click', () => { document.getElementById('gvEditForm').style.display = 'none'; });
  if (editSaveBtn) editSaveBtn.addEventListener('click', function(){
    const now = Date.now();
    if (!gvEditCloseAt || gvEditCloseAt - now < 60000) { gvSetMsg('Set a closing time at least a minute from now.'); return; }
    if (!gvEditDrawAt || gvEditDrawAt < gvEditCloseAt) { gvSetMsg('Pick a winner time at or after the closing time.'); return; }
    gvRun(this, () => postJSON('/api/admin/giveaway/edit', {
      pin: document.getElementById('gvEditPinIn').value,
      endsAt: gvEditCloseAt,
      drawAt: gvEditDrawAt,
    }).then((state) => { gvRenderKey = ''; return state; }), true);
  });
  const closeBtn = document.getElementById('gvCloseBtn');
  if (closeBtn) closeBtn.addEventListener('click', function(){ gvRun(this, () => postJSON('/api/admin/giveaway/close', {})); });
  document.getElementById('gvDrawBtn').addEventListener('click', function(){
    if (!confirm('Pick the winner now?')) return;
    gvRun(this, () => postJSON('/api/admin/giveaway/draw', {}));
  });
  document.getElementById('gvCancelBtn').addEventListener('click', function(){
    if (!confirm('Cancel this giveaway? No winner will be picked and all entries are deleted.')) return;
    gvRun(this, () => postJSON('/api/admin/giveaway/cancel', {}));
  });
}

const GV_FONT = 'Space Grotesk,Inter,Arial,sans-serif';
const GV_BADGES = {
  mtn: '<svg viewBox="0 0 100 44" xmlns="http://www.w3.org/2000/svg"><ellipse cx="50" cy="22" rx="48" ry="20" fill="#FFCC00" stroke="#1b1b1b" stroke-width="1.6"/><text x="50" y="30.5" text-anchor="middle" font-family="' + GV_FONT + '" font-weight="800" font-size="25" letter-spacing="-.5" fill="#111">MTN</text></svg>',
  airtel: '<svg viewBox="0 0 100 44" xmlns="http://www.w3.org/2000/svg"><rect x="1" y="3" width="98" height="38" rx="19" fill="#fff"/><circle cx="22" cy="22" r="13" fill="#E4002B"/><text x="22" y="28.6" text-anchor="middle" font-family="' + GV_FONT + '" font-weight="800" font-size="20" fill="#fff">a</text><text x="64" y="29" text-anchor="middle" font-family="' + GV_FONT + '" font-weight="800" font-size="19" fill="#E4002B">airtel</text></svg>',
  glo: '<svg viewBox="0 0 100 44" xmlns="http://www.w3.org/2000/svg"><rect x="1" y="3" width="98" height="38" rx="19" fill="#4CB848" stroke="#fff" stroke-width="1.5"/><text x="50" y="30.5" text-anchor="middle" font-family="' + GV_FONT + '" font-weight="800" font-size="26" fill="#fff">glo</text></svg>',
  '9mobile': '<svg viewBox="0 0 100 44" xmlns="http://www.w3.org/2000/svg"><rect x="1" y="3" width="98" height="38" rx="19" fill="#fff"/><circle cx="22" cy="22" r="13" fill="#8DC63F"/><text x="22" y="29.4" text-anchor="middle" font-family="' + GV_FONT + '" font-weight="800" font-size="20" fill="#fff">9</text><text x="64" y="28.4" text-anchor="middle" font-family="' + GV_FONT + '" font-weight="700" font-size="15.5" fill="#0B5D3B">mobile</text></svg>'
};
const GV_MEDAL = '<svg viewBox="0 0 40 52" xmlns="http://www.w3.org/2000/svg"><path d="M8 0h9l5 19h-9z" fill="#E4405F"/><path d="M32 0h-9l-5 19h9z" fill="#3B6EF5"/><circle cx="20" cy="33" r="15.5" fill="#F4C430" stroke="#8a6200" stroke-width="1.6"/><circle cx="20" cy="33" r="10.8" fill="none" stroke="#FFF3B0" stroke-width="1.5"/><path d="M20 25.4l2.2 4.7 5.1.6-3.8 3.5 1 5.1-4.5-2.6-4.5 2.6 1-5.1-3.8-3.5 5.1-.6z" fill="#8a6200"/></svg>';

function gvNetwork(h){
  const t = ' ' + String((h.title || '') + ' ' + (h.prize || '')).toLowerCase().replace(/[^a-z0-9]+/g, ' ') + ' ';
  if (t.indexOf(' mtn ') >= 0) return 'mtn';
  if (t.indexOf(' airtel ') >= 0) return 'airtel';
  if (t.indexOf(' glo ') >= 0 || t.indexOf(' globacom ') >= 0) return 'glo';
  if (t.indexOf(' 9mobile ') >= 0 || t.indexOf(' 9 mobile ') >= 0 || t.indexOf(' etisalat ') >= 0) return '9mobile';
  return '';
}

function gvPhotoHtml(h, big){
  const src = '/api/admin/giveaway/history/' + encodeURIComponent(h.id) + '/photo';
  const net = gvNetwork(h);
  const frame = 'position:relative;overflow:hidden;line-height:0;border:' + (big ? '3px' : '2px') + ' solid #E8B923;border-radius:' + (big ? '16px' : '12px') +
    ';box-shadow:0 0 0 1px rgba(0,0,0,.45),0 8px 26px rgba(232,185,35,.28);' + (big ? 'width:100%;max-width:280px' : 'width:56px;height:56px;flex-shrink:0');
  const img = '<img src="' + src + '" alt="" loading="lazy" style="display:block;width:100%;' + (big ? 'height:auto' : 'height:100%;object-fit:cover') + '">';
  const sash = big ? '<div style="position:absolute;top:20px;left:-42px;width:164px;padding:5px 0;transform:rotate(-45deg);text-align:center;line-height:1.2;background:linear-gradient(90deg,#B8860B,#FFD54A 50%,#B8860B);color:#4a3200;font-weight:800;letter-spacing:.22em;font-size:10px;box-shadow:0 2px 6px rgba(0,0,0,.45)">WINNER</div>' : '';
  const medal = '<div style="position:absolute;top:' + (big ? '8px' : '2px') + ';right:' + (big ? '8px' : '2px') + ';width:' + (big ? '34px' : '15px') + ';filter:drop-shadow(0 2px 4px rgba(0,0,0,.55))">' + GV_MEDAL + '</div>';
  const badge = net ? '<div style="position:absolute;right:' + (big ? '8px' : '2px') + ';bottom:' + (big ? '8px' : '2px') + ';width:' + (big ? '38%' : '30px') + ';line-height:0;filter:drop-shadow(0 2px 5px rgba(0,0,0,.6))">' + GV_BADGES[net] + '</div>' : '';
  return '<div style="' + frame + '">' + img + sash + medal + badge + '</div>';
}

function gvHistoryItemHtml(h){
  const isWin = h.type === 'winner';
  const pill = isWin ? 'Winner' : (h.type === 'cancelled' ? 'Cancelled' : 'No entries');
  const photo = isWin && h.hasPhoto
    ? gvPhotoHtml(h, false)
    : '<div style="width:56px;height:56px;border-radius:12px;flex-shrink:0;background:var(--border);display:flex;align-items:center;justify-content:center;font-size:.6rem;color:var(--muted)">No photo</div>';
  const who = isWin ? esc(h.winnerName) : esc(h.title);
  const line2 = isWin ? '@' + esc(h.winnerUsername) + ' &middot; ' + esc(h.winnerPhone) : esc(h.prize);
  return '<div class="withdrawal-item" data-gv="' + esc(h.id) + '" style="cursor:pointer;margin-bottom:8px;display:flex;gap:12px;align-items:center">' +
    photo +
    '<div style="flex:1;min-width:0">' +
      '<div class="withdrawal-item-head"><div class="withdrawal-item-amount" style="font-size:.92rem">' + who + '</div><span class="status-pill">' + pill + '</span></div>' +
      '<div class="withdrawal-item-meta">' + line2 + '</div>' +
      '<div class="withdrawal-item-meta">PIN: <b>' + esc(h.pin) + '</b> &middot; ' + esc(h.prize) + '</div>' +
      '<div class="withdrawal-item-meta">' + h.entriesCount + ' entries &middot; ' + esc(new Date(h.drawnAt).toLocaleString()) + '</div>' +
    '</div>' +
  '</div>';
}

function gvRenderHistory(){
  const list = (gvState && gvState.history) || [];
  if (!list.length) { gvHistEl.innerHTML = '<div class="ad-empty">No giveaways yet.</div>'; return; }
  gvHistEl.innerHTML = list.map(gvHistoryItemHtml).join('');
  gvHistEl.querySelectorAll('[data-gv]').forEach((row) => {
    row.addEventListener('click', () => {
      const h = list.find((x) => x.id === row.getAttribute('data-gv'));
      if (h && h.type === 'winner') gvShowWinner(h);
    });
  });
}

function gvNest(svg, x, y, w){
  const m = svg.match(/viewBox="0 0 ([0-9.]+) ([0-9.]+)"/);
  const hgt = w * (Number(m[2]) / Number(m[1]));
  return svg.replace('<svg ', '<svg x="' + x + '" y="' + y + '" width="' + w + '" height="' + hgt + '" ');
}

function gvSaveBlob(blob, name){
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

async function gvDownloadWinner(h, btn){
  const label = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Preparing...';
  const photoUrl = '/api/admin/giveaway/history/' + encodeURIComponent(h.id) + '/photo';
  const fileName = 'winner-' + String(h.winnerUsername || 'giveaway').replace(/[^a-zA-Z0-9_-]/g, '') + '-' + new Date(h.drawnAt || Date.now()).toISOString().slice(0, 10) + '.png';
  try {
    const res = await fetch(photoUrl, { credentials: 'same-origin' });
    if (!res.ok) throw new Error('photo');
    const photoBlob = await res.blob();
    const dataUrl = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(photoBlob); });
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = dataUrl; });
    const W = img.naturalWidth, H = img.naturalHeight, k = W / 280, b = Math.max(2, Math.round(3 * k)), r = 16 * k;
    const net = gvNetwork(h);
    const sash = '<g transform="translate(' + (40 * k) + ',' + (31 * k) + ') rotate(-45) scale(' + k + ')"><rect x="-82" y="-11" width="164" height="22" fill="url(#gs)"/><text x="0" y="3.6" text-anchor="middle" font-family="' + GV_FONT + '" font-weight="800" font-size="10" letter-spacing="2.2" fill="#4a3200">WINNER</text></g>';
    const medal = gvNest(GV_MEDAL, W - 42 * k, 8 * k, 34 * k);
    const badge = net ? gvNest(GV_BADGES[net], W - 8 * k - 0.38 * W, H - 8 * k - 0.38 * W * 0.44, 0.38 * W) : '';
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + (W * 2) + '" height="' + (H * 2) + '" viewBox="0 0 ' + W + ' ' + H + '">' +
      '<defs><clipPath id="c"><rect width="' + W + '" height="' + H + '" rx="' + r + '"/></clipPath><linearGradient id="gs" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#B8860B"/><stop offset="0.5" stop-color="#FFD54A"/><stop offset="1" stop-color="#B8860B"/></linearGradient></defs>' +
      '<g clip-path="url(#c)"><image href="' + dataUrl + '" width="' + W + '" height="' + H + '"/>' + sash + medal + badge + '</g>' +
      '<rect x="' + (b / 2) + '" y="' + (b / 2) + '" width="' + (W - b) + '" height="' + (H - b) + '" rx="' + r + '" fill="none" stroke="#E8B923" stroke-width="' + b + '"/></svg>';
    const svgImg = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
    const canvas = document.createElement('canvas');
    canvas.width = W * 2;
    canvas.height = H * 2;
    canvas.getContext('2d').drawImage(svgImg, 0, 0, W * 2, H * 2);
    const out = await new Promise((ok) => canvas.toBlob(ok, 'image/png'));
    if (!out) throw new Error('png');
    gvSaveBlob(out, fileName);
    showToast('Image saved.');
  } catch (err) {
    try {
      const res = await fetch(photoUrl, { credentials: 'same-origin' });
      if (!res.ok) throw new Error('photo');
      gvSaveBlob(await res.blob(), fileName.replace('.png', '.jpg'));
      showToast('Photo saved.');
    } catch (e2) {
      showToast('Could not save the image.');
    }
  }
  btn.disabled = false;
  btn.textContent = label;
}

function gvShowWinner(h){
  document.getElementById('faceModalName').textContent = 'Giveaway winner';
  const body = document.getElementById('faceModalBody');
  body.textContent = '';
  if (h.hasPhoto) {
    const holder = document.createElement('div');
    holder.style.cssText = 'display:flex;justify-content:center';
    holder.innerHTML = gvPhotoHtml(h, true);
    holder.firstChild.querySelector('img').alt = 'Face scan of ' + h.winnerName;
    body.appendChild(holder);
  }
  const lines = [h.winnerName, '@' + h.winnerUsername, h.winnerPhone, 'PIN: ' + h.pin, h.prize];
  lines.forEach((text, i) => {
    const d = document.createElement('div');
    d.style.cssText = i === 0 ? 'margin-top:12px;font-size:1rem;font-weight:700' : 'margin-top:4px;font-size:.85rem;color:var(--muted)';
    d.textContent = text;
    body.appendChild(d);
  });
  if (h.hasPhoto) {
    const dl = document.createElement('button');
    dl.type = 'button';
    dl.className = 'ad-modal-btn ghost';
    dl.style.cssText = 'margin-top:14px;padding:8px 16px;font-size:.78rem;display:inline-flex;align-items:center;gap:6px';
    dl.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11m0 0l-4-4m4 4l4-4M5 20h14"/></svg>Download image';
    dl.addEventListener('click', () => gvDownloadWinner(h, dl));
    body.appendChild(dl);
  }
  document.getElementById('faceOverlay').classList.add('show');
}

function gvUpdateTimers(){
  if (!gvState || !gvState.current) return;
  const c = gvState.current;
  if (c.status !== 'open' && c.status !== 'drawing') return;
  const now = gvNow();
  const a = document.getElementById('gvLeftOpen');
  const b = document.getElementById('gvLeftDraw');
  if (a) a.textContent = now >= c.endsAt ? 'closed' : gvFmt(c.endsAt - now);
  if (b) b.textContent = now >= c.drawAt ? 'now' : gvFmt(c.drawAt - now);
  if (now >= c.drawAt && gvDrawPokedFor !== c.roundId + c.status) {
    gvDrawPokedFor = c.roundId + c.status;
    setTimeout(gvLoad, 2500);
  }
}

function gvApply(state){
  gvState = state;
  gvOffset = (state.serverNow || Date.now()) - Date.now();
  const top = (state.history || []).find((h) => h.type === 'winner');
  if (!gvFirstLoad && top && top.id !== gvLastWinnerId) {
    showToast('Giveaway winner picked: ' + top.winnerName);
    gvShowWinner(top);
  }
  if (top) gvLastWinnerId = top.id;
  gvFirstLoad = false;
  const c = state.current;
  const active = !!(c && (c.status === 'open' || c.status === 'drawing'));
  gvCountEl.style.display = active ? '' : 'none';
  gvCountEl.textContent = active ? String(c.entriesCount) : '0';
  gvRenderControls();
  const entriesEl = document.getElementById('gvEntries');
  if (entriesEl && active) entriesEl.textContent = String(c.entriesCount);
  gvRenderHistory();
  gvUpdateTimers();
}

function gvLoad(){
  gvLastLoad = Date.now();
  return getJSON('/api/admin/giveaway').then(gvApply).catch(() => {
    if (!gvState) {
      gvBodyEl.innerHTML = '<div class="ad-empty">Could not load the giveaway.</div>';
      gvHistEl.innerHTML = '';
    }
  });
}

setInterval(gvUpdateTimers, 1000);
setInterval(() => {
  if (document.hidden) return;
  const c = gvState && gvState.current;
  const running = !!(c && (c.status === 'open' || c.status === 'drawing'));
  if (Date.now() - gvLastLoad >= (running ? 10000 : 120000)) gvLoad();
}, 5000);

document.getElementById('deviceBansHeader').addEventListener('click', () => {
  document.getElementById('deviceBansCard').classList.toggle('open');
});

const deviceBansList = document.getElementById('deviceBansList');
const deviceBansCount = document.getElementById('deviceBansCount');

function deviceBanItemHtml(b){
  const pill = b.blacklistId
    ? '<span class="status-pill bad">Blacklisted</span>'
    : (b.state === 'banned' ? '<span class="status-pill bad">Blocked 72h</span>' : '<span class="status-pill">Face ID required</span>');
  const when = b.state === 'banned' ? 'blocked until ' + new Date(b.expiresAt).toLocaleString() : 'block expired, Face ID required to sign in';
  return '<div class="withdrawal-item">' +
    '<div class="withdrawal-item-head">' +
      '<div class="withdrawal-item-amount" style="font-size:.95rem">' + esc(b.name || 'Device') + '</div>' +
      '<div style="display:flex;align-items:center;gap:8px">' + pill +
      '<button type="button" class="db-check" data-match="' + esc(b.id) + '" aria-label="Find and ban matching accounts" title="Find and ban other accounts on this device"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button></div>' +
    '</div>' +
    '<div class="withdrawal-item-meta">' +
      '@' + esc(b.username || 'user') + (b.email ? ' &middot; ' + esc(b.email) : '') + '<br>' +
      esc([b.browser, b.os, b.ip].filter(Boolean).join(' · ')) + '<br>' +
      (b.source === 'inspect' ? '<b style="color:var(--red)">Website inspect detected</b><br>' : '') +
      'Strikes: ' + esc(b.strikes) + ' &middot; ' + esc(when) +
    '</div>' +
    (b.blacklistId
      ? '<button type="button" class="withdrawal-confirm-btn" data-unbl="' + esc(b.blacklistId) + '">Unban device</button>'
      : '<button type="button" class="withdrawal-confirm-btn" data-bl="' + esc(b.id) + '" style="background:var(--red);color:#fff">Blacklist device</button>') +
  '</div>';
}

function askMatchBan(btn){
  const ov = document.getElementById('dbMatchOverlay');
  const card = document.getElementById('dbMatchCard');
  const close = () => ov.classList.remove('show');
  card.innerHTML = '<div class="cn-title">Check this device?</div>' +
    '<div class="cn-sub" style="margin-bottom:0">Any other account that used this same device and IP will be banned. You will see who they are.</div>' +
    '<div class="cn-confirm-actions"><button type="button" class="cn-refund" id="dbMatchYes">Check and ban</button><button type="button" class="cn-close" id="dbMatchNo" style="margin:0">Cancel</button></div>';
  ov.classList.add('show');
  ov.onclick = (e) => { if (e.target === ov) close(); };
  document.getElementById('dbMatchNo').onclick = close;
  document.getElementById('dbMatchYes').onclick = async () => {
    close();
    btn.classList.add('cn-busy');
    try {
      const d = await postJSON('/api/admin/device-bans/' + encodeURIComponent(btn.getAttribute('data-match')) + '/ban-matches', {});
      btn.classList.remove('cn-busy');
      if (!d.banned.length) { showToast('No other accounts matched this device.'); return; }
      await loadBannedUsers();
      card.innerHTML = '<div class="cn-title">' + d.banned.length + ' account' + (d.banned.length === 1 ? '' : 's') + ' banned</div>' +
        '<div class="cn-sub">These accounts used the same device and IP.</div>' +
        d.banned.map((u) => '<div class="db-found"><div><b>' + esc(u.name || u.username || 'Account') + '</b><small>@' + esc(u.username || 'unknown') + '</small></div></div>').join('') +
        '<button type="button" class="cn-close" id="dbMatchDone">Done</button>';
      ov.classList.add('show');
      document.getElementById('dbMatchDone').onclick = close;
    } catch (err) {
      btn.classList.remove('cn-busy');
      showToast(err.message || 'Could not check this device.');
    }
  };
}

function renderDeviceBans(list){
  if (!list.length) { deviceBansList.innerHTML = '<div class="ad-empty">No flagged devices.</div>'; return; }
  deviceBansList.innerHTML = list.map(deviceBanItemHtml).join('');
  deviceBansList.querySelectorAll('[data-bl]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!window.confirm('Permanently blacklist this device? It will be blocked from the whole site until you unban it.')) return;
      btn.disabled = true;
      try {
        await postJSON('/api/admin/device-bans/' + encodeURIComponent(btn.getAttribute('data-bl')) + '/blacklist', {});
        showToast('Device blacklisted.');
        loadDeviceBans();
      } catch (err) {
        showToast(err.message || 'Could not blacklist that device.');
        btn.disabled = false;
      }
    });
  });
  deviceBansList.querySelectorAll('[data-match]').forEach((btn) => {
    btn.addEventListener('click', () => askMatchBan(btn));
  });
  deviceBansList.querySelectorAll('[data-unbl]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      try {
        await postJSON('/api/admin/device-blacklist/' + encodeURIComponent(btn.getAttribute('data-unbl')) + '/remove', {});
        showToast('Device unbanned.');
        loadDeviceBans();
      } catch (err) {
        showToast(err.message || 'Could not unban that device.');
        btn.disabled = false;
      }
    });
  });
}

function loadDeviceBans(){
  getJSON('/api/admin/device-bans').then((data) => {
    const list = data.bans || [];
    deviceBansCount.style.display = list.length ? '' : 'none';
    deviceBansCount.textContent = String(list.length);
    renderDeviceBans(list);
  }).catch(() => { deviceBansList.innerHTML = '<div class="ad-empty">Could not load flagged devices.</div>'; });
}

const crlogList = document.getElementById('crlogList');
const crlogCount = document.getElementById('crlogCount');

function fmtCrlogTime(ts){
  if (!ts) return '';
  const d = new Date(ts);
  return d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' }) + ' at ' + d.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' });
}

const CRLOG_STATUS_TEXT = { pending: 'Pending', confirmed: 'Confirmed', declined: 'Declined', expired: 'Expired' };

function crlogItemHtml(entry){
  const status = entry.status || 'pending';
  return '<div class="crlog-item" data-crlog-id="' + esc(entry.id) + '">' +
    '<div class="crlog-item-head">' +
      '<div class="crlog-item-user">@' + esc(entry.username || 'user') + '</div>' +
      '<span class="status-pill ' + (status === 'confirmed' ? 'ok' : status === 'declined' ? 'bad' : 'warn') + '">' + (CRLOG_STATUS_TEXT[status] || status) + '</span>' +
    '</div>' +
    '<div class="crlog-item-link">' + esc(entry.link || '') + '<br>' + fmtCrlogTime(entry.createdAt) +
      (entry.auto ? ' &middot; ' + (entry.kind === 'vote' ? 'Poll vote' : 'Reaction') + ' &middot; ' + Number(entry.sent || 0).toLocaleString() + ' sent' : '') +
      (entry.lastResendAt ? ' &middot; Last resent ' + fmtCrlogTime(entry.lastResendAt) : '') +
    '</div>' +
    '<div class="crlog-item-actions">' +
      '<button type="button" class="crlog-copy-btn" data-copy-link="' + esc(entry.link || '') + '">Copy Link</button>' +
      (status === 'pending'
        ? '<button type="button" class="crlog-confirm-btn" data-confirm-id="' + esc(entry.id) + '">Confirm</button>' +
          '<button type="button" class="crlog-decline-btn" data-decline-id="' + esc(entry.id) + '">Decline</button>'
        : '') +
    '</div>' +
  '</div>';
}

function renderCrlogList(list){
  if(!list.length){ crlogList.innerHTML = '<div class="ad-empty">No channel reactions used yet.</div>'; return; }
  crlogList.innerHTML = list.map(crlogItemHtml).join('');
  crlogList.querySelectorAll('[data-copy-link]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const link = btn.getAttribute('data-copy-link');
      navigator.clipboard.writeText(link).then(() => showToast('Link copied.')).catch(() => showToast('Could not copy link.'));
    });
  });
  crlogList.querySelectorAll('[data-confirm-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-confirm-id');
      btn.disabled = true;
      btn.innerHTML = '<span class="ad-spinner"></span> Confirming\u2026';
      try {
        await postJSON('/api/admin/channel-react-log/' + encodeURIComponent(id) + '/confirm', {});
        showToast('Reaction confirmed.');
        loadCrlog();
      } catch (err) {
        showToast(err.message || 'Could not confirm that reaction.');
        btn.disabled = false;
        btn.textContent = 'Confirm';
      }
    });
  });
  crlogList.querySelectorAll('[data-decline-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-decline-id');
      btn.disabled = true;
      btn.innerHTML = '<span class="ad-spinner"></span> Declining\u2026';
      try {
        await postJSON('/api/admin/channel-react-log/' + encodeURIComponent(id) + '/decline', {});
        showToast('Reaction declined.');
        loadCrlog();
      } catch (err) {
        showToast(err.message || 'Could not decline that reaction.');
        btn.disabled = false;
        btn.textContent = 'Decline';
      }
    });
  });
}

function loadCrlog(){
  getJSON('/api/admin/channel-react-log').then((data) => {
    const list = data.entries || [];
    crlogCount.style.display = list.length ? '' : 'none';
    crlogCount.textContent = String(list.length);
    renderCrlogList(list);
  }).catch(() => { crlogList.innerHTML = '<div class="ad-empty">Could not load channel reactions.</div>'; });
}


document.getElementById('crlogHeader').addEventListener('click', () => {
  document.getElementById('crlogCard').classList.toggle('open');
});

/* ---- Channel Service: base URL and tokens live in the database, edited here ---- */
const csBaseUrl = document.getElementById('csBaseUrl');
const csBaseEdit = document.getElementById('csBaseEdit');
const csBaseSave = document.getElementById('csBaseSave');
const csTokens = document.getElementById('csTokens');
let csData = { baseUrl: '', keys: [], encrypted: true };
let csPool = {};
let csBaseOriginal = '';

const CS_PENCIL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>';
const CS_TRASH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3"/></svg>';
const CS_POWER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v9"/><path d="M6.4 6.6a8 8 0 1011.2 0"/></svg>';

function csRender(){
  csBaseUrl.value = csData.baseUrl || '';
  const n = csData.keys.length;
  const count = document.getElementById('csCount');
  count.style.display = n ? '' : 'none';
  count.textContent = String(n);
  document.getElementById('csTokenCount').textContent = n ? n + ' saved' : '';
  document.getElementById('csEncNote').className = 'cs-note' + (csData.encrypted ? '' : ' warn');
  document.getElementById('csEncNote').textContent = csData.encrypted
    ? 'Tokens are encrypted in the database and are never sent to any browser.'
    : 'Tokens are stored without encryption. Set TRADING_VAULT_KEY (or CHANNEL_VAULT_KEY) on Railway once to encrypt them at rest.';
  if (!n) { csTokens.innerHTML = '<div class="ad-empty">No tokens yet. Add one below.</div>'; return; }
  csTokens.innerHTML = csData.keys.map((k) => {
    const pl = csPool[k.id];
    let chip = '<span class="cs-chip">Active</span>';
    if (!k.enabled) chip = '<span class="cs-chip off">Off</span>';
    else if (pl && pl.invalid) chip = '<span class="cs-chip bad">Rejected</span>';
    const meta = pl && !pl.disabled && !pl.invalid
      ? 'Coins ' + (pl.coins == null ? '-' : pl.coins) + ' | Free react ' + pl.reactFree + ' | Free votes ' + pl.voteFree + (pl.premium ? ' | Premium' : '')
      : (pl && pl.invalid ? 'The provider rejected this token. Replace it.' : 'Token ' + esc(k.preview));
    return '<div class="cs-token" data-id="' + esc(k.id) + '">' +
      '<div class="cs-token-head"><div class="cs-token-name">' + esc(k.label) + '</div>' + chip +
      '<button type="button" class="cs-icon" data-act="edit" aria-label="Edit token">' + CS_PENCIL + '</button>' +
      '<button type="button" class="cs-icon' + (k.enabled ? ' on' : '') + '" data-act="toggle" aria-label="Turn on or off">' + CS_POWER + '</button>' +
      '<button type="button" class="cs-icon danger" data-act="delete" aria-label="Delete token">' + CS_TRASH + '</button></div>' +
      '<div class="cs-token-meta">' + esc(meta) + '</div>' +
      '<div class="cs-edit" data-edit style="display:none"><input type="text" class="cs-input" data-f="label" value="' + esc(k.label) + '" maxlength="40" placeholder="Name">' +
      '<input type="password" class="cs-input" data-f="token" placeholder="New token (leave empty to keep the current one)" autocomplete="new-password" spellcheck="false">' +
      '<div class="cs-row"><button type="button" class="cs-btn" data-act="save">Save</button><button type="button" class="cs-btn ghost" data-act="cancel">Cancel</button></div></div></div>';
  }).join('');
}

function csApply(data){
  if (data && data.settings) { csData = data.settings; csRender(); }
}
async function csLoad(){
  try { csApply(await getJSON('/api/wa/admin/settings')); }
  catch (e) { csTokens.innerHTML = '<div class="ad-empty">Could not load the channel service.</div>'; }
}
async function csLoadPool(btn){
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="ad-spinner"></span> Checking'; }
  try {
    const d = await getJSON('/api/wa/admin/pool');
    csPool = {};
    (d.accounts || []).forEach((a) => { csPool[a.id] = a; });
    csRender();
    if (btn) showToast('Pool updated.');
  } catch (e) { if (btn) showToast(e.message || 'Could not check the pool.'); }
  if (btn) { btn.disabled = false; btn.textContent = 'Refresh pool'; }
}

csBaseEdit.addEventListener('click', () => {
  csBaseOriginal = csBaseUrl.value;
  csBaseUrl.removeAttribute('readonly');
  csBaseUrl.focus();
  csBaseEdit.style.display = 'none';
  csBaseSave.style.display = '';
});
csBaseSave.addEventListener('click', async () => {
  csBaseSave.disabled = true;
  try {
    csApply(await postJSON('/api/wa/admin/base-url', { baseUrl: csBaseUrl.value }));
    showToast('Base URL saved.');
    csBaseUrl.setAttribute('readonly', '');
    csBaseSave.style.display = 'none';
    csBaseEdit.style.display = '';
    csLoadPool();
  } catch (e) { showToast(e.message || 'Could not save the base URL.'); }
  csBaseSave.disabled = false;
});
csBaseUrl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !csBaseUrl.hasAttribute('readonly')) csBaseSave.click();
  if (e.key === 'Escape' && !csBaseUrl.hasAttribute('readonly')) {
    csBaseUrl.value = csBaseOriginal; csBaseUrl.setAttribute('readonly', ''); csBaseSave.style.display = 'none'; csBaseEdit.style.display = '';
  }
});

csTokens.addEventListener('click', async (ev) => {
  const btn = ev.target.closest('[data-act]');
  if (!btn) return;
  const row = btn.closest('.cs-token');
  const id = row.getAttribute('data-id');
  const act = btn.getAttribute('data-act');
  const box = row.querySelector('[data-edit]');
  if (act === 'edit') { box.style.display = box.style.display === 'none' ? '' : 'none'; return; }
  if (act === 'cancel') { box.style.display = 'none'; return; }
  btn.disabled = true;
  try {
    if (act === 'save') {
      csApply(await postJSON('/api/wa/admin/tokens/' + encodeURIComponent(id), { label: box.querySelector('[data-f=label]').value, token: box.querySelector('[data-f=token]').value }));
      showToast('Saved.');
      csLoadPool();
    } else if (act === 'toggle') {
      const cur = csData.keys.find((k) => k.id === id);
      csApply(await postJSON('/api/wa/admin/tokens/' + encodeURIComponent(id), { enabled: !(cur && cur.enabled) }));
    } else if (act === 'delete') {
      btn.disabled = false;
      if (!(await askConfirm('Delete this token?', 'It will stop being used right away. This cannot be undone.'))) return;
      btn.disabled = true;
      csApply(await postJSON('/api/wa/admin/tokens/' + encodeURIComponent(id) + '/delete', {}));
      showToast('Token deleted.');
    }
  } catch (e) { showToast(e.message || 'Could not do that.'); }
  btn.disabled = false;
});

document.getElementById('csAddBtn').addEventListener('click', async () => {
  const btn = document.getElementById('csAddBtn');
  const tokenInput = document.getElementById('csAddToken');
  btn.disabled = true;
  try {
    csApply(await postJSON('/api/wa/admin/tokens', { label: document.getElementById('csAddLabel').value, token: tokenInput.value }));
    tokenInput.value = '';
    document.getElementById('csAddLabel').value = '';
    showToast('Token added.');
    csLoadPool();
  } catch (e) { showToast(e.message || 'Could not add that token.'); }
  btn.disabled = false;
});
document.getElementById('csPoolBtn').addEventListener('click', () => csLoadPool(document.getElementById('csPoolBtn')));
document.getElementById('csClaimBtn').addEventListener('click', async () => {
  const btn = document.getElementById('csClaimBtn');
  btn.disabled = true;
  btn.innerHTML = '<span class="ad-spinner"></span> Claiming';
  try {
    const d = await postJSON('/api/wa/admin/claim', {});
    const res = d.results || [];
    const got = res.filter((r) => r.claimed).length, already = res.filter((r) => r.already).length, bad = res.filter((r) => r.error).length;
    showToast(res.length ? got + ' claimed, ' + already + ' already done' + (bad ? ', ' + bad + ' problem' + (bad > 1 ? 's' : '') : '') + '.' : 'No tokens to claim for.');
    csLoadPool();
  } catch (e) { showToast(e.message || 'Could not claim.'); }
  btn.disabled = false;
  btn.textContent = 'Claim now';
});
document.getElementById('csHeader').addEventListener('click', () => {
  const card = document.getElementById('csCard');
  card.classList.toggle('open');
  if (card.classList.contains('open') && !csLoaded) { csLoaded = true; csLoad().then(() => csLoadPool()); }
});
let csLoaded = false;

document.getElementById('bonusGenerateBtn').addEventListener('click', () => {
  const btn = document.getElementById('bonusGenerateBtn');
  const amount = Number(document.getElementById('bonusAmountSelect').value);
  const maxRedemptions = Number(document.getElementById('bonusMaxRedemptions').value);
  bonusMsg.className = 'bonus-msg';
  bonusMsg.textContent = '';
  if (!maxRedemptions || maxRedemptions < 1) {
    bonusMsg.className = 'bonus-msg err';
    bonusMsg.textContent = 'Enter how many users can use this code.';
    return;
  }
  btn.disabled = true;
  btn.innerHTML = '<span class="ad-spinner"></span> Generating…';
  postJSON('/api/admin/bonus-codes', { amount, maxRedemptions }).then((data) => {
    bonusMsg.className = 'bonus-msg ok';
    bonusMsg.textContent = 'Generated code: ' + data.code.code;
    loadBonusCodes();
  }).catch((err) => {
    bonusMsg.className = 'bonus-msg err';
    bonusMsg.textContent = err.message || 'Could not generate bonus code.';
  }).finally(() => { btn.disabled = false; btn.textContent = 'Generate'; });
});
document.getElementById('movieApiCodeGenerateBtn').addEventListener('click', () => {
  const btn = document.getElementById('movieApiCodeGenerateBtn');
  const plan = document.getElementById('movieApiCodePlanSelect').value;
  const expiryDateStr = document.getElementById('movieApiCodeExpiryDate').value;
  const maxRedemptions = Number(document.getElementById('movieApiCodeMaxRedemptions').value);
  const bonusRequests = Number(document.getElementById('movieApiCodeBonusRequests').value || 0);
  const msg = document.getElementById('movieApiCodeMsg');
  msg.className = 'bonus-msg'; msg.textContent = '';
  if (!expiryDateStr) { msg.className = 'bonus-msg err'; msg.textContent = 'Pick when the Movie API plan should expire.'; return; }
  const durationDays = Math.ceil((new Date(expiryDateStr + 'T23:59:59').getTime() - Date.now()) / (24 * 60 * 60 * 1000));
  if (!Number.isFinite(durationDays) || durationDays < 1) { msg.className = 'bonus-msg err'; msg.textContent = 'Pick a date in the future.'; return; }
  if (!Number.isInteger(maxRedemptions) || maxRedemptions < 1) { msg.className = 'bonus-msg err'; msg.textContent = 'Enter how many users can use this code.'; return; }
  if (!Number.isInteger(bonusRequests) || bonusRequests < 0) { msg.className = 'bonus-msg err'; msg.textContent = 'Monthly bonus requests must be a whole number of zero or more.'; return; }
  btn.disabled = true; btn.innerHTML = '<span class="ad-spinner"></span> Generating…';
  postJSON('/api/admin/movie-api/plan-codes', { plan, durationDays, maxRedemptions, bonusRequests }).then((data) => {
    msg.className = 'bonus-msg ok'; msg.textContent = 'Generated code: ' + data.code.code;
    loadMovieApiCodes();
  }).catch((err) => {
    msg.className = 'bonus-msg err'; msg.textContent = err.message || 'Could not generate Movie API code.';
  }).finally(() => { btn.disabled = false; btn.textContent = 'Generate'; });
});
const PROFILE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8" r="4"/><path d="M4 21v-1a8 8 0 0116 0v1" stroke-linecap="round"/></svg>';
const PROFILE_VERIFIED_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8" r="4"/><path d="M4 21v-1a8 8 0 0116 0v1" stroke-linecap="round"/><g transform="translate(13.5,12.5) scale(0.6)"><path fill="currentColor" stroke="none" d="M12 2l2.2 1.8 2.9-.6.9 2.8 2.8.9-.6 2.9L22 12l-1.8 2.2.6 2.9-2.8.9-.9 2.8-2.9-.6L12 22l-2.2-1.8-2.9.6-.9-2.8-2.8-.9.6-2.9L2 12l1.8-2.2-.6-2.9 2.8-.9.9-2.8 2.9.6z"/><path stroke="var(--card2)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none" d="M8.3 12.2l2.4 2.3 4.7-5.1"/></g></svg>';

function initialsOf(u){
  return (((u.firstName || '')[0] || '') + ((u.lastName || '')[0] || '')) || (u.username ? u.username[0].toUpperCase() : '?');
}

function askConfirm(title, sub){
  return new Promise((resolve) => {
    const overlay = document.getElementById('confirmOverlay');
    document.getElementById('confirmTitle').textContent = title;
    document.getElementById('confirmSub').textContent = sub;
    overlay.classList.add('show');
    function cleanup(result){
      overlay.classList.remove('show');
      okBtn.removeEventListener('click', onOk);
      cancelBtn.removeEventListener('click', onCancel);
      resolve(result);
    }
    const okBtn = document.getElementById('confirmOkBtn');
    const cancelBtn = document.getElementById('confirmCancelBtn');
    function onOk(){ cleanup(true); }
    function onCancel(){ cleanup(false); }
    okBtn.addEventListener('click', onOk);
    cancelBtn.addEventListener('click', onCancel);
  });
}

function renderUserRow(u){
  const row = document.createElement('div');
  row.className = 'ad-row';
  row.dataset.uid = u.uid;

  const avatar = document.createElement('div');
  avatar.className = 'ad-row-avatar';
  avatar.dataset.esUid = u.uid || '';
  if (u.photoURL) { avatar.style.backgroundImage = 'url(' + u.photoURL + ')'; }
  else { avatar.textContent = initialsOf(u); }

  const info = document.createElement('div');
  info.className = 'ad-row-info';
  const name = document.createElement('div');
  name.className = 'ad-row-name';
  name.innerHTML = '<span>' + esc(((u.firstName || u.lastName) ? ((u.firstName || '') + ' ' + (u.lastName || '')).trim() : ('@' + u.username))) + '</span>' + ((u.isAdmin || u.verified) ? esVbMark(VERIFIED_BADGE, u) : '');
  const email = document.createElement('div');
  email.className = 'ad-row-email';
  email.textContent = u.email || (u.telegramId ? 'Telegram ID: ' + u.telegramId : (u.githubLogin ? 'GitHub: @' + u.githubLogin : ''));
  info.appendChild(name);
  info.appendChild(email);

  const actions = document.createElement('div');
  actions.className = 'ad-row-actions';

  const resetBtn = document.createElement('button');
  resetBtn.type = 'button';
  resetBtn.className = 'ad-act-btn reset';
  resetBtn.innerHTML = RESET_ICON;
  resetBtn.setAttribute('aria-label', 'Reset password');
  resetBtn.addEventListener('click', () => openResetOverlay(u));

  const banBtn = document.createElement('button');
  banBtn.type = 'button';
  banBtn.className = 'ad-act-btn ban';
  banBtn.innerHTML = BAN_ICON;
  banBtn.setAttribute('aria-label', 'Ban account');
  banBtn.addEventListener('click', () => handleBan(u, row, banBtn));

  const delBtn = document.createElement('button');
  delBtn.type = 'button';
  delBtn.className = 'ad-act-btn delete';
  delBtn.innerHTML = DELETE_ICON;
  delBtn.setAttribute('aria-label', 'Delete account');
  delBtn.addEventListener('click', () => handleDelete(u, row, delBtn));

  actions.appendChild(resetBtn);
  actions.appendChild(banBtn);
  actions.appendChild(delBtn);

  row.appendChild(avatar);
  row.appendChild(info);
  row.appendChild(actions);
  row.style.cursor = 'pointer';
  row.addEventListener('click', (e) => {
    if (e.target.closest('.ad-row-actions')) return;
    openCoinsOverlay(u);
  });
  return row;
}

function openCoinsOverlay(u){
  const label = (u.firstName || u.lastName) ? ((u.firstName || '') + ' ' + (u.lastName || '')).trim() : ('@' + u.username);
  document.getElementById('coinsModalUser').textContent = label;
  document.getElementById('coinsModalAmount').textContent = (u.coinBalance || 0).toLocaleString();
  document.getElementById('coinsOverlay').classList.add('show');
}
document.getElementById('coinsCancelBtn').addEventListener('click', () => {
  document.getElementById('coinsOverlay').classList.remove('show');
});
document.getElementById('coinsOverlay').addEventListener('click', (e) => {
  if (e.target.id === 'coinsOverlay') document.getElementById('coinsOverlay').classList.remove('show');
});

function renderBannedRow(u){
  const row = document.createElement('div');
  row.className = 'ad-row';
  row.dataset.uid = u.uid;

  const avatar = document.createElement('div');
  avatar.className = 'ad-row-avatar';
  avatar.dataset.esUid = u.uid || '';
  if (u.photoURL) { avatar.style.backgroundImage = 'url(' + u.photoURL + ')'; }
  else { avatar.textContent = initialsOf(u); }

  const info = document.createElement('div');
  info.className = 'ad-row-info';
  const name = document.createElement('div');
  name.className = 'ad-row-name';
  name.innerHTML = '<span>' + esc(((u.firstName || u.lastName) ? ((u.firstName || '') + ' ' + (u.lastName || '')).trim() : ('@' + u.username))) + '</span>';
  const email = document.createElement('div');
  email.className = 'ad-row-email';
  email.textContent = u.email || (u.telegramId ? 'Telegram ID: ' + u.telegramId : (u.githubLogin ? 'GitHub: @' + u.githubLogin : ''));
  info.appendChild(name);
  info.appendChild(email);

  const actions = document.createElement('div');
  actions.className = 'ad-row-actions';

  const unbanBtn = document.createElement('button');
  unbanBtn.type = 'button';
  unbanBtn.className = 'ad-act-btn unban';
  unbanBtn.innerHTML = UNBAN_ICON;
  unbanBtn.setAttribute('aria-label', 'Unban account');
  unbanBtn.addEventListener('click', () => handleUnban(u, row, unbanBtn));

  actions.appendChild(unbanBtn);
  row.appendChild(avatar);
  row.appendChild(info);
  row.appendChild(actions);
  return row;
}

function renderVerifyRow(u){
  const row = document.createElement('div');
  row.className = 'ad-row';
  row.dataset.uid = u.uid;

  const avatar = document.createElement('div');
  avatar.className = 'ad-row-avatar';
  avatar.dataset.esUid = u.uid || '';
  if (u.photoURL) { avatar.style.backgroundImage = 'url(' + u.photoURL + ')'; }
  else { avatar.textContent = initialsOf(u); }

  const info = document.createElement('div');
  info.className = 'ad-row-info';
  const name = document.createElement('div');
  name.className = 'ad-row-name';
  name.innerHTML = '<span>' + esc(((u.firstName || u.lastName) ? ((u.firstName || '') + ' ' + (u.lastName || '')).trim() : ('@' + u.username))) + '</span>' + ((u.isAdmin || u.verified) ? esVbMark(VERIFIED_BADGE, u) : '');
  const email = document.createElement('div');
  email.className = 'ad-row-email';
  email.textContent = u.email || (u.telegramId ? 'Telegram ID: ' + u.telegramId : (u.githubLogin ? 'GitHub: @' + u.githubLogin : ''));
  info.appendChild(name);
  info.appendChild(email);

  const actions = document.createElement('div');
  actions.className = 'ad-row-actions';

  const verifyBtn = document.createElement('button');
  verifyBtn.type = 'button';
  const isVerified = u.isAdmin || u.verified;
  verifyBtn.className = 'ad-act-btn' + (isVerified ? ' verified' : ' verify');
  verifyBtn.innerHTML = isVerified ? PROFILE_VERIFIED_ICON : PROFILE_ICON;
  verifyBtn.setAttribute('aria-label', isVerified ? 'Remove verification' : 'Grant verification');
  if (u.isAdmin) {
    verifyBtn.disabled = true;
  } else {
    verifyBtn.addEventListener('click', () => handleVerifyToggle(u, row, verifyBtn));
  }

  actions.appendChild(verifyBtn);
  row.appendChild(avatar);
  row.appendChild(info);
  row.appendChild(actions);
  return row;
}

async function handleVerifyToggle(u, row, btn){
  const wasVerified = btn.classList.contains('verified');
  btn.disabled = true;
  const original = btn.innerHTML;
  btn.innerHTML = '<span class="ad-spinner"></span>';
  try {
    if (wasVerified) {
      await postJSON('/api/admin/users/' + u.uid + '/unverify', {});
      btn.innerHTML = PROFILE_ICON;
      btn.className = 'ad-act-btn verify';
      btn.setAttribute('aria-label', 'Grant verification');
      const nameSpan = row.querySelector('.ad-row-name');
      const badge = nameSpan && nameSpan.querySelector('svg[aria-label="Admin"]');
      if (badge) badge.remove();
      showToast('@' + u.username + ' is no longer verified.');
      btn.disabled = false;
    } else {
      await postJSON('/api/admin/users/' + u.uid + '/verify', {});
      btn.innerHTML = CHECK_ICON;
      btn.classList.add('done');
      const nameSpan = row.querySelector('.ad-row-name');
      if (nameSpan && !nameSpan.innerHTML.includes('aria-label="Admin"') && !nameSpan.querySelector('[data-es-vb]')) {
        nameSpan.innerHTML += esVbMark(VERIFIED_BADGE, u);
      }
      showToast('@' + u.username + ' is now verified.');
      setTimeout(() => {
        btn.innerHTML = PROFILE_VERIFIED_ICON;
        btn.className = 'ad-act-btn verified';
        btn.setAttribute('aria-label', 'Remove verification');
        btn.disabled = false;
      }, 700);
    }
  } catch (err) {
    showToast(err.message || 'Could not update verification.');
    btn.innerHTML = original;
    btn.disabled = false;
  }
}

function fadeRemoveRow(row, after){
  row.classList.add('removing');
  setTimeout(() => {
    row.remove();
    if (after) after();
    refreshEmptyStates();
  }, 260);
}

function refreshEmptyStates(){
  const usersList = document.getElementById('usersList');
  const bannedList = document.getElementById('bannedList');
  if (!usersList.querySelector('.ad-row') && !usersList.querySelector('.ad-loading')) {
    if (!usersList.querySelector('.ad-empty')) {
      const empty = document.createElement('div');
      empty.className = 'ad-empty';
      empty.textContent = 'No accounts found.';
      usersList.appendChild(empty);
    }
  }
  if (!bannedList.querySelector('.ad-row')) {
    bannedList.innerHTML = '<div class="ad-empty">No banned users right now.</div>';
  } else {
    bannedList.querySelectorAll('.ad-empty').forEach((el) => el.remove());
  }
  document.getElementById('bannedCount').style.display = bannedList.querySelectorAll('.ad-row').length ? 'inline-block' : 'none';
  document.getElementById('bannedCount').textContent = bannedList.querySelectorAll('.ad-row').length;
}

async function handleBan(u, row, btn){
  const ok = await askConfirm('Ban this account?', '@' + u.username + ' will be signed out and blocked from logging in until unbanned.');
  if (!ok) return;
  const buttons = row.querySelectorAll('.ad-act-btn');
  buttons.forEach((b) => b.disabled = true);
  const original = btn.innerHTML;
  btn.innerHTML = '<span class="ad-spinner"></span>';
  try {
    await postJSON('/api/admin/users/' + u.uid + '/ban', {});
    btn.innerHTML = CHECK_ICON;
    btn.classList.add('done');
    showToast('@' + u.username + ' has been banned.');
    setTimeout(() => {
      fadeRemoveRow(row, () => {
        document.getElementById('bannedList').querySelectorAll('.ad-empty').forEach((el) => el.remove());
        document.getElementById('bannedList').prepend(renderBannedRow({ ...u, banned: true }));
        refreshEmptyStates();
      });
    }, 700);
  } catch (err) {
    showToast(err.message || 'Could not ban that account.');
    btn.innerHTML = original;
    buttons.forEach((b) => b.disabled = false);
  }
}

async function handleUnban(u, row, btn){
  const buttons = row.querySelectorAll('.ad-act-btn');
  buttons.forEach((b) => b.disabled = true);
  const original = btn.innerHTML;
  btn.innerHTML = '<span class="ad-spinner"></span>';
  try {
    await postJSON('/api/admin/users/' + u.uid + '/unban', {});
    btn.innerHTML = CHECK_ICON;
    btn.classList.add('done');
    showToast('@' + u.username + ' has been unbanned.');
    setTimeout(() => {
      fadeRemoveRow(row, () => {
        document.getElementById('usersList').querySelectorAll('.ad-empty').forEach((el) => el.remove());
        document.getElementById('usersList').prepend(renderUserRow({ ...u, banned: false }));
        refreshEmptyStates();
      });
    }, 700);
  } catch (err) {
    showToast(err.message || 'Could not unban that account.');
    btn.innerHTML = original;
    buttons.forEach((b) => b.disabled = false);
  }
}

async function handleDelete(u, row, btn){
  const ok = await askConfirm('Delete this account?', 'This permanently removes @' + u.username + ' from Firebase. This cannot be undone.');
  if (!ok) return;
  const buttons = row.querySelectorAll('.ad-act-btn');
  buttons.forEach((b) => b.disabled = true);
  const original = btn.innerHTML;
  btn.innerHTML = '<span class="ad-spinner"></span>';
  try {
    await postJSON('/api/admin/users/' + u.uid + '/delete', {});
    btn.innerHTML = CHECK_ICON;
    btn.classList.add('done', 'danger-done');
    showToast('@' + u.username + "'s account was deleted.");
    setTimeout(() => fadeRemoveRow(row), 700);
  } catch (err) {
    showToast(err.message || 'Could not delete that account.');
    btn.innerHTML = original;
    buttons.forEach((b) => b.disabled = false);
  }
}

let resetTarget = null;
function openResetOverlay(u){
  resetTarget = u;
  document.getElementById('resetModalSub').textContent = 'Set a new password for @' + u.username + '.';
  document.getElementById('resetNewPw').value = '';
  document.getElementById('resetConfirmPw').value = '';
  const msg = document.getElementById('resetMsg');
  msg.textContent = '';
  msg.className = 'ad-modal-msg';
  document.getElementById('resetOverlay').classList.add('show');
  setTimeout(() => document.getElementById('resetNewPw').focus(), 150);
}
document.getElementById('resetCancelBtn').addEventListener('click', () => {
  document.getElementById('resetOverlay').classList.remove('show');
  resetTarget = null;
});
document.getElementById('resetOverlay').addEventListener('click', (e) => {
  if (e.target.id === 'resetOverlay') {
    document.getElementById('resetOverlay').classList.remove('show');
    resetTarget = null;
  }
});
document.getElementById('resetApplyBtn').addEventListener('click', async () => {
  if (!resetTarget) return;
  const pw = document.getElementById('resetNewPw').value;
  const confirmPw = document.getElementById('resetConfirmPw').value;
  const msg = document.getElementById('resetMsg');
  if (!pw || pw.length < 6) { msg.textContent = 'Password must be at least 6 characters.'; msg.className = 'ad-modal-msg err'; return; }
  if (pw !== confirmPw) { msg.textContent = 'Passwords do not match.'; msg.className = 'ad-modal-msg err'; return; }
  const btn = document.getElementById('resetApplyBtn');
  btn.disabled = true;
  const original = btn.innerHTML;
  btn.innerHTML = '<span class="ad-spinner"></span> Applying…';
  try {
    await postJSON('/api/admin/users/' + resetTarget.uid + '/reset-password', { newPassword: pw });
    btn.innerHTML = CHECK_ICON + ' Done';
    msg.textContent = 'Password updated.';
    msg.className = 'ad-modal-msg ok';
    showToast("@" + resetTarget.username + "'s password was changed.");
    setTimeout(() => {
      document.getElementById('resetOverlay').classList.remove('show');
      btn.innerHTML = original;
      btn.disabled = false;
      resetTarget = null;
    }, 900);
  } catch (err) {
    msg.textContent = err.message || 'Could not update password.';
    msg.className = 'ad-modal-msg err';
    btn.innerHTML = original;
    btn.disabled = false;
  }
});

let nextCursor = null;
let loadingMore = false;
async function loadUsersPage(reset){
  const list = document.getElementById('usersList');
  const loadMoreBtn = document.getElementById('usersLoadMore');
  if (reset) {
    list.innerHTML = '<div class="ad-loading"><div class="sk-stack"><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div><div class="sk-chip" style="width:58px;height:24px"></div></div><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div><div class="sk-chip" style="width:58px;height:24px"></div></div><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div><div class="sk-chip" style="width:58px;height:24px"></div></div><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div><div class="sk-chip" style="width:58px;height:24px"></div></div></div></div>';
    nextCursor = null;
  }
  loadingMore = true;
  try {
    const data = await getJSON('/api/admin/users' + (nextCursor ? ('?cursor=' + encodeURIComponent(nextCursor)) : ''));
    if (reset) list.innerHTML = '';
    list.querySelectorAll('.ad-loading').forEach((el) => el.remove());
    (data.results || []).forEach((u) => list.appendChild(renderUserRow(u)));
    nextCursor = data.nextCursor || null;
    loadMoreBtn.style.display = nextCursor ? 'block' : 'none';
    const countEl = document.getElementById('usersCount');
    const total = list.querySelectorAll('.ad-row').length;
    countEl.style.display = total ? 'inline-block' : 'none';
    countEl.textContent = total + (nextCursor ? '+' : '');
    refreshEmptyStates();
  } catch (err) {
    list.innerHTML = '<div class="ad-empty">Could not load accounts.</div>';
  }
  loadingMore = false;
}
document.getElementById('usersLoadMore').addEventListener('click', () => {
  if (loadingMore) return;
  loadUsersPage(false);
});

let searchDebounce = null;
const searchInput = document.getElementById('userSearchInput');
searchInput.addEventListener('input', () => {
  clearTimeout(searchDebounce);
  const q = searchInput.value.trim();
  if (!q) {
    document.getElementById('usersLoadMore').style.display = nextCursor ? 'block' : 'none';
    loadUsersPage(true);
    return;
  }
  document.getElementById('usersLoadMore').style.display = 'none';
  searchDebounce = setTimeout(async () => {
    const list = document.getElementById('usersList');
    list.innerHTML = '<div class="ad-loading ad-hint">Searching…</div>';
    try {
      const data = await getJSON('/api/admin/users/search?q=' + encodeURIComponent(q));
      list.innerHTML = '';
      const results = data.results || [];
      if (!results.length) {
        list.innerHTML = '<div class="ad-empty">No matching accounts.</div>';
      } else {
        results.forEach((u) => list.appendChild(renderUserRow(u)));
      }
    } catch (err) {
      list.innerHTML = '<div class="ad-empty">Search failed.</div>';
    }
  }, 300);
});

let verifyNextCursor = null;
let verifyLoadingMore = false;
async function loadVerifyPage(reset){
  const list = document.getElementById('verifyList');
  const loadMoreBtn = document.getElementById('verifyLoadMore');
  if (reset) {
    list.innerHTML = '<div class="ad-loading"><div class="sk-stack"><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div><div class="sk-chip" style="width:58px;height:24px"></div></div><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div><div class="sk-chip" style="width:58px;height:24px"></div></div><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div><div class="sk-chip" style="width:58px;height:24px"></div></div><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div><div class="sk-chip" style="width:58px;height:24px"></div></div></div></div>';
    verifyNextCursor = null;
  }
  verifyLoadingMore = true;
  try {
    const data = await getJSON('/api/admin/users' + (verifyNextCursor ? ('?cursor=' + encodeURIComponent(verifyNextCursor)) : ''));
    if (reset) list.innerHTML = '';
    list.querySelectorAll('.ad-loading').forEach((el) => el.remove());
    (data.results || []).forEach((u) => list.appendChild(renderVerifyRow(u)));
    verifyNextCursor = data.nextCursor || null;
    loadMoreBtn.style.display = verifyNextCursor ? 'block' : 'none';
    if (!list.querySelector('.ad-row')) {
      list.innerHTML = '<div class="ad-empty">No accounts found.</div>';
    }
  } catch (err) {
    list.innerHTML = '<div class="ad-empty">Could not load accounts.</div>';
  }
  verifyLoadingMore = false;
}
document.getElementById('verifyLoadMore').addEventListener('click', () => {
  if (verifyLoadingMore) return;
  loadVerifyPage(false);
});

let verifySearchDebounce = null;
const verifySearchInput = document.getElementById('verifySearchInput');
verifySearchInput.addEventListener('input', () => {
  clearTimeout(verifySearchDebounce);
  const q = verifySearchInput.value.trim();
  const list = document.getElementById('verifyList');
  if (!q) {
    document.getElementById('verifyLoadMore').style.display = verifyNextCursor ? 'block' : 'none';
    loadVerifyPage(true);
    return;
  }
  document.getElementById('verifyLoadMore').style.display = 'none';
  list.innerHTML = '<div class="ad-loading ad-hint">Searching…</div>';
  verifySearchDebounce = setTimeout(async () => {
    try {
      const data = await getJSON('/api/admin/users/search?q=' + encodeURIComponent(q));
      list.innerHTML = '';
      const results = data.results || [];
      if (!results.length) {
        list.innerHTML = '<div class="ad-empty">No matching accounts.</div>';
      } else {
        results.forEach((u) => list.appendChild(renderVerifyRow(u)));
      }
    } catch (err) {
      list.innerHTML = '<div class="ad-empty">Search failed.</div>';
    }
  }, 300);
});

async function loadBannedUsers(){
  const list = document.getElementById('bannedList');
  list.innerHTML = '<div class="sk-stack"><div class="sk-row"><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div></div>';
  try {
    const data = await getJSON('/api/admin/users/banned');
    list.innerHTML = '';
    const results = data.results || [];
    if (!results.length) {
      list.innerHTML = '<div class="ad-empty">No banned users right now.</div>';
    } else {
      results.forEach((u) => list.appendChild(renderBannedRow(u)));
    }
    const countEl = document.getElementById('bannedCount');
    countEl.style.display = results.length ? 'inline-block' : 'none';
    countEl.textContent = results.length;
  } catch (err) {
    list.innerHTML = '<div class="ad-empty">Could not load banned users.</div>';
  }
}

function renderBotUserRow(u){
  const row = document.createElement('div');
  row.className = 'ad-row';
  row.style.cursor = 'pointer';
  row.dataset.uid = u.uid;

  const avatar = document.createElement('div');
  avatar.className = 'ad-row-avatar';
  avatar.dataset.esUid = u.uid || '';
  if (u.photoURL) { avatar.style.backgroundImage = 'url(' + u.photoURL + ')'; }
  else { avatar.textContent = initialsOf(u); }

  const info = document.createElement('div');
  info.className = 'ad-row-info';
  const name = document.createElement('div');
  name.className = 'ad-row-name';
  const displayName = ((u.firstName || u.lastName) ? ((u.firstName || '') + ' ' + (u.lastName || '')).trim() : (u.username ? '@' + u.username : u.uid));
  name.innerHTML = '<span>' + esc(displayName) + '</span>' + ((u.isAdmin || u.verified) ? esVbMark(VERIFIED_BADGE, u) : '');
  const email = document.createElement('div');
  email.className = 'ad-row-email';
  email.textContent = (u.email ? u.email + '  ·  ' : '') + u.activeCount + ' active / ' + u.count + ' total';
  info.appendChild(name);
  info.appendChild(email);

  row.appendChild(avatar);
  row.appendChild(info);
  row.addEventListener('click', () => openBotsOverlay(u.uid, displayName));
  return row;
}

function formatTplTime(ms){
  if (!ms) return 'never';
  const mins = Math.round((Date.now() - ms) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return mins + 'm ago';
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return hrs + 'h ago';
  return Math.round(hrs / 24) + 'd ago';
}

const srcRepoUrl = document.getElementById('srcRepoUrl');
const srcRepoEdit = document.getElementById('srcRepoEdit');
const srcRepoSave = document.getElementById('srcRepoSave');
const srcRepoStatus = document.getElementById('srcRepoStatus');
let srcRepoOriginal = '';

function setSourceRepoEditing(editing){
  if (editing) {
    srcRepoOriginal = srcRepoUrl.value;
    srcRepoUrl.removeAttribute('readonly');
    srcRepoUrl.focus();
    srcRepoEdit.style.display = 'none';
    srcRepoSave.style.display = '';
  } else {
    srcRepoUrl.setAttribute('readonly', '');
    srcRepoSave.style.display = 'none';
    srcRepoEdit.style.display = '';
  }
}

async function loadBotSource(){
  const row = document.getElementById('srcStatusRow');
  const text = document.getElementById('srcStatusText');
  try {
    const data = await getJSON('/api/admin/bot-source');
    srcRepoUrl.value = data.repositoryUrl || '';
    srcRepoOriginal = srcRepoUrl.value;
    setSourceRepoEditing(false);
    const configured = !!data.configured;
    row.className = 'ad-tpl-status ' + (configured ? 'current' : 'stale');
    text.textContent = configured
      ? 'GitHub source ready: ' + (data.fullName || data.repositoryUrl) + ' · ' + data.branch + ' · commit ' + String(data.commitSha || '').slice(0, 7) + '.'
      : 'No GitHub repository is configured. Save a valid repository URL before users can deploy bots.';
    srcRepoStatus.className = 'cs-note' + (configured ? ' good' : '');
    srcRepoStatus.textContent = configured
      ? 'Repository access verified. New deployments use commit ' + String(data.commitSha || '').slice(0, 7) + ' on ' + (data.branch || 'the default branch') + '.'
      : 'New deployments will use the saved repository. The URL is checked for access before it is stored.';
  } catch (err) {
    row.className = 'ad-tpl-status stale';
    text.textContent = 'Could not load the bot source repository: ' + (err.message || 'error');
    srcRepoStatus.className = 'cs-note warn';
    srcRepoStatus.textContent = err.message || 'Could not load the repository setting.';
  }
}

srcRepoEdit.addEventListener('click', () => setSourceRepoEditing(true));
srcRepoSave.addEventListener('click', async () => {
  const repositoryUrl = srcRepoUrl.value.trim();
  if (!repositoryUrl) { srcRepoStatus.className = 'cs-note warn'; srcRepoStatus.textContent = 'Enter a GitHub repository URL first.'; srcRepoUrl.focus(); return; }
  srcRepoSave.disabled = true;
  srcRepoStatus.className = 'cs-note';
  srcRepoStatus.textContent = 'Checking GitHub access and saving…';
  try {
    const data = await postJSON('/api/admin/bot-source/repository', { repositoryUrl });
    srcRepoUrl.value = data.url;
    srcRepoOriginal = data.url;
    setSourceRepoEditing(false);
    srcRepoStatus.className = 'cs-note good';
    srcRepoStatus.textContent = 'Repository verified and saved: ' + data.fullName + ' · ' + data.branch + ' · commit ' + String(data.commitSha || '').slice(0, 7) + '.';
    showToast('GitHub repository saved.');
    await loadBotSource();
  } catch (err) {
    srcRepoStatus.className = 'cs-note warn';
    srcRepoStatus.textContent = err.message || 'Could not validate or save that GitHub repository.';
    showToast(err.message || 'Could not save the GitHub repository.');
  } finally { srcRepoSave.disabled = false; }
});
srcRepoUrl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !srcRepoUrl.hasAttribute('readonly')) srcRepoSave.click();
  if (e.key === 'Escape' && !srcRepoUrl.hasAttribute('readonly')) { srcRepoUrl.value = srcRepoOriginal; setSourceRepoEditing(false); }
});

async function loadBotApiKeyStatus(){
  const row = document.getElementById('botApiKeyStatusRow');
  const text = document.getElementById('botApiKeyStatusText');
  try {
    const data = await getJSON('/api/admin/bots/api-key');
    row.className = 'ad-tpl-status' + (data.configured ? ' current' : ' stale');
    text.textContent = data.configured
      ? 'Developer API key saved — kept server-side.'
      : 'Developer API key not set — API-backed bot commands will not work.';
  } catch {
    row.className = 'ad-tpl-status stale';
    text.textContent = 'Could not check the developer API key setting.';
  }
}

const botApiKeyForm = document.getElementById('botApiKeyForm');
document.getElementById('botApiKeyEditBtn').addEventListener('click', () => {
  botApiKeyForm.hidden = !botApiKeyForm.hidden;
  if (!botApiKeyForm.hidden) document.getElementById('botApiKeyInput').focus();
});
document.getElementById('botApiKeyCancelBtn').addEventListener('click', () => {
  botApiKeyForm.reset();
  botApiKeyForm.hidden = true;
});
botApiKeyForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const input = document.getElementById('botApiKeyInput');
  const button = document.getElementById('botApiKeySaveBtn');
  const apiKey = input.value.trim();
  if (!apiKey) { showToast('Enter your developer API key first.'); input.focus(); return; }
  button.disabled = true;
  const original = button.textContent;
  button.innerHTML = '<span class="ad-spinner"></span> Saving…';
  try {
    await postJSON('/api/admin/bots/api-key', { apiKey });
    botApiKeyForm.reset();
    botApiKeyForm.hidden = true;
    await loadBotApiKeyStatus();
    showToast('Developer API key saved for new deployments and bot restarts.');
  } catch (err) {
    showToast(err.message || 'Could not save the developer API key.');
  } finally {
    button.disabled = false;
    button.textContent = original;
  }
});
loadBotApiKeyStatus();

async function loadBotsUsers(){
  const list = document.getElementById('botsUsersList');
  const countEl = document.getElementById('botsUsersCount');
  try {
    const data = await getJSON('/api/admin/bots/users');
    const users = data.users || [];
    countEl.style.display = users.length ? '' : 'none';
    countEl.textContent = String(users.length);
    if (!users.length) { list.innerHTML = '<div class="ad-empty">No one has deployed a bot yet.</div>'; return; }
    list.innerHTML = '';
    users.forEach((u) => list.appendChild(renderBotUserRow(u)));
  } catch (err) {
    list.innerHTML = '<div class="ad-empty">Could not load bot deployments.</div>';
  }
}

const BOT_STATUS_LABELS = {
  downloading: 'Downloading', extracting: 'Extracting', installing: 'Installing', starting: 'Starting',
  pairing: 'Awaiting pairing', connected: 'Connected', reconnecting: 'Reconnecting', stopped: 'Stopped',
  crashed: 'Crashed', needs_repair: 'Needs re-pair', disconnected: 'Disconnected',
};
const BOT_RUNNING_STATUSES = ['downloading', 'extracting', 'installing', 'starting', 'pairing', 'connected', 'reconnecting'];

function renderBotCard(bot, targetUid){
  const card = document.createElement('div');
  card.className = 'ad-bot-card';
  card.dataset.id = bot.id;

  const head = document.createElement('div');
  head.className = 'ad-bot-card-head';
  const name = document.createElement('div');
  name.className = 'ad-bot-card-name';
  name.textContent = bot.label || 'Bot';
  const badge = document.createElement('div');
  badge.className = 'ad-bot-badge b-' + bot.status;
  badge.textContent = BOT_STATUS_LABELS[bot.status] || bot.status;
  head.appendChild(name);
  head.appendChild(badge);

  const meta = document.createElement('div');
  meta.className = 'ad-bot-card-meta';
  meta.textContent = 'Number: ' + (bot.phoneNumber || '-') + ' · ' + (bot.planLabel || 'Free') + (bot.expiresAt ? ' · expires ' + new Date(bot.expiresAt).toLocaleString() : '') + (bot.sourceVersion ? ' · bot v' + bot.sourceVersion : '') + (bot.lastError ? ' · ' + bot.lastError : '');

  const actions = document.createElement('div');
  actions.className = 'ad-bot-card-actions';
  const running = BOT_RUNNING_STATUSES.includes(bot.status);

  if (running) {
    const stopBtn = document.createElement('button');
    stopBtn.type = 'button';
    stopBtn.className = 'ad-modal-btn ghost';
    stopBtn.textContent = 'Stop';
    stopBtn.addEventListener('click', () => runBotAction(bot.id, targetUid, 'stop', stopBtn));
    actions.appendChild(stopBtn);
  }

  const restartBtn = document.createElement('button');
  restartBtn.type = 'button';
  restartBtn.className = 'ad-modal-btn ghost';
  restartBtn.textContent = 'Restart';
  restartBtn.addEventListener('click', () => runBotAction(bot.id, targetUid, 'restart', restartBtn));

  const delBtn = document.createElement('button');
  delBtn.type = 'button';
  delBtn.className = 'ad-modal-btn danger';
  delBtn.textContent = 'Delete';
  delBtn.addEventListener('click', () => runBotAction(bot.id, targetUid, 'delete', delBtn));

  const logsBtn = document.createElement('button');
  logsBtn.type = 'button';
  logsBtn.className = 'ad-modal-btn ghost';
  logsBtn.textContent = 'Logs';
  const logsBox = document.createElement('pre');
  logsBox.style.cssText = 'display:none;max-height:220px;overflow:auto;font-size:.68rem;white-space:pre-wrap;word-break:break-all;background:rgba(0,0,0,.25);padding:8px;border-radius:8px;margin-top:8px';
  logsBtn.addEventListener('click', async () => {
    if (logsBox.style.display === 'block') { logsBox.style.display = 'none'; return; }
    logsBox.textContent = 'Loading…'; logsBox.style.display = 'block';
    try { const d = await getJSON('/api/admin/bots/' + bot.id + '/logs'); logsBox.textContent = (d.logs || []).map((l) => l.l).join('\\n') || 'No logs.'; }
    catch (err) { logsBox.textContent = err.message || 'Could not load logs.'; }
  });

  actions.appendChild(logsBtn);
  actions.appendChild(restartBtn);
  actions.appendChild(delBtn);

  card.appendChild(head);
  card.appendChild(meta);
  card.appendChild(actions);
  card.appendChild(logsBox);
  return card;
}

async function refreshBotsModal(targetUid){
  const list = document.getElementById('botsModalList');
  try {
    const data = await getJSON('/api/admin/bots/users/' + targetUid);
    const bots = data.bots || [];
    if (!bots.length) { list.innerHTML = '<div class="ad-empty">No deployments left for this user.</div>'; return; }
    list.innerHTML = '';
    bots.forEach((bot) => list.appendChild(renderBotCard(bot, targetUid)));
  } catch (err) {
    list.innerHTML = '<div class="ad-empty">Could not load this user&#39;s deployments.</div>';
  }
}

async function runBotAction(botId, targetUid, act, btn){
  const confirmText = {
    stop: ['Stop this bot?', 'It stays deployed, the owner can restart it later without re-pairing.'],
    restart: ['Restart this bot?', 'This reconnects using its saved session. No new pairing code is needed unless that session is no longer valid.'],
    delete: ['Delete this deployment?', 'This stops the bot and permanently removes it. This cannot be undone.'],
  }[act];
  const ok = await askConfirm(confirmText[0], confirmText[1]);
  if (!ok) return;
  btn.disabled = true;
  const original = btn.innerHTML;
  btn.innerHTML = '<span class="ad-spinner"></span>';
  try {
    if (act === 'stop') await postJSON('/api/admin/bots/' + botId + '/stop');
    else if (act === 'restart') await postJSON('/api/admin/bots/' + botId + '/restart');
    else if (act === 'delete') await deleteReq('/api/admin/bots/' + botId);
    await refreshBotsModal(targetUid);
    loadBotsUsers();
  } catch (err) {
    showToast(err.message || 'Could not do that.');
    btn.disabled = false;
    btn.innerHTML = original;
  }
}

function openBotsOverlay(uid, displayName){
  document.getElementById('botsModalSub').textContent = displayName + "'s deployments. Tap an action to manage.";
  document.getElementById('botsModalList').innerHTML = '<div class="sk-stack"><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div></div>';
  document.getElementById('botsOverlay').classList.add('show');
  refreshBotsModal(uid);
}

document.getElementById('botsModalCloseBtn').addEventListener('click', () => {
  document.getElementById('botsOverlay').classList.remove('show');
});

(async function initHero(){
  try {
    const me = await getJSON('/api/admin/me');
    const avatar = document.getElementById('adAvatar');
    if (me.photoURL) {
      avatar.style.backgroundImage = 'url(' + me.photoURL + ')';
      avatar.textContent = '';
    } else {
      avatar.textContent = (((me.firstName || '')[0] || '') + ((me.lastName || '')[0] || '')) || 'A';
    }
    document.getElementById('adName').innerHTML =
      '<span>' + esc(((me.firstName || me.lastName) ? ((me.firstName || '') + ' ' + (me.lastName || '')).trim() : ('@' + me.username))) + '</span>' + esVbMark(VERIFIED_BADGE, me);
  } catch (err) {
    document.getElementById('adName').textContent = 'Admin';
  }
})();

async function loadStorage(){
  const list = document.getElementById('storageList');
  try {
    const data = await getJSON('/api/admin/system/storage');
    const REFERENCE_MB = 1024;
    const pct = Math.min((data.usedMB / REFERENCE_MB) * 100, 100);
    const warn = data.usedMB >= 500;
    list.innerHTML =
      '<div class="ad-storage-row">' +
        '<div class="ad-storage-label"><span>' + data.usedMB + ' MB used</span>' +
        '<span class="ad-storage-amt">' + data.activeDeployments + ' active deployment' + (data.activeDeployments === 1 ? '' : 's') + '</span></div>' +
        '<div class="ad-storage-track"><div class="ad-storage-fill' + (warn ? ' warn' : '') + '" style="width:' + pct + '%"></div></div>' +
        '<div class="ad-storage-sub" style="font-size:.72rem;color:var(--muted);margin-top:6px">Disk used by downloaded bot templates and saved sessions.</div>' +
      '</div>';
  } catch (err) {
    list.innerHTML = '<div class="ad-empty">Could not load storage info.</div>';
  }
}

const DBU_GRAD = '<defs><linearGradient id="dbuGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#00E0FF"/><stop offset="1" stop-color="#7c5cff"/></linearGradient></defs>';
let dbuData = null;
let dbuTimer = null;
let dbuTick = null;

function dbuColor(p){ return p >= 85 ? '#FF3B5C' : (p >= 60 ? '#FFC53D' : 'url(#dbuGrad)'); }
function dbuNum(n){ return Number(n || 0).toLocaleString(); }

function dbuRenderMini(){
  const el = document.getElementById('dbUsageMini');
  if (!dbuData) return;
  const r = dbuData.reads;
  el.innerHTML =
    '<div class="dbu-mini">' +
      '<div class="dbu-mini-ring"><svg viewBox="0 0 200 200">' + DBU_GRAD +
        '<circle cx="100" cy="100" r="84" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="18"/>' +
        '<circle cx="100" cy="100" r="84" fill="none" stroke="' + dbuColor(r.percent) + '" stroke-width="18" stroke-linecap="round" pathLength="100" stroke-dasharray="' + r.percent + ' 100"/>' +
      '</svg><div class="dbu-mini-pct">' + Math.round(r.percent) + '%</div></div>' +
      '<div style="min-width:0;flex:1"><div style="font-size:.85rem;font-weight:700">' + dbuNum(r.used) + ' / ' + dbuNum(r.limit) + ' reads</div>' +
      '<div style="font-size:.74rem;color:var(--muted);margin-top:3px">' + dbuNum(r.left) + ' left today</div></div>' +
    '</div>';
}

function dbuBar(label, o){
  const warn = o.percent >= 85;
  return '<div class="ad-storage-row"><div class="ad-storage-label"><span>' + label + '</span>' +
    '<span class="ad-storage-amt">' + dbuNum(o.used) + ' / ' + dbuNum(o.limit) + '</span></div>' +
    '<div class="ad-storage-track"><div class="ad-storage-fill' + (warn ? ' warn' : '') + '" style="width:' + o.percent + '%"></div></div></div>';
}

function dbuRenderBody(){
  const body = document.getElementById('dbUsageBody');
  if (!dbuData) return;
  const r = dbuData.reads;
  const col = dbuColor(r.percent);
  body.innerHTML =
    '<div class="dbu-gauge"><svg viewBox="0 0 200 200">' + DBU_GRAD +
      '<g class="dbu-spin"><circle cx="100" cy="100" r="96" fill="none" stroke="rgba(0,224,255,.45)" stroke-width="2" stroke-dasharray="2 9" stroke-linecap="round"/></g>' +
      '<circle cx="100" cy="100" r="78" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="14"/>' +
      '<circle class="dbu-prog" id="dbuProg" cx="100" cy="100" r="78" fill="none" stroke="' + col + '" stroke-width="14" stroke-linecap="round" pathLength="100" stroke-dasharray="0 100"/>' +
      '<g class="dbu-orbit"><circle cx="100" cy="4" r="4.5" fill="#00E0FF"/></g>' +
    '</svg><div class="dbu-center"><div class="dbu-pct">' + r.percent + '%</div><div class="dbu-pct-sub">reads used</div></div></div>' +
    '<div class="dbu-stats">' +
      '<div class="dbu-stat"><b>' + dbuNum(r.used) + '</b><span>Used</span></div>' +
      '<div class="dbu-stat"><b>' + dbuNum(r.left) + '</b><span>Left</span></div>' +
      '<div class="dbu-stat"><b>' + dbuNum(r.limit) + '</b><span>Daily limit</span></div>' +
    '</div>' +
    dbuBar('Writes', dbuData.writes) + dbuBar('Deletes', dbuData.deletes) +
    '<div class="dbu-reset">Resets in <b id="dbuResetText">--:--:--</b></div>';
  requestAnimationFrame(function(){
    const p = document.getElementById('dbuProg');
    if (p) p.setAttribute('stroke-dasharray', r.percent + ' 100');
  });
  dbuUpdateReset();
}

function dbuUpdateReset(){
  const el = document.getElementById('dbuResetText');
  if (!el || !dbuData) return;
  const ms = Math.max(0, dbuData.resetAt - Date.now());
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000);
  el.textContent = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

async function loadDbUsage(){
  try {
    dbuData = await getJSON('/api/admin/system/db-usage');
    dbuRenderMini();
    if (document.getElementById('dbUsageOverlay').classList.contains('show')) dbuRenderBody();
  } catch (err) {
    const msg = (err && err.message) ? err.message : 'Could not load database usage.';
    document.getElementById('dbUsageMini').innerHTML = '<div class="ad-empty">' + esc(msg) + '</div>';
    if (!dbuData) document.getElementById('dbUsageBody').innerHTML = '<div class="ad-empty">' + esc(msg) + '</div>';
  }
}

function dbuClose(){
  document.getElementById('dbUsageOverlay').classList.remove('show');
  clearInterval(dbuTimer); clearInterval(dbuTick);
}
document.getElementById('dbUsageHeader').addEventListener('click', function(){
  document.getElementById('dbUsageCard').classList.toggle('open');
});
document.getElementById('dbUsageOpenBtn').addEventListener('click', function(){
  document.getElementById('dbUsageOverlay').classList.add('show');
  dbuRenderBody();
  loadDbUsage();
  clearInterval(dbuTimer); clearInterval(dbuTick);
  dbuTimer = setInterval(loadDbUsage, 30000);
  dbuTick = setInterval(dbuUpdateReset, 1000);
});
document.getElementById('dbUsageCloseBtn').addEventListener('click', dbuClose);
document.getElementById('dbUsageOverlay').addEventListener('click', function(e){
  if (e.target === this) dbuClose();
});

let mtHour = 12;
let mtMinute = 0;
let mtActiveHand = 'hour';
let mtLiveTimer = null;
let mtUntil = null;
let mtMode = 'maintenance';

const mtClock = document.getElementById('mtClock');
const mtHandHour = document.getElementById('mtHandHour');
const mtHandMin = document.getElementById('mtHandMin');
const mtDigHour = document.getElementById('mtDigHour');
const mtDigMin = document.getElementById('mtDigMin');
const mtMeridiem = document.getElementById('mtMeridiem');
const mtDateInput = document.getElementById('mtDate');
const mtPreview = document.getElementById('mtPreview');
const maintenanceOverlay = document.getElementById('maintenanceOverlay');
const maintenanceMsg = document.getElementById('maintenanceMsg');

function mtPad(n){ return String(n).padStart(2, '0'); }

function mtRenderHands(){
  const hourDeg = ((mtHour % 12) * 30) + (mtMinute * 0.5);
  const minDeg = mtMinute * 6;
  mtHandHour.style.transform = 'rotate(' + hourDeg + 'deg)';
  mtHandMin.style.transform = 'rotate(' + minDeg + 'deg)';
  const h12 = mtHour % 12 === 0 ? 12 : mtHour % 12;
  if (document.activeElement !== mtDigHour) mtDigHour.value = mtPad(h12);
  if (document.activeElement !== mtDigMin) mtDigMin.value = mtPad(mtMinute);
  mtMeridiem.textContent = mtHour < 12 ? 'AM' : 'PM';
  mtUpdatePreview();
}

function mtSetActiveHand(hand){
  mtActiveHand = hand;
  document.querySelectorAll('.mt-hand-tab').forEach((t) => t.classList.toggle('active', t.dataset.hand === hand));
}

function mtTargetDate(){
  if (!mtDateInput.value) return null;
  const parts = mtDateInput.value.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  return new Date(parts[0], parts[1] - 1, parts[2], mtHour, mtMinute, 0, 0);
}

function mtUpdatePreview(){
  const target = mtTargetDate();
  if (!target) {
    mtPreview.className = 'mt-preview';
    mtPreview.textContent = 'Pick an end date to see the countdown.';
    return;
  }
  const remain = target.getTime() - Date.now();
  if (remain < 60000) {
    mtPreview.className = 'mt-preview err';
    mtPreview.textContent = 'That time has already passed. Pick a later time.';
    return;
  }
  const d = Math.floor(remain / 86400000);
  const h = Math.floor((remain % 86400000) / 3600000);
  const m = Math.floor((remain % 3600000) / 60000);
  const s = Math.floor((remain % 60000) / 1000);
  mtPreview.className = 'mt-preview';
  const mtLabel = mtMode === 'giveawayClose' ? 'Entries stay open for' : (mtMode === 'giveawayDraw' ? 'Winner is picked in' : 'Maintenance will run for');
  mtPreview.innerHTML = mtLabel + ' <b>' + d + 'd ' + mtPad(h) + 'h ' + mtPad(m) + 'm ' + mtPad(s) + 's</b><br>' +
    (mtMode === 'giveawayClose' || mtMode === 'giveawayDraw' ? 'At ' : 'Ends ') + target.toLocaleString([], { weekday:'short', day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' });
}

function mtAngleFromEvent(ev){
  const rect = mtClock.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const px = (ev.touches ? ev.touches[0].clientX : ev.clientX) - cx;
  const py = (ev.touches ? ev.touches[0].clientY : ev.clientY) - cy;
  let deg = Math.atan2(px, -py) * (180 / Math.PI);
  if (deg < 0) deg += 360;
  return deg;
}

function mtApplyAngle(deg){
  if (mtActiveHand === 'min') {
    mtMinute = Math.round(deg / 6) % 60;
  } else {
    const wasPm = mtHour >= 12;
    let h = Math.round(deg / 30) % 12;
    if (h === 0) h = 12;
    let h24 = h % 12;
    if (wasPm) h24 += 12;
    mtHour = h24;
  }
  mtRenderHands();
}

let mtDragging = false;
function mtPickHandFromEvent(ev){
  const rect = mtClock.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const px = (ev.touches ? ev.touches[0].clientX : ev.clientX) - cx;
  const py = (ev.touches ? ev.touches[0].clientY : ev.clientY) - cy;
  const dist = Math.hypot(px, py);
  mtSetActiveHand(dist < rect.width * 0.33 ? 'hour' : 'min');
}
function mtDragStart(ev){
  mtDragging = true;
  mtPickHandFromEvent(ev);
  mtApplyAngle(mtAngleFromEvent(ev));
  ev.preventDefault();
}
function mtDragMove(ev){
  if (!mtDragging) return;
  mtApplyAngle(mtAngleFromEvent(ev));
  ev.preventDefault();
}
function mtDragEnd(){ mtDragging = false; }

mtClock.addEventListener('mousedown', mtDragStart);
mtClock.addEventListener('touchstart', mtDragStart, { passive: false });
window.addEventListener('mousemove', mtDragMove);
window.addEventListener('touchmove', mtDragMove, { passive: false });
window.addEventListener('mouseup', mtDragEnd);
window.addEventListener('touchend', mtDragEnd);

document.querySelectorAll('.mt-hand-tab').forEach((tab) => {
  tab.addEventListener('click', () => mtSetActiveHand(tab.dataset.hand));
});

mtMeridiem.addEventListener('click', () => {
  mtHour = (mtHour + 12) % 24;
  mtRenderHands();
});

function mtCommitHourInput(){
  let v = parseInt(mtDigHour.value.replace(/[^0-9]/g, ''), 10);
  if (!Number.isFinite(v)) v = mtHour % 12 === 0 ? 12 : mtHour % 12;
  v = Math.min(12, Math.max(1, v));
  const isPm = mtHour >= 12;
  let h24 = v % 12;
  if (isPm) h24 += 12;
  mtHour = h24;
  mtDigHour.value = mtPad(v);
  mtRenderHands();
}

function mtCommitMinuteInput(){
  let v = parseInt(mtDigMin.value.replace(/[^0-9]/g, ''), 10);
  if (!Number.isFinite(v)) v = mtMinute;
  mtMinute = Math.min(59, Math.max(0, v));
  mtDigMin.value = mtPad(mtMinute);
  mtRenderHands();
}

mtDigHour.addEventListener('focus', () => { mtSetActiveHand('hour'); mtDigHour.select(); });
mtDigMin.addEventListener('focus', () => { mtSetActiveHand('min'); mtDigMin.select(); });
mtDigHour.addEventListener('input', () => { if (mtDigHour.value.length >= 2) mtCommitHourInput(); });
mtDigMin.addEventListener('input', () => { if (mtDigMin.value.length >= 2) mtCommitMinuteInput(); });
mtDigHour.addEventListener('blur', mtCommitHourInput);
mtDigMin.addEventListener('blur', mtCommitMinuteInput);
[mtDigHour, mtDigMin].forEach((el) => {
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter') el.blur(); });
});

mtDateInput.addEventListener('input', mtUpdatePreview);
mtDateInput.addEventListener('change', mtUpdatePreview);

function mtRenderLive(until){
  const wrap = document.getElementById('maintenanceLiveCountdown');
  const text = document.getElementById('maintenanceLiveText');
  if (mtLiveTimer) { clearInterval(mtLiveTimer); mtLiveTimer = null; }
  if (!until) { wrap.style.display = 'none'; return; }
  wrap.style.display = 'flex';
  const paint = () => {
    const remain = Math.max(0, until - Date.now());
    const d = Math.floor(remain / 86400000);
    const h = Math.floor((remain % 86400000) / 3600000);
    const m = Math.floor((remain % 3600000) / 60000);
    const s = Math.floor((remain % 60000) / 1000);
    text.textContent = mtPad(d) + 'd ' + mtPad(h) + ':' + mtPad(m) + ':' + mtPad(s);
    if (remain <= 0) {
      clearInterval(mtLiveTimer);
      mtLiveTimer = null;
      loadMaintenanceStatus();
    }
  };
  paint();
  mtLiveTimer = setInterval(paint, 1000);
}

async function loadPushStatus(){
  const line = document.getElementById('pushStatusLine');
  try {
    const data = await getJSON('/api/admin/push/stats');
    if (!data.enabled) {
      line.textContent = 'Push is not configured on the server yet.';
    } else {
      line.textContent = data.subscribers + ' subscriber' + (data.subscribers === 1 ? '' : 's') + ' can receive push notifications.';
    }
  } catch (err) {
    line.textContent = 'Could not load subscriber count.';
  }
}
loadPushStatus();
document.getElementById('pushSendBtn').addEventListener('click', async () => {
  const btn = document.getElementById('pushSendBtn');
  const msg = document.getElementById('pushMsg');
  const title = document.getElementById('pushTitleInput').value.trim();
  const body = document.getElementById('pushBodyInput').value.trim();
  const url = document.getElementById('pushUrlInput').value.trim() || '/';
  msg.className = 'ad-modal-msg';
  msg.textContent = '';
  if (!title || !body) {
    msg.className = 'ad-modal-msg err';
    msg.textContent = 'Title and message are required.';
    return;
  }
  btn.disabled = true;
  btn.textContent = 'Sending...';
  try {
    const result = await postJSON('/api/admin/push/broadcast', { title, body, url });
    msg.className = 'ad-modal-msg ok';
    msg.textContent = 'Sent to ' + result.inApp.sent + ' of ' + result.inApp.total + ' users. Push delivered to ' + result.push.sent + ' device' + (result.push.sent === 1 ? '' : 's') + '.';
    document.getElementById('pushTitleInput').value = '';
    document.getElementById('pushBodyInput').value = '';
    document.getElementById('pushUrlInput').value = '';
    loadPushStatus();
  } catch (err) {
    msg.className = 'ad-modal-msg err';
    msg.textContent = err.message || 'Could not send broadcast.';
  } finally {
    btn.disabled = false;
    btn.textContent = 'Send to all users';
  }
});
async function loadMaintenanceStatus(){
  const label = document.getElementById('maintenanceStatusLabel');
  const sub = document.getElementById('maintenanceStatusSub');
  try {
    const data = await getJSON('/api/admin/maintenance');
    mtUntil = data.until || null;
    if (data.maintenanceMode) {
      label.textContent = 'Maintenance is ON';
      sub.textContent = 'Verified users and your admin account still have full access.';
    } else {
      label.textContent = 'Site is live';
      sub.textContent = 'Tap the clock to schedule maintenance. Verified users and you keep full access.';
    }
    mtRenderLive(data.maintenanceMode ? mtUntil : null);
  } catch (err) {
    label.textContent = 'Could not load status.';
  }
}


document.getElementById('maintenanceOpenBtn').addEventListener('click', () => {
  mtMode = 'maintenance';
  document.getElementById('mtModalTitle').textContent = 'Schedule Maintenance';
  document.getElementById('mtModalSub').textContent = 'Drag the hands to set the time the site should come back, then pick the date.';
  document.getElementById('mtPageFieldWrap').style.display = 'none';
  const now = new Date();
  mtHour = now.getHours();
  mtMinute = now.getMinutes();
  mtSetActiveHand('hour');
  mtDateInput.value = now.getFullYear() + '-' + mtPad(now.getMonth() + 1) + '-' + mtPad(now.getDate());
  mtDateInput.min = now.getFullYear() + '-' + mtPad(now.getMonth() + 1) + '-' + mtPad(now.getDate());
  maintenanceMsg.className = 'ad-modal-msg';
  maintenanceMsg.textContent = '';
  mtRenderHands();
  maintenanceOverlay.classList.add('show');
});


(function(){
  var overlay = document.getElementById('cnOverlay');
  var card = document.getElementById('cnCard');
  var results = document.getElementById('cnResults');
  var cur = null, timer = null;
  var SPIN = '<span class="ad-spinner"></span>';
  function askConfirm(title, text, yesLabel){
    return new Promise(function(resolve){
      var ov = document.getElementById('cnConfirm');
      var yes = document.getElementById('cnConfirmYes');
      var no = document.getElementById('cnConfirmNo');
      document.getElementById('cnConfirmTitle').textContent = title;
      document.getElementById('cnConfirmText').textContent = text;
      yes.textContent = yesLabel || 'Confirm';
      function done(v){ ov.classList.remove('show'); yes.onclick = null; no.onclick = null; ov.onclick = null; resolve(v); }
      yes.onclick = function(){ done(true); };
      no.onclick = function(){ done(false); };
      ov.onclick = function(e){ if (e.target === ov) done(false); };
      ov.classList.add('show');
    });
  }
  function openFor(uid, label){
    cur = { uid: uid, label: label };
    card.innerHTML =
      '<div class="cn-title">' + esc(label) + '</div>' +
      '<div class="cn-sub">Give free coins (up to 10 per person in 24 hours). They get a popup saying you gifted them.</div>' +
      '<div class="cn-amts">' + [1,2,5,10].map(function(n){ return '<button type="button" class="cn-amt" data-amt="' + n + '">' + n + '</button>'; }).join('') + '</div>' +
      '<div class="cn-h">Store purchases</div><div id="cnPurchases"><div class="cn-load">' + SPIN + ' Loading purchases</div></div>' +
      '<button type="button" class="cn-close" id="cnClose">Close</button>';
    overlay.classList.add('show');
    loadPurchases();
  }
  function loadPurchases(){
    var box = document.getElementById('cnPurchases');
    getJSON('/api/admin/coins/purchases?uid=' + encodeURIComponent(cur.uid)).then(function(d){
      if (!d.purchases.length) { box.innerHTML = '<div class="ad-hint">No request-boost purchases found.</div>'; return; }
      box.innerHTML = d.purchases.map(function(p){
        var when = new Date(p.timestamp).toLocaleDateString();
        var right = p.refundable ? '<button type="button" class="cn-refund" data-seq="' + p.seq + '">Refund ' + p.coins + '</button>' : '';
        return '<div class="cn-p"><div>' + esc(p.label) + ' · ' + (p.product === 'devapi' ? 'Developer API' : 'Live TV API') + '<small>' + p.coins + ' coins · ' + when + (p.refundable ? '' : ' · ' + esc(p.reason)) + '</small></div>' + right + '</div>';
      }).join('');
    }).catch(function(err){ box.innerHTML = '<div class="ad-hint">' + esc(err.message) + '</div>'; });
  }
  card.addEventListener('click', function(e){
    var t = e.target;
    if (t.id === 'cnClose') { overlay.classList.remove('show'); return; }
    if (t.classList.contains('cn-amt')) {
      t.classList.add('cn-busy');
      postJSON('/api/admin/coins/gift', { uid: cur.uid, amount: Number(t.getAttribute('data-amt')) })
        .then(function(d){ showToast('Sent ' + d.amount + ' coins.'); t.classList.remove('cn-busy'); })
        .catch(function(err){ showToast(err.message); t.classList.remove('cn-busy'); });
    } else if (t.classList.contains('cn-refund')) {
      askConfirm('Refund this purchase?', 'The coins go back to the account and the extra requests are removed.', 'Refund').then(function(ok){
        if (!ok) return;
        t.classList.add('cn-busy');
        postJSON('/api/admin/coins/refund', { uid: cur.uid, seq: Number(t.getAttribute('data-seq')) })
          .then(function(d){ showToast('Refunded ' + d.coins + ' coins.'); loadPurchases(); })
          .catch(function(err){ showToast(err.message); t.classList.remove('cn-busy'); });
      });
    }
  });
  overlay.addEventListener('click', function(e){ if (e.target === overlay) overlay.classList.remove('show'); });
  document.getElementById('cnMine').addEventListener('click', function(){ openFor('me', 'My account'); });
  results.addEventListener('click', function(e){
    var b = e.target.closest('.cn-user');
    if (b) openFor(b.getAttribute('data-uid'), '@' + b.getAttribute('data-name'));
  });
  document.getElementById('cnSearch').addEventListener('input', function(){
    clearTimeout(timer);
    var q = this.value.trim();
    if (!q) { results.innerHTML = ''; return; }
    results.innerHTML = '<div class="cn-load">' + SPIN + ' Searching</div>';
    timer = setTimeout(function(){
      getJSON('/api/admin/users/search?q=' + encodeURIComponent(q)).then(function(d){
        var rows = d.results || [];
        results.innerHTML = rows.length ? rows.map(function(u){
          var full = ((u.firstName || '') + ' ' + (u.lastName || '')).trim();
          return '<button type="button" class="cn-user" data-uid="' + esc(u.uid) + '" data-name="' + esc(u.username) + '"><span>@' + esc(u.username) + (full ? ' <small>' + esc(full) + '</small>' : '') + '</span><small>Choose</small></button>';
        }).join('') : '<div class="ad-hint">No matching accounts.</div>';
      }).catch(function(){ results.innerHTML = '<div class="ad-hint">Search failed.</div>'; });
    }, 300);
  });
})();


(function(){
  var list = document.getElementById('fcList');
  var scanBtn = document.getElementById('fcScan');
  var fairPlayList = document.getElementById('chessFairPlayList');
  var accountReviewList = document.getElementById('chessAccountReviewList');
  var appealsList = document.getElementById('chessAppealsList');
  var banOv = document.getElementById('fcBanOverlay');
  var banFor = null;
  var SPIN = '<span class="ad-spinner"></span>';
  function ago(ts){ var m = Math.floor((Date.now() - ts) / 60000); if (m < 1) return 'just now'; if (m < 60) return m + ' min ago'; var h = Math.floor(m / 60); if (h < 48) return h + ' h ago'; return Math.floor(h / 24) + ' days ago'; }
  function row(a){
    var banned = a.banActive;
    var badge = banned ? '<span class="fc-badge">Banned</span>' : (a.restricted ? '<span class="fc-badge">Restricted</span>' : (a.reviewed ? '<span class="fc-badge ok">Reviewed</span>' : '<span class="fc-badge">Removed</span>'));
    return '<div class="fc-row" data-id="' + esc(a.id) + '">' +
      '<div class="fc-top"><div><div class="fc-name">@' + esc(a.username || 'unknown') + '</div><div class="fc-time">' + ago(a.detectedAt) + ' · strike ' + (a.strikes || 1) + '</div></div>' + badge + '</div>' +
      '<div class="fc-stats"><div class="fc-stat"><b>' + a.balanceBefore + '</b><span>Had</span></div><div class="fc-stat"><b>' + a.removed + '</b><span>Removed</span></div><div class="fc-stat"><b>' + a.balanceAfter + '</b><span>Balance now</span></div></div>' +
      '<div class="fc-acts"><button type="button" class="danger" data-act="ban">Ban device and account</button>' +
      (a.reviewed ? '' : '<button type="button" data-act="dismiss">Mark reviewed</button>') + '</div></div>';
  }
  function load(){
    list.innerHTML = '<div class="cn-load">' + SPIN + ' Loading</div>';
    Promise.all([getJSON('/api/admin/fake-coins'), getJSON('/api/admin/chess-reviews').catch(function(){ return { reviews: [] }; }), getJSON('/api/admin/chess-fairplay').catch(function(){ return { games: [] }; }), getJSON('/api/admin/chess-fairplay/accounts').catch(function(){ return { accounts: [] }; }), getJSON('/api/admin/chess-appeals?limit=50').catch(function(){ return { appeals: [] }; })]).then(function(res){
      var d = res[0], chess = res[1].reviews || [], fairGames = res[2].games || [];
      var accountRows = res[3].accounts || [], appeals = res[4].appeals || [];
      var html = d.alerts.map(row).join('');
      if (chess.length) {
        html += '<div class="cn-h">Chess game checks (Hard wins)</div>' + chess.map(function(r){
          var label = r.verdict === 'human' ? 'Human moves' : (r.verdict === 'ai' ? 'AI moves' : 'Suspicious');
          var cls = r.verdict === 'human' ? 'fc-badge ok' : 'fc-badge';
          return '<div class="cn-p"><div>@' + esc(r.username || 'unknown') + ' <span class="' + cls + '">' + label + '</span>' +
            '<small>' + (r.agreement == null ? 'no engine check' : r.agreement + '% engine match') + ' · avg ' + Math.round((r.avgMs || 0) / 1000) + 's per move · ' + (r.rewarded ? '+1 coin given' : 'no coin') + ' · ' + ago(r.at) +
            (r.reasons && r.reasons.length ? '<br>' + esc(r.reasons.join('; ')) : '') + '</small></div></div>';
        }).join('');
      }
      if (d.restricted.length) {
        html += '<div class="cn-h">Restricted accounts</div>' + d.restricted.map(function(u){
          return '<div class="cn-p"><div>@' + esc(u.username) + '<small>' + u.coinBalance + ' coins · ' + u.strikes + ' strikes</small></div><button type="button" class="cn-refund" data-lift="' + esc(u.uid) + '">Lift</button></div>';
        }).join('');
      }
      list.innerHTML = html || '<div class="ad-hint" style="padding:12px 0">No fake coins found.</div>';
      if (fairPlayList) {
        fairPlayList.innerHTML = fairGames.length ? '<div class="chess-fairplay-scroll" aria-label="Chess investigation cases; scroll to review the remaining cases"><table class="chess-fairplay-table"><thead><tr><th>Game</th><th>Player signals</th><th>Decision</th><th>Actions</th></tr></thead>' + fairGames.map(function(g){
          var playerSummaries = [];
          var playerEvidenceRows = [];
          Object.keys(g.players || {}).forEach(function(uid){
            var p = g.players[uid] || {};
            var evidence = (p.evidence || []).map(function(x){
              if (x.type === 'engine_correlation') return 'Engine correlation ' + x.value + '% (' + x.analyzedMoves + ' meaningful moves; ' + (x.exactMatches || 0) + ' exact best, ' + (x.alternativeApprovedMoves || 0) + ' alternative engine-approved; ' + (x.insufficientEvidence ? 'insufficient evidence' : 'sample target reached') + ')';
              if (x.type === 'leading_engine_candidates') return 'Stockfish top-four choices ' + x.topFourRate + '%; within 1 pawn of best on ' + x.within100CpRate + '% (' + x.analyzedPositions + ' sampled positions; review signal only)';
              if (x.type === 'thinking_time') return 'Thinking-time support only: ' + Math.round(x.averageMs / 1000) + 's overall; simple moves ' + (x.simpleAverageMs == null ? 'unavailable' : Math.round(x.simpleAverageMs / 100) / 10 + 's') + ' (' + x.simpleMoves + '); difficult positions ' + (x.difficultAverageMs == null ? 'unavailable' : Math.round(x.difficultAverageMs / 100) / 10 + 's') + ' (' + x.difficultMoves + '); quick difficult moves ' + (x.difficultFastRate == null ? 'unavailable' : x.difficultFastRate + '%');
              if (x.type === 'average_thinking_time') return 'Average move time ' + Math.round(x.valueMs / 1000) + 's';
              if (x.type === 'page_visibility') return 'Page left/returned ' + x.awayCount + ' times (' + Math.round((x.awayDurationMs || 0) / 1000) + 's away; context only)';
              if (x.type === 'historical_correlation') return 'History: ' + x.games + ' rated games; prior mean engine correlation ' + x.priorMeanPercent + '%; repeated elevated pattern ' + (x.repeatedlyElevated ? 'yes' : 'no') + '; change ' + (x.currentChangePercentagePoints == null ? 'n/a' : x.currentChangePercentagePoints + ' points (context only)');
              if (x.type === 'historical_change') return 'Correlation changed from ' + x.priorMeanCorrelation + '% over ' + x.previousGames + ' prior games';
              return esc(x.type || 'Evidence');
            }).join(' · ') || 'No qualifying evidence';
            var cpLoss = p.centipawnLoss != null && Number.isFinite(Number(p.centipawnLoss)) ? Number(p.centipawnLoss) + ' cp average' : 'unavailable';
            var classification = p.investigationClassification || p.classification || 'INSUFFICIENT_EVIDENCE';
            var confidence = Number(p.confidenceIndicator == null ? p.score || 0 : p.confidenceIndicator);
            playerSummaries.push('<div class="fc-player-summary"><b>Player ID: ' + esc(uid) + ' <span class="fc-badge">' + esc(classification) + '</span></b><small>Engine correlation ' + (p.engineCorrelation == null ? 'unavailable' : Math.round(Number(p.engineCorrelation) * 100) + '%') + ' · confidence ' + confidence + '/100 · ' + cpLoss + ' · ' + Number(p.meaningfulSampledMoves || p.engineAnalyzedMoves || 0) + ' sampled moves</small></div>');
            playerEvidenceRows.push('<div class="fc-player-evidence"><b>Player ID: ' + esc(uid) + ' · ' + esc(classification) + '</b><div>' + esc(evidence) + '</div><div>confidence indicator ' + confidence + '/100 (not a probability) · ' + Number(p.excludedForcedMoves || 0) + ' forced and ' + Number(p.excludedRecaptures || 0) + ' recapture positions excluded · ' + Number(p.moveCount || 0) + ' moves · ' + Math.round(Number(p.averageThinkingMs || 0) / 1000) + 's average thinking</div></div>');
          });
          var playerRows = playerSummaries.join('') || '<div class="fc-player-summary"><small>No player-level signals available.</small></div>';
          var playerEvidence = playerEvidenceRows.join('') || '<div class="fc-player-evidence">No player-level evidence available.</div>';
          var moves = (g.moves || []).map(function(m){ return esc(m.san || m.uci || ''); }).join(' ');
          var comparisons = (g.moves || []).filter(function(m){ return m.engineBestMove || m.engineAlternatives; }).map(function(m){
            var played = esc(m.uci || m.san || 'unknown'), best = esc(m.engineBestMove || 'unavailable');
            var alternatives = (m.engineAlternatives || []).map(function(a){ return '#' + Number(a.rank || 0) + ' ' + esc(a.move || '') + ' ' + (a.scoreCp == null ? 'score unavailable' : Number(a.scoreCp) + ' cp'); }).join(', ');
            var loss = m.centipawnLoss == null ? 'unavailable' : Number(m.centipawnLoss) + ' cp (' + esc(m.centipawnLossSource || 'engine regret') + ')';
            return '<div class="chess-fairplay-evidence"><b>Ply ' + (Number(m.ply) + 1) + '</b> · played ' + played + ' · Stockfish best ' + best + ' · ' + (m.engineMatch ? 'exact best move' : m.engineCandidateRank > 1 ? 'alternative move' : 'not a top-four match') + ' · rank ' + (m.engineCandidateRank == null ? 'outside MultiPV' : Number(m.engineCandidateRank)) + ' · loss ' + loss + ' · difficulty ' + (m.positionDifficulty == null ? 'n/a' : Number(m.positionDifficulty) + '/100') + ' · think ' + (Number(m.thinkMs || 0) ? Math.round(Number(m.thinkMs) / 100) / 10 + 's' : 'n/a') + (m.exclusionReason ? ' · excluded: ' + esc(m.exclusionReason) : '') + (alternatives ? '<br>Stockfish alternatives: ' + alternatives : '') + '</div>';
          }).join('') || '<div class="chess-fairplay-evidence">No sampled Stockfish move comparisons are available for this game.</div>';
          var gid = esc(g.id || g.gameId);
          var canConfirm = !g.friendly && g.confirmationEligible === true;
          var action = g.decision === 'confirmed' ? '<button type="button" data-fair-action="reverse" data-fair-review="' + gid + '">Reverse decision</button>' : (g.decision === 'cleared' ? '' : (canConfirm ? '<button type="button" data-fair-action="confirm" data-fair-review="' + gid + '">Confirm after evidence review</button>' : '') + '<button type="button" data-fair-action="clear" data-fair-review="' + gid + '">Clear case</button>');
          var state = g.decision || (g.reviewed ? 'Reviewed' : 'Needs review');
          return '<tbody class="fc-row"><tr class="fc-main"><td><div class="fc-name">Game ID ' + esc(g.gameId || g.id) + '</div><div class="fc-time">' + new Date(Number(g.endedAt) || 0).toLocaleString() + '</div><div class="fc-time">' + esc(g.gameMode || 'chess') + ' · ' + (g.friendly ? 'FRIENDLY · UNRATED' : 'RATED') + '</div></td><td>' + playerRows + '</td><td><span class="fc-badge' + (g.decision === 'cleared' || g.reviewed ? ' ok' : '') + '">' + esc(state) + '</span></td><td>' + (action ? '<div class="fc-acts">' + action + '</div>' : '<span class="fc-time">No action needed</span>') + '</td></tr><tr class="fc-detail"><td colspan="4"><details class="chess-fairplay-evidence"><summary>Inspect move-by-move Stockfish evidence and player signals</summary>' + playerEvidence + comparisons + '<div class="chess-fairplay-evidence"><b>Recorded move history:</b> ' + (moves || 'No recorded moves') + '</div></details></td></tr></tbody>';
        }).join('') + '</table></div>' : '<div class="ad-hint" style="padding:12px 0">No completed multiplayer chess games have review records yet.</div>';
      }
      if (accountReviewList) {
        accountReviewList.innerHTML = accountRows.length ? accountRows.map(function(a){
          return '<div class="fc-row"><div class="fc-top"><div><div class="fc-name">Player ID ' + esc(a.uid) + '</div><div class="fc-time">' + Number(a.gamesInWindow || 0) + ' recent recorded games · ' + Number(a.opponentCount || 0) + ' opponents</div></div><span class="fc-badge">Admin review only</span></div>' +
            '<div class="fc-player-evidence">' + (a.signals || []).map(function(s){ return '<div>' + esc(s) + '</div>'; }).join('') +
            (a.gameIds && a.gameIds.length ? '<div>Related game IDs: ' + a.gameIds.map(esc).join(', ') + '</div>' : '') +
            '<div>Last recorded game: ' + (a.lastSeen ? new Date(Number(a.lastSeen)).toLocaleString() : 'unavailable') + '</div></div></div>';
        }).join('') : '<div class="ad-hint" style="padding:12px 0">No account-level review signals in the recent bounded window.</div>';
      }
      if (appealsList) {
        appealsList.innerHTML = appeals.length ? appeals.map(function(a){
          var statusLabel = a.status === 'approved' ? 'Approved' : a.status === 'rejected' ? 'Rejected' : 'Under review';
          var statusOptions = [['under_review','Under review'],['approved','Approved'],['rejected','Rejected']].map(function(x){ return '<option value="' + x[0] + '"' + (a.status === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('');
          return '<div class="fc-row" data-appeal-game="' + esc(a.gameId) + '" data-appeal-uid="' + esc(a.appellantUid) + '">' +
            '<div class="fc-top"><div><div class="fc-name">Game ' + esc(a.gameId) + '</div><div class="fc-time">Player ' + esc(a.appellantUid) + ' · ' + esc(a.category || 'other') + ' · ' + (a.createdAt ? new Date(Number(a.createdAt)).toLocaleString() : 'time unavailable') + '</div></div><span class="fc-badge' + (a.status === 'approved' ? ' ok' : '') + '">' + statusLabel + '</span></div>' +
            '<div class="fc-player-evidence">' + esc(a.reason || '') + '</div><div class="fc-acts"><button type="button" data-appeal-inspect>Inspect full game record</button><select data-appeal-status aria-label="Appeal status">' + statusOptions + '</select><button type="button" data-appeal-update>Save status</button></div><div data-appeal-detail hidden></div></div>';
        }).join('') : '<div class="ad-hint" style="padding:12px 0">No player-submitted Chess appeals are awaiting review.</div>';
      }
    }).catch(function(err){ list.innerHTML = '<div class="ad-hint">' + esc(err.message) + '</div>'; });
  }
  if (fairPlayList) fairPlayList.addEventListener('click', function(e){
    var b = e.target.closest('[data-fair-review]');
    if (!b) return;
    if (b.getAttribute('data-fair-action') === 'confirm' && !b.closest('.fc-row').querySelector('details.chess-fairplay-evidence').open) { showToast('Open and review the Stockfish evidence before confirming.'); return; }
    b.classList.add('cn-busy');
    var action = b.getAttribute('data-fair-action') || 'reviewed';
    postJSON('/api/admin/chess-fairplay/' + encodeURIComponent(b.getAttribute('data-fair-review')) + '/' + action, {}).then(function(){ showToast('Fair-play decision updated.'); load(); }).catch(function(err){ showToast(err.message); b.classList.remove('cn-busy'); });
  });
  if (appealsList) appealsList.addEventListener('click', function(e){
    var b = e.target.closest('[data-appeal-inspect], [data-appeal-update]');
    if (!b) return;
    var rowEl = b.closest('[data-appeal-game]');
    if (!rowEl) return;
    var gameId = rowEl.getAttribute('data-appeal-game'), uid = rowEl.getAttribute('data-appeal-uid');
    if (b.hasAttribute('data-appeal-inspect')) {
      var detail = rowEl.querySelector('[data-appeal-detail]');
      detail.hidden = false;
      detail.innerHTML = '<div class="cn-load">' + SPIN + ' Loading the stored game record</div>';
      getJSON('/api/admin/chess-appeals/' + encodeURIComponent(gameId) + '/' + encodeURIComponent(uid)).then(function(d){
        detail.innerHTML = '<details class="chess-fairplay-evidence" open><summary>Full recorded game record · ' + esc(d.game.gameMode || 'Chess') + (d.game.friendly ? ' · Friendly' : ' · Rated') + '</summary><pre style="white-space:pre-wrap;word-break:break-word;max-height:360px;overflow:auto;margin-top:8px;font-size:.67rem">' + esc(JSON.stringify(d.game, null, 2)) + '</pre></details>';
      }).catch(function(err){ detail.textContent = err.message || 'Could not load the game record.'; });
      return;
    }
    b.classList.add('cn-busy');
    var status = rowEl.querySelector('[data-appeal-status]').value;
    postJSON('/api/admin/chess-appeals/' + encodeURIComponent(gameId) + '/' + encodeURIComponent(uid), { status: status }).then(function(){ showToast('Appeal status updated. No rating was changed.'); load(); }).catch(function(err){ showToast(err.message); b.classList.remove('cn-busy'); });
  });
  list.addEventListener('click', function(e){
    var b = e.target.closest('button');
    if (!b) return;
    var rowEl = b.closest('.fc-row');
    if (b.getAttribute('data-act') === 'ban') { banFor = rowEl.getAttribute('data-id'); banOv.classList.add('show'); }
    else if (b.getAttribute('data-act') === 'dismiss') {
      b.classList.add('cn-busy');
      postJSON('/api/admin/fake-coins/' + encodeURIComponent(rowEl.getAttribute('data-id')) + '/dismiss', {}).then(load).catch(function(err){ showToast(err.message); b.classList.remove('cn-busy'); });
    } else if (b.getAttribute('data-lift')) {
      b.classList.add('cn-busy');
      postJSON('/api/admin/fake-coins/unrestrict/' + encodeURIComponent(b.getAttribute('data-lift')), {}).then(function(){ showToast('Restriction lifted.'); load(); }).catch(function(err){ showToast(err.message); b.classList.remove('cn-busy'); });
    }
  });
  banOv.addEventListener('click', function(e){
    if (e.target === banOv || e.target.id === 'fcBanCancel') { banOv.classList.remove('show'); return; }
    var b = e.target.closest('.cn-amt');
    if (!b || !banFor) return;
    b.classList.add('cn-busy');
    postJSON('/api/admin/fake-coins/' + encodeURIComponent(banFor) + '/ban', { hours: Number(b.getAttribute('data-h')) })
      .then(function(d){ b.classList.remove('cn-busy'); banOv.classList.remove('show'); showToast('Banned. ' + d.devicesBlocked + ' device' + (d.devicesBlocked === 1 ? '' : 's') + ' blocked.'); load(); })
      .catch(function(err){ b.classList.remove('cn-busy'); showToast(err.message); });
  });
  scanBtn.addEventListener('click', function(){
    scanBtn.classList.add('cn-busy');
    postJSON('/api/admin/fake-coins/scan', {}).then(function(d){
      scanBtn.classList.remove('cn-busy');
      showToast(d.skipped ? 'A check is already running.' : 'Checked ' + d.scanned + ' accounts, found ' + d.found + '.');
      load();
    }).catch(function(err){ scanBtn.classList.remove('cn-busy'); showToast(err.message); });
  });
  load();
  if (location.hash === '#fake-coins') {
    setTimeout(function(){ var c = document.getElementById('fakeCoinsCard'); c.scrollIntoView({ behavior: 'smooth', block: 'start' }); c.classList.add('flash'); }, 500);
  }
})();

(function(){
  var list = document.getElementById('weeklyActivitySignalList');
  var refresh = document.getElementById('weeklyActivityRefresh');
  if (!list || !refresh) return;
  function ago(ts){ var m = Math.max(0, Math.floor((Date.now() - Number(ts || 0)) / 60000)); if (m < 1) return 'just now'; if (m < 60) return m + ' min ago'; var h = Math.floor(m / 60); if (h < 48) return h + ' h ago'; return Math.floor(h / 24) + ' days ago'; }
  function label(code){
    return ({
      rapid_pulse: 'Rapid repeated heartbeat',
      overlapping_sessions: 'Overlapping activity sessions',
      regular_heartbeat_pattern: 'Unusually regular activity timing',
      repeated_interaction_pattern: 'Repeated automated interaction pattern',
      invalid_activity_challenge: 'Invalid or replayed activity challenge',
      client_supplied_progress: 'Client-supplied progress attempt',
      invalid_session_id: 'Invalid activity session identifier',
      missing_interaction: 'Heartbeat without a recent interaction',
      coin_ledger_mismatch: 'Coin ledger requires review'
    })[code] || 'Activity integrity signal';
  }
  function load(){
    refresh.disabled = true;
    list.innerHTML = '<div class="cn-load"><span class="ad-spinner"></span> Loading</div>';
    getJSON('/api/admin/weekly-activity-abuse').then(function(data){
      var events = data.events || [];
      list.innerHTML = events.length ? events.map(function(event){
        var count = Math.max(1, Number(event.occurrences) || 1);
        return '<div class="cn-p"><div>' + esc(label(event.code)) + '<small>User ' + esc(event.uid || 'unknown') + ' · week ' + esc(event.weekKey || 'unknown') + ' · ' + esc(ago(event.at)) + ' · ' + count + ' signal' + (count === 1 ? '' : 's') + '</small></div></div>';
      }).join('') : '<div class="ad-hint" style="padding:12px 0">No activity signals to review.</div>';
    }).catch(function(error){
      list.innerHTML = '<div class="ad-hint" style="padding:12px 0">' + esc(error.message || 'Could not load activity signals.') + '</div>';
    }).finally(function(){ refresh.disabled = false; });
  }
  refresh.addEventListener('click', load);
  load();
})();

document.getElementById('pageLockOpenBtn').addEventListener('click', () => {
  mtMode = 'pageLock';
  document.getElementById('mtModalTitle').textContent = 'Lock a Page';
  document.getElementById('mtModalSub').textContent = 'Pick a page, then drag the hands to set when it should unlock.';
  document.getElementById('mtPageFieldWrap').style.display = 'flex';
  const now = new Date();
  mtHour = now.getHours();
  mtMinute = now.getMinutes();
  mtSetActiveHand('hour');
  mtDateInput.value = now.getFullYear() + '-' + mtPad(now.getMonth() + 1) + '-' + mtPad(now.getDate());
  mtDateInput.min = now.getFullYear() + '-' + mtPad(now.getMonth() + 1) + '-' + mtPad(now.getDate());
  maintenanceMsg.className = 'ad-modal-msg';
  maintenanceMsg.textContent = '';
  mtRenderHands();
  maintenanceOverlay.classList.add('show');
});

document.getElementById('maintenanceCancelBtn').addEventListener('click', () => {
  maintenanceOverlay.classList.remove('show');
});
maintenanceOverlay.addEventListener('click', (e) => {
  if (e.target === maintenanceOverlay) maintenanceOverlay.classList.remove('show');
});

document.getElementById('maintenanceSetBtn').addEventListener('click', async () => {
  const btn = document.getElementById('maintenanceSetBtn');
  const target = mtTargetDate();
  if (!target) {
    maintenanceMsg.className = 'ad-modal-msg err';
    maintenanceMsg.textContent = 'Pick an end date first.';
    return;
  }
  if (target.getTime() - Date.now() < 60000) {
    maintenanceMsg.className = 'ad-modal-msg err';
    maintenanceMsg.textContent = 'Pick a time at least a minute from now.';
    return;
  }
  if (mtMode === 'giveawayClose' || mtMode === 'giveawayDraw' || mtMode === 'giveawayEditClose' || mtMode === 'giveawayEditDraw') {
    const editing = mtMode === 'giveawayEditClose' || mtMode === 'giveawayEditDraw';
    const closing = mtMode === 'giveawayClose' || mtMode === 'giveawayEditClose';
    if (closing) {
      if (editing) gvEditCloseAt = target.getTime();
      else gvCloseAt = target.getTime();
      if (editing) {
        if (gvEditDrawAt && gvEditDrawAt < gvEditCloseAt) gvEditDrawAt = null;
      } else if (gvDrawAt && gvDrawAt < gvCloseAt) gvDrawAt = null;
    } else {
      const closeAt = editing ? gvEditCloseAt : gvCloseAt;
      if (target.getTime() < closeAt) {
        maintenanceMsg.className = 'ad-modal-msg err';
        maintenanceMsg.textContent = 'Pick a time after the giveaway closes.';
        return;
      }
      if (editing) gvEditDrawAt = target.getTime();
      else gvDrawAt = target.getTime();
    }
    maintenanceOverlay.classList.remove('show');
    if (editing) gvRefreshEditTimeButtons();
    else gvRefreshTimeButtons();
    return;
  }
  if (mtMode === 'pageLock') {
    const pageKey = document.getElementById('mtPageSelect').value;
    if (!pageKey) {
      maintenanceMsg.className = 'ad-modal-msg err';
      maintenanceMsg.textContent = 'Pick a page to lock.';
      return;
    }
    const original = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Setting…';
    try {
      await postJSON('/api/admin/page-locks', { pageKey: pageKey, enabled: true, until: target.getTime() });
      maintenanceOverlay.classList.remove('show');
      showToast('Page locked.');
      loadPageLocksStatus();
    } catch (err) {
      maintenanceMsg.className = 'ad-modal-msg err';
      maintenanceMsg.textContent = err.message || 'Could not lock that page.';
    }
    btn.disabled = false;
    btn.textContent = original;
    return;
  }
  const original = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Setting…';
  try {
    await postJSON('/api/admin/maintenance', { enabled: true, until: target.getTime() });
    maintenanceOverlay.classList.remove('show');
    showToast('Maintenance scheduled.');
    loadMaintenanceStatus();
  } catch (err) {
    maintenanceMsg.className = 'ad-modal-msg err';
    maintenanceMsg.textContent = err.message || 'Could not schedule maintenance.';
  }
  btn.disabled = false;
  btn.textContent = original;
});

async function loadPageLocksStatus(){
  const list = document.getElementById('pageLocksList');
  const optionsList = document.getElementById('mtPageSelectList');
  const hidden = document.getElementById('mtPageSelect');
  const label = document.querySelector('#mtPageSelectBtn span');
  try {
    const data = await getJSON('/api/admin/page-locks');
    optionsList.innerHTML = data.pages.map((p, i) =>
      '<div class="custom-select-option' + (i === 0 ? ' active' : '') + '" data-value="' + p.key + '">' + p.label + '</div>'
    ).join('');
    if (data.pages.length) {
      hidden.value = data.pages[0].key;
      label.textContent = data.pages[0].label;
    }
    const activeKeys = Object.keys(data.active || {});
    if (!activeKeys.length) {
      list.innerHTML = '<div style="font-size:.76rem;color:var(--muted)">No pages are currently locked.</div>';
      return;
    }
    list.innerHTML = activeKeys.map((key) => {
      const entry = data.active[key];
      const pageInfo = data.pages.find((p) => p.key === key);
      const label = pageInfo ? pageInfo.label : key;
      const untilText = entry.until ? new Date(entry.until).toLocaleString() : 'no end time';
      return '<div class="mt-live-countdown" style="display:flex" data-page-key="' + key + '">' +
        '<span class="mt-live-dot"></span>' +
        '<span>' + label + ' locked until <b>' + untilText + '</b></span>' +
        '<button type="button" class="mt-end-btn" data-unlock="' + key + '">Unlock now</button>' +
      '</div>';
    }).join('');
  } catch (err) {
    list.innerHTML = '<div style="font-size:.76rem;color:var(--muted)">Could not load page locks.</div>';
  }
}
document.getElementById('pageLocksList').addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-unlock]');
  if (!btn) return;
  const pageKey = btn.getAttribute('data-unlock');
  btn.disabled = true;
  try {
    await postJSON('/api/admin/page-locks', { pageKey: pageKey, enabled: false });
    showToast('Page unlocked.');
    loadPageLocksStatus();
  } catch (err) {
    showToast(err.message || 'Could not unlock that page.');
    btn.disabled = false;
  }
});
loadPageLocksStatus();


document.getElementById('maintenanceEndBtn').addEventListener('click', async () => {
  const btn = document.getElementById('maintenanceEndBtn');
  btn.disabled = true;
  try {
    await postJSON('/api/admin/maintenance', { enabled: false });
    showToast('Maintenance ended, site is live.');
    loadMaintenanceStatus();
  } catch (err) {
    showToast(err.message || 'Could not end maintenance.');
  }
  btn.disabled = false;
});

let apiAnalyticsRangeValue = '30d';
let apiAnalyticsCursor = null;
let apiAnalyticsLoadId = 0;

function apiAnalyticsStat(label, value){
  return '<div class="api-aa-stat"><div class="api-aa-stat-label">' + escHtml(label) + '</div><div class="api-aa-stat-value">' + escHtml(value) + '</div></div>';
}
function apiAnalyticsCount(value){ return formatCompactNumber(Math.max(0, Number(value) || 0)); }
function apiAnalyticsSigned(value){ const n = Number(value) || 0; return (n < 0 ? '−' : '') + formatCompactNumber(Math.abs(n)); }
function apiAnalyticsName(api){ return api === 'developer' ? 'Developer API' : api === 'movie' ? 'Movie API' : 'Live TV API'; }
function apiAnalyticsEndpointRows(rows){
  if (!rows || !rows.length) return '<div class="ad-empty">No endpoint requests recorded for this range.</div>';
  return rows.map((row) => '<div class="api-aa-row"><span class="api-aa-path">' + escHtml(row.endpoint) + '</span><span class="api-aa-count">' + apiAnalyticsCount(row.requests) + '</span></div>').join('');
}
function apiAnalyticsEventRows(rows, isError){
  if (!rows || !rows.length) return '<div class="ad-empty">' + (isError ? 'No errors recorded for this range.' : 'No API activity recorded for this range.') + '</div>';
  return rows.map((row) => {
    const time = row.at ? new Date(row.at).toLocaleString() : '—';
    const status = Number(row.status) || 0;
    return '<div class="api-aa-row"><span class="api-aa-path' + (isError ? ' api-aa-error' : '') + '">' + escHtml(apiAnalyticsName(row.api)) + ' · ' + escHtml(row.method) + ' ' + escHtml(row.endpoint) + '<br><span style="font-size:.61rem">' + escHtml(time) + ' · ' + (Number(row.durationMs) || 0) + ' ms</span></span><span class="api-aa-count' + (isError ? ' api-aa-error' : '') + '">' + status + '</span></div>';
  }).join('');
}
function apiAnalyticsTrend(series, range){
  if (!series || !series.length || !series.some((point) => point.total > 0)) return '<div class="ad-empty">No API requests recorded yet.</div>';
  const width = 640, height = 170, left = 28, right = 10, top = 14, bottom = 24;
  const maxValue = Math.max(1, ...series.map((point) => Math.max(Number(point.developer) || 0, Number(point.livetv) || 0, Number(point.movie) || 0)));
  const x = (index) => left + (series.length < 2 ? 0 : index * (width - left - right) / (series.length - 1));
  const y = (value) => height - bottom - (Number(value || 0) / maxValue) * (height - top - bottom);
  const dev = series.map((point, index) => x(index).toFixed(1) + ',' + y(point.developer).toFixed(1)).join(' ');
  const tv = series.map((point, index) => x(index).toFixed(1) + ',' + y(point.livetv).toFixed(1)).join(' ');
  const movie = series.map((point, index) => x(index).toFixed(1) + ',' + y(point.movie).toFixed(1)).join(' ');
  const dots = series.length === 1 ? '<circle cx="' + x(0) + '" cy="' + y(series[0].developer) + '" r="4" fill="var(--accent)"/><circle cx="' + x(0) + '" cy="' + y(series[0].livetv) + '" r="4" fill="var(--accent2)"/><circle cx="' + x(0) + '" cy="' + y(series[0].movie) + '" r="4" fill="#a78bfa"/>' : '';
  const labels = '<text x="' + left + '" y="' + (height - 4) + '">' + escHtml(series[0].date) + '</text><text x="' + (width - right) + '" y="' + (height - 4) + '" text-anchor="end">' + escHtml(series[series.length - 1].date) + '</text>';
  const grain = range === 'lifetime' ? 'Monthly' : 'Daily';
  return '<svg viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="' + grain + ' Developer, Live TV, and Movie API request trend"><line x1="' + left + '" y1="' + (height - bottom) + '" x2="' + (width - right) + '" y2="' + (height - bottom) + '" stroke="var(--border-strong)"/><line x1="' + left + '" y1="' + top + '" x2="' + (width - right) + '" y2="' + top + '" stroke="var(--border)"/><polyline points="' + dev + '" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><polyline points="' + tv + '" fill="none" stroke="var(--accent2)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><polyline points="' + movie + '" fill="none" stroke="#a78bfa" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>' + dots + labels + '</svg><div class="api-aa-legend"><span><i style="background:var(--accent)"></i>Developer API</span><span><i style="background:var(--accent2)"></i>Live TV API</span><span><i style="background:#a78bfa"></i>Movie API</span></div>';
}
function renderApiAnalyticsActivity(rows, append){
  const el = document.getElementById('apiAnalyticsActivity');
  if (!append) el.innerHTML = apiAnalyticsEventRows(rows, false);
  else if (rows && rows.length) {
    const html = apiAnalyticsEventRows(rows, false);
    if (el.querySelector('.ad-empty')) el.innerHTML = html;
    else el.insertAdjacentHTML('beforeend', html);
  }
}
async function loadApiAnalytics(range){
  apiAnalyticsRangeValue = range;
  apiAnalyticsCursor = null;
  const loadId = ++apiAnalyticsLoadId;
  document.getElementById('apiAnalyticsTotals').innerHTML = apiAnalyticsStat('Combined requests', '…');
  document.getElementById('apiAnalyticsProducts').innerHTML = '';
  document.getElementById('apiAnalyticsPeriods').innerHTML = '';
  document.getElementById('apiAnalyticsChart').innerHTML = '<div class="ad-empty">Loading…</div>';
  document.getElementById('apiAnalyticsTrendTitle').textContent = range === 'lifetime' ? 'Monthly lifetime request trend' : 'Request trend';
  document.getElementById('apiAnalyticsTopDev').innerHTML = '';
  document.getElementById('apiAnalyticsTopTv').innerHTML = '';
  document.getElementById('apiAnalyticsTopMovie').innerHTML = '';
  document.getElementById('apiAnalyticsNotice').textContent = 'Loading server-recorded API requests and coin-ledger entries…';
  document.getElementById('apiAnalyticsActivity').innerHTML = '<div class="ad-empty">Loading…</div>';
  document.getElementById('apiAnalyticsErrors').innerHTML = '<div class="ad-empty">Loading…</div>';
  document.getElementById('apiAnalyticsMore').style.display = 'none';
  try {
    const data = await getJSON('/api/admin/api-analytics?range=' + encodeURIComponent(range));
    if (loadId !== apiAnalyticsLoadId) return;
    const totals = data.totals || {};
    const apis = data.apis || {};
    const coinLedgerAvailable = !data.coinAccounting || data.coinAccounting.available !== false;
    const coinDisplay = (value) => coinLedgerAvailable ? apiAnalyticsCount(value) : 'Unavailable';
    const signedCoinDisplay = (value) => coinLedgerAvailable ? apiAnalyticsSigned(value) : 'Unavailable';
    document.getElementById('apiAnalyticsTotals').innerHTML = [
      apiAnalyticsStat('Combined requests', apiAnalyticsCount(totals.requests)),
      apiAnalyticsStat('Successful', apiAnalyticsCount(totals.successful)),
      apiAnalyticsStat('Failed', apiAnalyticsCount(totals.failed)),
      apiAnalyticsStat('Movie API quota consumed', apiAnalyticsCount(apis.movie && apis.movie.quotaConsumed)),
      apiAnalyticsStat('Error rate', (Number(totals.errorRate) || 0).toFixed(2) + '%'),
      apiAnalyticsStat('Coins spent on request packs', coinDisplay(totals.coinsSpent) + (coinLedgerAvailable ? ' coins' : '')),
      apiAnalyticsStat('Request-pack refunds', coinDisplay(totals.coinsRefunded) + (coinLedgerAvailable ? ' coins' : '')),
      apiAnalyticsStat('Net API-pack coin consumption', signedCoinDisplay(totals.netCoinsSpent) + (coinLedgerAvailable ? ' coins' : '')),
      apiAnalyticsStat('Admin coins earned from packs', coinDisplay(totals.coinsEarned) + (coinLedgerAvailable ? ' coins' : '')),
      apiAnalyticsStat('Coins charged per request', '0'),
    ].join('');
    document.getElementById('apiAnalyticsProducts').innerHTML = ['developer','livetv','movie'].map((api) => {
      const item = apis[api] || {};
      return '<div class="api-aa-product"><h4>' + apiAnalyticsName(api) + '</h4>' +
        '<div class="api-aa-mini"><span>Selected range requests</span><b>' + apiAnalyticsCount(item.requests) + '</b></div>' +
        '<div class="api-aa-mini"><span>Successful / failed</span><b>' + apiAnalyticsCount(item.successful) + ' / ' + apiAnalyticsCount(item.failed) + '</b></div>' +
        (api === 'movie' ? '<div class="api-aa-mini"><span>Quota-consuming requests</span><b>' + apiAnalyticsCount(item.quotaConsumed) + '</b></div>' : '') +
        '<div class="api-aa-mini"><span>Error rate</span><b>' + (Number(item.errorRate) || 0).toFixed(2) + '%</b></div>' +
        '<div class="api-aa-mini"><span>Today / week / month</span><b>' + apiAnalyticsCount(item.today && item.today.requests) + ' / ' + apiAnalyticsCount(item.week && item.week.requests) + ' / ' + apiAnalyticsCount(item.month && item.month.requests) + '</b></div>' +
        '<div class="api-aa-mini"><span>Request-pack spend / refunds</span><b>' + coinDisplay(item.coinsSpent) + ' / ' + coinDisplay(item.coinsRefunded) + '</b></div>' +
        '<div class="api-aa-mini"><span>Net coin consumption</span><b>' + signedCoinDisplay(item.netCoinsSpent) + '</b></div>' +
        '<div class="api-aa-mini"><span>Admin coins earned from packs</span><b>' + coinDisplay(item.coinsEarned) + '</b></div></div>';
    }).join('');
    document.getElementById('apiAnalyticsPeriods').innerHTML = (data.periods ? ['today','week','month'].map((key) => {
      const item = data.periods[key] || {};
      return apiAnalyticsStat(item.label || key, apiAnalyticsCount(item.requests) + ' requests · ' + apiAnalyticsCount(item.failed) + ' failed');
    }).join('') : '');
    document.getElementById('apiAnalyticsChart').innerHTML = apiAnalyticsTrend(data.series || [], range);
    document.getElementById('apiAnalyticsTopDev').innerHTML = apiAnalyticsEndpointRows(data.topEndpoints && data.topEndpoints.developer);
    document.getElementById('apiAnalyticsTopTv').innerHTML = apiAnalyticsEndpointRows(data.topEndpoints && data.topEndpoints.livetv);
    document.getElementById('apiAnalyticsTopMovie').innerHTML = apiAnalyticsEndpointRows(data.topEndpoints && data.topEndpoints.movie);
    document.getElementById('apiAnalyticsErrors').innerHTML = data.errorsAvailable === false ? '<div class="ad-empty">Recent error records could not be loaded.</div>' : apiAnalyticsEventRows(data.recentErrors || [], true);
    if (data.activityAvailable === false) document.getElementById('apiAnalyticsActivity').innerHTML = '<div class="ad-empty">Recent activity records could not be loaded.</div>';
    else renderApiAnalyticsActivity(data.activity || [], false);
    apiAnalyticsCursor = data.nextActivityCursor || null;
    document.getElementById('apiAnalyticsMore').style.display = apiAnalyticsCursor ? 'block' : 'none';
    const trackingLabel = data.trackingStartedAt ? (range === 'lifetime' ? 'Lifetime since ' : 'Since ') + new Date(data.trackingStartedAt).toLocaleDateString() : (range === 'lifetime' ? 'Lifetime tracking unavailable' : 'Tracking pending');
    const historyLabel = range === 'lifetime' ? 'Recorded history only' : (data.trackingStartedAt ? 'Earlier history unavailable' : 'No earlier history');
    const coinLabel = coinLedgerAvailable ? 'Coins: request-pack totals' : 'Coin totals unavailable (Firestore indexes)';
    document.getElementById('apiAnalyticsNotice').textContent = [trackingLabel, historyLabel, 'Movie quota counts tracked from this release', coinLabel].join(' · ');
  } catch (err) {
    if (loadId !== apiAnalyticsLoadId) return;
    document.getElementById('apiAnalyticsNotice').textContent = err.message || 'Could not load API analytics.';
    document.getElementById('apiAnalyticsTotals').innerHTML = '';
    document.getElementById('apiAnalyticsProducts').innerHTML = '';
    document.getElementById('apiAnalyticsPeriods').innerHTML = '';
    document.getElementById('apiAnalyticsTopDev').innerHTML = '';
    document.getElementById('apiAnalyticsTopTv').innerHTML = '';
    document.getElementById('apiAnalyticsTopMovie').innerHTML = '';
    document.getElementById('apiAnalyticsChart').innerHTML = '<div class="ad-empty">Could not load request trends.</div>';
    document.getElementById('apiAnalyticsErrors').innerHTML = '<div class="ad-empty">Could not load recent errors.</div>';
    document.getElementById('apiAnalyticsActivity').innerHTML = '<div class="ad-empty">Could not load recent API activity.</div>';
    document.getElementById('apiAnalyticsMore').style.display = 'none';
  }
}

async function loadMoreApiActivity(){
  const button = document.getElementById('apiAnalyticsMore');
  if (!apiAnalyticsCursor || button.disabled) return;
  button.disabled = true;
  try {
    const query = new URLSearchParams({ range: apiAnalyticsRangeValue, cursor: apiAnalyticsCursor });
    const data = await getJSON('/api/admin/api-analytics/activity?' + query.toString());
    renderApiAnalyticsActivity(data.events || [], true);
    apiAnalyticsCursor = data.nextCursor || null;
    button.style.display = apiAnalyticsCursor ? 'block' : 'none';
  } catch (err) {
    showToast(err.message || 'Could not load older API activity.');
  }
  button.disabled = false;
}

document.querySelectorAll('#apiAnalyticsRange button').forEach((button) => {
  button.addEventListener('click', () => {
    document.querySelectorAll('#apiAnalyticsRange button').forEach((item) => item.classList.remove('active'));
    button.classList.add('active');
    loadApiAnalytics(button.getAttribute('data-range'));
  });
});
document.getElementById('apiAnalyticsMore').addEventListener('click', loadMoreApiActivity);

let analyticsCurrentRange = '7d';
let analyticsCurrentPanel = 'api';

function showAnalyticsPanel(panel){
  analyticsCurrentPanel = panel === 'site' ? 'site' : 'api';
  const isApi = analyticsCurrentPanel === 'api';
  document.getElementById('apiAnalyticsPanel').style.display = isApi ? 'block' : 'none';
  document.getElementById('siteAnalyticsPanel').style.display = isApi ? 'none' : 'block';
  document.getElementById('analyticsApiTab').classList.toggle('active', isApi);
  document.getElementById('analyticsSiteTab').classList.toggle('active', !isApi);
  document.getElementById('analyticsApiTab').setAttribute('aria-selected', isApi ? 'true' : 'false');
  document.getElementById('analyticsSiteTab').setAttribute('aria-selected', isApi ? 'false' : 'true');
  document.querySelector('.ad-analytics-body').scrollTop = 0;
  if (isApi) loadApiAnalytics(apiAnalyticsRangeValue);
  else loadAnalytics(analyticsCurrentRange);
}

document.getElementById('analyticsApiTab').addEventListener('click', () => showAnalyticsPanel('api'));
document.getElementById('analyticsSiteTab').addEventListener('click', () => showAnalyticsPanel('site'));

document.getElementById('analyticsFabBtn').addEventListener('click', () => {
  document.getElementById('analyticsOverlay').classList.add('show');
  showAnalyticsPanel(analyticsCurrentPanel);
});
document.getElementById('analyticsCloseBtn').addEventListener('click', () => {
  document.getElementById('analyticsOverlay').classList.remove('show');
});
document.querySelectorAll('#analyticsRangeRow .ad-range-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#analyticsRangeRow .ad-range-pill').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    analyticsCurrentRange = btn.getAttribute('data-range');
    loadAnalytics(analyticsCurrentRange);
  });
});

function formatCompactNumber(n) {
  if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
  return String(n);
}

function analyticsPointLabel(point, range) {
  if (range === '24h') {
    const d = new Date(point.label);
    return d.toLocaleTimeString(undefined, { hour: 'numeric' });
  }
  const d = new Date(point.label + 'T00:00:00Z');
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

async function loadAnalytics(range) {
  const emptyEl = document.getElementById('analyticsChartEmpty');
  const canvas = document.getElementById('adAnalyticsCanvas');
  document.getElementById('analyticsViewsTotal').textContent = '...';
  document.getElementById('analyticsVisitorsTotal').textContent = '...';
  try {
    const data = await getJSON('/api/admin/analytics?range=' + range);
    document.getElementById('analyticsViewsTotal').textContent = formatCompactNumber(data.totals.views);
    document.getElementById('analyticsVisitorsTotal').textContent = formatCompactNumber(data.totals.visitors);

    const hasData = data.points.some((p) => p.views > 0 || p.visitors > 0);
    emptyEl.style.display = hasData ? 'none' : 'block';
    canvas.style.display = hasData ? 'block' : 'none';
    if (hasData) drawAnalyticsChart(canvas, data.points, range);

    const topPagesEl = document.getElementById('analyticsTopPages');
    if (!data.topPaths.length) {
      topPagesEl.innerHTML = '<div class="ad-empty">No page views recorded for this range yet.</div>';
    } else {
      topPagesEl.innerHTML = data.topPaths.map((p) =>
        '<div class="ad-toppage-row"><span class="ad-toppage-path">' + escHtml(p.path) + '</span><span class="ad-toppage-count">' + formatCompactNumber(p.count) + '</span></div>'
      ).join('');
    }
  } catch (err) {
    document.getElementById('analyticsViewsTotal').textContent = '--';
    document.getElementById('analyticsVisitorsTotal').textContent = '--';
    emptyEl.textContent = err.message || 'Could not load analytics.';
    emptyEl.style.display = 'block';
    canvas.style.display = 'none';
  }
}

function escHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function drawAnalyticsChart(canvas, points, range) {
  const dpr = window.devicePixelRatio || 1;
  const cssWidth = canvas.parentElement.clientWidth - 16;
  const cssHeight = 220;
  canvas.width = cssWidth * dpr;
  canvas.height = cssHeight * dpr;
  canvas.style.width = cssWidth + 'px';
  canvas.style.height = cssHeight + 'px';
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, cssWidth, cssHeight);

  const padL = 36, padR = 8, padT = 14, padB = 26;
  const plotW = cssWidth - padL - padR;
  const plotH = cssHeight - padT - padB;
  const maxVal = Math.max(1, ...points.map((p) => Math.max(p.views, p.visitors)));
  const stepX = points.length > 1 ? plotW / (points.length - 1) : 0;

  ctx.strokeStyle = 'rgba(255,255,255,.08)';
  ctx.lineWidth = 1;
  ctx.font = '10px Inter, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.textAlign = 'right';
  const gridLines = 4;
  for (let i = 0; i <= gridLines; i++) {
    const y = padT + (plotH / gridLines) * i;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + plotW, y);
    ctx.stroke();
    const val = Math.round(maxVal - (maxVal / gridLines) * i);
    ctx.fillText(formatCompactNumber(val), padL - 8, y + 3);
  }

  function drawLine(key, color, fill) {
    ctx.beginPath();
    points.forEach((p, i) => {
      const x = padL + stepX * i;
      const y = padT + plotH - (p[key] / maxVal) * plotH;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    if (fill) {
      const lastX = padL + stepX * (points.length - 1);
      ctx.lineTo(lastX, padT + plotH);
      ctx.lineTo(padL, padT + plotH);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
      grad.addColorStop(0, color + '33');
      grad.addColorStop(1, color + '02');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.beginPath();
      points.forEach((p, i) => {
        const x = padL + stepX * i;
        const y = padT + plotH - (p[key] / maxVal) * plotH;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  drawLine('views', '#00E0FF', true);
  drawLine('visitors', '#12C48B', false);

  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.textAlign = 'center';
  const labelEvery = Math.max(1, Math.ceil(points.length / 6));
  points.forEach((p, i) => {
    if (i % labelEvery !== 0 && i !== points.length - 1) return;
    const x = padL + stepX * i;
    ctx.fillText(analyticsPointLabel(p, range), x, cssHeight - 6);
  });

  const tooltip = document.getElementById('analyticsTooltip');
  canvas.onmousemove = null;
  canvas.ontouchstart = null;
  function showTooltipAt(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    let idx = Math.round((x - padL) / (stepX || 1));
    idx = Math.max(0, Math.min(points.length - 1, idx));
    const p = points[idx];
    tooltip.style.display = 'block';
    tooltip.style.left = Math.min(cssWidth - 120, Math.max(4, padL + stepX * idx - 40)) + 'px';
    tooltip.style.top = '2px';
    tooltip.innerHTML = analyticsPointLabel(p, range) + '<br>Views: <b>' + p.views + '</b><br>Visitors: <b>' + p.visitors + '</b>';
  }
  canvas.addEventListener('mousemove', (e) => showTooltipAt(e.clientX, e.clientY));
  canvas.addEventListener('mouseleave', () => { tooltip.style.display = 'none'; });
  canvas.addEventListener('touchstart', (e) => { if (e.touches[0]) showTooltipAt(e.touches[0].clientX, e.touches[0].clientY); });
  canvas.addEventListener('touchend', () => { tooltip.style.display = 'none'; });
}

async function loadPromotionalReviews(){
  const list = document.getElementById('promoReviewsList');
  const count = document.getElementById('promoReviewsCount');
  try {
    const data = await getJSON('/api/admin/promotional-reviews');
    const rows = data.reviews || [];
    count.style.display = rows.length ? '' : 'none';
    count.textContent = String(rows.length);
    if (!rows.length) { list.innerHTML = '<div class="ad-empty">No held or blocked posts need review.</div>'; return; }
    list.innerHTML = '';
    rows.forEach(function(row){
      const card = document.createElement('div');
      card.style.cssText = 'padding:12px;border:1px solid var(--border);border-radius:12px;background:var(--card2);margin-bottom:8px';
      const head = document.createElement('div');
      head.style.cssText = 'display:flex;justify-content:space-between;gap:8px;font-size:.78rem;font-weight:700';
      head.textContent = '@' + (row.username || 'unknown');
      const badge = document.createElement('span');
      badge.style.color = row.status === 'blocked' ? 'var(--red)' : '#F5B700';
      badge.textContent = row.status.toUpperCase() + ' · ' + row.score + '%';
      head.appendChild(badge); card.appendChild(head);
      const body = document.createElement('div');
      body.style.cssText = 'font-size:.78rem;line-height:1.45;margin-top:8px;white-space:pre-wrap;overflow-wrap:anywhere';
      body.textContent = row.text || '[image-only post]'; card.appendChild(body);
      if (row.imageDataUrl) { const image = document.createElement('img'); image.src = row.imageDataUrl; image.alt = 'Attached post image'; image.style.cssText = 'display:block;max-width:100%;max-height:180px;border-radius:9px;margin-top:8px;object-fit:cover'; card.appendChild(image); }
      const reasons = document.createElement('div');
      reasons.style.cssText = 'font-size:.7rem;color:var(--muted);line-height:1.45;margin-top:8px';
      reasons.textContent = (row.reasons || []).join(' · ') || 'No textual reason recorded.'; card.appendChild(reasons);
      const actions = document.createElement('div'); actions.style.cssText = 'display:flex;gap:7px;margin-top:10px';
      ['allow','block'].forEach(function(decision){
        const button = document.createElement('button'); button.type='button'; button.className='cn-refund'; button.style.cssText='padding:8px 12px;border-radius:9px;flex:1'; button.textContent=decision === 'allow' ? 'Allow post' : 'Keep blocked';
        button.addEventListener('click', async function(){ button.disabled=true; try { await postJSON('/api/admin/promotional-reviews/' + encodeURIComponent(row.id), { decision: decision }); await loadPromotionalReviews(); showToast(decision === 'allow' ? 'Post allowed.' : 'Post blocked.'); } catch(err) { button.disabled=false; showToast(err.message || 'Could not update review.'); } }); actions.appendChild(button);
      });
      card.appendChild(actions); list.appendChild(card);
    });
  } catch (err) { list.innerHTML = '<div class="ad-empty">Could not load promotional reviews.</div>'; }
}
loadMaintenanceStatus();
loadPromotionalReviews();
loadBonusCodes();
loadTpCodes();
loadMovieApiCodes();
loadWithdrawals();
loadCryptoDeposits();
if (/business=/.test(window.location.hash || '')) bizDeepLink(); else loadBusiness();
loadBusinessPremiumUsers();
if ((window.location.hash||'').includes('business-premium-users')) { document.getElementById('businessPremiumUsers').scrollIntoView({behavior:'smooth'}); }
loadDeviceBans();
loadFaceIds();
gvLoad();
loadCrlog();
loadUsersPage(true);
loadBannedUsers();
loadVerifyPage(true);
loadBotsUsers();
loadBotSource();
loadStorage();
loadDbUsage();

})();
</script>
</body>
</html>`;
}

export function renderAdminLock(cfg) {
  const dashboard = renderAdmin(cfg);
  const faceIdVerification = `<script nonce="__CSP_NONCE__" type="module">
import { captureFaceDescriptor, preloadFaceModels } from '/face-scan.js';
preloadFaceModels();
async function verifyAdminFaceId(){
  try{
    await captureFaceDescriptor({
      requireLiveness:false,
      showCamera:false,
      voice:false,
      verify:async(descriptor,samples)=>{
        const response=await fetch('/api/admin/face-unlock',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({descriptor:[descriptor].concat(samples||[])})});
        const data=await response.json().catch(()=>({}));
        if(!response.ok)throw new Error(data.error||'Face ID could not verify this admin account.');
        return data;
      },
    });
    window.location.replace('/admin');
  }catch(error){
    const toast=document.createElement('div');
    toast.className='ad-toast';
    toast.setAttribute('role','status');
    toast.textContent=(error?.message||'Face ID could not verify this admin account. Please refresh to try again.');
    document.body.appendChild(toast);
    requestAnimationFrame(()=>requestAnimationFrame(()=>toast.classList.add('show')));
    setTimeout(()=>{toast.classList.remove('show');setTimeout(()=>toast.remove(),400);},4000);
  }
}
verifyAdminFaceId();
</script>`;
  return dashboard.replace('</body>', `${faceIdVerification}\n</body>`);
}
