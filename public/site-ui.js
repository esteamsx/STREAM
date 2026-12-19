(function(){
'use strict';
if (window.EsUI) return;
const SITE_UI_MARKUP = "<div class=\"page-overlay\" id=\"esLogoutOverlay\">\n  <div class=\"overlay-card\">\n    <div class=\"overlay-title\">Log out?</div>\n    <div class=\"overlay-sub\">Slide all the way to the right to safely sign out.</div>\n    <div class=\"slide-logout\" data-slide-logout data-logout-endpoint=\"/api/logout\" data-logout-redirect=\"/login?logged_out=1\">\n      <div class=\"slide-logout-track\" data-slide-track>\n        <div class=\"slide-logout-progress\"></div>\n        <div class=\"slide-logout-label\" data-slide-label>Slide to Logout</div>\n        <div class=\"slide-logout-thumb\" data-slide-thumb role=\"slider\" tabindex=\"0\" aria-label=\"Slide to Logout\" aria-valuemin=\"0\" aria-valuemax=\"100\" aria-valuenow=\"0\">\n          <svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\"><path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9\"/></svg>\n        </div>\n      </div>\n    </div>\n    <button class=\"overlay-cancel\" id=\"esCancelLogoutBtn\" data-slide-cancel>Cancel</button>\n  </div>\n</div>\n<div class=\"page-overlay\" id=\"esFriendSearchOverlay\">\n  <div class=\"overlay-card friend-search-card\">\n    <div class=\"overlay-title\">Find Friends</div>\n    <div class=\"fs-input-wrap\">\n      <svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\"><path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z\"/></svg>\n      <input type=\"text\" id=\"esFsInput\" placeholder=\"Search by username\u2026\" autocomplete=\"off\" spellcheck=\"false\">\n    </div>\n    <div class=\"fs-results\" id=\"esFsResults\"></div>\n    <button class=\"overlay-cancel\" id=\"esFsCloseBtn\">Close</button>\n  </div>\n</div>\n<div class=\"page-overlay\" id=\"esMpvOverlay\">\n  <div class=\"mpv-card\">\n    <div class=\"mpv-avatar\" id=\"esMpvAvatar\">-</div>\n    <div class=\"mpv-name\" id=\"esMpvName\">-</div>\n    <div class=\"mpv-username\" id=\"esMpvUsername\">-</div>\n    <div class=\"mpv-stats\">\n      <div class=\"mpv-stat\"><div class=\"mpv-stat-num\" id=\"esMpvFollowers\">0</div><div class=\"mpv-stat-label\">Followers</div></div>\n      <div class=\"mpv-stat\"><div class=\"mpv-stat-num\" id=\"esMpvFollowing\">0</div><div class=\"mpv-stat-label\">Following</div></div>\n      <div class=\"mpv-stat\"><div class=\"mpv-stat-num\" id=\"esMpvLikes\">0</div><div class=\"mpv-stat-label\">Likes</div></div>\n    </div>\n    <button type=\"button\" class=\"mpv-view-btn\" id=\"esMpvViewBtn\">View Profile</button>\n    <button type=\"button\" class=\"mpv-close-text\" id=\"esMpvCloseBtn\">Close</button>\n  </div>\n</div>\n<div class=\"page-overlay\" id=\"esNotifOverlay\">\n  <div class=\"flist-card\">\n    <div class=\"flist-header\">\n      <div class=\"flist-title\" id=\"esNotifTitle\">Notifications</div>\n      <button type=\"button\" class=\"flist-close\" id=\"esNotifCloseBtn\" aria-label=\"Close\">\n        <svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\"><path stroke-linecap=\"round\" d=\"M18 6L6 18M6 6l12 12\"/></svg>\n      </button>\n    </div>\n    <div class=\"flist-search-wrap\" style=\"padding-top:0;display:flex;justify-content:flex-end;align-items:center;gap:8px\">\n      <button type=\"button\" class=\"notif-mark-read\" id=\"esNotifEnablePushBtn\" style=\"display:none;margin-right:auto\">Enable notifications</button>\n      <button type=\"button\" class=\"notif-mark-read\" id=\"esNotifMarkReadBtn\">Mark all as read</button>\n    </div>\n    <div class=\"flist-list\" id=\"esNotifList\"></div>\n  </div>\n</div><button id=\"esNotifBellBtn\" type=\"button\" hidden></button><span id=\"esNotifDot\" hidden></span>";
const SITE_UI_CSS = "@keyframes skWave{0%{background-position:100% 0}100%{background-position:0 0}}\n@keyframes spin{to{transform:rotate(360deg)}}\n#esSiteUiOverlays .sk-line,#esSiteUiOverlays .sk-avatar{background-image:linear-gradient(90deg,var(--sk-base) 25%,var(--sk-hi) 50%,var(--sk-base) 75%);\n  background-size:200% 100%;background-repeat:no-repeat;\n  animation:skWave 1.6s linear infinite;border-radius:8px;flex-shrink:0;}\n#esSiteUiOverlays .sk-line{height:11px;width:100%;border-radius:6px}\n#esSiteUiOverlays .sk-line.w80{width:80%}\n#esSiteUiOverlays .sk-line.w60{width:60%}\n#esSiteUiOverlays .sk-line.w45{width:45%}\n#esSiteUiOverlays .sk-line.w30{width:30%}\n#esSiteUiOverlays .sk-avatar{width:42px;height:42px;border-radius:50%}\n#esSiteUiOverlays .sk-row{display:flex;align-items:center;gap:12px;padding:12px 0}\n#esSiteUiOverlays .sk-row-body{flex:1;min-width:0;display:flex;flex-direction:column;gap:8px}\n#esSiteUiOverlays .sk-stack{display:flex;flex-direction:column;gap:10px}\n@media(prefers-reduced-motion:reduce){#esSiteUiOverlays .sk-line,#esSiteUiOverlays .sk-avatar{animation:none;background-position:0 0}}\n#esSiteUiOverlays .fab-badge.show{display:flex}\n#esSiteUiOverlays .sc-brand-info .flist-title{color:#04141a;display:flex;align-items:center;gap:4px}\n#esSiteUiOverlays .sc-brand-header .flist-close{background:rgba(4,20,26,.14);color:#04141a}\n#esSiteUiOverlays .sc-brand-header .flist-close:hover{background:rgba(4,20,26,.24);color:#04141a}\n#esSiteUiOverlays .flist-close:active{transform:scale(.88)}\n#esSiteUiOverlays .sc-reply-icon.show{opacity:1;transform:translateY(-50%) scale(1)}\n#esSiteUiOverlays .notif-dot.show{display:block}\n#esSiteUiOverlays .overlay-card.rw-tall{max-height:86vh;overflow-y:auto;scrollbar-width:thin}\n#esSiteUiOverlays .overlay-card.rw-tall > .field{margin-bottom:0}\n#esSiteUiOverlays .overlay-card.rw-tall > .rw-send-limits{margin-top:0}\n#esSiteUiOverlays .overlay-card.rw-tall::-webkit-scrollbar{width:5px}\n#esSiteUiOverlays .overlay-card.rw-tall::-webkit-scrollbar-thumb{background:rgba(255,255,255,.18);border-radius:3px}\n:root[data-theme=\"light\"] #esSiteUiOverlays .overlay-card.rw-tall::-webkit-scrollbar-thumb{background:rgba(20,20,28,.22)}\n#esSiteUiOverlays .acc-msg.show{display:block}\n#esSiteUiOverlays .btn-spinner{width:15px;height:15px;border:2px solid rgba(4,20,26,.35);border-top-color:#04141a;\n  border-radius:50%;display:inline-block;vertical-align:-3px;margin-right:8px;\n  animation:spin .6s linear infinite;}\n#esSiteUiOverlays .page-overlay{position:fixed;inset:0;background:rgba(10,10,15,.75);backdrop-filter:blur(8px);\n  display:none;align-items:center;justify-content:center;z-index:100;padding:24px;}\n#esSiteUiOverlays .page-overlay.show{display:flex}\n#esSiteUiOverlays body:has(.page-overlay.show){overflow:hidden}\n#esSiteUiOverlays .overlay-card{width:100%;max-width:360px;\n  background:linear-gradient(155deg,rgba(255,255,255,.14),rgba(255,255,255,.03) 40%,rgba(255,255,255,.05) 100%),rgba(255,255,255,.06);\n  border:1px solid rgba(255,255,255,.22);border-radius:16px;\n  padding:26px 22px;display:flex;flex-direction:column;gap:14px;\n  box-shadow:0 20px 60px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.3);}\n:root[data-theme=\"light\"] #esSiteUiOverlays .overlay-card{background:linear-gradient(155deg,rgba(255,255,255,.6),rgba(255,255,255,.2) 40%,rgba(255,255,255,.3) 100%);\n  border:1px solid rgba(255,255,255,.65);\n  box-shadow:0 20px 60px rgba(20,20,28,.16),inset 0 1px 0 rgba(255,255,255,.7);}\n#esSiteUiOverlays .overlay-title{font-family:var(--font-display);font-weight:700;font-size:1.05rem}\n#esSiteUiOverlays .overlay-sub{font-size:.82rem;color:var(--muted);line-height:1.5}\n#esSiteUiOverlays .overlay-sub b{color:var(--text)}\n#esSiteUiOverlays .overlay-cancel{background:transparent;border:none;color:var(--muted);font-size:.78rem;align-self:center;text-decoration:underline}\n#esSiteUiOverlays .flist-card{width:100%;max-width:400px;max-height:78vh;\n  background:linear-gradient(155deg,rgba(255,255,255,.14),rgba(255,255,255,.03) 40%,rgba(255,255,255,.05) 100%),rgba(255,255,255,.06);\n  border:1px solid rgba(255,255,255,.22);\n  border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.3);display:flex;flex-direction:column;overflow:hidden;}\n:root[data-theme=\"light\"] #esSiteUiOverlays .flist-card{background:linear-gradient(155deg,rgba(255,255,255,.6),rgba(255,255,255,.2) 40%,rgba(255,255,255,.3) 100%);\n  border:1px solid rgba(255,255,255,.65);\n  box-shadow:0 20px 60px rgba(20,20,28,.16),inset 0 1px 0 rgba(255,255,255,.7);}\n#esSiteUiOverlays .flist-header{display:flex;align-items:center;justify-content:space-between;padding:18px 18px 0}\n#esSiteUiOverlays .flist-title{font-family:var(--font-display);font-weight:700;font-size:1.02rem}\n#esSiteUiOverlays .flist-close{background:transparent;border:none;color:var(--muted);width:32px;height:32px;border-radius:8px;\n  display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:all .2s var(--ease);}\n#esSiteUiOverlays .flist-close:hover{color:var(--accent);background:rgba(0,224,255,.1)}\n#esSiteUiOverlays .flist-close svg{width:18px;height:18px}\n#esSiteUiOverlays .flist-search-wrap{padding:14px 18px}\n#esSiteUiOverlays .flist-list{overflow-y:auto;padding:0 10px 14px;flex:1;min-height:0}\n#esSiteUiOverlays #esNotifList{max-height:340px;flex:none}\n#esSiteUiOverlays .flist-empty{padding:30px 10px;text-align:center;color:var(--muted);font-size:.84rem}\n#esSiteUiOverlays .notif-mark-read{background:transparent;border:none;color:var(--accent);font-size:.76rem;font-weight:600;\n  text-decoration:underline;cursor:pointer;flex-shrink:0;}\n#esSiteUiOverlays .notif-row{position:relative;overflow:hidden;touch-action:pan-y;border-radius:10px;margin-bottom:2px}\n#esSiteUiOverlays .notif-row-inner{display:flex;flex-direction:column;gap:3px;padding:12px 10px;border-radius:10px;\n  background:var(--card);position:relative;z-index:1;transition:transform .2s var(--ease);}\n#esSiteUiOverlays .notif-row-inner.unread{background:rgba(0,224,255,.06)}\n#esSiteUiOverlays .notif-row.dragging .notif-row-inner{transition:none}\n#esSiteUiOverlays .notif-top{display:flex;align-items:center;gap:10px}\n#esSiteUiOverlays .notif-msg{font-size:.85rem;color:var(--text);line-height:1.4;flex:1}\n#esSiteUiOverlays .notif-time{font-size:.7rem;color:var(--muted)}\n#esSiteUiOverlays .notif-follow-btn{flex-shrink:0;display:flex;align-items:center;gap:5px;padding:6px 12px;border-radius:20px;\n  background:linear-gradient(135deg,var(--accent),var(--accent2));color:#04141a;border:none;\n  font-size:.72rem;font-weight:700;}\n#esSiteUiOverlays .notif-follow-btn.following{background:transparent;border:1px solid var(--border-strong);color:var(--muted)}\n#esSiteUiOverlays .notif-follow-btn:disabled{opacity:.6;cursor:default}\n#esSiteUiOverlays .notif-view-post-btn{flex-shrink:0;padding:6px 12px;border-radius:20px;background:var(--dark3);border:1px solid var(--border-strong);\n  color:var(--text);font-size:.72rem;font-weight:700;}\n#esSiteUiOverlays .notif-view-post-btn:hover{border-color:var(--accent);color:var(--accent)}\n#esSiteUiOverlays .acc-toast{position:fixed;left:50%;bottom:28px;transform:translate(-50%,12px);opacity:0;z-index:2147483000;\n  background:var(--card2);border:1px solid var(--border-strong);border-radius:12px;padding:11px 16px;\n  font-size:.82rem;color:var(--text);box-shadow:0 12px 32px rgba(0,0,0,.5);transition:all .3s var(--ease);\n  max-width:88vw;text-align:center;}\n#esSiteUiOverlays .acc-toast.show{transform:translate(-50%,0);opacity:1}\n#esSiteUiOverlays .notif-swipe-bg{position:absolute;inset:0;display:flex;align-items:center;gap:8px;font-size:.78rem;font-weight:700;\n  border-radius:10px;padding:0 16px;}\n#esSiteUiOverlays .notif-swipe-bg.mode-read{background:linear-gradient(90deg,rgba(0,224,255,.2),rgba(0,224,255,.04));color:var(--accent);justify-content:flex-start}\n#esSiteUiOverlays .notif-swipe-bg.mode-delete{background:linear-gradient(270deg,rgba(255,59,92,.2),rgba(255,59,92,.04));color:var(--red);justify-content:flex-end}\n#esSiteUiOverlays .notif-swipe-icon svg{width:16px;height:16px;display:block}\n#esSiteUiOverlays .acc-msg.show{display:block}\n@keyframes fsDotBounce{\n  0%,60%,100%{transform:translateY(0);opacity:.4}\n  30%{transform:translateY(-4px);opacity:1}\n}\n#esSiteUiOverlays .ch-down-overlay.show{opacity:1;pointer-events:all}\n#esSiteUiOverlays .more-ch-reopen.show{display:flex}\n#esSiteUiOverlays .connecting-overlay.show{opacity:1}\n#esSiteUiOverlays .wa-btn.dragging{opacity:.85;cursor:grabbing!important;transform:scale(1.04)!important;transition:none!important;box-shadow:0 12px 36px rgba(37,211,102,.55)!important}\n#esSiteUiOverlays .brightness-readout.show{opacity:1;transform:translate(-50%,-50%) scale(1);}\n#esSiteUiOverlays .volume-readout.show{opacity:1;transform:translate(50%,-50%) scale(1);}\n#esSiteUiOverlays .notif-nav-dot.show{display:block}\n#esSiteUiOverlays .notif-menu-dot.show{display:block}\n#esSiteUiOverlays .lg-toast{position:fixed;top:16px;left:50%;transform:translate(-50%,-160%) scale(.92);\n  display:flex;align-items:center;gap:12px;padding:10px 22px 10px 12px;border-radius:999px;\n  background:rgba(28,28,36,.55);backdrop-filter:blur(28px) saturate(180%);-webkit-backdrop-filter:blur(28px) saturate(180%);\n  border:1px solid rgba(255,255,255,.16);\n  box-shadow:0 10px 40px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.16);\n  color:#fff;font-size:.86rem;font-weight:600;letter-spacing:.01em;white-space:nowrap;\n  z-index:2147483000;pointer-events:none;opacity:0;\n  transition:transform .6s cubic-bezier(.34,1.56,.64,1),opacity .35s ease;}\n#esSiteUiOverlays .lg-toast.show{transform:translate(-50%,0) scale(1);opacity:1}\n#esSiteUiOverlays .lg-toast .lg-icon{width:28px;height:28px;border-radius:30%;flex-shrink:0;position:relative;\n  background:rgba(255,255,255,.14);transform:scale(.4);opacity:0;\n  transition:transform .35s cubic-bezier(.34,1.56,.64,1) .04s,opacity .2s ease .04s;}\n#esSiteUiOverlays .lg-toast.show .lg-icon{transform:scale(1);opacity:1}\n#esSiteUiOverlays .lg-toast .lg-icon svg{width:16px;height:16px;overflow:visible;position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);}\n#esSiteUiOverlays .lg-toast .lg-icon.success svg{color:var(--accent)}\n#esSiteUiOverlays .lg-toast .lg-icon.error svg{color:var(--red)}\n#esSiteUiOverlays .lg-toast .lg-face{transition:opacity .2s ease .42s,transform .2s ease .42s}\n#esSiteUiOverlays .lg-toast.show .lg-face{opacity:0;transform:translate(-50%,-50%) scale(.6)}\n#esSiteUiOverlays .lg-toast .lg-check-wrap{opacity:0;transform:translate(-50%,-50%) scale(.5);\n  transition:opacity .22s ease .48s,transform .22s cubic-bezier(.34,1.56,.64,1) .48s;}\n#esSiteUiOverlays .lg-toast.show .lg-check-wrap{opacity:1;transform:translate(-50%,-50%) scale(1)}\n#esSiteUiOverlays .lg-toast .lg-icon.error .lg-check-wrap{transition-delay:.04s}\n#esSiteUiOverlays .lg-toast .lg-icon-path{transition:stroke-dashoffset .28s ease .56s}\n#esSiteUiOverlays .lg-toast .lg-icon.error .lg-icon-path{transition-delay:.1s}\n#esSiteUiOverlays .lg-toast .lg-icon-path.check{stroke-dasharray:24;stroke-dashoffset:24}\n#esSiteUiOverlays .lg-toast .lg-icon-path.cross{stroke-dasharray:36;stroke-dashoffset:36}\n#esSiteUiOverlays .lg-toast.show .lg-icon-path{stroke-dashoffset:0}\n#esSiteUiOverlays .page-overlay{position:fixed;inset:0;background:rgba(10,10,15,.75);backdrop-filter:blur(8px);\n  display:none;align-items:center;justify-content:center;z-index:400;}\n#esSiteUiOverlays .page-overlay.show{display:flex}\n#esSiteUiOverlays .overlay-card{background:linear-gradient(155deg,rgba(255,255,255,.14),rgba(255,255,255,.03) 40%,rgba(255,255,255,.05) 100%),rgba(255,255,255,.06);\n  border:1px solid rgba(255,255,255,.22);border-radius:16px;padding:28px 26px;\n  display:flex;flex-direction:column;gap:14px;box-shadow:0 20px 60px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.3);max-width:320px;width:90%;}\n:root[data-theme=\"light\"] #esSiteUiOverlays .overlay-card{background:linear-gradient(155deg,rgba(255,255,255,.6),rgba(255,255,255,.2) 40%,rgba(255,255,255,.3) 100%);\n  border:1px solid rgba(255,255,255,.65);\n  box-shadow:0 20px 60px rgba(20,20,28,.16),inset 0 1px 0 rgba(255,255,255,.7);}\n#esSiteUiOverlays .overlay-title{font-family:var(--font-display);font-weight:700;font-size:1.05rem}\n#esSiteUiOverlays .overlay-sub{font-size:.85rem;color:var(--muted);line-height:1.5}\n#esSiteUiOverlays .overlay-btn-danger{background:transparent;color:var(--red);border:1px solid rgba(255,59,92,.35);\n  font-weight:700;font-size:.85rem;padding:11px 16px;border-radius:10px;width:100%;\n  display:flex;align-items:center;justify-content:center;gap:8px;transition:background .15s var(--ease);}\n#esSiteUiOverlays .overlay-btn-danger:hover{background:rgba(255,59,92,.1)}\n#esSiteUiOverlays .overlay-cancel{background:transparent;border:none;color:var(--muted);font-size:.78rem;align-self:center;text-decoration:underline;cursor:pointer}\n#esSiteUiOverlays .friend-search-card{max-width:380px;text-align:left}\n#esSiteUiOverlays .fs-input-wrap{position:relative}\n#esSiteUiOverlays .fs-input-wrap svg{position:absolute;left:12px;top:50%;transform:translateY(-50%);width:15px;height:15px;opacity:.4;pointer-events:none}\n#esSiteUiOverlays .fs-input-wrap input{width:100%;background:var(--card2);border:1px solid var(--border-strong);border-radius:10px;\n  padding:11px 12px 11px 36px;color:var(--text);font-size:.88rem;outline:none;font-family:var(--font-body);\n  transition:border-color .2s var(--ease);}\n#esSiteUiOverlays .fs-input-wrap input:focus{border-color:var(--accent)}\n#esSiteUiOverlays .fs-results{max-height:320px;overflow-y:auto;display:flex;flex-direction:column;gap:4px;margin-top:2px;min-height:40px}\n#esSiteUiOverlays .fs-user{display:flex;align-items:center;gap:10px;padding:8px;border-radius:10px;transition:background .15s var(--ease);cursor:pointer}\n#esSiteUiOverlays .fs-user:hover{background:var(--card2)}\n#esSiteUiOverlays .fs-avatar{width:36px;height:36px;border-radius:50%;background:linear-gradient(135deg,var(--accent),var(--accent2));\n  display:flex;align-items:center;justify-content:center;font-size:.78rem;font-weight:700;color:#04141a;\n  flex-shrink:0;background-size:cover;background-position:center;}\n#esSiteUiOverlays .fs-user-info{flex:1;min-width:0}\n#esSiteUiOverlays .fs-user-name{font-size:.85rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n#esSiteUiOverlays .fs-user-username{font-size:.74rem;color:var(--muted)}\n#esSiteUiOverlays .fs-verified-badge{display:inline-flex;vertical-align:middle;margin-left:3px;position:relative;top:-1px}\n#esSiteUiOverlays .fs-follow-btn{width:34px;height:34px;border-radius:50%;border:1px solid var(--border-strong);background:var(--card2);\n  color:var(--accent);display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;\n  transition:all .18s var(--ease);}\n#esSiteUiOverlays .fs-follow-btn svg{width:16px;height:16px}\n#esSiteUiOverlays .fs-follow-btn:disabled{opacity:.5;cursor:default}\n#esSiteUiOverlays .mpv-card{width:100%;max-width:340px;\n  background:linear-gradient(155deg,rgba(255,255,255,.14),rgba(255,255,255,.03) 40%,rgba(255,255,255,.05) 100%),rgba(255,255,255,.06);\n  border:1px solid rgba(255,255,255,.22);\n  border-radius:18px;box-shadow:0 20px 60px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.3);padding:26px 22px;text-align:center;}\n:root[data-theme=\"light\"] #esSiteUiOverlays .mpv-card{background:linear-gradient(155deg,rgba(255,255,255,.6),rgba(255,255,255,.2) 40%,rgba(255,255,255,.3) 100%);\n  border:1px solid rgba(255,255,255,.65);\n  box-shadow:0 20px 60px rgba(20,20,28,.16),inset 0 1px 0 rgba(255,255,255,.7);}\n#esSiteUiOverlays .mpv-avatar{width:76px;height:76px;border-radius:50%;background:linear-gradient(135deg,var(--accent),var(--accent2));\n  display:flex;align-items:center;justify-content:center;font-family:var(--font-display);font-weight:700;\n  font-size:1.7rem;color:#04141a;margin:0 auto 12px;background-size:cover;background-position:center;}\n#esSiteUiOverlays .mpv-name{font-family:var(--font-display);font-weight:700;font-size:1.05rem}\n#esSiteUiOverlays .mpv-username{font-size:.82rem;color:var(--muted);margin-top:2px;margin-bottom:16px}\n#esSiteUiOverlays .mpv-stats{display:flex;justify-content:center;gap:22px;margin-bottom:20px}\n#esSiteUiOverlays .mpv-stat{display:flex;flex-direction:column;align-items:center;gap:2px}\n#esSiteUiOverlays .mpv-stat-num{font-family:var(--font-display);font-weight:700;font-size:1rem}\n#esSiteUiOverlays .mpv-stat-label{font-size:.66rem;color:var(--muted);text-transform:uppercase;letter-spacing:.02em}\n#esSiteUiOverlays .mpv-view-btn{width:100%;padding:11px;border-radius:10px;border:none;font-weight:700;font-size:.85rem;\n  background:linear-gradient(135deg,var(--accent),var(--accent2));color:#04141a;margin-bottom:8px;}\n#esSiteUiOverlays .mpv-close-text{background:transparent;border:none;color:var(--muted);font-size:.8rem;text-decoration:underline}\n#esSiteUiOverlays .fs-follow-btn.following{color:#04141a;background:linear-gradient(135deg,var(--accent),var(--accent2));border-color:transparent}\n#esSiteUiOverlays .fs-empty,#esSiteUiOverlays .fs-hint{font-size:.8rem;color:var(--muted);text-align:center;padding:20px 8px}\n#esSiteUiOverlays .fs-loading{display:flex;align-items:center;justify-content:center;gap:8px;font-size:.8rem;color:var(--muted);padding:20px 8px}\n#esSiteUiOverlays .fs-loading-dots{display:inline-flex;gap:4px}\n#esSiteUiOverlays .fs-loading-dots span{width:5px;height:5px;border-radius:50%;background:var(--accent);animation:fsDotBounce 1.1s ease-in-out infinite}\n#esSiteUiOverlays .fs-loading-dots span:nth-child(2){animation-delay:.15s}\n#esSiteUiOverlays .fs-loading-dots span:nth-child(3){animation-delay:.3s}\n\n#esBottomNav{position:fixed;left:0;right:0;bottom:0;z-index:300;height:var(--bnav-h);display:flex;align-items:stretch;background:var(--nav-bg);backdrop-filter:blur(24px) saturate(180%);-webkit-backdrop-filter:blur(24px) saturate(180%);border-top:1px solid var(--border);padding-bottom:env(safe-area-inset-bottom,0)}\n#esBottomNav .bnav-item{position:relative;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:8px 4px 6px;background:transparent;border:none;color:var(--muted);font-size:.65rem;font-weight:600;letter-spacing:.01em;cursor:pointer;transition:color .2s var(--ease);font-family:var(--font-body);text-decoration:none}\n#esBottomNav .bnav-item.active{color:var(--accent)}\n#esBottomNav .bnav-icon-wrap{position:relative;display:inline-flex}\n.notif-nav-dot{position:absolute;top:2px;right:2px;width:8px;height:8px;border-radius:50%;background:var(--red);border:2px solid var(--card2);display:none;pointer-events:none}\n.notif-nav-dot.show{display:block}\n#esBottomNav .bnav-icon-wrap .notif-nav-dot{top:-3px;right:-5px;border-color:var(--nav-bg,var(--card2))}\n\n.acc-toast{position:fixed;left:50%;bottom:28px;transform:translate(-50%,12px);opacity:0;z-index:2147483000;\n  background:var(--card2);border:1px solid var(--border-strong);border-radius:12px;padding:11px 16px;\n  font-size:.82rem;color:var(--text);box-shadow:0 12px 32px rgba(0,0,0,.5);transition:all .3s var(--ease);\n  max-width:88vw;text-align:center;}\n.acc-toast.show{transform:translate(-50%,0);opacity:1}\n.lg-toast{position:fixed;top:16px;left:50%;transform:translate(-50%,-160%) scale(.92);\n  display:flex;align-items:center;gap:12px;padding:10px 22px 10px 12px;border-radius:999px;\n  background:rgba(28,28,36,.55);backdrop-filter:blur(28px) saturate(180%);-webkit-backdrop-filter:blur(28px) saturate(180%);\n  border:1px solid rgba(255,255,255,.16);\n  box-shadow:0 10px 40px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.16);\n  color:#fff;font-size:.86rem;font-weight:600;letter-spacing:.01em;white-space:nowrap;\n  z-index:2147483000;pointer-events:none;opacity:0;\n  transition:transform .6s cubic-bezier(.34,1.56,.64,1),opacity .35s ease;}\n.lg-toast.show{transform:translate(-50%,0) scale(1);opacity:1}\n.lg-toast .lg-icon{width:28px;height:28px;border-radius:30%;flex-shrink:0;position:relative;\n  background:rgba(255,255,255,.14);transform:scale(.4);opacity:0;\n  transition:transform .35s cubic-bezier(.34,1.56,.64,1) .04s,opacity .2s ease .04s;}\n.lg-toast.show .lg-icon{transform:scale(1);opacity:1}\n.lg-toast .lg-icon svg{width:16px;height:16px;overflow:visible;position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);}\n.lg-toast .lg-icon.success svg{color:var(--accent)}\n.lg-toast .lg-icon.error svg{color:var(--red)}\n.lg-toast .lg-face{transition:opacity .2s ease .42s,transform .2s ease .42s}\n.lg-toast.show .lg-face{opacity:0;transform:translate(-50%,-50%) scale(.6)}\n.lg-toast .lg-check-wrap{opacity:0;transform:translate(-50%,-50%) scale(.5);\n  transition:opacity .22s ease .48s,transform .22s cubic-bezier(.34,1.56,.64,1) .48s;}\n.lg-toast.show .lg-check-wrap{opacity:1;transform:translate(-50%,-50%) scale(1)}\n.lg-toast .lg-icon.error .lg-check-wrap{transition-delay:.04s}\n.lg-toast .lg-icon-path{transition:stroke-dashoffset .28s ease .56s}\n.lg-toast .lg-icon.error .lg-icon-path{transition-delay:.1s}\n.lg-toast .lg-icon-path.check{stroke-dasharray:24;stroke-dashoffset:24}\n.lg-toast .lg-icon-path.cross{stroke-dasharray:36;stroke-dashoffset:36}\n.lg-toast.show .lg-icon-path{stroke-dashoffset:0}\n@keyframes skWave{0%{background-position:100% 0}100%{background-position:0 0}}\n@keyframes spin{to{transform:rotate(360deg)}}\n@keyframes fsDotBounce{\n  0%,60%,100%{transform:translateY(0);opacity:.4}\n  30%{transform:translateY(-4px);opacity:1}\n}";

const ES_EXTRA_CSS = `
#esSiteUiOverlays .mpv-avatar{position:relative}
#esSiteUiOverlays .mpv-avatar-stats-hitarea{position:absolute;inset:0;z-index:1;border:0;border-radius:50%;padding:0;background:transparent;cursor:pointer}
/* Account-page glass treatment, shared by the Movies and Football verification dialogs. */
#esSiteUiOverlays .overlay-card.account-glass-card{width:100%;max-width:360px;padding:26px 22px;box-shadow:0 20px 60px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.3),inset 0 -18px 36px rgba(0,0,0,.08);backdrop-filter:blur(18px) saturate(1.18);-webkit-backdrop-filter:blur(18px) saturate(1.18)}
:root[data-theme="light"] #esSiteUiOverlays .overlay-card.account-glass-card{background:linear-gradient(155deg,rgba(255,255,255,.6),rgba(255,255,255,.2) 40%,rgba(255,255,255,.3) 100%);border:1px solid rgba(255,255,255,.65);box-shadow:0 20px 60px rgba(20,20,28,.16),inset 0 1px 0 rgba(255,255,255,.7),inset 0 -18px 36px rgba(25,35,65,.05)}
@media(prefers-reduced-motion:reduce){#esSiteUiOverlays .overlay-card.account-glass-card{backdrop-filter:none;-webkit-backdrop-filter:none}}
#esSiteUiOverlays .acc-btn{background:linear-gradient(90deg,var(--accent),var(--accent2));border:none;color:#04141a;font-weight:700;font-size:.85rem;padding:11px 16px;border-radius:10px;transition:transform .15s var(--ease),box-shadow .15s var(--ease);cursor:pointer}
#esSiteUiOverlays .acc-btn:hover:not(:disabled){transform:translateY(-1px);box-shadow:0 8px 20px rgba(0,224,255,.25)}
#esSiteUiOverlays .acc-btn:disabled{opacity:.5;cursor:not-allowed;transform:none;box-shadow:none}
#esSiteUiOverlays .overlay-cancel{padding:0}
#esSiteUiOverlays .acc-msg{font-size:.78rem;padding:9px 12px;border-radius:8px;margin-top:12px;display:none}
#esSiteUiOverlays .acc-msg.show{display:block}
#esSiteUiOverlays .acc-msg.err{background:rgba(255,59,92,.1);border:1px solid rgba(255,59,92,.3);color:var(--red)}
.es-nav-hidden{display:none!important}
#esBottomNav{transition:transform .22s var(--ease)}
.es-menu-fab{transition:opacity .2s var(--ease),transform .15s var(--ease)}
body:has(.page-overlay.show,.pm-overlay.show,.tr-overlay.show,.ch-ov.show) #esBottomNav{transform:translateY(110%);pointer-events:none}
body:has(.page-overlay.show,.pm-overlay.show,.tr-overlay.show) .es-menu-fab{opacity:0;pointer-events:none}
body.es-has-nav{padding-bottom:calc(var(--bnav-h) + env(safe-area-inset-bottom,0px))}
body.es-replaced-nav.es-has-nav{padding-bottom:0}
.es-bottom-nav{z-index:300}
.es-post-fab{flex:0 0 auto;width:48px;height:48px;margin:-14px 6px 0;border-radius:50%;padding:0;border:none;background:linear-gradient(135deg,var(--accent),var(--accent2));color:#04141a;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 10px 24px rgba(0,224,255,.35);align-self:flex-start;cursor:pointer;transition:transform .15s var(--ease)}
.es-post-fab:active{transform:scale(.94)}
.es-menu-fab{position:fixed;left:18px;bottom:18px;z-index:290;width:46px;height:46px;border-radius:50%;border:1px solid var(--border-strong);background:var(--nav-bg);color:var(--text);backdrop-filter:blur(20px);display:none;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.35);transition:color .15s,border-color .15s}
.es-menu-fab:hover{color:var(--accent);border-color:var(--accent)}
.es-menu-fab .notif-nav-dot{top:4px;right:4px}
.es-menu-list{display:flex;flex-direction:column;gap:1px;padding:4px 10px 12px;overflow-y:auto;flex:1;min-height:0;scrollbar-width:thin;box-sizing:border-box}
.es-menu-list .user-menu-item{width:100%;box-sizing:border-box;display:flex;align-items:center;gap:12px;padding:9px 12px;border-radius:12px;background:none;border:0;color:var(--text);font-size:.88rem;font-weight:600;text-align:left;text-decoration:none;font-family:var(--font-body);cursor:pointer;position:relative}
.es-menu-list .user-menu-item:hover{background:rgba(0,224,255,.09);color:var(--accent)}
.es-menu-list .user-menu-item.active{background:linear-gradient(90deg,rgba(0,224,255,.14),rgba(124,92,255,.14));box-shadow:inset 0 0 0 1px rgba(0,224,255,.25)}
.es-menu-list .user-menu-item svg{width:20px;height:20px;flex-shrink:0}
.es-menu-list .user-menu-item[hidden]{display:none}
.es-menu-list .user-menu-item .notif-menu-dot{position:static;margin-left:auto;display:none;width:8px;height:8px;border-radius:50%;background:var(--red)}
.es-menu-list .user-menu-item .notif-menu-dot.show{display:block}
.es-menu-sep{height:1px;background:var(--border);margin:6px 4px}\n.es-menu-label{padding:10px 12px 4px;font-size:.66rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}\n.es-bottom-nav .bnav-icon-wrap{position:relative;display:inline-flex}\n.es-count{position:absolute;top:-7px;right:-11px;min-width:17px;height:17px;padding:0 4px;border-radius:9px;background:var(--red,#FF3B5C);color:#fff;font-size:.62rem;font-weight:700;line-height:13px;text-align:center;border:2px solid var(--nav-bg,var(--card2));box-sizing:border-box;display:none;pointer-events:none}\n.es-count.show{display:block}
.es-menu-me{display:flex;align-items:center;gap:12px;padding:6px 18px 8px;text-decoration:none;color:inherit}
.es-menu-avatar{width:42px;height:42px;border-radius:50%;flex-shrink:0;background:linear-gradient(135deg,var(--accent),var(--accent2)) center/cover no-repeat;color:#04141a;font-family:var(--font-display);font-weight:700;display:flex;align-items:center;justify-content:center;overflow:hidden}
.es-menu-name{font-weight:700;font-size:.9rem;line-height:1.2;display:flex;align-items:center}
.es-menu-name .pf-verified{display:inline-flex;margin-left:5px;position:relative;top:0;flex-shrink:0}
.es-menu-user{font-size:.76rem;color:var(--muted)}
.es-menu-card{max-width:380px;max-height:88vh}
.es-busy{position:relative!important;pointer-events:none!important;color:transparent!important;text-shadow:none!important;transition:none!important}
.es-busy>*{opacity:0!important}
.es-busy::after{content:"";position:absolute;left:50%;top:50%;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;border:2px solid var(--es-ring-soft,rgba(255,255,255,.3));border-top-color:var(--es-ring,#fff);animation:esRoll .6s linear infinite;box-sizing:border-box}
.es-busy.es-busy-icon>*{opacity:.18!important}
@keyframes esRoll{to{transform:rotate(360deg)}}
@media (min-width:900px){
  .es-bottom-nav{display:none!important}
  body.es-has-nav{padding-bottom:0}
  .es-menu-fab{display:flex}
  body.es-home .es-menu-fab{display:none}
}
@media (max-width:899px){
  body.es-has-nav .acc-fab-toggle{bottom:calc(20px + var(--bnav-h) + env(safe-area-inset-bottom,0px))}
  body.es-has-nav .acc-fab-stack{bottom:calc(84px + var(--bnav-h) + env(safe-area-inset-bottom,0px))}
  body.es-has-nav .acc-deploy-fab,body.es-has-nav .acc-promote-fab,body.es-has-nav .acc-cert-fab,body.es-has-nav .acc-support-fab,body.es-has-nav .pf-feed-fab,body.es-has-nav .cr-support-fab,body.es-has-nav .tr-settings-fab,body.es-has-nav .tr-fab-stack,body.es-has-nav .music-player,body.es-has-nav .pn-card{transform:translateY(calc(-1 * (var(--bnav-h) + env(safe-area-inset-bottom,0px))))}\nbody.es-has-nav .acc-toast,body.es-has-nav .pf-toast,body.es-has-nav .db-toast,body.es-has-nav .pm-toast,body.es-has-nav .tr-toast{translate:0 calc(-1 * (var(--bnav-h) + env(safe-area-inset-bottom,0px)))}
}

/* ---- glass floating bottom navigation ---- */
body.es-has-nav{--bnav-h:80px}
#esBottomNav.es-bottom-nav{left:12px;right:12px;bottom:calc(10px + env(safe-area-inset-bottom,0px));height:62px;max-width:520px;margin:0 auto;padding:0 6px;border-radius:28px;
  background:linear-gradient(155deg,rgba(255,255,255,.17),rgba(255,255,255,.03) 45%,rgba(255,255,255,.07)),rgba(255,255,255,.05);
  backdrop-filter:blur(22px) saturate(190%);-webkit-backdrop-filter:blur(22px) saturate(190%);
  border:1px solid rgba(255,255,255,.24);
  box-shadow:0 14px 40px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.36),inset 0 -1px 0 rgba(255,255,255,.06);
  transition:transform .4s var(--ease),opacity .3s var(--ease)}
:root[data-theme="light"] #esBottomNav.es-bottom-nav{background:linear-gradient(155deg,rgba(255,255,255,.75),rgba(255,255,255,.3)),rgba(255,255,255,.35);border-color:rgba(255,255,255,.8);box-shadow:0 14px 40px rgba(20,20,28,.16),inset 0 1px 0 rgba(255,255,255,.95)}
#esBottomNav.es-nav-compact{transform:translateY(6px) scale(.93);opacity:.88}
#esBottomNav .es-nav-glass{position:absolute;top:6px;bottom:6px;left:0;width:0;border-radius:22px;z-index:0;pointer-events:none;opacity:0;
  background:linear-gradient(160deg,rgba(255,255,255,.28),rgba(255,255,255,.05)),rgba(0,224,255,.1);
  border:1px solid rgba(255,255,255,.32);box-shadow:inset 0 1px 0 rgba(255,255,255,.5),0 6px 18px rgba(0,224,255,.2);
  transition:transform .5s cubic-bezier(.34,1.45,.5,1),width .5s cubic-bezier(.34,1.45,.5,1),opacity .25s var(--ease)}
#esBottomNav .es-nav-glass.no-anim{transition:none}
:root[data-theme="light"] #esBottomNav .es-nav-glass{background:linear-gradient(160deg,rgba(255,255,255,.95),rgba(255,255,255,.4)),rgba(0,160,200,.1);border-color:rgba(255,255,255,.9);box-shadow:inset 0 1px 0 #fff,0 6px 18px rgba(0,120,160,.16)}
#esBottomNav .bnav-item{position:relative;z-index:1;padding:8px 2px 6px;border-radius:22px;transition:color .25s var(--ease),transform .2s var(--ease)}
#esBottomNav .bnav-item:active{transform:scale(.92)}
#esBottomNav .bnav-item.active svg{transform:translateY(-1px) scale(1.1);filter:drop-shadow(0 0 7px rgba(0,224,255,.55))}
#esBottomNav .es-post-fab{position:relative;z-index:1;margin:-16px 4px 0;border:1px solid rgba(255,255,255,.5);box-shadow:0 10px 26px rgba(0,224,255,.38),inset 0 1px 0 rgba(255,255,255,.55)}
#esBottomNav .es-count{border-color:rgba(20,20,30,.55)}
.es-menu-fab{background:linear-gradient(155deg,rgba(255,255,255,.17),rgba(255,255,255,.03) 45%,rgba(255,255,255,.07)),rgba(255,255,255,.05);backdrop-filter:blur(22px) saturate(190%);-webkit-backdrop-filter:blur(22px) saturate(190%);border-color:rgba(255,255,255,.24);box-shadow:0 10px 30px rgba(0,0,0,.3),inset 0 1px 0 rgba(255,255,255,.36)}
:root[data-theme="light"] .es-menu-fab{background:linear-gradient(155deg,rgba(255,255,255,.75),rgba(255,255,255,.3)),rgba(255,255,255,.35);border-color:rgba(255,255,255,.8)}
@media (prefers-reduced-motion:reduce){#esBottomNav,#esBottomNav .es-nav-glass{transition:none!important}}
`;
(function () {
  const st = document.createElement("style");
  st.id = "esSiteUiStyle";
  st.textContent = SITE_UI_CSS + ES_EXTRA_CSS;
  document.head.appendChild(st);
  const holder = document.createElement("div");
  holder.id = "esSiteUiOverlays";
  holder.innerHTML = SITE_UI_MARKUP;
  document.body.appendChild(holder);
})();


async function postJSON(url, body, timeoutMs){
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
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}
async function getJSON(url){
  const res = await fetch(url);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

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
  document.getElementById('esNotifTitle').textContent = 'Notifications' + (unreadCount > 0 ? ' (' + unreadCount + ')' : '');
}

const NOTIF_CHECK_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>';
const NOTIF_TRASH_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0l-1 14a2 2 0 01-2 2H7a2 2 0 01-2-2L4 6"/></svg>';

function refreshNotifTitleFromDOM(){
  const unreadCount = document.querySelectorAll('#esNotifList .notif-row-inner.unread').length;
  document.getElementById('esNotifTitle').textContent = 'Notifications' + (unreadCount > 0 ? ' (' + unreadCount + ')' : '');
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
          document.getElementById('esNotifDot').classList.add('show');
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
          if (!document.getElementById('esNotifList').children.length) {
            document.getElementById('esNotifList').innerHTML = '<div class="flist-empty">No notifications yet.</div>';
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
  const listEl = document.getElementById('esNotifList');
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
      achBtn.type = 'button'; achBtn.className = 'notif-view-post-btn'; achBtn.textContent = 'View';
      achBtn.addEventListener('click', () => { window.location.href = '/achievements'; });
      top.appendChild(achBtn);
    }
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
    if (typeof n.type === 'string' && n.type.indexOf('business_') === 0 && n.meta && typeof n.meta.link === 'string' && n.meta.link.charAt(0) === '/' && n.meta.link.charAt(1) !== '/') {
      const bizBtn = document.createElement('button');
      bizBtn.type = 'button';
      bizBtn.className = 'notif-view-post-btn';
      bizBtn.textContent = (n.type === 'business_application' || n.type === 'business_reverify') ? 'Review' : 'View';
      bizBtn.addEventListener('click', () => { window.location.href = n.meta.link; });
      top.appendChild(bizBtn);
    }

    if (n.type === 'verified') {
      const viewBtn = document.createElement('button');
      viewBtn.type = 'button';
      viewBtn.className = 'notif-view-post-btn';
      viewBtn.textContent = 'View';
      viewBtn.addEventListener('click', () => {
        document.getElementById('esNotifOverlay').classList.remove('show');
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
        document.getElementById('esNotifOverlay').classList.remove('show');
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
    if (n.type === 'referral_signup' || n.type === 'referral_commission' || n.type === 'coin_redeem' || n.type === 'coin_purchase') {
      const viewBtn = document.createElement('button');
      viewBtn.type = 'button';
      viewBtn.className = 'notif-view-post-btn';
      viewBtn.textContent = 'View';
      viewBtn.addEventListener('click', () => {
        document.getElementById('esNotifOverlay').classList.remove('show');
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
document.getElementById('esNotifList').addEventListener('click', async (e) => {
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
async function openNotifOverlay(){
  const overlay = document.getElementById('esNotifOverlay');
  document.getElementById('esNotifList').innerHTML = '<div class="sk-stack"><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div><div class="sk-row"><div class="sk-avatar"></div><div class="sk-row-body"><div class="sk-line w60"></div><div class="sk-line w30"></div></div></div></div>';
  overlay.classList.add('show');
  refreshPushButton();
  try {
    const data = await getJSON('/api/notifications');
    notifRender(data.results || []);
  } catch (err) {
    document.getElementById('esNotifList').innerHTML = '<div class="flist-empty">Could not load notifications. Try again.</div>';
  }
}
async function refreshPushButton(){
  const btn = document.getElementById('esNotifEnablePushBtn');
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
document.getElementById('esNotifEnablePushBtn').addEventListener('click', async () => {
  const btn = document.getElementById('esNotifEnablePushBtn');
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
document.getElementById('esNotifBellBtn').addEventListener('click', openNotifOverlay);
document.getElementById('esNotifCloseBtn').addEventListener('click', () => {
  document.getElementById('esNotifOverlay').classList.remove('show');
});
document.getElementById('esNotifOverlay').addEventListener('click', (e) => {
  if (e.target.id === 'esNotifOverlay') document.getElementById('esNotifOverlay').classList.remove('show');
});
document.getElementById('esNotifMarkReadBtn').addEventListener('click', async () => {
  const btn = document.getElementById('esNotifMarkReadBtn');
  const originalText = btn.textContent;
  btn.disabled = true;
  btn.innerHTML = '<span class="btn-spinner" style="margin-right:4px"></span>Marking…';
  try {
    await postJSON('/api/notifications/mark-all-read', {});
    document.getElementById('esNotifDot').classList.remove('show');
    document.querySelectorAll('#esNotifList .notif-row-inner.unread').forEach(el => el.classList.remove('unread'));
    document.getElementById('esNotifTitle').textContent = 'Notifications';
  } catch (err) {}
  btn.textContent = originalText;
  btn.disabled = false;
});

var LG_ICONS = {
  success: '<svg class="lg-face" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 8V6a2 2 0 012-2h2"/><path d="M16 4h2a2 2 0 012 2v2"/><path d="M20 16v2a2 2 0 01-2 2h-2"/><path d="M8 20H6a2 2 0 01-2-2v-2"/><circle cx="9" cy="10" r=".65" fill="currentColor" stroke="none"/><circle cx="15" cy="10" r=".65" fill="currentColor" stroke="none"/><path d="M9 15c1 1 5 1 6 0"/></svg><svg class="lg-check-wrap" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path class="lg-icon-path check" stroke-linecap="round" stroke-linejoin="round" d="M20 6L9 17l-5-5"/></svg>',
  error: '<svg class="lg-check-wrap" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path class="lg-icon-path cross" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>',
  warning: '<svg class="lg-check-wrap" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 2.8 19h18.4L12 3z"/><path d="M12 9v4"/><path d="M12 16.5h.01"/></svg>'
};
function showLiquidToast(message, type, durationMs){
  var kind = type === 'error' ? 'error' : type === 'warning' ? 'warning' : 'success';
  var toast = document.createElement('div');
  toast.className = 'lg-toast';
  toast.innerHTML = '<span class="lg-icon ' + kind + '">' + LG_ICONS[kind] + '</span><span></span>';
  toast.querySelector('span:last-child').textContent = message;
  if(kind === 'warning'){
    toast.querySelector('.lg-icon svg').style.color = '#ffd447';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
  }
  document.body.appendChild(toast);
  requestAnimationFrame(function(){ requestAnimationFrame(function(){ toast.classList.add('show'); }); });
  setTimeout(function(){
    toast.classList.remove('show');
    setTimeout(function(){ toast.remove(); }, 500);
  }, Number.isFinite(Number(durationMs)) ? Math.max(1000, Math.min(10000, Number(durationMs))) : 2600);
}

var FS_ADD_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path stroke-linecap="round" d="M19 8v6M22 11h-6"/></svg>';
var FS_FOLLOWING_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path stroke-linecap="round" stroke-linejoin="round" d="M17 11l2 2 4-4"/></svg>';
var FS_VERIFIED_BADGE = '<svg class="fs-verified-badge" viewBox="0 0 24 24" width="14" height="14" aria-label="Verified"><path fill="#00E0FF" d="M12 2l2.2 1.8 2.9-.6.9 2.8 2.8.9-.6 2.9L22 12l-1.8 2.2.6 2.9-2.8.9-.9 2.8-2.9-.6L12 22l-2.2-1.8-2.9.6-.9-2.8-2.8-.9.6-2.9L2 12l1.8-2.2-.6-2.9 2.8-.9.9-2.8 2.9.6z"/><path fill="none" stroke="#04141a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M8.3 12.2l2.4 2.3 4.7-5.1"/></svg>';
function esVbMark(svg, u){ return (typeof window !== 'undefined' && window.EsBadges) ? window.EsBadges.mark(svg, u) : svg; }
function fsEsc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]; }); }

import('/activity-crown.js').catch(function(){});
function fsActivityCrown(uid){ if(!uid || String(uid).startsWith('guest_')) return ''; return '<button type="button" class="ac-trigger ac-hidden" hidden data-activity-crown="' + fsEsc(uid) + '" aria-label="Open activity crown rating" title="Activity crown rating"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18.5 1.8 7.7l5.3 3.3L12 3l4.9 8 5.3-3.3L21 18.5H3Zm1.1 2h15.8v1.7H4.1v-1.7Z"/></svg></button>'; }
var fsDebounceTimer = null;

function openFriendSearch(){
  var overlay = document.getElementById('esFriendSearchOverlay');
  if (!overlay) return;
  overlay.classList.add('show');
  var input = document.getElementById('esFsInput');
  var results = document.getElementById('esFsResults');
  input.value = '';
  results.innerHTML = '<div class="fs-hint">Type a username to find friends</div>';
  setTimeout(function(){ input.focus(); }, 150);
}

function closeFriendSearch(){
  var overlay = document.getElementById('esFriendSearchOverlay');
  if (overlay) overlay.classList.remove('show');
}

function fsRenderUser(u){
  var row = document.createElement('div');
  row.className = 'fs-user';
  row.dataset.uid = u.uid;

  var avatar = document.createElement('div');
  avatar.className = 'fs-avatar';
  avatar.dataset.esUid = (u && u.uid) || '';
  if (u.photoURL) {
    avatar.style.backgroundImage = 'url(' + u.photoURL + ')';
  } else {
    avatar.textContent = ((u.firstName || '')[0] || u.username[0] || '?').toUpperCase();
  }

  var info = document.createElement('div');
  info.className = 'fs-user-info';
  var name = document.createElement('div');
  name.className = 'fs-user-name';
  name.innerHTML = fsEsc((u.firstName || u.lastName) ? ((u.firstName || '') + ' ' + (u.lastName || '')).trim() : ('@' + u.username)) + ((u.isAdmin || u.verified) ? esVbMark(FS_VERIFIED_BADGE, u) : '') + fsActivityCrown(u.uid);
  var uname = document.createElement('div');
  uname.className = 'fs-user-username';
  uname.textContent = '@' + (u.matchedAltUsername || u.username);
  info.appendChild(name);
  info.appendChild(uname);

  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'fs-follow-btn' + (u.isFollowing ? ' following' : '');
  btn.innerHTML = u.isFollowing ? FS_FOLLOWING_ICON : FS_ADD_ICON;
  btn.setAttribute('aria-label', u.isFollowing ? 'Unfollow' : 'Add friend');
  btn.addEventListener('click', function(e){ e.stopPropagation(); fsToggleFollow(u.uid, btn); });

  row.appendChild(avatar);
  row.appendChild(info);
  row.appendChild(btn);
  row.addEventListener('click', function(){ openMiniPreview(u.username); });
  return row;
}

function formatCount(n){
  n = Number(n) || 0;
  var units = [{ v: 1e9, s: 'B' }, { v: 1e6, s: 'm' }, { v: 1e3, s: 'k' }];
  for (var i = 0; i < units.length; i++) {
    var u = units[i];
    if (n >= u.v) {
      var val = Math.floor((n / u.v) * 10) / 10;
      return (val % 1 === 0 ? val.toFixed(0) : val.toFixed(1)) + u.s;
    }
  }
  return String(n);
}

async function esOpenPreviewRatings(user){
  if (!user || !user.uid) return;
  try {
    var card = await import('/player-card.js');
    card.openPlayerCard({
      uid: user.uid,
      name: [user.firstName, user.lastName].filter(Boolean).join(' ') || user.username,
      username: user.username,
      photo: user.showProfilePhoto === false ? null : (user.photoURL || null),
      verified: !!(user.isAdmin || user.verified),
    }, { url: '/api/profile/game-stats/' + encodeURIComponent(user.uid), editUrl: user.isSelf ? '/account' : undefined });
  } catch (err) {
    showLiquidToast('Could not open this player’s game stats. Please try again.', 'error');
  }
}
function esMpvBadgeRing(user){
  import('/profile-badge-ring.js?v=9').then(function(m){
    var av = document.getElementById('esMpvAvatar');
    if (user && user.uid) m.attachBadgeRing(av, {
      uid: user.uid,
      playerName: [user.firstName, user.lastName].filter(Boolean).join(' ') || user.username,
      onBadgeTap: function(){ esOpenPreviewRatings(user); },
    });
    else m.clearBadgeRing(av);
  }).catch(function(){});
}
async function openMiniPreview(username){
  var overlay = document.getElementById('esMpvOverlay');
  esMpvBadgeRing(null);
  var previewAvatar = document.getElementById('esMpvAvatar');
  var oldStatsHitArea = previewAvatar.querySelector('.mpv-avatar-stats-hitarea');
  if (oldStatsHitArea) oldStatsHitArea.remove();
  previewAvatar.style.cursor = '';
  document.getElementById('esMpvName').textContent = 'Loading…';
  document.getElementById('esMpvUsername').textContent = '';
  previewAvatar.style.backgroundImage = '';
  previewAvatar.textContent = '-';
  document.getElementById('esMpvFollowers').textContent = '0';
  document.getElementById('esMpvFollowing').textContent = '0';
  document.getElementById('esMpvLikes').textContent = '0';
  overlay.classList.add('show');
  try {
    var res = await fetch('/api/users/' + encodeURIComponent(username) + '/public');
    if (!res.ok) throw new Error();
    var u = await res.json();
    var avatar = previewAvatar;
    if (u.uid) avatar.dataset.esUid = u.uid;
    if (u.photoURL) {
      avatar.style.backgroundImage = 'url(' + u.photoURL + ')';
      avatar.textContent = '';
    } else {
      avatar.textContent = ((u.firstName || '')[0] || (u.username || '?')[0] || '?').toUpperCase();
    }
    document.getElementById('esMpvName').innerHTML = fsEsc((u.firstName || u.lastName) ? ((u.firstName || '') + ' ' + (u.lastName || '')).trim() : ('@' + u.username)) + ((u.isAdmin || u.verified) ? esVbMark(FS_VERIFIED_BADGE, u) : '') + fsActivityCrown(u.uid);
    document.getElementById('esMpvUsername').textContent = '@' + u.username;
    document.getElementById('esMpvFollowers').textContent = formatCount(u.followers != null ? u.followers : 0);
    document.getElementById('esMpvFollowing').textContent = formatCount(u.following != null ? u.following : 0);
    document.getElementById('esMpvLikes').textContent = formatCount(u.likes != null ? u.likes : 0);
    document.getElementById('esMpvViewBtn').onclick = function(){ window.location.href = '/u/' + encodeURIComponent(u.username); };
    if (u.isViewerLoggedIn && u.uid) {
      var statsHitArea = document.createElement('button');
      statsHitArea.type = 'button';
      statsHitArea.className = 'mpv-avatar-stats-hitarea';
      statsHitArea.setAttribute('aria-label', 'View ' + (u.username || 'player') + ' game rating breakdown');
      statsHitArea.title = 'Tap to view this player’s game rating breakdown';
      statsHitArea.addEventListener('click', function(event){
        event.preventDefault();
        event.stopPropagation();
        esOpenPreviewRatings(u);
      });
      avatar.appendChild(statsHitArea);
      avatar.style.cursor = 'pointer';
      esMpvBadgeRing(u);
    }
  } catch (err) {
    document.getElementById('esMpvName').textContent = 'Could not load this profile.';
  }
}
document.getElementById('esMpvCloseBtn').addEventListener('click', function(){
  document.getElementById('esMpvOverlay').classList.remove('show');
});
document.getElementById('esMpvOverlay').addEventListener('click', function(e){
  if (e.target.id === 'esMpvOverlay') document.getElementById('esMpvOverlay').classList.remove('show');
});

async function fsToggleFollow(uid, btn){
  var isFollowingNow = btn.classList.contains('following');
  btn.disabled = true;
  try {
    var res = await fetch('/api/' + (isFollowingNow ? 'unfollow' : 'follow') + '/' + uid, { method: 'POST' });
    if (!res.ok) throw new Error();
    btn.classList.toggle('following', !isFollowingNow);
    btn.innerHTML = !isFollowingNow ? FS_FOLLOWING_ICON : FS_ADD_ICON;
    btn.setAttribute('aria-label', !isFollowingNow ? 'Unfollow' : 'Add friend');
  } catch (err) {
    showLiquidToast('Something went wrong. Try again.', 'error');
  } finally {
    btn.disabled = false;
  }
}

var fsSearchToken = 0;
function fsRunSearch(q){
  var results = document.getElementById('esFsResults');
  var myToken = ++fsSearchToken;
  if (!q) {
    results.innerHTML = '<div class="fs-hint">Type a username to find friends</div>';
    return;
  }
  results.innerHTML = '<div class="fs-loading"><span class="fs-loading-dots"><span></span><span></span><span></span></span>Searching</div>';
  fetch('/api/users/search?q=' + encodeURIComponent(q))
    .then(function(r){ return r.ok ? r.json() : Promise.reject(); })
    .then(function(data){
      if (myToken !== fsSearchToken) return; 
      var list = data.results || [];
      results.innerHTML = '';
      if (!list.length) {
        results.innerHTML = '<div class="fs-empty">No users found for "' + q.replace(/</g, '&lt;') + '"</div>';
        return;
      }
      list.forEach(function(u){ results.appendChild(fsRenderUser(u)); });
    })
    .catch(function(){
      if (myToken !== fsSearchToken) return;
      results.innerHTML = '<div class="fs-empty">Search failed. Try again.</div>';
    });
}



(function(){
  var esFsInput = document.getElementById('esFsInput');
  var esFsCloseBtn = document.getElementById('esFsCloseBtn');
  var fsOverlay = document.getElementById('esFriendSearchOverlay');
  if (esFsInput) {
    esFsInput.addEventListener('input', function(){
      var q = esFsInput.value.trim();
      clearTimeout(fsDebounceTimer);
      fsDebounceTimer = setTimeout(function(){ fsRunSearch(q); }, 300);
    });
  }
  if (esFsCloseBtn) esFsCloseBtn.addEventListener('click', closeFriendSearch);
  if (fsOverlay) {
    fsOverlay.addEventListener('click', function(e){
      if (e.target === fsOverlay) closeFriendSearch();
    });
  }
})();

const ES_VERIFIED_BADGE = '<svg class="pf-verified" viewBox="0 0 24 24" width="18" height="18" aria-label="Verified"><path fill="#00E0FF" d="M12 2l2.2 1.8 2.9-.6.9 2.8 2.8.9-.6 2.9L22 12l-1.8 2.2.6 2.9-2.8.9-.9 2.8-2.9-.6L12 22l-2.2-1.8-2.9.6-.9-2.8-2.8-.9.6-2.9L2 12l1.8-2.2-.6-2.9 2.8-.9.9-2.8 2.9.6z"/><path fill="none" stroke="#04141a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M8.3 12.2l2.4 2.3 4.7-5.1"/></svg>';
const ES_LINKS = [
  { href: "/", label: "Home", icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z"/>' },
  { href: "/live", label: "Live TV", icon: '<rect x="2" y="4" width="20" height="14" rx="2.5"/><path stroke-linecap="round" d="M8 21h8"/><path d="M10.5 8.5l4 2.5-4 2.5z" fill="currentColor" stroke="none"/>' },
  { href: "/profile", label: "Profile", icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/>' },
  { href: "/achievements", label: "Achievements", icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0z"/><path stroke-linecap="round" stroke-linejoin="round" d="M17 5h3v2a3 3 0 01-3 3M7 5H4v2a3 3 0 003 3"/>' },
  { href: "/football", label: "Football", icon: '<circle cx="12" cy="12" r="9"/><path stroke-linejoin="round" d="M12 8l3.5 2.5-1.3 4h-4.4l-1.3-4z"/><path stroke-linecap="round" d="M12 3v5M20.5 9.5L15.5 10.5M17.5 19l-3.3-4.5M6.5 19l3.3-4.5M3.5 9.5l5 1"/>' },
  { href: "/tools", label: "Tools", icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z"/>' },
  { href: "/tools/trading", label: "Trading", icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M3 17l6-6 4 4 8-8"/><path stroke-linecap="round" stroke-linejoin="round" d="M15 7h6v6"/>' },
  { href: "/promote", label: "Promote", icon: '<path d="m3 11 18-5v12L3 14v-3z" stroke-linejoin="round"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" stroke-linecap="round"/>' },
  { href: "/giveaway", label: "Giveaway", icon: '<rect x="3" y="8" width="18" height="4" rx="1"/><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v13M19 12v7a2 2 0 01-2 2H7a2 2 0 01-2-2v-7"/><path stroke-linecap="round" stroke-linejoin="round" d="M7.5 8a2.5 2.5 0 010-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 010 5"/>' },
  { href: "/channel-react", label: "Channel Reaction", icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 00-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 000-7.8z"/>' },
  { href: "/deploy-bot", label: "Deploy Bot", icon: '<rect x="3" y="11" width="18" height="10" rx="2"/><circle cx="8.5" cy="16" r="1" fill="currentColor"/><circle cx="15.5" cy="16" r="1" fill="currentColor"/><path stroke-linecap="round" d="M12 11V7M9 3h6"/>' },
  { href: "/developers", label: "Developers", icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M16 18l6-6-6-6M8 6l-6 6 6 6"/>' },
  { href: "/coding", label: "Cod\\ng", icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M8 8l-4 4 4 4M16 8l4 4-4 4M14 5l-4 14"/>' },
  { href: "/account", label: "Account", icon: '<circle cx="12" cy="12" r="3"/><path stroke-linecap="round" stroke-linejoin="round" d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09a1.65 1.65 0 001.51-1 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33h0a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51h0a1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82v0a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/>', dot: true },
];
const ES_ICON_SEARCH = '<path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>';
const ES_ICON_BELL = '<path stroke-linecap="round" stroke-linejoin="round" d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0"/>';
const ES_ICON_DOWNLOAD = '<path d="M12 3v12m0 0l-4-4m4 4l4-4M4 19h16"/>';
const ES_ICON_MOON = '<path stroke-linecap="round" stroke-linejoin="round" d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/>';
const ES_ICON_LUDO = '<rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="9" cy="9" r="1.1" fill="currentColor"/><circle cx="15" cy="15" r="1.1" fill="currentColor"/><circle cx="15" cy="9" r="1.1" fill="currentColor"/><circle cx="9" cy="15" r="1.1" fill="currentColor"/>';
const ES_ICON_WHOT = '<rect x="5" y="3.5" width="14" height="17" rx="2.6"/><path stroke-linecap="round" stroke-linejoin="round" d="M12 8.2l1.2 2.6 2.8.3-2.1 1.9.6 2.8L12 14.3l-2.5 1.5.6-2.8-2.1-1.9 2.8-.3z"/>';
const ES_ICON_SNAKES = '<path stroke-linecap="round" stroke-linejoin="round" d="M5 20c-2.2 0-2.2-3.4 0-3.4h8c2.4 0 2.4-4.2 0-4.2H9c-2.4 0-2.4-4.2 0-4.2h6.2"/><circle cx="17.6" cy="8.1" r="2.2"/><path stroke-linecap="round" d="M19.8 8.1h1.7"/>';
const ES_ICON_TTT = '<path stroke-linecap="round" d="M9 3.5v17M15 3.5v17M3.5 9h17M3.5 15h17"/>';
const ES_ICON_MOVIES = '<rect x="3" y="3" width="18" height="18" rx="2.2"/><path stroke-linecap="round" d="M7 3v18M17 3v18M3 12h18M3 7h4M3 17h4M17 17h4M17 7h4"/>';
const ES_ICON_CHESS = '<circle cx="12" cy="6.5" r="3"/><path stroke-linecap="round" stroke-linejoin="round" d="M9.8 10.5h4.4M10.4 10.5c0 3-2 4-2.6 7h8.4c-.6-3-2.6-4-2.6-7M6 20.5h12"/>';
const ES_ICON_SHIELD = '<path stroke-linecap="round" stroke-linejoin="round" d="M12 2l8 4v6c0 5-3.4 8.4-8 10-4.6-1.6-8-5-8-10V6l8-4z"/><path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4"/>';
const ES_ICON_LOGOUT = '<path stroke-linecap="round" stroke-linejoin="round" d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/>';
const ES_ICON_MENU = '<path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16"/>';
const ES_ICON_PLUS = '<path stroke-linecap="round" d="M12 5v14M5 12h14"/>';
const ES_ICON_HOME = ES_LINKS[0].icon;
const ES_ICON_LIVE = ES_LINKS[1].icon;
const ES_ICON_CHAT = '<path stroke-linecap="round" stroke-linejoin="round" d="M21 12a8 8 0 01-11.6 7.1L4 20.5l1.4-4.7A8 8 0 1121 12z"/><path stroke-linecap="round" d="M8.5 11.5h7M8.5 14.5h4.5"/>';
const ES_ICON_USER = ES_LINKS[2].icon;

function esSvg(inner, size, cls) {
  const ns = "http://www.w3.org/2000/svg";
  const s = document.createElementNS(ns, "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("fill", "none");
  s.setAttribute("stroke", "currentColor");
  s.setAttribute("stroke-width", "1.8");
  s.setAttribute("aria-hidden", "true");
  if (size) { s.setAttribute("width", String(size)); s.setAttribute("height", String(size)); }
  if (cls) s.setAttribute("class", cls);
  s.innerHTML = inner;
  return s;
}

function esEl(tag, props, kids) {
  const n = document.createElement(tag);
  Object.keys(props || {}).forEach((k) => {
    const v = props[k];
    if (v == null || v === false) return;
    if (k === "class") n.className = v;
    else if (k === "text") n.textContent = v;
    else if (k.slice(0, 2) === "on") n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? "" : v);
  });
  (kids || []).forEach((c) => { if (c != null) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
  return n;
}

const ES_DEFAULTS = { "--bnav-h": "58px", "--nav-bg": "rgba(10,10,15,.98)", "--ease": "cubic-bezier(.22,1,.36,1)", "--red": "#FF3B5C", "--accent": "#00E0FF", "--accent2": "#7c5cff", "--card2": "#1B1B27", "--border": "rgba(255,255,255,.07)", "--border-strong": "rgba(255,255,255,.13)", "--text": "#F3F3FA", "--muted": "rgba(255,255,255,.42)", "--muted2": "rgba(255,255,255,.22)", "--font-body": "Inter,-apple-system,sans-serif", "--font-display": "'Space Grotesk',Inter,sans-serif", "--font-mono": "ui-monospace,monospace" };
(function () {
  const cs = getComputedStyle(document.documentElement);
  Object.keys(ES_DEFAULTS).forEach((k) => {
    if (!cs.getPropertyValue(k).trim()) document.documentElement.style.setProperty(k, ES_DEFAULTS[k]);
  });
})();



const esState = { me: null, nav: false, ready: false };

function esActivePath() {
  const p = location.pathname.replace(/\/+$/, "") || "/";
  return p;
}

function esIsActive(href) {
  const p = esActivePath();
  if (href === "/") return p === "/";
  if (href === "/tools" && (p === "/tools/trading" || p.indexOf("/tools/trading/") === 0)) return false;
  return p === href || p.indexOf(href + "/") === 0 || (href === "/profile" && p.indexOf("/u/") === 0 && esState.me && p === "/u/" + esState.me.username);
}

function esSetDots(on) {
  esState.notifDot = !!on;
  const show = !!on || (esState.chatUnread || 0) > 0;
  document.querySelectorAll(".js-dot").forEach((el) => el.classList.toggle("show", show));
}

/* ---- Chats: unread state + live stream (server-sent events, no polling, no Firestore listener) ---- */
function esApplyChatUnread(total) {
  esState.chatUnread = Math.max(0, Number(total) || 0);
  esSetCount("chats", esState.chatUnread);
  esSetDots(esState.notifDot);
}

function esStartChatStream() {
  if (esState.chatStream || !window.EventSource || !esState.me) return;
  const src = new EventSource("/api/chats/stream");
  esState.chatStream = src;
  src.addEventListener("chat", (ev) => {
    let d = null;
    try { d = JSON.parse(ev.data); } catch (e) { return; }
    if (d && d.t === "unread") esApplyChatUnread(d.total);
    // Delivery receipts: this device has the message, so tell the server (the sender's single tick becomes two).
    if (d && d.t === "pending") esAckChats(d.peers);
    if (d && d.t === "msg" && !d.mine && !(window.__esChatViewing === d.peer && document.visibilityState === "visible")) esQueueAck(d.peer);
    if (d && d.t === "call") esRouteCall(d);
    window.dispatchEvent(new CustomEvent("es-chat", { detail: d }));
  });
  src.onerror = () => {
    // The browser retries on its own; give up for good if the server refused the stream.
    if (src.readyState === 2) esState.chatStream = null;
  };
}

function esLoadChats() {
  if (!esState.chatsLoad) esState.chatsLoad = import("/chats.js?v=8");
  return esState.chatsLoad;
}

function esAckChats(peers) {
  if (!peers || !peers.length) return;
  fetch("/api/chats/ack", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ peers: peers }) }).catch(() => {});
}
function esQueueAck(peer) {
  esState.ackQueue = esState.ackQueue || new Set();
  esState.ackQueue.add(peer);
  clearTimeout(esState.ackTimer);
  esState.ackTimer = setTimeout(() => { const peers = [...esState.ackQueue]; esState.ackQueue.clear(); esAckChats(peers); }, 500);
}

/* Incoming calls can arrive on any page: load the calling module on demand and hand it events in order. */
function esRouteCall(d) {
  if (window.EsCalls && window.EsCalls.__ready && !esState.callBuf) return; // its own listener receives it
  esState.callBuf = esState.callBuf || [];
  esState.callBuf.push(d);
  if (esState.callLoading) return;
  esState.callLoading = true;
  import("/chat-calls.js?v=7").then(() => {
    const buf = esState.callBuf; esState.callBuf = null; esState.callLoading = false;
    buf.forEach((ev) => window.EsCalls.handle(ev));
  }).catch(() => { esState.callBuf = null; esState.callLoading = false; });
}

window.EsChats = window.EsChats || {
  open: function (arg) {
    if (!esState.me) { window.location.href = "/login"; return; }
    esLoadChats().then(() => { if (window.EsChats && window.EsChats.__ready) window.EsChats.open(arg); }).catch(() => {});
  },
};

function esTrustCss() {
  if (document.getElementById("esTrustCss")) return;
  const st = document.createElement("style");
  st.id = "esTrustCss";
  st.textContent = [
    ".es-trust-ov{position:fixed;inset:0;z-index:9600;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(10,10,15,.75);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);font-family:var(--font-body,Inter,-apple-system,sans-serif)}",
    ".es-trust-card{width:100%;max-width:340px;text-align:center;padding:30px 24px 18px;border-radius:16px;color:var(--text,#F3F3FA);background:linear-gradient(155deg,rgba(255,255,255,.14),rgba(255,255,255,.03) 40%,rgba(255,255,255,.05) 100%),rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.22);box-shadow:0 20px 60px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.3)}",
    ":root[data-theme=\"light\"] .es-trust-card{background:linear-gradient(155deg,rgba(255,255,255,.6),rgba(255,255,255,.2) 40%,rgba(255,255,255,.3) 100%);border:1px solid rgba(255,255,255,.65);box-shadow:0 20px 60px rgba(20,20,28,.16),inset 0 1px 0 rgba(255,255,255,.7)}",
    ".es-trust-icon{width:60px;height:60px;border-radius:18px;margin:0 auto 18px;display:flex;align-items:center;justify-content:center;color:var(--accent,#00E0FF);background:rgba(0,224,255,.12);border:1px solid rgba(0,224,255,.3)}",
    ".es-trust-title{font-family:var(--font-display,'Space Grotesk',Inter,sans-serif);font-size:1.15rem;font-weight:700;margin-bottom:8px}",
    ".es-trust-dev{font-size:.84rem;color:var(--muted,rgba(255,255,255,.55));line-height:1.45;margin-bottom:12px}",
    ".es-trust-more{margin:0 0 20px;font-size:.8rem;color:var(--muted,rgba(255,255,255,.55));line-height:1.5}",
    ".es-trust-more summary{cursor:pointer;color:var(--accent,#00E0FF);font-weight:600;list-style:none}",
    ".es-trust-more summary::-webkit-details-marker{display:none}",
    ".es-trust-more div{margin-top:8px}",
    ".es-trust-yes{width:100%;padding:13px;border:0;border-radius:12px;font-weight:700;font-size:.92rem;font-family:inherit;cursor:pointer;color:#04141a;background:linear-gradient(135deg,var(--accent,#00E0FF),var(--accent2,#7c5cff))}",
    ".es-trust-no{width:100%;margin-top:8px;padding:12px;border:0;background:none;color:var(--muted,rgba(255,255,255,.55));font-size:.85rem;font-family:inherit;cursor:pointer}",
    ".es-trust-yes:disabled,.es-trust-no:disabled{opacity:.6}",
    ".es-trust-error{min-height:18px;margin:0 0 12px;color:#ff6b82;font-size:.78rem;line-height:1.4}"
  ].join("\n");
  document.head.appendChild(st);
}

function esEnsureEmailVerification() {
  if (window.ESTEmailVerification) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "/email-verification.js";
    const nonceSource = document.querySelector("script[nonce]");
    if (nonceSource) script.nonce = nonceSource.nonce || nonceSource.getAttribute("nonce") || "";
    script.onload = () => window.ESTEmailVerification ? resolve() : reject(new Error("Email verification is unavailable. Reload and try again."));
    script.onerror = () => reject(new Error("Email verification could not be loaded. Reload and try again."));
    document.head.appendChild(script);
  });
}

async function esTrustOtpPost(url, body) {
  const response = await fetch(url, {
    method: "POST", credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body || {})
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error || "Could not update trusted-device status."), { code: data.code || "" });
  return data;
}

function esMaybeTrustPrompt() {
  try { if (sessionStorage.getItem("es_trust_asked")) return; } catch (e) {}
  fetch("/api/devices/prompt", { credentials: "same-origin" })
    .then((r) => (r.ok ? r.json() : { prompt: false }))
    .then((d) => {
      if (!d.prompt) return;
      try { sessionStorage.setItem("es_trust_asked", "1"); } catch (e) {}
      esTrustCss();
      const ov = esEl("div", { class: "es-trust-ov", id: "esTrustOverlay" });
      const yes = esEl("button", { type: "button", class: "es-trust-yes", text: "Trust this device" });
      const no = esEl("button", { type: "button", class: "es-trust-no", text: "Not now" });
      async function answer(trusted) {
        if (!trusted) return ov.remove();
        yes.disabled = true; no.disabled = true;
        try {
          await esEnsureEmailVerification();
          await window.ESTEmailVerification.require({
            purpose: "trust_device_add"
          });
          ov.remove();
        } catch (error) {
          yes.disabled = false; no.disabled = false;
          let message = ov.querySelector(".es-trust-error");
          if (!message) {
            message = esEl("div", { class: "es-trust-error", role: "status", "aria-live": "polite" });
            const card = ov.querySelector(".es-trust-card");
            card.insertBefore(message, yes);
          }
          message.textContent = error.message || "Could not update trusted-device status.";
        }
      }
      yes.addEventListener("click", () => answer(true));
      no.addEventListener("click", () => answer(false));
      const sub = [d.device && d.device.name, d.device && d.device.browser, d.device && d.device.os].filter(Boolean).join(" \u00b7 ");
      const icon = esEl("div", { class: "es-trust-icon" }, [esSvg('<rect x="7" y="2.5" width="10" height="19" rx="2.2"/><path stroke-linecap="round" d="M11 18.5h2"/>', 28)]);
      const more = esEl("details", { class: "es-trust-more" }, [
        esEl("summary", { text: "Learn more" }),
        esEl("div", { text: "A trusted device stays signed in while you use it and signs out after 5 days of inactivity, or when your account is signed in on another device." }),
      ]);
      ov.appendChild(esEl("div", { class: "es-trust-card" }, [
        icon,
        esEl("div", { class: "es-trust-title", text: "Trust this device?" }),
        esEl("div", { class: "es-trust-dev", text: sub }),
        more,
        yes,
        no,
      ]));
      document.body.appendChild(ov);
    })
    .catch(() => {});
}

function esSetCount(key, n) {
  document.querySelectorAll('[data-es-count="' + key + '"]').forEach((el) => {
    el.textContent = n > 99 ? "99+" : String(n);
    el.classList.toggle("show", n > 0);
  });
}

function esRefreshDots() {
  if (document.visibilityState !== "visible") return;
  fetch("/api/notifications/unread", { credentials: "same-origin" })
    .then((r) => (r.ok ? r.json() : { hasUnread: false, count: 0 }))
    .then((d) => { esSetDots(!!d.hasUnread); esSetCount("more", d.count || 0); if (Array.isArray(d.achievements) && d.achievements.length) import("/achievement-toast.js").then((m) => m.showAchievementToasts(d.achievements)).catch(() => {}); })
    .catch(() => {});
  fetch("/api/feed/following/unseen-count", { credentials: "same-origin" })
    .then((r) => (r.ok ? r.json() : { count: 0 }))
    .then((d) => esSetCount("home", d.count || 0))
    .catch(() => {});
  fetch("/api/status/unseen-count", { credentials: "same-origin" })
    .then((r) => (r.ok ? r.json() : { count: 0 }))
    .then((d) => esSetCount("profile", d.count || 0))
    .catch(() => {});
}
window.addEventListener("es-status-changed", () => esRefreshDots());

let esGiftOpen = false;
let esPremiumPromoOpen = false;
let esPremiumPromoTimer = null;
const ES_GIFT_ICON = '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="24" width="48" height="14" rx="3"/><path d="M12 38v18a3 3 0 003 3h34a3 3 0 003-3V38"/><path d="M32 24v35"/><path d="M32 24c-4-12-18-12-18-4 0 5 9 4 18 4zM32 24c4-12 18-12 18-4 0 5-9 4-18 4z"/></svg>';
const ES_COIN_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M9 9.5c0-1.2 1.3-2 3-2s3 .8 3 2-1.3 1.8-3 2-3 .8-3 2 1.3 2 3 2 3-.8 3-2"/></svg>';

function esGiftStyles() {
  if (document.getElementById("esGiftCss")) return;
  const st = document.createElement("style");
  st.id = "esGiftCss";
  st.textContent =
    "@keyframes gfIn{from{opacity:0;transform:translateY(18px) scale(.94)}to{opacity:1;transform:none}}" +
    "@keyframes gfShake{0%,100%{transform:rotate(0)}10%{transform:rotate(-12deg) scale(1.04)}20%{transform:rotate(11deg) scale(1.04)}30%{transform:rotate(-9deg)}40%{transform:rotate(8deg)}50%{transform:rotate(-5deg)}60%{transform:rotate(3deg)}70%,90%{transform:rotate(0)}}" +
    "@keyframes gfGlow{0%,100%{box-shadow:0 0 0 0 rgba(0,224,255,.35),0 12px 30px rgba(0,0,0,.35)}50%{box-shadow:0 0 0 14px rgba(0,224,255,0),0 12px 30px rgba(0,0,0,.35)}}" +
    "@keyframes gfSpark{0%{opacity:0;transform:translate(0,0) scale(.3)}25%{opacity:1}100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(1)}}" +
    "@keyframes gfPop{0%{transform:scale(.6);opacity:0}60%{transform:scale(1.12);opacity:1}100%{transform:scale(1)}}" +
    ".gf-card{position:relative;width:100%;max-width:340px;padding:30px 22px 22px;border-radius:20px;text-align:center;overflow:hidden;" +
    "background:linear-gradient(155deg,rgba(255,255,255,.16),rgba(255,255,255,.03) 40%,rgba(255,255,255,.06) 100%),rgba(18,18,28,.62);" +
    "backdrop-filter:blur(22px);-webkit-backdrop-filter:blur(22px);border:1px solid rgba(255,255,255,.24);" +
    "box-shadow:0 24px 70px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.32);animation:gfIn .45s cubic-bezier(.2,.9,.3,1.2) both}" +
    ":root[data-theme=light] .gf-card{background:linear-gradient(155deg,rgba(255,255,255,.75),rgba(255,255,255,.35)),rgba(255,255,255,.7);border-color:rgba(255,255,255,.7);box-shadow:0 24px 70px rgba(20,20,28,.2),inset 0 1px 0 rgba(255,255,255,.8)}" +
    ".gf-glow{position:absolute;left:50%;top:-60px;width:260px;height:260px;margin-left:-130px;border-radius:50%;background:radial-gradient(circle,rgba(0,224,255,.28),rgba(124,92,255,.14) 45%,transparent 70%);pointer-events:none}" +
    ".gf-box{position:relative;width:84px;height:84px;margin:0 auto 14px;border-radius:24px;display:flex;align-items:center;justify-content:center;color:#04141a;" +
    "background:linear-gradient(135deg,var(--accent,#00E0FF),var(--accent2,#7c5cff));animation:gfShake 1.5s .5s ease-in-out 2,gfGlow 2s 1.9s ease-out infinite}" +
    ".gf-box svg{width:48px;height:48px}" +
    ".gf-spark{position:absolute;left:50%;top:42px;width:7px;height:7px;margin-left:-3px;border-radius:50%;background:var(--accent,#00E0FF);opacity:0;animation:gfSpark 1.6s ease-out infinite}" +
    ".gf-title{position:relative;font-family:var(--font-display,inherit);font-size:1.15rem;font-weight:700;letter-spacing:-.01em;color:var(--text,#fff)}" +
    ".gf-from{position:relative;margin-top:6px;font-size:.85rem;color:var(--muted,rgba(255,255,255,.6))}" +
    ".gf-from b{color:var(--accent,#00E0FF)}" +
    ".gf-amt{position:relative;display:inline-flex;align-items:center;gap:8px;margin:16px 0 20px;padding:10px 20px;border-radius:999px;font-family:var(--font-mono,ui-monospace,monospace);font-size:1.6rem;font-weight:800;color:var(--text,#fff);" +
    "background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.2);animation:gfPop .6s .35s both}" +
    ".gf-amt svg{width:26px;height:26px;color:#FFC93C}" +
    ".gf-amt small{font-size:.8rem;font-weight:700;color:var(--muted,rgba(255,255,255,.6));letter-spacing:.04em}" +
    ".gf-btn{position:relative;width:100%;padding:14px;border:none;border-radius:13px;font-weight:700;font-size:.92rem;cursor:pointer;font-family:inherit;color:#04141a;background:linear-gradient(90deg,var(--accent,#00E0FF),var(--accent2,#7c5cff));box-shadow:0 8px 22px rgba(0,224,255,.25)}" +
    ".gp-close{position:absolute;top:10px;right:10px;width:30px;height:30px;border-radius:50%;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.08);color:var(--text,#fff);font-size:1.2rem;line-height:1}" +
    ".gp-premium-card{max-width:440px;padding:36px 32px 30px;max-height:calc(100dvh - 32px);overflow-y:auto;overscroll-behavior:contain}" +
    ".gp-premium-card .gf-box{margin-bottom:20px}.gp-premium-card .gf-title{font-size:1.35rem;line-height:1.25;margin-bottom:10px}" +
    ".gp-benefits{position:relative;max-width:350px;margin:0 auto 8px;color:var(--muted,rgba(255,255,255,.72));font-size:.9rem;line-height:1.75;letter-spacing:.005em}" +
    ".gp-price{position:relative;margin:14px 0 22px;font-family:var(--font-mono,monospace);font-size:1.45rem;line-height:1.45;font-weight:800;color:var(--text,#fff)}.gp-price small{font:600 .78rem var(--font-body,inherit);color:var(--muted,rgba(255,255,255,.72))}" +
    ".gp-premium-card .gf-btn{padding:15px 16px;font-size:.96rem}" +
    "@media(max-width:480px){.gp-premium-card{padding:32px 22px 24px;border-radius:18px}.gp-premium-card .gf-box{width:72px;height:72px;margin-bottom:17px}.gp-premium-card .gf-box svg{width:42px;height:42px}.gp-premium-card .gf-title{font-size:1.2rem}.gp-benefits{font-size:.84rem;line-height:1.7}.gp-price{font-size:1.3rem;margin:12px 0 18px}}" +
    "@media (prefers-reduced-motion:reduce){.gf-card,.gf-box,.gf-spark,.gf-amt{animation:none!important}.gf-spark{display:none}}";
  document.head.appendChild(st);
}

function esCheckCoinGift() {
  if (esGiftOpen || document.visibilityState !== "visible") return;
  fetch("/api/coin-gifts/pending", { credentials: "same-origin" })
    .then((r) => (r.ok ? r.json() : { gift: null }))
    .then((d) => {
      const g = d && d.gift;
      if (!g || esGiftOpen) return;
      esGiftOpen = true;
      esGiftStyles();
      const ov = document.createElement("div");
      ov.className = "page-overlay show";
      ov.style.zIndex = "9600";
      const card = document.createElement("div");
      card.className = "gf-card";
      const from = document.createElement("div");
      from.className = "gf-from";
      const fromName = document.createElement("b");
      fromName.textContent = g.from;
      from.append(fromName, " sent you a surprise");
      const amt = document.createElement("div");
      amt.className = "gf-amt";
      amt.innerHTML = ES_COIN_ICON;
      const num = document.createElement("span");
      num.textContent = "0";
      const unit = document.createElement("small");
      unit.textContent = "COINS";
      amt.append(num, unit);
      const ok = document.createElement("button");
      ok.type = "button";
      ok.className = "gf-btn";
      ok.textContent = "Awesome";
      const box = document.createElement("div");
      box.className = "gf-box";
      box.innerHTML = ES_GIFT_ICON;
      const title = document.createElement("div");
      title.className = "gf-title";
      title.textContent = "You received a gift!";
      const glow = document.createElement("div");
      glow.className = "gf-glow";
      card.appendChild(glow);
      for (let i = 0; i < 10; i++) {
        const sp = document.createElement("i");
        sp.className = "gf-spark";
        const ang = (Math.PI * 2 * i) / 10;
        sp.style.setProperty("--dx", Math.round(Math.cos(ang) * (70 + (i % 3) * 14)) + "px");
        sp.style.setProperty("--dy", Math.round(Math.sin(ang) * (60 + (i % 3) * 12)) + "px");
        sp.style.animationDelay = (0.5 + (i % 5) * 0.12) + "s";
        card.appendChild(sp);
      }
      card.append(box, title, from, amt, ok);
      ov.appendChild(card);
      document.body.appendChild(ov);
      const target = Number(g.amount) || 0;
      const t0 = performance.now() + 350;
      (function tick(now) {
        const k = Math.min(1, Math.max(0, (now - t0) / 900));
        num.textContent = String(Math.round(target * (1 - Math.pow(1 - k, 3))));
        if (k < 1 && ov.isConnected) requestAnimationFrame(tick);
        else num.textContent = String(target);
      })(performance.now());
      ok.addEventListener("click", () => {
        fetch("/api/coin-gifts/" + encodeURIComponent(g.id) + "/seen", { method: "POST", credentials: "same-origin" }).catch(() => {});
      ov.remove();
      esGiftOpen = false;
      setTimeout(esCheckCoinGift, 400);
      esSchedulePremiumPromotion(900);
      });
    })
    .catch(() => {});
}

function esPromotionBlocked() {
  const path = String(window.location.pathname || "").replace(/\/+$/, "").toLowerCase();
  if (["/account", "/checkout", "/payment", "/chess", "/ludo", "/whot", "/snakes", "/tictactoe", "/tic-tac-toe", "/trading"].includes(path)) return true;
  if (document.querySelector(".page-overlay.show,.pm-overlay.show,.tr-overlay.show,.mv-download-popup,.ad-overlay.show,.checkout-overlay.show")) return true;
  return Array.from(document.querySelectorAll("[role='dialog']")).some((dialog) => {
    const style = window.getComputedStyle(dialog);
    return dialog.getClientRects().length > 0 && style.display !== "none" && style.visibility !== "hidden";
  });
}

function esSchedulePremiumPromotion(delay) {
  if (esPremiumPromoTimer) clearTimeout(esPremiumPromoTimer);
  esPremiumPromoTimer = setTimeout(esCheckPremiumPromotion, delay);
}

function esCheckPremiumPromotion() {
  esPremiumPromoTimer = null;
  if (esPremiumPromoOpen || !esState.me || document.visibilityState !== "visible") return;
  if (esPromotionBlocked() || esGiftOpen) return esSchedulePremiumPromotion(12000);
  fetch("/api/premium-promotion", { credentials: "same-origin", headers: { Accept: "application/json" } })
    .then((r) => (r.ok ? r.json() : null))
    .then((state) => {
      if (!state || !state.eligible || esPremiumPromoOpen) return;
      if (esPromotionBlocked() || esGiftOpen || document.visibilityState !== "visible") return esSchedulePremiumPromotion(12000);
      return fetch("/api/premium-promotion/shown", { method: "POST", credentials: "same-origin", headers: { Accept: "application/json" } })
        .then((r) => (r.ok ? r.json() : { shown: false }))
        .then((claim) => { if (claim && claim.shown && !esPromotionBlocked() && !esGiftOpen && document.visibilityState === "visible") esShowPremiumPromotion(state); });
    })
    .catch(() => {});
}

function esShowPremiumPromotion(offer) {
  if (esPremiumPromoOpen || esPromotionBlocked() || esGiftOpen || !offer || !Number.isFinite(Number(offer.priceNgn)) || !Number.isFinite(Number(offer.days))) return;
  esPremiumPromoOpen = true;
  esGiftOpen = true;
  esGiftStyles();
  const ov = document.createElement("div");
  ov.className = "page-overlay show";
  ov.style.zIndex = "9600";
  ov.setAttribute("role", "dialog");
  ov.setAttribute("aria-modal", "true");
  ov.setAttribute("aria-label", "Account Premium offer");
  const card = document.createElement("div");
  card.className = "gf-card gp-premium-card";
  const close = document.createElement("button");
  close.type = "button";
  close.className = "gp-close";
  close.setAttribute("aria-label", "Close premium offer");
  close.textContent = "×";
  const glow = document.createElement("div");
  glow.className = "gf-glow";
  const box = document.createElement("div");
  box.className = "gf-box";
  box.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 8l5 4 5-8 5 8 5-4-2 12H4L2 8z"/><path d="M5 17h14"/></svg>';
  const title = document.createElement("div");
  title.className = "gf-title";
  title.textContent = "Get Account Premium";
  const summary = document.createElement("div");
  summary.className = "gp-benefits";
  summary.textContent = "Verified badge, unlimited use of every free tool, a downloadable certificate, no ads, free bot deployment, the COD\\NG AI coding agent for coding help and downloadable file fixes, and 15% off paid services and coin charges while verified.";
  const price = document.createElement("div");
  price.className = "gp-price";
  price.textContent = "₦" + Number(offer.priceNgn).toLocaleString("en-NG") + " ";
  const period = document.createElement("small");
  period.textContent = "/ " + Number(offer.days) + " days";
  price.appendChild(period);
  const get = document.createElement("button");
  get.type = "button";
  get.className = "gf-btn";
  get.textContent = "Get Premium";
  const closeOffer = function (dismissed) {
    if (dismissed) fetch("/api/premium-promotion/dismissed", { method: "POST", credentials: "same-origin", headers: { Accept: "application/json" } }).catch(() => {});
    ov.remove();
    esPremiumPromoOpen = false;
    esGiftOpen = false;
    setTimeout(esCheckCoinGift, 400);
  };
  close.addEventListener("click", function () { closeOffer(true); });
  get.addEventListener("click", function () { closeOffer(false); window.location.href = "/account?premium=1"; });
  card.append(glow, close, box, title, summary, price, get);
  ov.appendChild(card);
  ov.addEventListener("click", function (e) { if (e.target === ov) closeOffer(true); });
  document.body.appendChild(ov);
}

function esThemeToggle() {
  const next = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
  try { localStorage.setItem("theme", next); } catch (e) {}
  document.documentElement.setAttribute("data-theme", next);
  esSyncThemeChrome(next);
  try { if (window.EsTheme) window.EsTheme.saveMode(next); } catch (e) {}
}

function esSyncThemeChrome(theme) {
  const mode = theme === "light" ? "light" : "dark";
  const color = mode === "light" ? "#F5F6FA" : "#0A0A0F";
  const meta = document.getElementById("themeColorMeta");
  if (meta) meta.setAttribute("content", color);
  document.documentElement.style.colorScheme = mode;
}

function esOpenOverlay(id) {
  const o = document.getElementById(id);
  if (o) o.classList.add("show");
}

function esCloseOverlay(id) {
  const o = document.getElementById(id);
  if (o) o.classList.remove("show");
}

function esOpenLogout() {
  esCloseOverlay("esMenuOverlay");
  esOpenOverlay("esLogoutOverlay");
}

function esOpenSearch() {
  esCloseOverlay("esMenuOverlay");
  openFriendSearch();
}

function esOpenNotifications() {
  esCloseOverlay("esMenuOverlay");
  openNotifOverlay();
}

function esOpenAppDownload() {
  const appOverlay = document.getElementById("hmAppDownloadOverlay");
  if (!appOverlay) {
    window.location.href = "/ES%20TEAMS%20TV.apk";
    return;
  }
  esCloseOverlay("esMenuOverlay");
  appOverlay.classList.add("show");
  appOverlay.setAttribute("aria-hidden", "false");
}

function esBuildMenu() {
  const overlay = esEl("div", { class: "page-overlay", id: "esMenuOverlay", role: "dialog", "aria-modal": "true", "aria-label": "Menu" });
  const card = esEl("div", { class: "flist-card es-menu-card" });
  const header = esEl("div", { class: "flist-header" }, [
    esEl("div", { class: "flist-title", text: "Menu" }),
    esEl("button", { type: "button", class: "flist-close", "aria-label": "Close", onclick: () => esCloseOverlay("esMenuOverlay") }, [esSvg('<path stroke-linecap="round" d="M18 6L6 18M6 6l12 12"/>', 20)])
  ]);
  const me = esEl("a", { class: "es-menu-me", id: "esMenuMe", href: "/profile", hidden: true });
  const list = esEl("div", { class: "es-menu-list", id: "esMenuList" });

  function item(link) {
    const a = esEl("a", { class: "user-menu-item", href: link.href, "data-es-href": link.href }, [esSvg(link.icon, 20), link.label]);
    if (link.dot) a.appendChild(esEl("span", { class: "notif-menu-dot js-dot" }));
    return a;
  }
  function action(label, icon, fn, extra) {
    const b = esEl("button", { type: "button", class: "user-menu-item" + (extra ? " " + extra : ""), onclick: fn }, [esSvg(icon, 20), label]);
    return b;
  }
  function link(href, label) {
    const l = ES_LINKS.find((x) => x.href === href);
    return item({ href: href, label: label || l.label, icon: l.icon });
  }
  function section(title, first) {
    if (!first) list.appendChild(esEl("div", { class: "es-menu-sep" }));
    list.appendChild(esEl("div", { class: "es-menu-label", text: title }));
  }
  section("Explore", true);
  list.appendChild(link("/"));
  list.appendChild(link("/live"));
  list.appendChild(item({ href: "/movies", label: "Movies", icon: ES_ICON_MOVIES }));
  list.appendChild(link("/football"));
  list.appendChild(action("Download App", ES_ICON_DOWNLOAD, esOpenAppDownload));

  section("Social");
  list.appendChild(link("/profile"));
  // Chats: the bottom bar is hidden on desktop, so the menu is how desktop users reach it.
  const chatsItem = action("Chats", ES_ICON_CHAT, function () { esCloseOverlay("esMenuOverlay"); window.EsChats.open(); });
  chatsItem.setAttribute("id", "esMenuChats");
  chatsItem.appendChild(esEl("span", { class: "es-count", "data-es-count": "chats", style: "position:static;margin-left:auto;border-color:transparent" }));
  list.appendChild(chatsItem);
  esSetCount("chats", esState.chatUnread || 0);
  list.appendChild(link("/achievements"));
  const notif = action("Notifications", ES_ICON_BELL, esOpenNotifications);
  notif.appendChild(esEl("span", { class: "notif-menu-dot js-dot" }));
  list.appendChild(notif);
  list.appendChild(action("Find people", ES_ICON_SEARCH, esOpenSearch));

  section("Tools & Earn");
  list.appendChild(link("/tools"));
  list.appendChild(link("/tools/trading"));
  list.appendChild(link("/promote"));
  list.appendChild(link("/giveaway"));
  list.appendChild(link("/channel-react"));

  section("Games");
  list.appendChild(item({ href: "/chess", label: "Chess", icon: ES_ICON_CHESS }));
  list.appendChild(item({ href: "/ludo", label: "Ludo", icon: ES_ICON_LUDO }));
  list.appendChild(item({ href: "/whot", label: "Whot", icon: ES_ICON_WHOT }));
  list.appendChild(item({ href: "/snakes", label: "Snakes and Ladders", icon: ES_ICON_SNAKES }));
  list.appendChild(item({ href: "/tictactoe", label: "Tic-Tac-Toe", icon: ES_ICON_TTT }));

  section("Build");
  list.appendChild(link("/deploy-bot"));
  list.appendChild(link("/coding"));
  list.appendChild(link("/developers"));

  section("Account");
  list.appendChild(link("/account"));
  const admin = item({ href: "/admin", label: "Admin", icon: ES_ICON_SHIELD });
  admin.hidden = true;
  admin.id = "esMenuAdmin";
  list.appendChild(admin);
  list.appendChild(esEl("div", { class: "es-menu-sep" }));
  list.appendChild(action("Switch theme", ES_ICON_MOON, esThemeToggle));
  list.appendChild(action("Logout", ES_ICON_LOGOUT, esOpenLogout, "user-menu-logout"));

  card.appendChild(header);
  card.appendChild(me);
  card.appendChild(list);
  overlay.appendChild(card);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) esCloseOverlay("esMenuOverlay"); });
  list.addEventListener("click", (e) => { if (e.target.closest("a")) esCloseOverlay("esMenuOverlay"); });
  document.getElementById("esSiteUiOverlays").appendChild(overlay);
  esMarkActive();
}

function esMarkActive() {
  document.querySelectorAll("#esMenuList [data-es-href]").forEach((a) => a.classList.toggle("active", esIsActive(a.getAttribute("data-es-href"))));
  document.querySelectorAll("#esBottomNav [data-es-href]").forEach((a) => a.classList.toggle("active", esIsActive(a.getAttribute("data-es-href"))));
  esMoveNavGlass();
}

function esMoveNavGlass(instant) {
  const nav = document.getElementById("esBottomNav");
  if (!nav) return;
  const glass = nav.querySelector(".es-nav-glass");
  if (!glass) return;
  const item = nav.querySelector(".bnav-item.active");
  if (!item || !item.offsetWidth) { glass.style.opacity = "0"; return; }
  if (instant) glass.classList.add("no-anim");
  const inset = 4;
  glass.style.width = Math.max(0, item.offsetWidth - inset * 2) + "px";
  glass.style.transform = "translateX(" + (item.offsetLeft + inset) + "px)";
  glass.style.opacity = "1";
  if (instant) { void glass.offsetWidth; glass.classList.remove("no-anim"); }
}

function esInitNavMotion(nav) {
  requestAnimationFrame(() => esMoveNavGlass(true));
  window.addEventListener("resize", () => esMoveNavGlass(true));
  window.addEventListener("load", () => esMoveNavGlass(true));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => esMoveNavGlass(true)).catch(() => {});
  let lastY = window.scrollY || 0, ticking = false;
  window.addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY || 0, d = y - lastY;
      if (Math.abs(d) > 6) {
        nav.classList.toggle("es-nav-compact", d > 0 && y > 80);
        lastY = y;
      }
      if (y < 40) nav.classList.remove("es-nav-compact");
      ticking = false;
    });
  }, { passive: true });
}

function esOpenMenu() {
  esOpenOverlay("esMenuOverlay");
}

function esGoCompose() {
  if (esActivePath() === "/") {
    const t = document.getElementById("hmText");
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (t) t.focus({ preventScroll: true });
    return;
  }
  window.location.href = "/?compose=1";
}

function esBuildBottomNav() {
  const nav = esEl("nav", { class: "bottom-nav es-bottom-nav", id: "esBottomNav", "aria-label": "Main" });
  nav.appendChild(esEl("span", { class: "es-nav-glass no-anim", "aria-hidden": "true" }));
  function tab(href, label, icon, countKey) {
    const wrap = esEl("span", { class: "bnav-icon-wrap" }, [esSvg(icon, 22)]);
    if (countKey) wrap.appendChild(esEl("span", { class: "es-count", "data-es-count": countKey }));
    return esEl("a", { class: "bnav-item", href: href, "data-es-href": href }, [wrap, label]);
  }
  nav.appendChild(tab("/", "Home", ES_ICON_HOME, "home"));
  const chatWrap = esEl("span", { class: "bnav-icon-wrap" }, [esSvg(ES_ICON_CHAT, 22), esEl("span", { class: "es-count", "data-es-count": "chats" })]);
  nav.appendChild(esEl("button", { type: "button", class: "bnav-item", id: "esChatsTab", "aria-label": "Chats", onclick: function () { window.EsChats.open(); } }, [chatWrap, "Chats"]));
  nav.appendChild(esEl("button", { type: "button", class: "es-post-fab", "aria-label": "New post", onclick: esGoCompose }, [esSvg(ES_ICON_PLUS, 24)]));
  nav.appendChild(tab("/profile", "Profile", ES_ICON_USER, "profile"));
  const more = esEl("button", { type: "button", class: "bnav-item", "aria-label": "Menu", onclick: esOpenMenu }, [
    esEl("span", { class: "bnav-icon-wrap" }, [esSvg(ES_ICON_MENU, 22), esEl("span", { class: "es-count", "data-es-count": "more" })]),
    "More"
  ]);
  nav.appendChild(more);
  document.body.appendChild(nav);
  const fab = esEl("button", { type: "button", class: "es-menu-fab", "aria-label": "Menu", onclick: esOpenMenu }, [esSvg(ES_ICON_MENU, 22), esEl("span", { class: "notif-nav-dot js-dot" })]);
  document.body.appendChild(fab);
  document.body.classList.add("es-has-nav");
  esInitNavMotion(nav);
  const oldNav = document.getElementById("bottomNav");
  if (oldNav) {
    oldNav.style.setProperty("display", "none", "important");
    document.body.classList.add("es-replaced-nav");
  }
  esState.nav = true;
}

function esApplyMe() {
  const me = esState.me;
  if (!me) return;
  const card = document.getElementById("esMenuMe");
  if (card) {
    card.hidden = false;
    card.setAttribute("href", me.username ? "/u/" + encodeURIComponent(me.username) : "/profile");
    card.textContent = "";
    const av = esEl("span", { class: "es-menu-avatar" });
    av.dataset.esUid = "me";
    if (me.photoURL) av.style.backgroundImage = 'url("' + me.photoURL + '")';
    else av.textContent = (((me.firstName || "")[0] || (me.username || "?")[0] || "?")).toUpperCase();
    card.appendChild(av);
    const nameEl = esEl("div", { class: "es-menu-name", text: ((me.firstName || "") + " " + (me.lastName || "")).trim() || ("@" + (me.username || "")) });
    if (me.verified || me.isAdmin) {
      const badge = esEl("span", { style: "display:inline-flex" });
      badge.innerHTML = esVbMark(ES_VERIFIED_BADGE, me);
      nameEl.appendChild(badge);
    }
    card.appendChild(esEl("div", null, [
      nameEl,
      esEl("div", { class: "es-menu-user", text: me.username ? "@" + me.username : "" })
    ]));
  }
  const admin = document.getElementById("esMenuAdmin");
  if (admin) admin.hidden = !me.isAdmin;
  esMarkActive();
}

function esLoadMe() {
  return fetch("/api/profile", { credentials: "same-origin" }).then((r) => {
    if (!r.ok) throw new Error("guest");
    return r.json();
  }).then((p) => {
    esState.me = { uid: p.uid, username: p.username || "", firstName: p.firstName || "", lastName: p.lastName || "", photoURL: p.showProfilePhoto === false ? null : (p.photoURL || null), isAdmin: !!p.isAdmin, verified: !!p.verified, themeAccent: p.themeAccent || null, themeMode: p.themeMode || null };
    try { sessionStorage.setItem("es_me", JSON.stringify(esState.me)); } catch (e) {}
    return esState.me;
  });
}

const esBusy = { last: null, lastAt: 0 };

function esBusyOn(btn) {
  if (!btn || btn.classList.contains("es-busy") || btn.hasAttribute("data-nospin")) return null;
  if (btn.matches && btn.matches(".pf-post-heart,.comment-like-btn,.flist-close,.es-post-fab,.pf-post-more-btn,.post-opt-btn,.pf-composer-send-btn,.pf-post-reshare-btn,.pf-post-comment-btn")) return null;
  const cs = getComputedStyle(btn);
  const color = cs.color;
  btn.style.setProperty("--es-ring", color);
  btn.style.setProperty("--es-ring-soft", color.replace(/rgb\(([^)]+)\)/, "rgba($1,.28)"));
  const iconOnly = !btn.textContent.trim();
  btn.classList.add("es-busy");
  if (iconOnly) btn.classList.add("es-busy-icon");
  const w = btn.getBoundingClientRect().width;
  btn.style.minWidth = w + "px";
  return function done() {
    btn.classList.remove("es-busy", "es-busy-icon");
    btn.style.minWidth = "";
    btn.style.removeProperty("--es-ring");
    btn.style.removeProperty("--es-ring-soft");
  };
}

(function () {
  document.addEventListener("click", function (e) {
    const btn = e.target.closest && e.target.closest("button, .btn, [role=button]");
    if (btn && !btn.disabled) { esBusy.last = btn; esBusy.lastAt = Date.now(); }
  }, true);
  const nativeFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    const url = typeof input === "string" ? input : (input && input.url) || "";
    const method = ((init && init.method) || (input && input.method) || "GET").toUpperCase();
    let done = null;
    const btn = esBusy.last;
    if (btn && method !== "GET" && Date.now() - esBusy.lastAt < 700 && document.contains(btn) && url.indexOf("/api/sp/") === -1) {
      done = esBusyOn(btn);
      esBusy.last = null;
    }
    const p = nativeFetch(input, init);
    if (done) {
      const finish = function () { setTimeout(done, 180); };
      p.then(finish, finish);
    }
    return p;
  };
})();

function esWelcomeToast(me) {
  try { if (window.EsTheme) window.EsTheme.sync(me); } catch (e) {}
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("welcome") !== "1") return;
    params.delete("welcome");
    const rest = params.toString();
    window.history.replaceState({}, "", window.location.pathname + (rest ? "?" + rest : "") + window.location.hash);
    if (document.querySelector(".lg-toast")) return;
    const name = me && (me.firstName || me.username);
    showLiquidToast("Welcome back, " + (name || "there"));
  } catch (e) {}
}

var esApiQuota80Shown = new Set();
function esNotifyApiQuota80(product, label, used, limit, keys){
  var usedCount = Number(used);
  var limitCount = Number(limit);
  if(!Number.isFinite(usedCount) || !Number.isFinite(limitCount) || usedCount < 0 || limitCount <= 0 || usedCount * 100 < limitCount * 80) return false;
  var month = new Date().toISOString().slice(0, 7);
  var keyIds = Array.isArray(keys) ? keys.map(function(key){ return String(key && key.id || ''); }).filter(Boolean).sort() : [];
  var scope = keyIds.length ? keyIds[0] : 'no-key';
  var storageKey = 'es-api-quota-80:' + product + ':' + month + ':' + Math.floor(limitCount) + ':' + scope;
  if(esApiQuota80Shown.has(storageKey)) return false;
  try {
    if(window.localStorage.getItem(storageKey) === '1'){
      esApiQuota80Shown.add(storageKey);
      return false;
    }
    window.localStorage.setItem(storageKey, '1');
  } catch (e) {}
  esApiQuota80Shown.add(storageKey);
  var percent = Math.floor((usedCount / limitCount) * 100);
  showLiquidToast('Monthly ' + label + ' usage reached ' + percent + '% (' + usedCount.toLocaleString() + ' / ' + limitCount.toLocaleString() + ').', 'warning', 5500);
  return true;
}

window.EsUI = {
  openNotifications: esOpenNotifications,
  openSearch: esOpenSearch,
  openMenu: esOpenMenu,
  openLogout: esOpenLogout,
  openProfile: function (username) { openMiniPreview(username); },
  refreshDots: esRefreshDots,
  toast: showLiquidToast,
  notifyApiQuota80: esNotifyApiQuota80,
  setBusy: esBusyOn,
  me: function () { return esState.me; },
  onReady: function (fn) { if (esState.ready) fn(esState.me); else (esState.waiters = esState.waiters || []).push(fn); }
};

(function () {
  esSyncThemeChrome(document.documentElement.getAttribute("data-theme"));
  new MutationObserver(function () {
    esSyncThemeChrome(document.documentElement.getAttribute("data-theme"));
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  const isHome = !!document.getElementById("hmSide");
  if (isHome) document.body.classList.add("es-home");
  function start(me) {
    esBuildMenu();
    if (!document.body.hasAttribute("data-es-no-nav")) esBuildBottomNav();
    document.dispatchEvent(new Event("es-site-ui-ready"));
    if (me) { esState.me = me; esApplyMe(); }
    esState.ready = true;
    esWelcomeToast(esState.me);
    (esState.waiters || []).forEach((fn) => fn(esState.me));
    esRefreshDots();
    esStartChatStream();
    esCheckCoinGift();
    esSchedulePremiumPromotion(20000);
    esMaybeTrustPrompt();
    setInterval(esRefreshDots, 60000);
    document.addEventListener("visibilitychange", esRefreshDots);
    document.addEventListener("visibilitychange", esCheckCoinGift);
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible" && !esPremiumPromoOpen) esSchedulePremiumPromotion(1200); });
  }
  let cached = null;
  try { cached = JSON.parse(sessionStorage.getItem("es_me") || "null"); } catch (e) {}
  esLoadMe().then((me) => { if (!esState.ready) start(me); else { esState.me = me; esApplyMe(); try { if (window.EsTheme) window.EsTheme.sync(me); } catch (e) {} } }).catch(() => {
    try { sessionStorage.removeItem("es_me"); } catch (e) {}
  });
  if (cached) start(cached);
  document.getElementById("esCancelLogoutBtn").addEventListener("click", function () { esCloseOverlay("esLogoutOverlay"); });
  document.getElementById("esLogoutOverlay").addEventListener("click", function (e) { if (e.target.id === "esLogoutOverlay") esCloseOverlay("esLogoutOverlay"); });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    ["esMenuOverlay", "esLogoutOverlay", "esNotifOverlay", "esFriendSearchOverlay", "esMpvOverlay"].forEach(esCloseOverlay);
  });
  function nativeLogout() {
    return fetch("/api/logout", { method: "POST" }).then(function () {
      try { sessionStorage.removeItem("es_me"); } catch (e) {}
      window.location.href = "/login?logged_out=1";
    });
  }
})();

})();
