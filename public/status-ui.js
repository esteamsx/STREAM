(function () {
  "use strict";
  if (window.EsStatus) return;

  var BGS = ["#128C7E", "#7c5cff", "#FF3B5C", "#0B84FF", "#E5890A", "#2E7D32", "#8E24AA", "#37474F"];
  var IMG_LIMIT_CHARS = 880000;
  var SLIDE_MS = 5000;
  var GREEN = "#25D366";

  var GLASS_DARK = "linear-gradient(155deg,rgba(255,255,255,.14),rgba(255,255,255,.03) 40%,rgba(255,255,255,.05) 100%),rgba(255,255,255,.06)";
  var GLASS_LIGHT = "linear-gradient(155deg,rgba(255,255,255,.6),rgba(255,255,255,.2) 40%,rgba(255,255,255,.3) 100%)";

  var CSS = [
    ".st-ring{box-shadow:0 0 0 2px var(--dark,#0A0A0F),0 0 0 4.5px " + GREEN + " !important;cursor:pointer}",
    ".st-ring.seen{box-shadow:0 0 0 2px var(--dark,#0A0A0F),0 0 0 4.5px #ffffff !important}",
    ".st-ring.st-inset{position:relative;box-shadow:none !important}",
    ".st-ring.st-inset::after{content:\"\";position:absolute;inset:0;border-radius:50%;border:2px solid " + GREEN + ";box-shadow:inset 0 0 0 2px var(--dark,#0A0A0F);pointer-events:none}",
    ".st-ring.st-inset.seen::after{border-color:#ffffff}",
    ":root[data-theme=\"light\"] .st-ring.st-inset.seen{box-shadow:none !important}",
    ":root[data-theme=\"light\"] .st-ring.st-inset.seen::after{border-color:rgba(120,120,135,.7);box-shadow:inset 0 0 0 2px var(--dark,#F5F6FA)}",
    ":root[data-theme=\"light\"] .st-ring.seen{box-shadow:0 0 0 2px var(--dark,#F5F6FA),0 0 0 4.5px rgba(120,120,135,.6) !important}",
        ".st-hint{position:fixed;right:0;top:50%;transform:translateY(-50%);z-index:250;background:var(--card,#15151F);border:1px solid var(--border-strong,rgba(255,255,255,.13));border-right:none;border-radius:12px 0 0 12px;padding:12px 8px;color:var(--accent,#00E0FF);display:flex;align-items:center;cursor:pointer;box-shadow:-4px 0 18px rgba(0,224,255,.22)}",
    ".st-hint svg{width:16px;height:16px;animation:stHint 1.8s ease-in-out infinite;filter:drop-shadow(0 0 4px rgba(0,224,255,.7))}",
    "@keyframes stHint{0%,100%{transform:translateX(0);opacity:.55}50%{transform:translateX(-3px);opacity:1}}",
    ".st-hint .st-dot{position:absolute;top:6px;left:5px;width:8px;height:8px;border-radius:50%;background:" + GREEN + ";display:none}",
    ".st-hint.has-new .st-dot{display:block}",
        ".st-ov{position:fixed;inset:0;background:rgba(10,10,15,.75);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);display:none;align-items:center;justify-content:center;z-index:9300;padding:24px;font-family:var(--font-body,Inter,-apple-system,sans-serif)}",
    ".st-ov.show{display:flex}",
    ".st-ov.st-over{z-index:9400}",
    ".st-ov.st-top{z-index:9500}",
    ".st-ov.st-sheet-ov{align-items:flex-end;padding:0}",
    ".st-glass{width:100%;max-width:400px;background:" + GLASS_DARK + ";border:1px solid rgba(255,255,255,.22);border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.3);display:flex;flex-direction:column;overflow:hidden;color:var(--text,#F3F3FA)}",
    ":root[data-theme=\"light\"] .st-glass{background:" + GLASS_LIGHT + ";border:1px solid rgba(255,255,255,.65);box-shadow:0 20px 60px rgba(20,20,28,.16),inset 0 1px 0 rgba(255,255,255,.7)}",
    ".st-ov.show .st-glass{animation:stIn .35s var(--ease,cubic-bezier(.22,1,.36,1))}",
    "@keyframes stIn{from{transform:translateX(36px);opacity:0}to{transform:none;opacity:1}}",
    ".st-ov.st-sheet-ov .st-glass{max-width:440px;max-height:72vh;border-radius:20px 20px 0 0;animation:stUp .3s var(--ease,cubic-bezier(.22,1,.36,1))}",
    "@keyframes stUp{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}",
    ".st-panel-card{height:640px;max-height:84vh}",
    ".st-panel{position:fixed;inset:0;z-index:9300;background:rgba(10,10,15,.72);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);color:var(--text,#F3F3FA);transform:translateX(100%);transition:transform .35s cubic-bezier(.22,.61,.36,1);display:flex;flex-direction:column;font-family:var(--font-body,Inter,-apple-system,sans-serif)}",
    ".st-panel.open{transform:none}",
    "@media(prefers-reduced-motion:reduce){.st-ov.show .st-glass,.st-ov.st-sheet-ov .st-glass{animation:none!important}.st-panel{transition:none!important}}",
    ":root[data-theme=\"light\"] .st-panel{background:rgba(244,246,250,.78)}",
    ".st-phd{display:flex;align-items:center;gap:6px;padding:max(14px,env(safe-area-inset-top)) 12px 10px;border-bottom:1px solid var(--border,rgba(255,255,255,.07))}",
    ".st-phd .st-title{flex:1;font-size:1.2rem}",
    ".st-panel .st-list{padding:8px 12px 140px}",
    ".st-fabs{position:absolute;right:18px;bottom:calc(24px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:14px;align-items:flex-end}",
    ".st-fab{width:50px;height:50px;border-radius:16px;border:1px solid rgba(255,255,255,.22);background:" + GLASS_DARK + ";-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);color:var(--text,#F3F3FA);box-shadow:0 8px 24px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.3);display:flex;align-items:center;justify-content:center;cursor:pointer}",
    ".st-fab.main{width:60px;height:60px;border-radius:18px;background:linear-gradient(135deg,#25D366,#128C7E);border:none;color:#fff}",
    ".st-fab svg{width:24px;height:24px}",
    ".st-full{position:fixed;inset:0;z-index:9400;display:flex;flex-direction:column;color:#fff;font-family:var(--font-body,Inter,-apple-system,sans-serif)}",
    ".st-full.glassbg{background:rgba(10,10,15,.8);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}",
    ".st-full .st-top{display:flex;align-items:center;gap:6px;padding:max(12px,env(safe-area-inset-top)) 12px 8px;position:relative;z-index:2}",
    ".st-full .st-top .sp{flex:1}",
    ".st-full .st-x{color:#fff;background:rgba(0,0,0,.28);width:38px;height:38px;border-radius:50%}",
    ".st-text-area{flex:1;display:flex;align-items:center;justify-content:center;padding:20px 28px}",
    ".st-text-area textarea{width:100%;max-height:60vh;background:none;border:0;outline:0;resize:none;color:#fff;text-align:center;font-size:1.7rem;font-weight:600;font-family:var(--font-display,'Space Grotesk',Inter,sans-serif);line-height:1.3}",
    ".st-text-area textarea::placeholder{color:rgba(255,255,255,.7)}",
    ".st-bottom{display:flex;align-items:center;gap:10px;padding:10px 14px calc(14px + env(safe-area-inset-bottom));position:relative;z-index:2}",
    ".st-bottom .st-in{flex:1;background:rgba(0,0,0,.4);border-color:rgba(255,255,255,.22);color:#fff}",
    ".st-bottom .st-in::placeholder{color:rgba(255,255,255,.65)}",
    ".st-bottom .st-send{width:50px;height:50px}",
    ".st-pv{flex:1;display:flex;align-items:center;justify-content:center;min-height:0;padding:0 12px}",
    ".st-pv img{max-width:100%;max-height:100%;object-fit:contain;border-radius:12px}",
    ".st-full.st-vw{background:rgba(5,5,10,.86);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}",
    ".st-hd{display:flex;align-items:center;justify-content:space-between;padding:18px 18px 8px}",
    ".st-title{font-family:var(--font-display,'Space Grotesk',Inter,sans-serif);font-weight:700;font-size:1.02rem}",
    ".st-x{background:transparent;border:none;color:var(--muted,rgba(255,255,255,.42));width:32px;height:32px;border-radius:8px;display:flex;align-items:center;justify-content:center;flex-shrink:0;cursor:pointer;transition:all .2s var(--ease,ease)}",
    ".st-x:hover{color:var(--accent,#00E0FF);background:rgba(0,224,255,.1)}",
    ".st-x svg{width:18px;height:18px}",
    ".st-list{overflow-y:auto;padding:0 10px 10px;flex:1;min-height:0}",
    ".st-label{padding:14px 8px 6px;font-size:.66rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--muted,rgba(255,255,255,.42))}",
    ".st-row{display:flex;align-items:center;gap:12px;padding:9px 8px;border-radius:10px;cursor:pointer;width:100%;background:none;border:0;color:inherit;text-align:left;font:inherit;transition:background .2s var(--ease,ease)}",
    ".st-row:hover{background:rgba(0,224,255,.08)}",
    ".st-av{position:relative;width:46px;height:46px;border-radius:50%;flex-shrink:0;background:linear-gradient(135deg,var(--accent,#00E0FF),var(--accent2,#7c5cff));background-size:cover;background-position:center;color:#04141a;font-family:var(--font-display,'Space Grotesk',Inter,sans-serif);font-weight:700;display:flex;align-items:center;justify-content:center;font-size:.95rem}",
    ".st-av.sm{width:38px;height:38px;font-size:.85rem}",
    ".st-av-plus{position:absolute;right:-3px;bottom:-3px;width:20px;height:20px;border-radius:50%;background:" + GREEN + ";color:#fff;border:2px solid var(--dark,#0A0A0F);display:flex;align-items:center;justify-content:center}",
    ".st-av-plus svg{width:11px;height:11px}",
    ".st-info{flex:1;min-width:0}",
    ".st-name{font-size:.85rem;font-weight:600;display:flex;align-items:center;gap:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".st-sub{font-size:.74rem;color:var(--muted,rgba(255,255,255,.42));margin-top:2px}",
    ".st-empty{padding:26px 14px;text-align:center;color:var(--muted,rgba(255,255,255,.42));font-size:.84rem;line-height:1.5}",
    ".st-actions{display:flex;gap:10px;padding:12px 18px 18px;border-top:1px solid var(--border,rgba(255,255,255,.07))}",
    ".st-btn{flex:1;display:flex;align-items:center;justify-content:center;gap:8px;padding:11px;border-radius:10px;border:none;font-weight:700;font-size:.85rem;font-family:inherit;cursor:pointer;background:linear-gradient(135deg,var(--accent,#00E0FF),var(--accent2,#7c5cff));color:#04141a}",
    ".st-btn.ghost{background:rgba(255,255,255,.06);border:1px solid var(--border-strong,rgba(255,255,255,.13));color:var(--text,#F3F3FA)}",
    ".st-btn:disabled{opacity:.55}",
    ".st-btn svg{width:18px;height:18px}",
    ".st-in{width:100%;background:var(--dark3,#13131C);border:1px solid var(--border-strong,rgba(255,255,255,.13));border-radius:22px;padding:11px 16px;color:var(--text,#F3F3FA);font-size:.88rem;font-family:inherit;outline:0}",
    ".st-in:focus{border-color:var(--accent,#00E0FF)}",
    ".st-body{padding:4px 18px 18px;display:flex;flex-direction:column;gap:14px}",
    ".st-prev{min-height:210px;border-radius:14px;display:flex;align-items:center;justify-content:center;padding:18px;border:1px solid rgba(255,255,255,.18);box-shadow:inset 0 1px 0 rgba(255,255,255,.25)}",
    ".st-prev textarea{width:100%;max-height:40vh;background:none;border:0;outline:0;resize:none;color:#fff;text-align:center;font-size:1.35rem;font-weight:600;font-family:var(--font-display,'Space Grotesk',Inter,sans-serif);line-height:1.3}",
    ".st-prev textarea::placeholder{color:rgba(255,255,255,.7)}",
    ".st-prev img{max-width:100%;max-height:44vh;border-radius:10px;object-fit:contain}",
    ".st-swatches{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}",
    ".st-sw{width:26px;height:26px;border-radius:50%;border:2px solid transparent;cursor:pointer;padding:0}",
    ".st-sw.on{border-color:var(--text,#F3F3FA);box-shadow:0 0 0 2px rgba(0,224,255,.45)}",
        ".st-ov.st-viewer-ov{padding:12px;background:rgba(10,10,15,.82)}",
    ".st-story{position:relative;width:100%;max-width:420px;height:min(88vh,780px);border-radius:18px;overflow:hidden;border:1px solid rgba(255,255,255,.22);box-shadow:0 20px 60px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.3);background:rgba(0,0,0,.4);color:#fff}",
    ".st-bars{position:absolute;top:0;left:0;right:0;display:flex;gap:4px;padding:max(10px,env(safe-area-inset-top)) 10px 0;z-index:3}",
    ".st-bar{flex:1;height:3px;border-radius:2px;background:rgba(255,255,255,.3);overflow:hidden}",
    ".st-bar i{display:block;height:100%;width:0;background:#fff}",
    ".st-vhead{position:absolute;top:calc(max(10px,env(safe-area-inset-top)) + 4px);left:0;right:0;display:flex;align-items:center;gap:10px;padding:10px 12px;z-index:3;background:linear-gradient(rgba(0,0,0,.55),transparent)}",
    ".st-vhead .meta{flex:1;min-width:0}",
    ".st-vhead .nm{font-weight:600;font-size:.88rem}",
    ".st-vhead .tm{font-size:.72rem;opacity:.85}",
    ".st-vhead .st-x{color:#fff}",
    ".st-stage{position:absolute;inset:0;display:flex;align-items:center;justify-content:center}",
    ".st-stage img{max-width:100%;max-height:100%;object-fit:contain}",
    ".st-stage .txt{padding:90px 26px;text-align:center;font-family:var(--font-display,'Space Grotesk',Inter,sans-serif);font-size:1.6rem;font-weight:600;line-height:1.3;white-space:pre-wrap;word-break:break-word;max-width:100%}",
    ".st-cap{position:absolute;left:0;right:0;bottom:70px;text-align:center;padding:26px 18px 12px;background:linear-gradient(transparent,rgba(0,0,0,.65));font-size:.95rem;white-space:pre-wrap;word-break:break-word;z-index:2}",
    ".st-tap{position:absolute;top:84px;bottom:84px;z-index:1}",
    ".st-tap.l{left:0;width:35%}.st-tap.r{right:0;width:65%}",
    ".st-lnk{pointer-events:auto;-webkit-tap-highlight-color:transparent}",
    ".st-lnk-plain{color:#7fe9ff;text-decoration:underline;text-underline-offset:3px;word-break:break-all}",
    ".st-lnk-btn{display:inline-flex;align-items:center;gap:6px;margin:6px 4px;padding:9px 18px;border-radius:999px;background:linear-gradient(90deg,var(--accent,#00E0FF),var(--accent2,#7c5cff));color:#04141a;font-weight:700;font-size:.9rem;line-height:1.2;text-decoration:none;word-break:normal;box-shadow:0 8px 22px rgba(0,0,0,.35),inset 0 0 0 1px rgba(255,255,255,.28)}",
    ".st-lnk-btn svg{width:16px;height:16px;flex-shrink:0}",
    ".es-emoji{display:inline-block;font-family:'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif;font-size:1.18em;line-height:1;vertical-align:-.14em;font-style:normal;font-weight:400;margin:0 .04em;filter:drop-shadow(0 1px 1.5px rgba(0,0,0,.3))}",
    ".es-emoji-xl{font-size:2.4em}",
    ".st-lnk-btn:active{transform:scale(.96)}",
    ".st-linkbtn{display:none;align-items:center;gap:6px;flex-shrink:0;height:44px;padding:0 14px;border-radius:22px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.4);color:#fff;font-size:.78rem;font-weight:600;cursor:pointer}",
    ".st-linkbtn.show{display:inline-flex}",
    ".st-linkbtn svg{width:16px;height:16px}",
    ".st-vf{width:15px;height:15px;flex-shrink:0;margin-left:4px;vertical-align:-2px}",
    ".st-cr{display:flex;flex-direction:column}",
    ".st-cr-stage{flex:1;min-height:0;position:relative;display:flex;align-items:center;justify-content:center;padding:8px 12px;touch-action:none;user-select:none;-webkit-user-select:none}",
    ".st-cr-wrap{position:relative;overflow:hidden;line-height:0}",
    ".st-cr-wrap canvas{display:block}",
    ".st-cr-box{position:absolute;border:2px solid #fff;box-shadow:0 0 0 9999px rgba(0,0,0,.58);cursor:move;touch-action:none}",
    ".st-cr-box::before,.st-cr-box::after{content:\"\";position:absolute;inset:0;pointer-events:none;background:linear-gradient(rgba(255,255,255,.35),rgba(255,255,255,.35)) 33.33% 0/1px 100% no-repeat,linear-gradient(rgba(255,255,255,.35),rgba(255,255,255,.35)) 66.66% 0/1px 100% no-repeat}",
    ".st-cr-box::after{background:linear-gradient(rgba(255,255,255,.35),rgba(255,255,255,.35)) 0 33.33%/100% 1px no-repeat,linear-gradient(rgba(255,255,255,.35),rgba(255,255,255,.35)) 0 66.66%/100% 1px no-repeat}",
    ".st-cr-h{position:absolute;width:30px;height:30px;touch-action:none}",
    ".st-cr-h::after{content:\"\";position:absolute;width:18px;height:18px;border:4px solid #fff}",
    ".st-cr-h.tl{left:-6px;top:-6px}.st-cr-h.tl::after{left:0;top:0;border-right:0;border-bottom:0}",
    ".st-cr-h.tr{right:-6px;top:-6px}.st-cr-h.tr::after{right:0;top:0;border-left:0;border-bottom:0}",
    ".st-cr-h.bl{left:-6px;bottom:-6px}.st-cr-h.bl::after{left:0;bottom:0;border-right:0;border-top:0}",
    ".st-cr-h.br{right:-6px;bottom:-6px}.st-cr-h.br::after{right:0;bottom:0;border-left:0;border-top:0}",
    ".st-cr-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 14px calc(14px + env(safe-area-inset-bottom))}",
    ".st-cr-chips{display:flex;gap:6px;overflow-x:auto;flex:1;min-width:0}",
    ".st-cr-chip{flex-shrink:0;height:34px;padding:0 12px;border-radius:17px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.4);color:#fff;font-size:.74rem;font-weight:600;cursor:pointer}",
    ".st-cr-chip.on{background:#25D366;border-color:#25D366;color:#04141a}",
    ".st-cr-rot{width:40px;height:40px;border-radius:50%;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.4);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0}",
    ".st-cr-rot svg{width:19px;height:19px}",
    ".st-vfoot{position:absolute;left:0;right:0;bottom:0;z-index:3;background:linear-gradient(transparent,rgba(0,0,0,.5))}",
    ".st-send-bar{display:flex;align-items:center;gap:10px;padding:10px 14px 14px}",
    ".st-send-bar .st-in{background:rgba(0,0,0,.4);border-color:rgba(255,255,255,.22);color:#fff}",
    ".st-send-bar .st-in::placeholder{color:rgba(255,255,255,.65)}",
    ".st-send{width:42px;height:42px;border-radius:50%;border:0;flex-shrink:0;background:linear-gradient(135deg,var(--accent,#00E0FF),var(--accent2,#7c5cff));color:#04141a;display:flex;align-items:center;justify-content:center;cursor:pointer}",
    ".st-send:disabled{opacity:.5}",
    ".st-send svg{width:18px;height:18px}",
    ".st-views-btn{display:flex;align-items:center;gap:8px;margin:0 auto;padding:14px 20px 16px;background:none;border:0;color:#fff;font-size:.85rem;font-weight:600;font-family:inherit;cursor:pointer}",
    ".st-views-btn svg{width:18px;height:18px}",
    ".st-tabs{display:flex;border-bottom:1px solid var(--border,rgba(255,255,255,.07))}",
    ".st-tab{flex:1;padding:14px;background:none;border:0;border-bottom:2px solid transparent;color:var(--muted,rgba(255,255,255,.42));font-weight:700;font-size:.85rem;cursor:pointer;font-family:inherit}",
    ".st-tab.on{color:var(--text,#F3F3FA);border-bottom-color:var(--accent,#00E0FF)}",
    ".st-like{background:none;border:0;color:var(--muted,rgba(255,255,255,.42));width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0}",
    ".st-like svg{width:19px;height:19px}",
    ".st-like.on{color:#FF3B5C}",
    ".st-like.on svg{fill:#FF3B5C}",
    ".st-cmt{font-size:.84rem;margin-top:3px;white-space:pre-wrap;word-break:break-word}",
    ".st-confirm{padding:22px 20px;text-align:center}",
    ".st-confirm p{font-size:.9rem;margin-bottom:16px}",
    ".st-toast{position:fixed;left:50%;bottom:calc(var(--bnav-h,0px) + 28px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:9700;background:var(--card2,#1B1B27);border:1px solid var(--border-strong,rgba(255,255,255,.13));border-radius:12px;padding:11px 16px;font-size:.82rem;color:var(--text,#F3F3FA);box-shadow:0 12px 32px rgba(0,0,0,.5);max-width:88vw;text-align:center;font-family:var(--font-body,Inter,sans-serif)}"
  ].join("\n");

  var ICONS = {
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 007.07 0l2.83-2.83a5 5 0 00-7.07-7.07l-1.41 1.41"/><path d="M14 11a5 5 0 00-7.07 0L4.1 13.83a5 5 0 007.07 7.07l1.41-1.41"/></svg>',
    chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 6l-6 6 6 6M15 6l6 6-6 6"/></svg>',
    out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6"/><path d="M15 3h6v6"/><path d="M10 14L21 3"/></svg>',
    verified: '<svg class="st-vf" viewBox="0 0 24 24" aria-label="Verified"><path fill="#00E0FF" d="M12 2l2.2 1.8 2.9-.6.9 2.8 2.8.9-.6 2.9L22 12l-1.8 2.2.6 2.9-2.8.9-.9 2.8-2.9-.6L12 22l-2.2-1.8-2.9.6-.9-2.8-2.8-.9.6-2.9L2 12l1.8-2.2-.6-2.9 2.8-.9.9-2.8 2.9.6z"/><path fill="none" stroke="#04141a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M8.3 12.2l2.4 2.3 4.7-5.1"/></svg>',
    rotate: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 11-3-6.7"/><path d="M21 3v6h-6"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M15 18l-6-6 6-6"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" d="M18 6L6 18M6 6l12 12"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path stroke-linecap="round" d="M12 5v14M5 12h14"/></svg>',
    pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 20h9M16.5 3.5a2.12 2.12 0 013 3L7 19l-4 1 1-4z"/></svg>',
    cam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path stroke-linejoin="round" d="M4 8a2 2 0 012-2h1.5l1-1.5h7l1 1.5H18a2 2 0 012 2v10a2 2 0 01-2 2H6a2 2 0 01-2-2z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 21l21-9L2 3v7l15 2-15 2z"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0l-1 14a2 2 0 01-2 2H7a2 2 0 01-2-2L4 6"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path stroke-linecap="round" stroke-linejoin="round" d="M12 21s-7.5-4.6-9.5-9.2C1.1 8.4 3 5 6.4 5c2 0 3.4 1.1 4.1 2.3h3C14.2 6.1 15.6 5 17.6 5 21 5 22.9 8.4 21.5 11.8 19.5 16.4 12 21 12 21z"/></svg>',
    palette: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="10" r="1.2" fill="currentColor"/><circle cx="12" cy="7.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="10" r="1.2" fill="currentColor"/></svg>'
  };

  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === "class") el.className = attrs[k];
      else if (k === "html") el.innerHTML = attrs[k];
      else if (k === "text") el.textContent = attrs[k];
      else if (k === "style") el.style.cssText = attrs[k];
      else el.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) el.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return el;
  }

  function api(url, opts) {
    opts = opts || {};
    var init = { method: opts.method || "GET", credentials: "same-origin", headers: {} };
    if (opts.body) { init.headers["Content-Type"] = "application/json"; init.body = JSON.stringify(opts.body); }
    return fetch(url, init).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) throw new Error(d.error || "Request failed");
        return d;
      });
    });
  }

  function toast(msg) {
    var t = h("div", { class: "st-toast", text: msg });
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2600);
  }

  function ago(ts) {
    var m = Math.floor((Date.now() - ts) / 60000);
    if (m < 1) return "just now";
    if (m < 60) return m + " min ago";
    var hr = Math.floor(m / 60);
    if (hr < 24) return hr + (hr === 1 ? " hour ago" : " hours ago");
    return "yesterday";
  }

  function nameOf(u) {
    return ((u.firstName || "") + " " + (u.lastName || "")).trim() || (u.username ? "@" + u.username : "User");
  }

  function paint(el, u) {
    if (u.photoURL) { el.style.backgroundImage = 'url("' + u.photoURL + '")'; el.textContent = ""; }
    else el.textContent = ((u.firstName || "")[0] || (u.username || "?")[0] || "?").toUpperCase();
  }

  function bgCss(c) {
    return "linear-gradient(155deg,rgba(255,255,255,.2),rgba(0,0,0,.3)),#" + String(c).replace("#", "");
  }

  var LINK_RE = /\[([^\[\]]{1,80})\]\((https?:\/\/[^\s()]{1,500})\)|(https?:\/\/[^\s<>()]{1,500})/gi;

  function safeHref(u) {
    try {
      var x = new URL(u);
      return x.protocol === "http:" || x.protocol === "https:" ? x.href : null;
    } catch (e) { return null; }
  }

  var EMOJI_RE = /(?![\u00A9\u00AE\u2122])(?:\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}[\uFE0F\uFE0E]?\p{Emoji_Modifier}?(?:\u200D\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?)*)/gu;
  function emojiFrag(text, big) {
    var frag = document.createDocumentFragment(), last = 0, m;
    var re = new RegExp(EMOJI_RE.source, "gu");
    while ((m = re.exec(text))) {
      if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
      var sp = document.createElement("span");
      sp.className = "es-emoji" + (big ? " es-emoji-xl" : "");
      sp.textContent = m[0];
      frag.appendChild(sp);
      last = m.index + m[0].length;
    }
    if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
    return frag;
  }

  function richText(el, text) {
    el.textContent = "";
    text = String(text || "");
    var onlyEmoji = text.replace(new RegExp(EMOJI_RE.source, "gu"), "").trim() === "" && (text.match(new RegExp(EMOJI_RE.source, "gu")) || []).length <= 3 && text.trim() !== "";
    var re = new RegExp(LINK_RE.source, "gi"), last = 0, m;
    while ((m = re.exec(text))) {
      var label = m[1], url = m[2] || m[3], consumed = m[0].length;
      if (!label) {
        var trail = /[.,;:!?'"]+$/.exec(url);
        if (trail) { url = url.slice(0, -trail[0].length); consumed -= trail[0].length; re.lastIndex = m.index + consumed; }
      }
      if (m.index > last) el.appendChild(emojiFrag(text.slice(last, m.index), onlyEmoji));
      var href = safeHref(url);
      if (!href) {
        el.appendChild(document.createTextNode(text.substr(m.index, consumed)));
      } else {
        var shown = label || url.replace(/^https?:\/\//i, "");
        if (!label && shown.length > 42) shown = shown.slice(0, 39) + "...";
        var a = h("a", { class: "st-lnk " + (label ? "st-lnk-btn" : "st-lnk-plain"), href: href, target: "_blank", rel: "noopener noreferrer" });
        a.appendChild(document.createTextNode(shown));
        if (label) a.insertAdjacentHTML("beforeend", ICONS.out);   // the same redirect icon the site uses on its Visit Page button
        el.appendChild(a);
      }
      last = m.index + consumed;
    }
    if (last < text.length) el.appendChild(emojiFrag(text.slice(last), onlyEmoji));
  }

  function openLinkDialog(selected, onSave) {
    var ov = overlay("st-top");
    var urlIn = h("input", { class: "st-in", type: "url", placeholder: "https://example.com", autocapitalize: "off", autocomplete: "off", spellcheck: "false" });
    var save = h("button", { class: "st-btn", type: "button", text: "Add link" });
    var cancel = h("button", { class: "st-btn ghost", type: "button", text: "Cancel" });
    function close() { ov.remove(); }
    function go() {
      var u = urlIn.value.trim();
      if (!u) { toast("Enter a link first."); return; }
      if (!/^https?:\/\//i.test(u)) u = "https://" + u;
      if (/\s/.test(u) || !safeHref(u)) { toast("That link does not look right."); return; }
      close();
      onSave(u.replace(/\(/g, "%28").replace(/\)/g, "%29"));
    }
    cancel.addEventListener("click", close);
    save.addEventListener("click", go);
    urlIn.addEventListener("keydown", function (e) { if (e.key === "Enter") go(); });
    ov.addEventListener("click", function (e) { if (e.target === ov) close(); });
    ov.appendChild(h("div", { class: "st-glass", style: "max-width:340px" }, [
      h("div", { class: "st-confirm" }, [
        h("p", { text: "Linking: \u201C" + selected + "\u201D" }),
        urlIn,
        h("div", { style: "display:flex;gap:10px;margin-top:12px" }, [cancel, save])
      ])
    ]));
    document.body.appendChild(ov);
    setTimeout(function () { urlIn.focus(); }, 60);
  }

  function attachLinkTool(input, bar, beforeEl) {
    var btn = h("button", { class: "st-linkbtn", type: "button", "aria-label": "Add link", html: ICONS.link + "<span>Add link</span>" });
    bar.insertBefore(btn, beforeEl || null);
    var last = null, dialogOpen = false;
    function check() {
      var st = input.selectionStart, en = input.selectionEnd;
      var has = st != null && st !== en;
      if (has) last = { start: st, end: en, text: input.value.slice(st, en) };
      btn.classList.toggle("show", has || (dialogOpen && !!last));
    }
    ["select", "mouseup", "keyup"].forEach(function (ev) { input.addEventListener(ev, check); });
    input.addEventListener("touchend", function () { check(); setTimeout(check, 60); setTimeout(check, 300); });
    input.addEventListener("blur", function () {
      setTimeout(function () { if (document.activeElement !== btn && !dialogOpen) btn.classList.remove("show"); }, 150);
    });
    input.addEventListener("input", function () { last = null; });
    btn.addEventListener("mousedown", function (e) { e.preventDefault(); });
    btn.addEventListener("click", function () {
      var range = input.selectionStart !== input.selectionEnd
        ? { start: input.selectionStart, end: input.selectionEnd, text: input.value.slice(input.selectionStart, input.selectionEnd) }
        : last;
      if (!range) return;
      var label = range.text.replace(/[\[\]\r\n]+/g, " ").trim();
      if (!label) return;
      dialogOpen = true;
      openLinkDialog(label, function (url) {
        var before = input.value.slice(0, range.start), after = input.value.slice(range.end);
        var inserted = "[" + label + "](" + url + ")";
        input.value = before + inserted + after;
        var pos = before.length + inserted.length;
        input.focus();
        try { input.setSelectionRange(pos, pos); } catch (e) {}
        input.dispatchEvent(new Event("input"));
      });
      var watch = setInterval(function () {
        if (!document.querySelector(".st-ov.st-top .st-in[type=url]")) { clearInterval(watch); dialogOpen = false; btn.classList.remove("show"); }
      }, 300);
    });
  }

  function overlay(extraCls) {
    var ov = h("div", { class: "st-ov show " + (extraCls || "") });
    return ov;
  }

  function confirmBox(msg) {
    return new Promise(function (resolve) {
      var ov = overlay("st-top");
      var yes = h("button", { class: "st-btn", type: "button", text: "Delete" });
      var no = h("button", { class: "st-btn ghost", type: "button", text: "Cancel" });
      function done(v) { ov.remove(); resolve(v); }
      yes.addEventListener("click", function () { done(true); });
      no.addEventListener("click", function () { done(false); });
      ov.addEventListener("click", function (e) { if (e.target === ov) done(false); });
      var box = h("div", { class: "st-glass", style: "max-width:320px" }, [
        h("div", { class: "st-confirm" }, [h("p", { text: msg }), h("div", { style: "display:flex;gap:10px" }, [no, yes])])
      ]);
      ov.appendChild(box);
      document.body.appendChild(ov);
    });
  }

  function avatar(u, small) {
    var a = h("div", { class: "st-av" + (small ? " sm" : "") });
    a.dataset.esUid = (u && u.uid) || '';
    paint(a, u);
    return a;
  }

  var style = h("style", { text: CSS });
  style.setAttribute("data-es-status", "1");
  document.head.appendChild(style);

  var state = { feed: null, panel: null, hint: null, list: null, timers: [] };

  function anyOverlayOpen() {
    return !!document.querySelector(".page-overlay.show,.pm-overlay.show,.tr-overlay.show,.st-ov.show,.st-full");
  }

    function bindStatusHold(el, uid) {
    if (el._stHold) {
      el._stHold.uid = uid;
      return;
    }
    var hold = el._stHold = { uid: uid, timer: null, fired: false };
    function clearHold() {
      if (hold.timer) clearTimeout(hold.timer);
      hold.timer = null;
    }
    hold.down = function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      clearHold();
      hold.fired = false;
      hold.timer = setTimeout(function () {
        hold.timer = null;
        hold.fired = true;
        if (el._stBefore) el._stBefore();
        openUser(hold.uid, el._stAfter);
      }, 450);
    };
    hold.up = clearHold;
    hold.click = function (e) {
      if (!hold.fired) return;
      hold.fired = false;
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    };
    el.addEventListener("pointerdown", hold.down, true);
    el.addEventListener("pointerup", hold.up, true);
    el.addEventListener("pointercancel", hold.up, true);
    el.addEventListener("pointerleave", hold.up, true);
    el.addEventListener("click", hold.click, true);
  }

  function unbindStatusHold(el) {
    var hold = el && el._stHold;
    if (!hold) return;
    if (hold.timer) clearTimeout(hold.timer);
    el.removeEventListener("pointerdown", hold.down, true);
    el.removeEventListener("pointerup", hold.up, true);
    el.removeEventListener("pointercancel", hold.up, true);
    el.removeEventListener("pointerleave", hold.up, true);
    el.removeEventListener("click", hold.click, true);
    el._stHold = null;
  }

    function ring(avatarEl, uid, clickEl) {
    if (!avatarEl || !uid) return;
    clickEl = clickEl || avatarEl;
    api("/api/status/summary/" + encodeURIComponent(uid)).then(function (s) {
      avatarEl.classList.remove("st-ring", "seen");
      if (!s.count) {
        unbindStatusHold(clickEl);
        return;
      }
      avatarEl.classList.add("st-ring");
      if (s.allSeen) avatarEl.classList.add("seen");
      bindStatusHold(clickEl, uid);
    }).catch(function () {});
  }

  var ringCache = { t: 0, data: null };

  function getRingData(force) {
    if (!force && ringCache.data && Date.now() - ringCache.t < 20000) return Promise.resolve(ringCache.data);
    return api("/api/status/feed").then(function (f) { ringCache = { t: Date.now(), data: f }; return f; });
  }

  function markRing(el, uid, info, clickable) {
    el.classList.remove("st-ring", "seen", "st-inset");
    if (!info) {
      unbindStatusHold(el);
      return;
    }
    el.classList.add("st-ring");
    if (el.hasAttribute("data-st-uid")) el.classList.add("st-inset");
    if (info.allSeen) el.classList.add("seen");
    if (clickable) bindStatusHold(el, uid);
  }

  function applyRingData(f) {
    var els = document.querySelectorAll("[data-st-self],[data-st-uid]");
    if (!els.length) return;
    var map = {};
    f.users.forEach(function (u) { map[u.uid] = u; });
    Array.prototype.forEach.call(els, function (el) {
      var uid = el.hasAttribute("data-st-self") ? f.meUid : el.getAttribute("data-st-uid");
      var info = uid === f.meUid ? (f.mine ? { allSeen: !!f.mine.allSeen } : null) : (map[uid] || null);
      markRing(el, uid, info, !el.hasAttribute("data-st-noclick"));
    });
  }

  function refreshRings(force) {
    getRingData(force === true).then(applyRingData).catch(function () {});
  }

    function loadFeed() {
    return api("/api/status/feed").then(function (f) {
      ringCache = { t: Date.now(), data: f };
      state.feed = f;
      if (state.hint) state.hint.classList.toggle("has-new", f.users.some(function (u) { return !u.allSeen; }));
      return f;
    });
  }

  function esMark(svg, u) { return window.EsBadges ? window.EsBadges.mark(svg, u) : svg; }

  function nameEl(name, verified, user) {
    var el = h("div", { class: "st-name" }, [h("span", { text: name, style: "overflow:hidden;text-overflow:ellipsis" })]);
    if (verified) el.insertAdjacentHTML("beforeend", esMark(ICONS.verified, user));
    return el;
  }

  function infoBlock(name, sub, verified, user) {
    return h("div", { class: "st-info" }, [nameEl(name, verified, user), h("div", { class: "st-sub", text: sub })]);
  }

  function renderList() {
    var f = state.feed;
    var body = state.list;
    body.textContent = "";
    var myAv = h("div", { class: "st-av" });
    paint(myAv, state.me || {});
    myAv.appendChild(h("span", { class: "st-av-plus", html: ICONS.plus }));
    if (f && f.mine) { myAv.classList.add("st-ring"); if (f.mine.allSeen) myAv.classList.add("seen"); }
    var myRow = h("button", { class: "st-row", type: "button" }, [
      myAv,
      infoBlock("My status", f && f.mine ? f.mine.count + (f.mine.count === 1 ? " update" : " updates") + " \u00b7 " + ago(f.mine.latestAt) : "Tap to add status update")
    ]);
    myRow.addEventListener("click", function () {
      if (f && f.mine) openUser(f.meUid); else openTextComposer();
    });
    body.appendChild(myRow);

    var unseen = (f ? f.users : []).filter(function (u) { return !u.allSeen; });
    var seen = (f ? f.users : []).filter(function (u) { return u.allSeen; });
    function section(title, arr, isSeen) {
      if (!arr.length) return;
      body.appendChild(h("div", { class: "st-label", text: title }));
      arr.forEach(function (e) {
        var av = avatar(e.user);
        av.classList.add("st-ring");
        if (isSeen) av.classList.add("seen");
        var row = h("button", { class: "st-row", type: "button" }, [av, infoBlock(nameOf(e.user), e.count + (e.count === 1 ? " update" : " updates") + " \u00b7 " + ago(e.latestAt), e.user && e.user.verified, e.user)]);
        row.addEventListener("click", function () { openUser(e.uid); });
        body.appendChild(row);
      });
    }
    section("Recent updates", unseen, false);
    section("Viewed updates", seen, true);
    if (!unseen.length && !seen.length) {
      body.appendChild(h("div", { class: "st-empty", text: "No updates from other people yet. Updates disappear after 24 hours." }));
    }
  }

  function openPanel() {
    if (!state.panel) return;
    state.panel.classList.add("open");
    document.documentElement.style.overflow = "hidden";
    loadFeed().then(renderList).catch(function () {
      state.list.textContent = "";
      state.list.appendChild(h("div", { class: "st-empty", text: "Log in to see status updates." }));
    });
  }

  function closePanel() {
    if (!state.panel) return;
    state.panel.classList.remove("open");
    document.documentElement.style.overflow = "";
  }

  function panelOpen() { return !!(state.panel && state.panel.classList.contains("open")); }

  function init(opts) {
    opts = opts || {};
    if (state.panel) return;
    state.me = opts.me || null;
    if (!state.me) {
      api("/api/profile").then(function (p) {
        state.me = p;
        if (panelOpen() && state.feed) renderList();
      }).catch(function () {});
    }
    var hint = h("button", { class: "st-hint", type: "button", "aria-label": "Swipe for Status", html: ICONS.chev });
    hint.appendChild(h("span", { class: "st-dot" }));
    hint.addEventListener("click", openPanel);
    document.body.appendChild(hint);
    state.hint = hint;

    var backBtn = h("button", { class: "st-x", type: "button", "aria-label": "Back", html: ICONS.back });
    backBtn.addEventListener("click", closePanel);
    var list = h("div", { class: "st-list" });
    var fabText = h("button", { class: "st-fab", type: "button", "aria-label": "Text status", html: ICONS.pen });
    var fabPhoto = h("button", { class: "st-fab main", type: "button", "aria-label": "Photo status", html: ICONS.cam });
    fabText.addEventListener("click", openTextComposer);
    fabPhoto.addEventListener("click", openPhotoPicker);
    var panel = h("div", { class: "st-panel", role: "dialog", "aria-label": "Status" }, [
      h("div", { class: "st-phd" }, [backBtn, h("div", { class: "st-title", text: "Status" })]),
      list,
      h("div", { class: "st-fabs" }, [fabText, fabPhoto])
    ]);
    document.body.appendChild(panel);
    state.panel = panel;
    state.list = list;

    var sx = 0, sy = 0, tracking = false, startTarget = null;
    document.addEventListener("touchstart", function (e) {
      if (e.touches.length !== 1) { tracking = false; startTarget = null; return; }
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; startTarget = e.target; tracking = true;
    }, { passive: true });
    document.addEventListener("touchend", function (e) {
      if (!tracking) return;
      tracking = false;
      var start = startTarget; startTarget = null;
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 2) return;
      if (!panelOpen() && dx < 0 && !anyOverlayOpen()) {
        var t = start;
        if (t && t.closest && t.closest("input,textarea,select,[contenteditable],video,iframe,canvas,[data-no-status-swipe],[class*='game'],[class*='board'],[class*='chat'],[class*='comment'],[class*='feed'],[class*='player'],.music-player")) return;
        openPanel();
      } else if (panelOpen() && dx > 0 && start && state.panel.contains(start) && !document.querySelector(".st-full,.st-over.show")) {
        closePanel();
      }
    }, { passive: true });
    document.addEventListener("touchcancel", function () { tracking = false; startTarget = null; }, { passive: true });

    loadFeed().catch(function () {});
  }

    function openTextComposer() {
    var idx = Math.floor(Math.random() * BGS.length);
    var ta = h("textarea", { maxlength: "700", rows: "3", placeholder: "Type a status" });
    var wrap = h("div", { class: "st-full", style: "background:" + bgCss(BGS[idx]) });
    var close = h("button", { class: "st-x", type: "button", "aria-label": "Close", html: ICONS.close });
    var pal = h("button", { class: "st-x", type: "button", "aria-label": "Change color", html: ICONS.palette });
    var send = h("button", { class: "st-send", type: "button", "aria-label": "Post status", html: ICONS.send });
    close.addEventListener("click", function () { wrap.remove(); });
    pal.addEventListener("click", function () { idx = (idx + 1) % BGS.length; wrap.style.background = bgCss(BGS[idx]); });
    send.addEventListener("click", function () {
      var text = ta.value.trim();
      if (!text) { toast("Write something first."); return; }
      send.disabled = true;
      api("/api/status", { method: "POST", body: { type: "text", text: text, bg: BGS[idx] } }).then(function () {
        wrap.remove(); toast("Status posted"); afterPost();
      }).catch(function (err) { send.disabled = false; toast(err.message); });
    });
    wrap.appendChild(h("div", { class: "st-top" }, [close, h("div", { class: "sp" }), pal]));
    wrap.appendChild(h("div", { class: "st-text-area" }, [ta]));
    var textBar = h("div", { class: "st-bottom" }, [h("div", { style: "flex:1" }), send]);
    wrap.appendChild(textBar);
    attachLinkTool(ta, textBar, send);
    document.body.appendChild(wrap);
    setTimeout(function () { ta.focus(); }, 80);
  }

  function loadImage(file) {
    return new Promise(function (resolve, reject) {
      if (!/^image\/(jpeg|png|webp)$/i.test(file.type || "")) {
        reject(new Error("Only photos (JPG, PNG, WebP) are allowed. Videos are not supported yet."));
        return;
      }
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("Could not read that photo.")); };
      img.src = url;
    });
  }

  function compressCanvas(src) {
    var max = 1280, q = 0.85, out = "";
    var scale = Math.min(1, max / Math.max(src.width, src.height));
    for (var i = 0; i < 6; i++) {
      var c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(src.width * scale));
      c.height = Math.max(1, Math.round(src.height * scale));
      c.getContext("2d").drawImage(src, 0, 0, c.width, c.height);
      out = c.toDataURL("image/jpeg", q);
      if (out.length <= IMG_LIMIT_CHARS) break;
      q = Math.max(0.5, q - 0.1);
      scale *= 0.85;
    }
    if (out.length > IMG_LIMIT_CHARS) throw new Error("That photo is too large. Try a smaller one.");
    return out;
  }

  function openCropper(img) {
    return new Promise(function (resolve) {
      var base = document.createElement("canvas");
      var k = Math.min(1, 2400 / Math.max(img.naturalWidth, img.naturalHeight));
      base.width = Math.round(img.naturalWidth * k); base.height = Math.round(img.naturalHeight * k);
      base.getContext("2d").drawImage(img, 0, 0, base.width, base.height);
      var src = base, aspect = null, rect = { x: 0, y: 0, w: 0, h: 0 }, dw = 0, dh = 0;

      var wrap = h("div", { class: "st-full glassbg st-cr" });
      var close = h("button", { class: "st-x", type: "button", "aria-label": "Cancel", html: ICONS.close });
      var stage = h("div", { class: "st-cr-stage" });
      var holder = h("div", { class: "st-cr-wrap" });
      var canvas = h("canvas");
      var box = h("div", { class: "st-cr-box" });
      ["tl", "tr", "bl", "br"].forEach(function (n) { box.appendChild(h("div", { class: "st-cr-h " + n, "data-h": n })); });
      holder.appendChild(canvas); holder.appendChild(box); stage.appendChild(holder);
      var chips = h("div", { class: "st-cr-chips" });
      var shapes = [["Free", null], ["1:1", 1], ["4:5", 4 / 5], ["9:16", 9 / 16], ["16:9", 16 / 9]];
      shapes.forEach(function (sh) {
        var c = h("button", { class: "st-cr-chip" + (sh[1] === aspect ? " on" : ""), type: "button", text: sh[0] });
        c.addEventListener("click", function () {
          aspect = sh[1];
          Array.prototype.forEach.call(chips.children, function (x) { x.classList.remove("on"); });
          c.classList.add("on");
          if (aspect) fitAspect();
          paintBox();
        });
        chips.appendChild(c);
      });
      var rot = h("button", { class: "st-cr-rot", type: "button", "aria-label": "Rotate", html: ICONS.rotate });
      var done = h("button", { class: "st-send", type: "button", "aria-label": "Use photo", html: ICONS.send });
      wrap.appendChild(h("div", { class: "st-top" }, [close]));
      wrap.appendChild(stage);
      wrap.appendChild(h("div", { class: "st-cr-bar" }, [chips, rot, done]));
      document.body.appendChild(wrap);

      function layout() {
        var r = stage.getBoundingClientRect();
        var maxW = Math.max(80, r.width - 24), maxH = Math.max(80, r.height - 16);
        var sc = Math.min(maxW / src.width, maxH / src.height);
        dw = Math.round(src.width * sc); dh = Math.round(src.height * sc);
        canvas.width = dw; canvas.height = dh;
        canvas.getContext("2d").drawImage(src, 0, 0, dw, dh);
        holder.style.width = dw + "px"; holder.style.height = dh + "px";
        rect = { x: dw * 0.06, y: dh * 0.06, w: dw * 0.88, h: dh * 0.88 };
        if (aspect) fitAspect();
        paintBox();
      }
      function fitAspect() {
        var cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
        var w = rect.w, hh = w / aspect;
        if (hh > dh) { hh = dh; w = hh * aspect; }
        if (w > dw) { w = dw; hh = w / aspect; }
        rect.w = w; rect.h = hh;
        rect.x = Math.min(Math.max(0, cx - w / 2), dw - w);
        rect.y = Math.min(Math.max(0, cy - hh / 2), dh - hh);
      }
      function paintBox() {
        box.style.left = rect.x + "px"; box.style.top = rect.y + "px";
        box.style.width = rect.w + "px"; box.style.height = rect.h + "px";
      }

      var drag = null;
      box.addEventListener("pointerdown", function (e) {
        e.preventDefault();
        var hd = e.target.getAttribute && e.target.getAttribute("data-h");
        drag = { mode: hd || "move", sx: e.clientX, sy: e.clientY, r: { x: rect.x, y: rect.y, w: rect.w, h: rect.h } };
        try { box.setPointerCapture(e.pointerId); } catch (err) {}
      });
      box.addEventListener("pointermove", function (e) {
        if (!drag) return;
        var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy, r = drag.r, MIN = 48;
        if (drag.mode === "move") {
          rect.x = Math.min(Math.max(0, r.x + dx), dw - r.w);
          rect.y = Math.min(Math.max(0, r.y + dy), dh - r.h);
        } else {
          var left = drag.mode.charAt(1) === "l", top = drag.mode.charAt(0) === "t";
          var ax = left ? r.x + r.w : r.x, ay = top ? r.y + r.h : r.y;   // the corner that stays put
          var px = Math.min(Math.max(0, (left ? r.x : r.x + r.w) + dx), dw);
          var py = Math.min(Math.max(0, (top ? r.y : r.y + r.h) + dy), dh);
          var w = Math.max(MIN, Math.abs(px - ax)), hh = Math.max(MIN, Math.abs(py - ay));
          if (aspect) {
            hh = w / aspect;
            var roomW = left ? ax : dw - ax, roomH = top ? ay : dh - ay;
            if (hh > roomH) { hh = roomH; w = hh * aspect; }
            if (w > roomW) { w = roomW; hh = w / aspect; }
          }
          rect.w = w; rect.h = hh;
          rect.x = left ? ax - w : ax;
          rect.y = top ? ay - hh : ay;
        }
        paintBox();
      });
      function endDrag() { drag = null; }
      box.addEventListener("pointerup", endDrag);
      box.addEventListener("pointercancel", endDrag);

      rot.addEventListener("click", function () {
        var c = document.createElement("canvas");
        c.width = src.height; c.height = src.width;
        var cx = c.getContext("2d");
        cx.translate(c.width, 0); cx.rotate(Math.PI / 2); cx.drawImage(src, 0, 0);
        src = c;
        layout();
      });
      function finish(result) { window.removeEventListener("resize", layout); wrap.remove(); resolve(result); }
      close.addEventListener("click", function () { finish(null); });
      done.addEventListener("click", function () {
        var f = src.width / dw;
        var out = document.createElement("canvas");
        out.width = Math.max(1, Math.round(rect.w * f)); out.height = Math.max(1, Math.round(rect.h * f));
        out.getContext("2d").drawImage(src, rect.x * f, rect.y * f, rect.w * f, rect.h * f, 0, 0, out.width, out.height);
        finish(out);
      });
      window.addEventListener("resize", layout);
      requestAnimationFrame(layout);
    });
  }

  function openPhotoPicker() {
    var input = h("input", { type: "file", accept: "image/jpeg,image/png,image/webp", style: "display:none" });
    input.addEventListener("change", function () {
      var f = input.files && input.files[0];
      input.remove();
      if (!f) return;
      loadImage(f).then(openCropper).then(function (canvas) {
        if (!canvas) return;
        openPhotoComposer(compressCanvas(canvas));
      }).catch(function (err) { toast(err.message); });
    });
    document.body.appendChild(input);
    input.click();
  }

  function openPhotoComposer(dataUrl) {
    var wrap = h("div", { class: "st-full glassbg" });
    var close = h("button", { class: "st-x", type: "button", "aria-label": "Close", html: ICONS.close });
    var cap = h("input", { class: "st-in", type: "text", maxlength: "300", placeholder: "Add a caption..." });
    var send = h("button", { class: "st-send", type: "button", "aria-label": "Post status", html: ICONS.send });
    close.addEventListener("click", function () { wrap.remove(); });
    send.addEventListener("click", function () {
      send.disabled = true;
      api("/api/status", { method: "POST", body: { type: "image", imageDataUrl: dataUrl, caption: cap.value.trim() } }).then(function () {
        wrap.remove(); toast("Status posted"); afterPost();
      }).catch(function (err) { send.disabled = false; toast(err.message); });
    });
    var img = h("img", { alt: "Status preview" });
    img.src = dataUrl;
    wrap.appendChild(h("div", { class: "st-top" }, [close]));
    wrap.appendChild(h("div", { class: "st-pv" }, [img]));
    var capBar = h("div", { class: "st-bottom" }, [cap, send]);
    wrap.appendChild(capBar);
    attachLinkTool(cap, capBar, send);
    document.body.appendChild(wrap);
  }

  function afterPost() {
    loadFeed().then(function (f) {
      if (panelOpen()) renderList();
      applyRingData(f);
    }).catch(function () {});
    window.dispatchEvent(new CustomEvent("es-status-changed"));
  }

    function openUser(uid, onClose) {
    api("/api/status/user/" + encodeURIComponent(uid)).then(function (d) {
      var firstUnseen = d.statuses.findIndex(function (s) { return !s.seen; });
      playViewer(d, firstUnseen < 0 ? 0 : firstUnseen, onClose);
    }).catch(function (err) { toast(err.message || "No status to show."); });
  }

  function playViewer(d, startIndex, onClose) {
    var statuses = d.statuses, idx = startIndex, elapsed = 0, paused = false, timer = null, duration = SLIDE_MS;
    var ov = h("div", { class: "st-full st-vw" });
    var story = ov;
    var stage = h("div", { class: "st-stage" });
    var barsEl = h("div", { class: "st-bars" });
    var bars = statuses.map(function () { var i = h("i"); barsEl.appendChild(h("div", { class: "st-bar" }, [i])); return i; });
    var nm = h("div", { class: "nm" }), tm = h("div", { class: "tm" });
    var av = avatar(d.user, true);
    var closeBtn = h("button", { class: "st-x", type: "button", "aria-label": "Close", html: ICONS.close });
    var head = h("div", { class: "st-vhead" }, [av, h("div", { class: "meta" }, [nm, tm])]);
    if (d.user && d.user.username) {
      [av, nm].forEach(function (n) {
        n.style.cursor = "pointer";
        n.addEventListener("click", function () { window.location.href = d.isOwner ? "/profile" : "/u/" + d.user.username; });
      });
    }
    if (d.isOwner) {
      var del = h("button", { class: "st-x", type: "button", "aria-label": "Delete status", html: ICONS.trash });
      del.addEventListener("click", function () {
        paused = true;
        confirmBox("Delete this status update?").then(function (ok) {
          if (!ok) { paused = false; return; }
          api("/api/status/" + statuses[idx].id, { method: "DELETE" }).then(function () {
            statuses.splice(idx, 1);
            if (!statuses.length) { finish(); afterPost(); return; }
            bars.pop().parentNode.remove();
            if (idx >= statuses.length) idx = statuses.length - 1;
            paused = false; show(idx); afterPost();
          }).catch(function (err) { paused = false; toast(err.message); });
        });
      });
      head.appendChild(del);
    }
    head.appendChild(closeBtn);
    var left = h("div", { class: "st-tap l" }), right = h("div", { class: "st-tap r" });
    var foot = h("div", { class: "st-vfoot" });
    story.appendChild(stage);
    story.appendChild(barsEl);
    story.appendChild(head);
    story.appendChild(left);
    story.appendChild(right);
    story.appendChild(foot);

    function finish() {
      clearInterval(timer);
      document.removeEventListener("keydown", onKey);
      ov.remove();
      loadFeed().then(function (f) {
        if (panelOpen()) renderList();
        applyRingData(f);
      }).catch(function () {});
      if (window.EsUI && window.EsUI.refreshDots) window.EsUI.refreshDots();
      if (onClose) onClose();
    }
    function onKey(e) {
      if (e.key === "Escape") finish();
      else if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") prev();
    }
    function next() { if (idx < statuses.length - 1) show(idx + 1); else finish(); }
    function prev() { if (idx > 0) show(idx - 1); else show(0); }

    function show(i) {
      idx = i; elapsed = 0;
      var s = statuses[i];
      stage.textContent = "";
      stage.style.background = "transparent";
      foot.textContent = "";
      if (s.type === "image") {
        var im = h("img", { alt: "" });
        im.src = s.imageDataUrl;
        stage.appendChild(im);
        if (s.caption) {
          var capEl = h("div", { class: "st-cap", "data-cap": "1" });
          richText(capEl, s.caption);
          story.appendChild(capEl);
        }
        duration = SLIDE_MS;
      } else {
        stage.style.background = bgCss(s.bg);
        var txtEl = h("div", { class: "txt" });
        richText(txtEl, s.text);
        stage.appendChild(txtEl);
        duration = Math.min(12000, SLIDE_MS + Math.max(0, s.text.length - 60) * 40);
      }
      var oldCap = story.querySelectorAll("[data-cap]");
      Array.prototype.forEach.call(oldCap, function (c, n) { if (n < oldCap.length - (s.type === "image" && s.caption ? 1 : 0)) c.remove(); });
      bars.forEach(function (b, n) { b.style.width = n < i ? "100%" : "0"; });
      nm.textContent = d.isOwner ? "My status" : nameOf(d.user);
      if (!d.isOwner && d.user && d.user.verified) nm.insertAdjacentHTML("beforeend", esMark(ICONS.verified, d.user));
      tm.textContent = ago(s.createdAt);
      if (d.isOwner) buildOwnerFoot(s); else buildViewerFoot(s);
      if (!s.seen) {
        s.seen = true;
        api("/api/status/" + s.id + "/view", { method: "POST" }).catch(function () {});
      }
    }

    function buildViewerFoot(s) {
      var input = h("input", { class: "st-in", type: "text", maxlength: "300", placeholder: "Comment on this status..." });
      var send = h("button", { class: "st-send", type: "button", "aria-label": "Send comment", html: ICONS.send });
      input.addEventListener("focus", function () { paused = true; });
      input.addEventListener("blur", function () { paused = false; });
      function go() {
        var text = input.value.trim();
        if (!text) return;
        send.disabled = true;
        api("/api/status/" + s.id + "/comments", { method: "POST", body: { text: text } }).then(function () {
          input.value = ""; input.blur(); toast("Comment sent");
        }).catch(function (err) { toast(err.message); }).then(function () { send.disabled = false; });
      }
      send.addEventListener("click", go);
      input.addEventListener("keydown", function (e) { if (e.key === "Enter") go(); });
      foot.appendChild(h("div", { class: "st-send-bar" }, [input, send]));
    }

    function buildOwnerFoot(s) {
      var btn = h("button", { class: "st-views-btn", type: "button", html: ICONS.eye });
      btn.appendChild(document.createTextNode(" " + (s.viewCount || 0) + " " + ((s.viewCount || 0) === 1 ? "view" : "views") + " \u00b7 " + (s.commentCount || 0) + " " + ((s.commentCount || 0) === 1 ? "comment" : "comments")));
      btn.addEventListener("click", function () { openSheet(s); });
      foot.appendChild(btn);
    }

    function openSheet(s) {
      paused = true;
      var sw = overlay("st-top st-sheet-ov");
      var tViews = h("button", { class: "st-tab on", type: "button", text: "Views" });
      var tCmts = h("button", { class: "st-tab", type: "button", text: "Comments" });
      var list = h("div", { class: "st-list", style: "padding-top:6px" }, [h("div", { class: "st-empty", text: "Loading..." })]);
      sw.appendChild(h("div", { class: "st-glass" }, [h("div", { class: "st-tabs" }, [tViews, tCmts]), list]));
      document.body.appendChild(sw);
      var data = null, tab = "views";
      function close() { sw.remove(); paused = false; }
      sw.addEventListener("click", function (e) { if (e.target === sw) close(); });
      function render() {
        list.textContent = "";
        tViews.classList.toggle("on", tab === "views");
        tCmts.classList.toggle("on", tab === "comments");
        if (!data) return;
        tViews.textContent = "Views (" + data.views.length + ")";
        tCmts.textContent = "Comments (" + data.comments.length + ")";
        var rows = tab === "views" ? data.views : data.comments;
        if (!rows.length) {
          list.appendChild(h("div", { class: "st-empty", text: tab === "views" ? "No views yet." : "No comments yet." }));
          return;
        }
        rows.forEach(function (r) {
          var info = h("div", { class: "st-info" }, [nameEl(nameOf(r.user), r.user && r.user.verified, r.user)]);
          if (tab === "views") info.appendChild(h("div", { class: "st-sub", text: ago(r.viewedAt) }));
          else {
            info.appendChild(h("div", { class: "st-cmt", text: r.text }));
            info.appendChild(h("div", { class: "st-sub", text: ago(r.createdAt) }));
          }
          var av = avatar(r.user, true);
          if (r.user.uid) {
            av.setAttribute("data-st-uid", r.user.uid);
            av._stBefore = function () { sw.remove(); paused = true; };
            av._stAfter = function () { paused = false; };
          }
          var kids = [av, info];
          if (tab === "comments") {
            var lk = h("button", { class: "st-like" + (r.liked ? " on" : ""), type: "button", "aria-label": "Like comment", html: ICONS.heart });
            lk.addEventListener("click", function (e) {
              e.stopPropagation();
              lk.disabled = true;
              api("/api/status/" + s.id + "/comments/" + r.id + "/like", { method: "POST" }).then(function (res) {
                r.liked = !!res.liked;
                lk.classList.toggle("on", r.liked);
              }).catch(function (err) { toast(err.message); }).then(function () { lk.disabled = false; });
            });
            kids.push(lk);
          }
          var row = h("div", { class: "st-row", style: "align-items:flex-start" }, kids);
          row.addEventListener("click", function () {
            if (r.user.username) window.location.href = "/u/" + r.user.username;
          });
          list.appendChild(row);
        });
        refreshRings();
      }
      tViews.addEventListener("click", function () { tab = "views"; render(); });
      tCmts.addEventListener("click", function () { tab = "comments"; render(); });
      api("/api/status/" + s.id + "/details").then(function (r) { data = r; render(); }).catch(function (err) {
        list.textContent = "";
        list.appendChild(h("div", { class: "st-empty", text: err.message }));
      });
    }

    function linkAt(e) {
      if (!document.elementsFromPoint) return null;
      var els = document.elementsFromPoint(e.clientX, e.clientY);
      for (var i = 0; i < els.length; i++) if (els[i].classList && els[i].classList.contains("st-lnk")) return els[i];
      return null;
    }
    function linkOrGo(e, go) {
      var a = linkAt(e);
      if (a) { window.open(a.href, "_blank", "noopener,noreferrer"); return; }
      go();
    }
    right.addEventListener("click", function (e) { linkOrGo(e, next); });
    left.addEventListener("click", function (e) { linkOrGo(e, prev); });
    closeBtn.addEventListener("click", finish);
    [left, right].forEach(function (z) {
      z.addEventListener("pointerdown", function () { paused = true; });
      z.addEventListener("pointerup", function () { paused = false; });
      z.addEventListener("pointerleave", function () { paused = false; });
    });
    document.addEventListener("keydown", onKey);
    document.body.appendChild(ov);
    show(idx);
    timer = setInterval(function () {
      if (paused || document.hidden) return;
      elapsed += 50;
      bars[idx].style.width = Math.min(100, (elapsed / duration) * 100) + "%";
      if (elapsed >= duration) next();
    }, 50);
  }

  function openMine() {
    api("/api/status/feed").then(function (f) { openUser(f.meUid); }).catch(function () {});
  }

  window.EsStatus = { init: init, ring: ring, refreshRings: refreshRings, openPanel: openPanel, openUser: openUser, openMine: openMine };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", refreshRings);
  else refreshRings();

  var obsTimer = null;
  new MutationObserver(function (muts) {
    var hit = muts.some(function (m) {
      return Array.prototype.some.call(m.addedNodes, function (n) {
        return n.nodeType === 1 && (n.matches("[data-st-uid],[data-st-self]") || n.querySelector("[data-st-uid],[data-st-self]"));
      });
    });
    if (!hit) return;
    clearTimeout(obsTimer);
    obsTimer = setTimeout(refreshRings, 350);
  }).observe(document.body || document.documentElement, { childList: true, subtree: true });
})();
