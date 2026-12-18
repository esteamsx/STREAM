/* ES TEAMS Chats: Inbox + Friends overlay and the one-to-one conversation.
 *
 * Loaded on demand by site-ui.js. Live updates arrive through the single "es-chat" stream that site-ui
 * keeps open, so this file adds no listeners while the overlay is closed and never polls.
 * Voice notes live in chat-voice.js and calls in chat-calls.js; both load only when used.
 */
(function () {
  "use strict";
  if (window.EsChats && window.EsChats.__ready) return;

  var ROW_H = 64;
  var EDIT_WINDOW_MS = 15 * 60 * 1000;
  var DELETE_WINDOW_MS = 48 * 60 * 60 * 1000;
  var SWIPE_REPLY_PX = 60;
  var TYPING_SHOW_MS = 4000;
  var LONG_PRESS_MS = 420;
  var COARSE = window.matchMedia && window.matchMedia("(pointer:coarse)").matches;
  var REACTIONS = ["\u{1F44D}", "\u2764\uFE0F", "\u{1F602}", "\u{1F62E}", "\u{1F622}", "\u{1F64F}"];
  var TTL_CHOICES = [[0, "Off"], [86400, "24 hours"], [604800, "7 days"], [7776000, "90 days"]];

  var S = {
    open: false, tab: "inbox", me: null, view: "main",
    inbox: null, archivedInfo: { count: 0, unread: 0 }, inboxDirty: true,
    friends: [], friendsNext: 0, friendsLoading: false, friendsLoaded: false, friendQuery: "", friendSeq: 0,
    online: {}, chat: null, readTimer: 0, typingSent: 0, openRow: null, toast: null, expiryTimer: 0, inboxTimer: 0,
  };
  var el = {};

  /* ---------- helpers ---------- */
  function h(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else if (k.slice(0, 2) === "on" && typeof v === "function") n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? "" : v);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return n;
  }
  function svg(inner, size, fill) {
    var s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("fill", fill ? "currentColor" : "none"); s.setAttribute("stroke", fill ? "none" : "currentColor");
    s.setAttribute("stroke-width", "1.9"); s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round");
    s.setAttribute("width", size || 20); s.setAttribute("height", size || 20); s.innerHTML = inner; return s;
  }
  var ICON = {
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    send: '<path d="M4 12l16-8-6 16-3-7z"/>',
    image: '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-5 4 4 3-3 4 4"/>',
    reply: '<path d="M9 7L4 12l5 5"/><path d="M4 12h9a7 7 0 017 7"/>',
    trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>',
    down: '<path d="M6 10l6 6 6-6"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A15 15 0 013 6a2 2 0 012-2z"/>',
    video: '<rect x="3" y="6.5" width="12.5" height="11" rx="2.5"/><path d="M15.5 10.5l5-3v9l-5-3z"/>',
    archive: '<rect x="3.5" y="4" width="17" height="4.5" rx="1.5"/><path d="M5 8.5V19a1.5 1.5 0 001.5 1.5h11A1.5 1.5 0 0019 19V8.5M10 12.5h4"/>',
    unarchive: '<rect x="3.5" y="4" width="17" height="4.5" rx="1.5"/><path d="M5 8.5V19a1.5 1.5 0 001.5 1.5h11A1.5 1.5 0 0019 19V8.5M12 17v-5M9.5 14l2.5-2.5 2.5 2.5"/>',
    pencil: '<path d="M4 20l1-4L16.5 4.5a2 2 0 013 3L8 19z"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"/>',
    fwd: '<path d="M15 7l5 5-5 5"/><path d="M20 12h-9a7 7 0 00-7 7"/>',
    timer: '<circle cx="12" cy="13" r="7"/><path d="M12 9v4l2.5 1.5M9.5 3h5"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>',
    once: '<circle cx="12" cy="12" r="8.5"/><path d="M10.5 9.5L12.5 8v8"/>',
    coin: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v9M9.6 9.6c.4-.8 1.3-1.2 2.4-1.2 1.4 0 2.4.7 2.4 1.7 0 2.4-4.8 1.1-4.8 3.6 0 1 1 1.7 2.4 1.7 1.1 0 2-.4 2.4-1.2"/>',
    lock: '<rect x="5.5" y="10.5" width="13" height="9" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 017 0v2.5"/>',
    stop: '<rect x="7" y="7" width="10" height="10" rx="2"/>',
    user: '<circle cx="12" cy="8.5" r="3.6"/><path d="M5 20a7 7 0 0114 0"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.1"/>',
    chevron: '<path d="M9 6l6 6-6 6"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 8"/>',
    pin: '<path d="M9 4h6l-1 5 3 3v1.5H7V12l3-3z"/><path d="M12 13.5V20"/>',
    unpin: '<path d="M9 4h6l-1 5 3 3v1.5H7V12l3-3z"/><path d="M12 13.5V20M4 4l16 16"/>',
  };
  var TICK1 = '<path d="M5 12.5l4.5 4.5L19 8"/>';
  var TICK2 = '<path d="M2.5 12.5l4.5 4.5L15.5 8M10 15.5l1.5 1.5L21 8"/>';

  function api(path, body) {
    var opts = { credentials: "same-origin", headers: { Accept: "application/json" } };
    if (body !== undefined) { opts.method = "POST"; opts.headers["Content-Type"] = "application/json"; opts.body = JSON.stringify(body || {}); }
    return fetch(path, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) { var e = new Error(d.error || "Something went wrong."); e.status = r.status; e.code = d.code; e.amount = d.amount; e.peerName = d.peerName; throw e; }
        return d;
      });
    });
  }
  function haptic(kind) { try { if (window.ESIOSFeedback) { if (kind === "error") window.ESIOSFeedback.result("error"); else window.ESIOSFeedback.tap(); } else if (navigator.vibrate) navigator.vibrate(8); } catch (e) {} }
  function initial(p) { return ((p.name || p.username || "?").trim()[0] || "?").toUpperCase(); }
  function pad(n) { return n < 10 ? "0" + n : "" + n; }
  function clock(t) { var d = new Date(t); return pad(d.getHours()) + ":" + pad(d.getMinutes()); }
  function dayStart(t) { var d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function stamp(t) {
    if (!t) return "";
    var today = dayStart(Date.now()), d = dayStart(t);
    if (d === today) return clock(t);
    if (d === today - 86400000) return "Yesterday";
    var x = new Date(t);
    return pad(x.getDate()) + "/" + pad(x.getMonth() + 1) + "/" + String(x.getFullYear()).slice(2);
  }
  function dayLabel(t) {
    var today = dayStart(Date.now()), d = dayStart(t);
    if (d === today) return "Today";
    if (d === today - 86400000) return "Yesterday";
    return new Date(t).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" });
  }
  function ago(t) {
    var s = Math.max(1, Math.round((Date.now() - t) / 1000));
    if (s < 60) return "just now";
    if (s < 3600) return Math.round(s / 60) + "m ago";
    if (s < 86400) return Math.round(s / 3600) + "h ago";
    return Math.round(s / 86400) + "d ago";
  }
  function fmtDur(sec) { sec = Math.max(0, Math.round(sec || 0)); return Math.floor(sec / 60) + ":" + pad(sec % 60); }
  function ttlLabel(s) { var f = TTL_CHOICES.filter(function (c) { return c[0] === s; })[0]; return f ? f[1] : "Off"; }
  function firstName(p) { return ((p.name || "").split(" ")[0]) || "@" + p.username; }
  function toast(msg) { showToast(msg); }
  function mineMsg(m) { return !!S.me && m.from === S.me.uid; }

  /* ---------- delivery state: one rule for Inbox and conversation ---------- */
  function tickState(at, wm) {
    if (wm && at <= (wm.peerReadAt || 0)) return "read";
    if (wm && at <= (wm.peerDeliveredAt || 0)) return "delivered";
    return "sent";
  }
  function tickEl(state) {
    var s = svg(state === "sent" ? TICK1 : TICK2, 15);
    s.setAttribute("class", "ch-tick " + state);
    s.setAttribute("stroke-width", "2.1");
    if (state === "sent") s.setAttribute("aria-label", "Sent");
    else s.setAttribute("aria-label", state === "read" ? "Read" : "Delivered");
    return s;
  }

  /* ---------- styles ---------- */
  var SPRING = "cubic-bezier(.34,1.45,.64,1)";
  function injectCss() {
    if (document.getElementById("chStyle")) return;
    var css = [
      "@keyframes chSk{0%{background-position:100% 0}100%{background-position:0 0}}",
      "@keyframes chDot{0%,60%,100%{transform:none;opacity:.5}30%{transform:translateY(-4px);opacity:1}}",
      "@keyframes chPop{0%{transform:scale(.6);opacity:0}100%{transform:none;opacity:1}}",
      "@keyframes chRec{0%,100%{opacity:1}50%{opacity:.25}}",
      "@keyframes chSheetIn{0%{transform:translateY(40px) scale(.97);opacity:0}100%{transform:none;opacity:1}}",
      "@keyframes fsDotBounce{0%,80%,100%{transform:translateY(0);opacity:.5}40%{transform:translateY(-5px);opacity:1}}",
      ".ch-ov{position:fixed;inset:0;z-index:9400;display:none;align-items:flex-end;justify-content:center;background:rgba(10,10,15,.34);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);opacity:0;transition:opacity .28s ease}",
      ".ch-ov.show{display:flex}.ch-ov.in{opacity:1}",
      ".ch-card{position:relative;width:100%;max-width:440px;height:min(86dvh,640px);height:min(calc(var(--ch-vh,100dvh) - 24px),640px);display:flex;flex-direction:column;overflow:hidden;isolation:isolate;color:var(--text,#F3F3FA);font-family:var(--font-body,'Inter',-apple-system,sans-serif);border-radius:24px 24px 0 0;",
      "background:linear-gradient(155deg,rgba(255,255,255,.07),rgba(255,255,255,.008) 40%,rgba(255,255,255,.02) 100%),rgba(8,14,22,.04);-webkit-backdrop-filter:blur(8px) saturate(1.35);backdrop-filter:blur(8px) saturate(1.35);",
      "border:1px solid rgba(255,255,255,.16);border-bottom:0;box-shadow:0 -16px 50px rgba(0,0,0,.32),inset 0 1px 0 rgba(255,255,255,.24);padding-bottom:env(safe-area-inset-bottom,0px);",
      "transform:translateY(60px) scale(.97);opacity:0;transition:transform .55s " + SPRING + ",opacity .25s ease}",
      ".ch-ov.in .ch-card{transform:none;opacity:1}",
      "@media(min-width:720px){.ch-ov{align-items:center;padding:20px}.ch-card{border-radius:24px;border-bottom:1px solid rgba(255,255,255,.22)}}",
      ".ch-card *{box-sizing:border-box}",
      ".ch-head{display:flex;align-items:center;justify-content:space-between;padding:16px 18px 6px}",
      ".ch-title{font-family:var(--font-head,inherit);font-size:1.25rem;font-weight:800;letter-spacing:-.01em}",
      ".ch-x{width:32px;height:32px;border-radius:50%;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.07);color:inherit;display:flex;align-items:center;justify-content:center;cursor:pointer}",
      ".ch-x:active,.ch-ic:active{transform:scale(.9)}",
      ".ch-head,.ch-tabs,.ch-panes{transition:opacity .25s ease}",
      ".ch-card.chatting .ch-head,.ch-card.chatting .ch-tabs,.ch-card.chatting .ch-panes{opacity:0;pointer-events:none}",
      ".ch-tabs{position:relative;display:flex;margin:6px 18px 8px;padding:3px;border-radius:14px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12)}",
      ".ch-tab{position:relative;z-index:1;flex:1;padding:9px 0;border:0;background:none;color:var(--muted,#9aa0b4);font-weight:700;font-size:.86rem;cursor:pointer;transition:color .25s}",
      ".ch-tab.on{color:var(--text,#F3F3FA)}",
      ".ch-tab .ch-badge{display:inline-block;min-width:18px;margin-left:6px;padding:1px 6px;border-radius:9px;background:var(--red,#FF3B5C);color:#fff;font-size:.68rem;line-height:1.4}",
      ".ch-ind{position:absolute;top:3px;bottom:3px;left:3px;width:calc(50% - 3px);border-radius:11px;background:linear-gradient(160deg,rgba(255,255,255,.22),rgba(255,255,255,.06));border:1px solid rgba(255,255,255,.22);box-shadow:inset 0 1px 0 rgba(255,255,255,.3);transition:transform .5s " + SPRING + "}",
      ".ch-tabs.f .ch-ind{transform:translateX(100%)}",
      ".ch-panes{position:relative;flex:1;min-height:0;overflow:hidden}",
      ".ch-track{display:flex;width:200%;height:100%;transition:transform .5s " + SPRING + "}",
      ".ch-panes.f .ch-track{transform:translateX(-50%)}",
      ".ch-pane{position:relative;width:50%;height:100%;overflow-y:auto;overscroll-behavior:contain;max-height:" + (ROW_H * 10) + "px;-webkit-overflow-scrolling:touch}",
      /* rows + swipe tray */
      ".ch-rw{position:relative;overflow-x:clip;overflow-y:visible;height:" + ROW_H + "px;transition:height .3s ease,opacity .25s ease}",
      ".ch-rw.gone{height:0;opacity:0;overflow:hidden}",
      ".ch-tray{position:absolute;left:0;top:0;bottom:0;display:flex;align-items:center;gap:8px;padding:0 12px;opacity:0;visibility:hidden;transition:opacity .15s}.ch-rw.sw .ch-tray{opacity:1;visibility:visible}",
      ".ch-tact{width:44px;height:44px;border-radius:50%;border:1px solid rgba(255,255,255,.2);display:flex;align-items:center;justify-content:center;cursor:pointer;color:#fff;background:rgba(255,255,255,.12);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);transition:transform .25s " + SPRING + "}",
      ".ch-tact:active{transform:scale(.88)}",
      ".ch-tact.del{background:rgba(255,59,92,.75);border-color:rgba(255,59,92,.9)}",
      ".ch-tact.arc{background:rgba(0,224,255,.28);border-color:rgba(0,224,255,.6);color:var(--accent,#00E0FF)}",
      ".ch-row{position:relative;display:flex;align-items:center;gap:12px;height:" + ROW_H + "px;padding:0 18px;cursor:pointer;touch-action:pan-y;transition:background .2s,transform .35s " + SPRING + ";background:transparent;-webkit-user-select:none;user-select:none}",
      ".ch-rw .ch-row{background:transparent}",
      ".ch-row.drag{transition:none}",
      "@media(hover:hover){.ch-row:hover{background-color:rgba(255,255,255,.05)}}",
      ".ch-avw{position:relative;flex:none;width:46px;height:46px}",
      ".ch-av{width:46px;height:46px;border-radius:50%;background:rgba(255,255,255,.1) center/cover no-repeat;display:flex;align-items:center;justify-content:center;font-weight:800;color:var(--accent,#00E0FF);overflow:visible}",
      ".ch-av.arc{background:rgba(0,224,255,.14);color:var(--accent,#00E0FF)}",
      ".ch-on{position:absolute;right:0;bottom:0;width:12px;height:12px;border-radius:50%;background:#2F8CFF;border:2px solid rgba(20,20,30,.9);box-shadow:0 0 6px rgba(47,140,255,.7);display:none}",
      ".ch-on.show{display:block}",
      ".ch-mid{flex:1;min-width:0}",
      ".ch-name{display:flex;align-items:center;gap:2px;font-weight:700;font-size:.92rem;white-space:nowrap;overflow:hidden}",
      ".ch-name>span:first-child{overflow:hidden;text-overflow:ellipsis}",
      ".ch-sub{margin-top:2px;font-size:.8rem;color:var(--muted,#9aa0b4);white-space:nowrap;overflow:hidden;display:flex;align-items:center;gap:4px}",
      ".ch-sub svg{flex:none}",
      ".ch-pv{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ch-pv.it{font-style:italic}",
      ".ch-sub.un{color:var(--text,#F3F3FA);font-weight:600}",
      ".ch-meta{flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:5px;font-size:.7rem;color:var(--muted,#9aa0b4)}",
      ".ch-meta.un{color:var(--accent,#00E0FF)}",
      ".ch-pill{min-width:20px;padding:2px 6px;border-radius:10px;background:var(--red,#FF3B5C);color:#fff;font-size:.68rem;font-weight:800;text-align:center}",
      ".ch-tick{flex:none}.ch-tick.sent,.ch-tick.delivered{color:#8a93a6}.ch-tick.read{color:#34B7F1}",
      ".ch-sk .a,.ch-sk .l{background-image:linear-gradient(90deg,rgba(255,255,255,.06) 25%,rgba(255,255,255,.16) 50%,rgba(255,255,255,.06) 75%);background-size:300% 100%;animation:chSk 1.4s linear infinite}",
      ".ch-sk .a{width:46px;height:46px;border-radius:50%;flex:none}.ch-sk .l{height:10px;border-radius:5px;margin:4px 0}",
      ".ch-empty{padding:42px 28px;text-align:center;color:var(--muted,#9aa0b4);font-size:.88rem;line-height:1.5}",
      ".ch-empty b{display:block;color:var(--text,#F3F3FA);font-size:1rem;margin-bottom:4px}",
      ".ch-retry{margin-top:12px;padding:8px 18px;border-radius:12px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.08);color:inherit;font-weight:700;cursor:pointer}",
      ".ch-subhead{display:flex;align-items:center;gap:6px;padding:4px 10px 6px;font-weight:800}",
      /* friends search + the existing blue searching dots */
      ".ch-search{position:sticky;top:0;z-index:2;padding:6px 14px 8px;background:linear-gradient(180deg,rgba(26,26,38,.92),rgba(26,26,38,.7));-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}",
      ".ch-sbox{position:relative;display:flex;align-items:center;gap:8px;padding:0 12px;height:38px;border-radius:19px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.08);transition:border-color .25s,box-shadow .25s}",
      ".ch-sbox:focus-within{border-color:rgba(0,224,255,.55);box-shadow:0 0 0 3px rgba(0,224,255,.12)}",
      ".ch-sbox input{flex:1;min-width:0;border:0;background:none;outline:none;color:inherit;font:inherit;font-size:.9rem;padding-right:28px;appearance:none;-webkit-appearance:none}",
      ".ch-sbox input::-webkit-search-cancel-button,.ch-sbox input::-webkit-search-decoration{display:none;-webkit-appearance:none}.ch-sbox input::-ms-clear{display:none}",
      ".ch-search-clear{position:absolute;right:8px;top:50%;transform:translateY(-50%);width:22px;height:22px;border-radius:50%;border:none;background:var(--surface-tint,rgba(255,255,255,.12));color:var(--text,#F3F3FA);font-size:1rem;line-height:1;display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer}",
      ".ch-sbox svg{color:var(--muted,#9aa0b4);flex:none}",
      ".ch-card .fs-loading{display:flex;align-items:center;justify-content:center;gap:8px;font-size:.8rem;color:var(--muted,#9aa0b4);padding:20px 8px}",
      ".ch-card .fs-loading-dots{display:inline-flex;gap:4px}",
      ".ch-card .fs-loading-dots span{width:5px;height:5px;border-radius:50%;background:var(--accent,#00E0FF);animation:fsDotBounce 1.1s ease-in-out infinite}",
      ".ch-card .fs-loading-dots span:nth-child(2){animation-delay:.15s}.ch-card .fs-loading-dots span:nth-child(3){animation-delay:.3s}",
      /* toast */
      ".ch-toast{position:absolute;left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));transform:translate(-50%,20px);opacity:0;z-index:40;display:flex;align-items:center;gap:12px;padding:10px 12px 10px 16px;border-radius:16px;white-space:nowrap;font-size:.86rem;font-weight:600;",
      "background:linear-gradient(155deg,rgba(255,255,255,.2),rgba(255,255,255,.06)),rgba(30,30,44,.82);border:1px solid rgba(255,255,255,.22);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);box-shadow:0 10px 30px rgba(0,0,0,.4);transition:transform .45s " + SPRING + ",opacity .25s}",
      ".ch-toast.in{transform:translate(-50%,0);opacity:1}",
      ".ch-undo{border:0;background:rgba(0,224,255,.18);color:var(--accent,#00E0FF);font-weight:800;padding:6px 12px;border-radius:10px;cursor:pointer;display:flex;align-items:center;gap:8px}",
      ".ch-count{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;border-radius:50%;border:2px solid currentColor;font-size:.7rem}",
      /* conversation */
      ".ch-view{position:absolute;inset:0;display:flex;flex-direction:column;transform:translateX(104%);transition:transform .5s " + SPRING + ";background:linear-gradient(180deg,rgba(24,24,36,.5),rgba(18,18,28,.42));z-index:3}",
      ".ch-view.on{transform:none}",
      ".ch-vh{display:flex;align-items:center;gap:8px;padding:12px 8px 10px 6px;border-bottom:1px solid rgba(255,255,255,.1)}",
      ".ch-ic{width:36px;height:36px;border-radius:50%;border:0;background:none;color:inherit;display:flex;align-items:center;justify-content:center;cursor:pointer;flex:none;transition:transform .25s " + SPRING + "}",
      ".ch-ic.call-blocked{background:rgba(0,0,0,.34);border:1px solid rgba(110,116,130,.2);color:rgba(125,132,148,.62);filter:grayscale(1);opacity:.62}",
      ".ch-vh .ch-avw,.ch-vh .ch-av{width:38px;height:38px}",
      ".ch-vinfo{display:flex;align-items:center;gap:10px;min-width:0;flex:1;cursor:pointer}",
      ".ch-stat{font-size:.74rem;color:var(--muted,#9aa0b4);margin-top:1px;height:1em;white-space:nowrap;display:flex;align-items:center;gap:4px}",
      ".ch-stat.live{color:#4DA3FF}",
      ".ch-msgs{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:10px 12px 6px;display:flex;flex-direction:column;gap:3px;-webkit-overflow-scrolling:touch}",
      ".ch-day{align-self:center;margin:10px 0 6px;padding:3px 12px;border-radius:10px;background:rgba(255,255,255,.08);font-size:.7rem;color:var(--muted,#9aa0b4)}",
      ".ch-sys{align-self:center;max-width:86%;margin:8px 0;padding:6px 12px;border-radius:12px;background:rgba(255,255,255,.08);font-size:.74rem;line-height:1.4;text-align:center;color:var(--muted,#9aa0b4);display:flex;gap:6px;align-items:flex-start}",
      ".ch-bw{position:relative;display:flex;flex-direction:column;max-width:82%;transition:transform .28s " + SPRING + "}",
      ".ch-bw.them{align-self:flex-start}.ch-bw.me{align-self:flex-end}",
      ".ch-bw.rx{margin-bottom:10px}",
      ".ch-swic{position:absolute;left:-34px;top:50%;margin-top:-14px;width:28px;height:28px;border-radius:50%;background:rgba(255,255,255,.16);display:flex;align-items:center;justify-content:center;opacity:0;transform:scale(.4);transition:opacity .15s,transform .2s " + SPRING + "}",
      ".ch-swic.on{opacity:1;transform:scale(1)}.ch-swic.hot{background:var(--accent,#00E0FF);color:#04141a}",
      ".ch-b{position:relative;padding:7px 10px 5px;border-radius:16px;font-size:.9rem;line-height:1.4;word-break:break-word;white-space:pre-wrap;touch-action:pan-y;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}",
      ".ch-b.them{border-bottom-left-radius:5px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.12)}",
      ".ch-b.me{border-bottom-right-radius:5px;background:linear-gradient(135deg,var(--accent,#00E0FF),var(--accent2,#7c5cff));color:#04141a}",
      ".ch-b.gone{font-style:italic;opacity:.7;background:rgba(255,255,255,.05);color:inherit;border:1px solid rgba(255,255,255,.1)}",
      ".ch-b.fail{outline:1px solid var(--red,#FF3B5C)}",
      ".ch-b.flash{animation:chFlash .9s ease}@keyframes chFlash{0%,100%{filter:none}30%{filter:brightness(1.6)}}",
      ".ch-fwd{display:flex;align-items:center;gap:4px;margin:0 0 3px;font-size:.72rem;font-style:italic;opacity:.75}",
      ".ch-b img.ph{display:block;max-width:100%;max-height:260px;border-radius:12px;margin:2px 0 4px;cursor:zoom-in;background:rgba(255,255,255,.08);min-width:120px;min-height:80px;object-fit:cover}",
      ".ch-q{margin:0 0 5px;padding:5px 8px;border-radius:9px;border-left:3px solid var(--accent,#00E0FF);background:rgba(0,0,0,.18);font-size:.78rem;opacity:.95;cursor:pointer;overflow:hidden}",
      ".ch-q b{display:block;font-size:.72rem;color:var(--accent,#00E0FF)}",
      ".ch-q span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      ".ch-b.me .ch-q{background:rgba(4,20,26,.18);border-left-color:#04141a}.ch-b.me .ch-q b{color:#04141a}",
      ".ch-tm{display:flex;justify-content:flex-end;align-items:center;gap:4px;margin-top:1px;font-size:.64rem;opacity:.8}",
      ".ch-tm em{font-style:italic}",
      ".ch-b.me .ch-tick.sent,.ch-b.me .ch-tick.delivered{color:#4b5563}.ch-b.me .ch-tick.read{color:#0b5fff}",
      ".ch-rxs{position:absolute;bottom:-14px;display:flex;gap:3px}.ch-bw.me .ch-rxs{right:8px}.ch-bw.them .ch-rxs{left:8px}",
      ".ch-rx{display:flex;align-items:center;gap:3px;padding:1px 7px;border-radius:11px;background:rgba(30,30,44,.92);border:1px solid rgba(255,255,255,.2);font-size:.8rem;cursor:pointer;animation:chPop .3s " + SPRING + "}",
      ".ch-rx.mine{border-color:var(--accent,#00E0FF)}.ch-rx i{font-style:normal;font-size:.68rem;color:var(--muted,#9aa0b4)}",
      ".ch-typing{align-self:flex-start;display:none;gap:4px;padding:10px 12px;border-radius:16px;background:rgba(255,255,255,.1)}",
      ".ch-typing.show{display:flex}.ch-typing i{width:6px;height:6px;border-radius:50%;background:var(--muted,#9aa0b4);animation:chDot 1.1s infinite}.ch-typing i:nth-child(2){animation-delay:.15s}.ch-typing i:nth-child(3){animation-delay:.3s}",
      ".ch-more{align-self:center;padding:6px 14px;border-radius:12px;border:0;background:rgba(255,255,255,.08);color:inherit;font-size:.75rem;cursor:pointer}",
      ".ch-jump{position:absolute;right:14px;bottom:78px;width:38px;height:38px;border-radius:50%;border:1px solid rgba(255,255,255,.22);background:rgba(30,30,44,.8);color:inherit;display:none;align-items:center;justify-content:center;cursor:pointer;z-index:2}",
      ".ch-jump.show{display:flex}.ch-jump i{position:absolute;top:-6px;right:-4px;min-width:18px;padding:1px 5px;border-radius:9px;background:var(--red,#FF3B5C);color:#fff;font-size:.65rem;font-style:normal;font-weight:800}",
      /* view once, calls, voice */
      ".ch-once{display:flex;align-items:center;gap:10px;padding:6px 4px;cursor:pointer;min-width:170px}",
      ".ch-once.done{cursor:default;opacity:.75}",
      ".ch-onceic{width:34px;height:34px;border-radius:50%;border:1.8px dashed currentColor;display:flex;align-items:center;justify-content:center;flex:none}",
      ".ch-callm{display:flex;align-items:center;gap:10px;min-width:150px;padding:4px 2px}.ch-callm.missed{color:#ff6b81}.ch-b.me .ch-callm.missed{color:#8a0020}",
      ".ch-callm .ico{width:34px;height:34px;border-radius:50%;background:rgba(255,255,255,.14);display:flex;align-items:center;justify-content:center;flex:none}",
      ".ch-callm small{display:block;opacity:.75;font-size:.72rem}",
      ".ch-ret{display:block;margin:2px 0 0;padding:0;border:0;background:none;color:var(--accent,#00E0FF);font:inherit;font-size:.74rem;font-weight:700;cursor:pointer;text-decoration:underline;text-underline-offset:3px}.ch-b.me .ch-ret{color:inherit}",
      ".ch-vn{display:flex;align-items:center;gap:8px;min-width:210px;padding:2px 0}",
      ".ch-vn-play{width:36px;height:36px;border-radius:50%;border:0;flex:none;display:flex;align-items:center;justify-content:center;cursor:pointer;background:rgba(255,255,255,.18);color:inherit}",
      ".ch-b.me .ch-vn-play{background:rgba(4,20,26,.18)}",
      ".ch-vn-mid{flex:1;min-width:0}.ch-vn-bars{display:flex;align-items:center;gap:2px;height:28px;cursor:pointer}",
      ".ch-vn-bars span{flex:1;min-width:2px;border-radius:2px;background:currentColor;opacity:.35;transition:opacity .15s}.ch-vn-bars span.on{opacity:1}",
      ".ch-vn-time{font-size:.68rem;opacity:.8;margin-top:1px}",
      ".ch-vn-speed{border:0;border-radius:10px;padding:3px 7px;font-size:.68rem;font-weight:800;cursor:pointer;background:rgba(255,255,255,.18);color:inherit}.ch-b.me .ch-vn-speed{background:rgba(4,20,26,.18)}",
      ".ch-vo{position:fixed;inset:0;z-index:9600;background:rgba(0,0,0,.94);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}",
      ".ch-vo img{max-width:96vw;max-height:78dvh;border-radius:10px;pointer-events:none;-webkit-user-drag:none}",
      ".ch-vo .lbl{display:flex;align-items:center;gap:8px;color:#d0d6e4;font-size:.85rem}",
      ".ch-vo .x{position:absolute;top:max(14px,env(safe-area-inset-top,0px));right:14px}",
      /* composer */
      ".ch-bar{display:none;align-items:center;gap:8px;padding:7px 12px;border-top:1px solid rgba(255,255,255,.1);font-size:.78rem}.ch-bar.show{display:flex}",
      ".ch-bar .t{flex:1;min-width:0;border-left:3px solid var(--accent,#00E0FF);padding-left:8px;overflow:hidden}",
      ".ch-bar .t b{display:block;font-size:.72rem;color:var(--accent,#00E0FF)}.ch-bar .t span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted,#9aa0b4)}",
      ".ch-bar img{width:42px;height:42px;border-radius:8px;object-fit:cover}",
      ".ch-onceb{display:flex;align-items:center;gap:6px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.08);color:inherit;border-radius:14px;padding:5px 10px;font-size:.74rem;font-weight:700;cursor:pointer}.ch-onceb.on{background:var(--accent,#00E0FF);color:#04141a;border-color:transparent}",
      ".ch-comp{position:relative;display:flex;align-items:flex-end;gap:8px;padding:8px 10px 10px;border-top:1px solid rgba(255,255,255,.1)}",
      ".ch-in{flex:1;min-width:0;min-height:40px;max-height:120px;resize:none;border-radius:20px;padding:10px 14px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.08);color:inherit;font:inherit;font-size:.92rem;line-height:1.35;outline:none}",
      ".ch-in:focus{border-color:rgba(0,224,255,.5)}",
      ".ch-sendb,.ch-mic{flex:none;width:42px;height:42px;border-radius:50%;border:0;background:linear-gradient(135deg,var(--accent,#00E0FF),var(--accent2,#7c5cff));color:#04141a;display:flex;align-items:center;justify-content:center;cursor:pointer;transition:transform .25s " + SPRING + ",opacity .2s;touch-action:none}",
      ".ch-sendb:disabled{opacity:.4}.ch-sendb:active{transform:scale(.9)}.ch-mic.rec{transform:scale(1.35);background:var(--red,#FF3B5C);color:#fff}",
      ".ch-comp.rec>.ch-in,.ch-comp.rec>.ch-ic{display:none}",
      ".ch-rec{display:none;flex:1;align-items:center;gap:10px;min-height:42px;padding:0 6px}",
      ".ch-comp.rec .ch-rec{display:flex}",
      ".ch-recdot{width:10px;height:10px;border-radius:50%;background:var(--red,#FF3B5C);animation:chRec 1s infinite}",
      ".ch-rect{font-variant-numeric:tabular-nums;font-weight:700;min-width:38px}",
      ".ch-recwave{flex:1;display:flex;align-items:center;gap:2px;height:30px;overflow:hidden}.ch-recwave span{width:3px;flex:none;border-radius:2px;background:var(--accent,#00E0FF);min-height:4px}",
      ".ch-rechint{color:var(--muted,#9aa0b4);font-size:.8rem;white-space:nowrap}",
      ".ch-lockhint{position:absolute;right:11px;bottom:70px;width:34px;height:70px;border-radius:17px;background:rgba(30,30,44,.9);border:1px solid rgba(255,255,255,.2);display:none;flex-direction:column;align-items:center;justify-content:flex-start;padding-top:9px;gap:4px;color:var(--muted,#9aa0b4);z-index:5}",
      ".ch-comp.rec.hold .ch-lockhint{display:flex}",
      ".ch-lock{padding:14px 16px;text-align:center;font-size:.8rem;color:var(--muted,#9aa0b4);border-top:1px solid rgba(255,255,255,.1)}",
      ".ch-only{display:flex;align-items:center;justify-content:center;gap:4px;padding:14px 12px;font-size:.84rem;white-space:nowrap;color:var(--muted,#9aa0b4);border-top:1px solid rgba(255,255,255,.1)}",
      ".ch-only a{min-width:0;overflow:hidden;text-overflow:ellipsis;color:var(--accent,#00E0FF);font-weight:700;text-decoration:underline;text-underline-offset:3px;cursor:pointer;background:rgba(0,224,255,.12);padding:1px 7px;border-radius:8px}",
      ".ch-note{display:flex;align-items:center;gap:7px;margin:6px 10px 0;padding:6px 12px;border-radius:12px;font-size:.76rem;line-height:1.3;color:var(--text,#F3F3FA);background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14)}",
      ".ch-note svg{flex:none;color:#ffcf4a}.ch-note b{font-weight:800}.ch-note.free svg{color:#4ade80}",
      ".ch-paytxt{margin:2px 6px 12px;text-align:center;font-size:.95rem;line-height:1.45}.ch-paytxt b{color:#ffcf4a}",
      ".ch-fcount{flex:none;margin-right:30px;font-size:.78rem;font-weight:700;color:var(--muted,#9aa0b4);white-space:nowrap}",
      ".ch-zoom{position:fixed;inset:0;z-index:9500;background:rgba(0,0,0,.88);display:flex;align-items:center;justify-content:center}.ch-zoom img{max-width:96vw;max-height:92dvh;border-radius:10px}",
      /* Inbox long-press menu (pin / unpin): the same liquid glass as the other overlays */
      ".ch-pinbk{position:fixed;inset:0;z-index:9590;background:rgba(10,10,16,.16);-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px)}",
      ".ch-pinmenu{position:fixed;z-index:9591;min-width:190px;padding:6px;border-radius:18px;color:var(--text,#F3F3FA);background:linear-gradient(155deg,rgba(255,255,255,.2),rgba(255,255,255,.04) 45%,rgba(255,255,255,.08)),rgba(14,18,30,.16);-webkit-backdrop-filter:blur(16px) saturate(1.5);backdrop-filter:blur(16px) saturate(1.5);border:1px solid rgba(255,255,255,.26);box-shadow:0 16px 44px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.3);animation:chPop .3s " + SPRING + "}",
      ".ch-pinic{display:inline-flex;vertical-align:-2px;margin-left:6px;color:var(--muted,#9aa0b4)}",
      ":root[data-theme='light'] .ch-pinmenu{background:linear-gradient(155deg,rgba(255,255,255,.8),rgba(255,255,255,.45)),rgba(255,255,255,.6);border-color:rgba(255,255,255,.8);color:#14141C}",
      /* long-press menu + sheets */
      ".ch-ctx{position:absolute;inset:0;z-index:30;background:rgba(10,10,16,.55);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);opacity:0;transition:opacity .2s}.ch-ctx.in{opacity:1}",
      ".ch-ctx .clone{position:absolute;pointer-events:none;margin:0;max-width:none;animation:chPop .28s " + SPRING + "}",
      ".ch-rxbar{position:absolute;display:flex;gap:2px;padding:6px 8px;border-radius:26px;background:rgba(36,36,52,.92);border:1px solid rgba(255,255,255,.2);box-shadow:0 10px 28px rgba(0,0,0,.4);animation:chPop .3s " + SPRING + "}",
      ".ch-rxbar button{width:38px;height:38px;border-radius:50%;border:0;background:none;font-size:1.35rem;cursor:pointer;transition:transform .2s " + SPRING + "}.ch-rxbar button:active{transform:scale(1.35)}.ch-rxbar button.cur{background:rgba(255,255,255,.16)}",
      ".ch-menu{position:absolute;min-width:190px;padding:5px;border-radius:16px;background:rgba(36,36,52,.94);border:1px solid rgba(255,255,255,.2);box-shadow:0 12px 32px rgba(0,0,0,.45);animation:chPop .3s " + SPRING + "}",
      ".ch-mi{display:flex;align-items:center;gap:12px;width:100%;padding:11px 12px;border:0;background:none;color:inherit;font:inherit;font-size:.9rem;border-radius:11px;cursor:pointer;text-align:left}.ch-mi:active,.ch-mi:hover{background:rgba(255,255,255,.1)}.ch-mi.danger{color:#ff6b81}.ch-mi svg{flex:none}",
      ".ch-sheetbk{position:absolute;inset:0;z-index:34;background:rgba(10,10,16,.32);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);display:flex;align-items:flex-end;justify-content:center;opacity:0;transition:opacity .2s}.ch-sheetbk.in{opacity:1}",
      ".ch-sheet{width:100%;max-height:78%;display:flex;flex-direction:column;padding:10px 12px calc(14px + env(safe-area-inset-bottom,0px));border-radius:22px 22px 0 0;background:linear-gradient(155deg,rgba(255,255,255,.08),rgba(255,255,255,.01)),rgba(8,14,22,.12);-webkit-backdrop-filter:blur(8px) saturate(1.35);backdrop-filter:blur(8px) saturate(1.35);border:1px solid rgba(255,255,255,.16);border-bottom:0;animation:chSheetIn .45s " + SPRING + "}",
      ".ch-sheet h4{margin:6px 6px 10px;font-size:1rem}.ch-sheet p{margin:0 6px 10px;font-size:.8rem;color:var(--muted,#9aa0b4);line-height:1.45}",
      ".ch-sheet .list{overflow-y:auto;min-height:0}",
      ".ch-opt{display:flex;align-items:center;justify-content:space-between;width:100%;padding:13px 12px;border:0;border-radius:12px;background:none;color:inherit;font:inherit;font-size:.92rem;cursor:pointer;text-align:left}.ch-opt:hover,.ch-opt:active{background:rgba(255,255,255,.08)}",
      ".ch-opt.danger{color:#ff6b81}.ch-opt .rd{width:20px;height:20px;border-radius:50%;border:2px solid rgba(255,255,255,.35);display:flex;align-items:center;justify-content:center}.ch-opt.sel .rd{border-color:var(--accent,#00E0FF)}.ch-opt.sel .rd:after{content:'';width:10px;height:10px;border-radius:50%;background:var(--accent,#00E0FF)}",
      /* info overlay (its own layer, above the chat) */
      ".ch-info{position:fixed;inset:0;z-index:9450;display:flex;align-items:flex-end;justify-content:center;background:rgba(10,10,15,.32);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);opacity:0;transition:opacity .25s}.ch-info.in{opacity:1}",
      ".ch-ic-card{position:relative;width:100%;max-width:440px;max-height:min(90dvh,720px);overflow-y:auto;overscroll-behavior:contain;padding:16px 18px calc(22px + env(safe-area-inset-bottom,0px));text-align:center;color:var(--text,#F3F3FA);font-family:var(--font-body,'Inter',-apple-system,sans-serif);border-radius:24px 24px 0 0;",
      "background:linear-gradient(155deg,rgba(255,255,255,.07),rgba(255,255,255,.008) 40%,rgba(255,255,255,.02) 100%),rgba(8,14,22,.04);-webkit-backdrop-filter:blur(8px) saturate(1.35);backdrop-filter:blur(8px) saturate(1.35);border:1px solid rgba(255,255,255,.16);border-bottom:0;box-shadow:0 -16px 50px rgba(0,0,0,.32),inset 0 1px 0 rgba(255,255,255,.24);transform:translateY(60px) scale(.97);opacity:0;transition:transform .55s " + SPRING + ",opacity .25s}",
      ".ch-info.in .ch-ic-card{transform:none;opacity:1}",
      "@media(min-width:720px){.ch-info{align-items:center;padding:20px}.ch-ic-card{border-radius:24px;border-bottom:1px solid rgba(255,255,255,.22)}}",
      ".ch-ic-card *{box-sizing:border-box}",
      ".ch-bigav{width:104px;height:104px;margin:12px auto 28px;position:relative}.ch-bigav .ch-av{width:104px;height:104px;font-size:2.4rem}",
      ".ch-iname{display:flex;justify-content:center;align-items:center;gap:5px;font-size:1.2rem;font-weight:800;font-family:var(--font-head,inherit);position:relative;z-index:1}",
      ".ch-iuser{color:var(--muted,#9aa0b4);font-size:.9rem;margin-top:2px}",
      ".ch-istat{margin-top:6px;font-size:.8rem;color:var(--muted,#9aa0b4)}.ch-istat.live{color:#4DA3FF}",
      ".ch-ibio{margin:14px 6px 4px;font-size:.88rem;line-height:1.5;white-space:pre-wrap;word-break:break-word}",
      ".ch-istats{display:flex;justify-content:center;gap:26px;margin:14px 0 6px}.ch-istats div{font-size:.72rem;color:var(--muted,#9aa0b4)}.ch-istats b{display:block;font-size:1.05rem;color:var(--text,#F3F3FA)}",
      ".ch-iacts{display:flex;justify-content:center;gap:12px;margin:16px 0 8px}",
      ".ch-iact{display:flex;flex-direction:column;align-items:center;gap:6px;min-width:78px;padding:12px 10px;border-radius:16px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.07);color:var(--accent,#00E0FF);font-size:.74rem;font-weight:700;cursor:pointer}",
      ".ch-iact.call-blocked{background:rgba(0,0,0,.3);border-color:rgba(110,116,130,.22);color:rgba(125,132,148,.66);filter:grayscale(1);opacity:.68}",
      ".ch-ilist{margin-top:12px;border-radius:16px;overflow:hidden;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);text-align:left}",
      ".ch-irow{display:flex;align-items:center;gap:12px;width:100%;padding:14px 14px;border:0;border-bottom:1px solid rgba(255,255,255,.08);background:none;color:inherit;font:inherit;font-size:.9rem;cursor:pointer;text-align:left}.ch-irow:last-child{border-bottom:0}.ch-irow:active{background:rgba(255,255,255,.08)}",
      ".ch-irow .v{margin-left:auto;color:var(--muted,#9aa0b4);font-size:.82rem}.ch-irow svg{flex:none}",
      ":root[data-theme='light'] .ch-card,:root[data-theme='light'] .ch-ic-card{background:linear-gradient(155deg,rgba(255,255,255,.38),rgba(255,255,255,.12) 40%,rgba(255,255,255,.18) 100%),rgba(255,255,255,.16);-webkit-backdrop-filter:blur(8px) saturate(1.3);backdrop-filter:blur(8px) saturate(1.3);border-color:rgba(255,255,255,.48);color:#14141C;box-shadow:0 -16px 50px rgba(20,20,28,.12),inset 0 1px 0 rgba(255,255,255,.45)}",
      ":root[data-theme='light'] .ch-view{background:linear-gradient(180deg,rgba(255,255,255,.7),rgba(255,255,255,.55))}",
      ":root[data-theme='light'] .ch-b.them{background:rgba(255,255,255,.75);border-color:rgba(20,20,28,.1)}",
      ":root[data-theme='light'] .ch-in,:root[data-theme='light'] .ch-sbox{background:rgba(255,255,255,.7);border-color:rgba(20,20,28,.14)}",
      ":root[data-theme='light'] .ch-rw .ch-row{background:rgba(255,255,255,.5)}",
      ":root[data-theme='light'] .ch-menu,:root[data-theme='light'] .ch-rxbar{background:rgba(255,255,255,.82);color:#14141C}",
      ":root[data-theme='light'] .ch-sheet{background:rgba(255,255,255,.72);-webkit-backdrop-filter:blur(8px) saturate(1.3);backdrop-filter:blur(8px) saturate(1.3);border-color:rgba(255,255,255,.48);color:#14141C}",
      "@media(prefers-reduced-motion:reduce){.ch-ov,.ch-card,.ch-track,.ch-view,.ch-ind,.ch-bw,.ch-row,.ch-ic-card,.ch-toast{transition:none!important}}",
    ].join("");
    document.head.appendChild(h("style", { id: "chStyle", text: css }));
  }

  /* ---------- toasts ---------- */
  function showToast(msg, opts) {
    opts = opts || {};
    if (S.toast) { S.toast.close(); S.toast = null; }
    var host = el.card || document.body;
    var node = h("div", { class: "ch-toast", role: "status" }, [h("span", { text: msg })]);
    var timer = 0, tick = 0, closed = false;
    function close() {
      if (closed) return; closed = true;
      clearTimeout(timer); clearInterval(tick);
      node.classList.remove("in");
      setTimeout(function () { node.remove(); }, 400);
      if (S.toast && S.toast.node === node) S.toast = null;
    }
    if (opts.undo) {
      var left = opts.seconds || 5;
      var cnt = h("span", { class: "ch-count", text: String(left) });
      var undo = h("button", { class: "ch-undo", type: "button", onclick: function () { close(); opts.undo(); } }, ["Undo", cnt]);
      node.appendChild(undo);
      tick = setInterval(function () { left--; cnt.textContent = String(Math.max(0, left)); if (left <= 0) close(); }, 1000);
    } else timer = setTimeout(close, opts.ms || 2600);
    host.appendChild(node);
    void node.offsetWidth; node.classList.add("in");
    S.toast = { close: close, node: node };
  }

  /* ---------- avatars, names, previews ---------- */
  function isOnline(p) { return S.online[p.uid] !== undefined ? S.online[p.uid] : !!p.online; }
  function avatar(p, withDot, cls) {
    var a = h("div", { class: "ch-av" + (cls ? " " + cls : ""), "data-es-uid": p.uid, "data-st-uid": p.uid });
    if (p.photo) a.style.backgroundImage = "url(" + JSON.stringify(p.photo) + ")"; else a.textContent = initial(p);
    var w = h("div", { class: "ch-avw" }, [a]);
    if (withDot !== false) w.appendChild(h("span", { class: "ch-on" + (isOnline(p) ? " show" : ""), "data-ch-on": p.uid }));
    return w;
  }
  function badgeEl(p) {
    if (!p.verified || !window.EsBadges) return null;
    var tmp = h("span"); tmp.innerHTML = window.EsBadges.html({ username: p.username, verified: true }, 15);
    return tmp.firstElementChild;
  }
  function nameLine(p) {
    var n = h("div", { class: "ch-name" }, [h("span", { text: p.name || "@" + p.username })]);
    var b = badgeEl(p); if (b) n.appendChild(b);
    return n;
  }
  function paintDots() {
    document.querySelectorAll(".ch-ov [data-ch-on],.ch-info [data-ch-on]").forEach(function (d) {
      var uid = d.getAttribute("data-ch-on");
      if (S.online[uid] !== undefined) d.classList.toggle("show", !!S.online[uid]);
    });
  }
  function skeleton(n) {
    var box = h("div");
    for (var i = 0; i < n; i++) box.appendChild(h("div", { class: "ch-row ch-sk" }, [h("div", { class: "a" }), h("div", { class: "ch-mid" }, [h("div", { class: "l", style: "width:" + (40 + (i * 13) % 35) + "%" }), h("div", { class: "l", style: "width:" + (60 + (i * 7) % 30) + "%" })])]));
    return box;
  }
  function empty(title, text, retry) {
    var b = h("div", { class: "ch-empty" }, [h("b", { text: title }), text]);
    if (retry) b.appendChild(h("div", null, [h("button", { class: "ch-retry", type: "button", text: "Try again", onclick: retry })]));
    return b;
  }
  function callText(call, mine) {
    var kind = call && call.kind === "video" ? "video" : "voice";
    if (!call) return "Call";
    if (call.status === "missed") return mine ? "No answer" : "Missed " + kind + " call";
    if (call.status === "declined") return mine ? "Call declined" : "Declined " + kind + " call";
    if (call.status === "cancelled") return mine ? "Cancelled " + kind + " call" : "Cancelled " + kind + " call";
    if (call.status === "busy") return mine ? "Line busy" : "Busy " + kind + " call";
    if (call.status === "failed") return "Call failed";
    return (kind === "video" ? "Video call" : "Voice call") + (call.duration ? " \u00b7 " + fmtDur(call.duration) : "");
  }
  // Returns the preview line for an Inbox row (icon + text).
  function previewNodes(l) {
    var kids = [], mine = !!l.mine;
    if (l.expiresAt && l.expiresAt <= Date.now()) return [];
    if (l.type === "expired") return [];
    if (l.type === "deleted") return [h("span", { class: "ch-pv it", text: mine ? "You deleted this message" : "This message was deleted" })];
    if (l.type === "image") { kids.push(svg(ICON.image, 14)); kids.push(h("span", { class: "ch-pv", text: l.text || "Photo" })); return kids; }
    if (l.type === "viewonce") { kids.push(svg(ICON.once, 14)); kids.push(h("span", { class: "ch-pv", text: "Photo" })); return kids; }
    if (l.type === "audio") { kids.push(svg(ICON.mic, 14)); kids.push(h("span", { class: "ch-pv", text: fmtDur(l.dur) })); return kids; }
    if (l.type === "call") { kids.push(svg(l.call && l.call.kind === "video" ? ICON.video : ICON.phone, 14)); kids.push(h("span", { class: "ch-pv", text: callText(l.call, mine) })); return kids; }
    return [h("span", { class: "ch-pv", text: l.text || "" })];
  }

  /* ---------- swipeable rows (Inbox) ---------- */
  function swipeRow(content, actions) {
    var W = actions.length * 52 + 14, x = 0, base = 0, startX = 0, startY = 0, dragging = false, down = false, t0 = 0, moved = false;
    var tray = h("div", { class: "ch-tray" });
    actions.forEach(function (a) {
      tray.appendChild(h("button", { class: "ch-tact " + a.cls, type: "button", "aria-label": a.label, title: a.label, onclick: function (e) { e.stopPropagation(); setX(0, true); a.run(wrap); } }, [svg(a.icon, 20)]));
    });
    var wrap = h("div", { class: "ch-rw" }, [tray, content]);
    function setX(v, animate) {
      x = v; content.classList.toggle("drag", !animate); content.style.transform = v ? "translateX(" + v + "px)" : "";
      if (v > 2) wrap.classList.add("sw"); else setTimeout(function () { if (x <= 2) wrap.classList.remove("sw"); }, 360);
      if (v === W) S.openRow = { close: function () { setX(0, true); }, wrap: wrap }; else if (S.openRow && S.openRow.wrap === wrap) S.openRow = null;
    }
    content.addEventListener("pointerdown", function (e) {
      if (e.button && e.button !== 0) return;
      if (S.openRow && S.openRow.wrap !== wrap) S.openRow.close();
      down = true; dragging = false; moved = false; startX = e.clientX; startY = e.clientY; base = x; t0 = Date.now();
    });
    content.addEventListener("pointermove", function (e) {
      if (!down) return;
      var dx = e.clientX - startX, dy = e.clientY - startY;
      if (!dragging) {
        if (Math.abs(dx) > 9 && Math.abs(dx) > Math.abs(dy) * 1.3) { dragging = true; moved = true; try { content.setPointerCapture(e.pointerId); } catch (err) {} }
        else if (Math.abs(dy) > 9) { down = false; return; }
      }
      if (dragging) {
        var v = base + dx;
        v = v < 0 ? v * 0.2 : v > W ? W + (v - W) * 0.25 : v;
        content.classList.add("drag"); content.style.transform = "translateX(" + v + "px)"; x = v; if (v > 2) wrap.classList.add("sw");
      }
    });
    function end(e) {
      if (!down) return; down = false;
      if (!dragging) return;
      dragging = false;
      var vel = (x - base) / Math.max(1, Date.now() - t0);
      var open = x > W * 0.5 || vel > 0.5;
      if (vel < -0.5) open = false;
      if (open) haptic();
      setX(open ? W : 0, true);
    }
    content.addEventListener("pointerup", end); content.addEventListener("pointercancel", end);
    content.addEventListener("click", function (e) {
      if (moved) { moved = false; e.stopImmediatePropagation(); e.preventDefault(); return; }
      if (x > 4) { e.stopImmediatePropagation(); e.preventDefault(); setX(0, true); }
    }, true);
    wrap.collapse = function (done) { wrap.classList.add("gone"); setTimeout(done || function () {}, 300); };
    return wrap;
  }

  /* ---------- Inbox ---------- */
  function renderInbox() {
    var pane = el.inboxPane;
    pane.textContent = "";
    S.openRow = null;
    if (S.view === "archived") {
      pane.appendChild(h("div", { class: "ch-subhead" }, [h("button", { class: "ch-ic", type: "button", "aria-label": "Back to inbox", onclick: function () { S.view = "main"; loadInbox(); } }, [svg(ICON.back, 22)]), "Archived"]));
    }
    if (!S.inbox) { pane.appendChild(skeleton(6)); return; }
    if (S.inbox.error) { pane.appendChild(empty("Couldn't load chats", "Check your connection and try again.", loadInbox)); return; }
    if (S.view === "main" && S.archivedInfo.count > 0) {
      var ar = h("div", { class: "ch-row", role: "button", tabindex: "0", onclick: function () { S.view = "archived"; loadInbox(); } }, [
        h("div", { class: "ch-avw" }, [h("div", { class: "ch-av arc" }, [svg(ICON.archive, 22)])]),
        h("div", { class: "ch-mid" }, [h("div", { class: "ch-name", text: "Archived" }), h("div", { class: "ch-sub", text: S.archivedInfo.count + (S.archivedInfo.count === 1 ? " chat" : " chats") })]),
        S.archivedInfo.unread > 0 ? h("span", { class: "ch-pill", text: String(S.archivedInfo.unread) }) : null,
      ]);
      pane.appendChild(ar);
    }
    if (!S.inbox.length) {
      pane.appendChild(S.view === "archived" ? empty("No archived chats", "Chats you archive are kept here.") : empty("No conversations yet", "Open the Friends tab and say hi to a friend."));
      return;
    }
    S.inbox.forEach(function (t) { pane.appendChild(inboxRow(t)); });
    scheduleInboxExpiry();
  }

  function inboxRow(t) {
    var un = t.unread > 0, mine = !!t.last.mine;
    var sub = h("div", { class: "ch-sub" + (un ? " un" : "") });
    if (mine && t.last.type !== "deleted" && t.last.type !== "expired" && t.last.type !== "call" && t.last.at) sub.appendChild(tickEl(tickState(t.last.at, t)));
    previewNodes(t.last).forEach(function (n) { sub.appendChild(n); });
    if (t.ttl) sub.appendChild(svg(ICON.timer, 12));
    var meta = h("div", { class: "ch-meta" + (un ? " un" : "") }, [h("span", { text: stamp(t.last.at) })]);
    if (un) meta.appendChild(h("span", { class: "ch-pill", text: t.unread > 99 ? "99+" : String(t.unread) }));
    else if (t.pinned) meta.appendChild(h("span", { class: "ch-pinic", "aria-label": "Pinned" }, [svg(ICON.pin, 15)]));
    var row = h("div", { class: "ch-row", role: "button", tabindex: "0", "data-peer": t.peer.uid, onclick: function () { openChat(t.peer); } }, [avatar(t.peer), h("div", { class: "ch-mid" }, [nameLine(t.peer), sub]), meta]);
    wirePin(row, t);
    var archivedView = S.view === "archived";
    var actions = [
      { cls: "arc", icon: archivedView ? ICON.unarchive : ICON.archive, label: archivedView ? "Unarchive" : "Archive", run: function (wrap) { archiveFromInbox(t, wrap, !archivedView); } },
      { cls: "del", icon: ICON.trash, label: "Delete chat", run: function (wrap) { deleteFromInbox(t, wrap); } },
    ];
    return swipeRow(row, actions);
  }

  /* ---------- pin / unpin (press and hold a chat) ---------- */
  function wirePin(row, t) {
    var lp = 0, sx = 0, sy = 0, fired = false;
    function cancel() { clearTimeout(lp); lp = 0; }
    row.addEventListener("pointerdown", function (e) {
      if (e.button && e.button !== 0) return;
      fired = false; sx = e.clientX; sy = e.clientY; cancel();
      lp = setTimeout(function () { lp = 0; fired = true; haptic(); openPinMenu(row, t); }, LONG_PRESS_MS);
    });
    row.addEventListener("pointermove", function (e) { if (lp && (Math.abs(e.clientX - sx) > 9 || Math.abs(e.clientY - sy) > 9)) cancel(); });
    row.addEventListener("pointerup", cancel); row.addEventListener("pointercancel", cancel); row.addEventListener("pointerleave", cancel);
    row.addEventListener("contextmenu", function (e) { e.preventDefault(); if (!fired) { cancel(); haptic(); openPinMenu(row, t); } });
    // The press that opened the menu must not also open the chat. Registered before the swipe handler's own click guard.
    row.addEventListener("click", function (e) { if (fired) { fired = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  }
  function closePinMenu() {
    if (!S.pinUi) return;
    var u = S.pinUi; S.pinUi = null;
    document.removeEventListener("keydown", u.esc, true);
    u.menu.style.opacity = "0"; u.menu.style.transition = "opacity .14s";
    setTimeout(function () { u.menu.remove(); u.bk.remove(); }, 150);
  }
  function openPinMenu(row, t) {
    closePinMenu();
    var on = !!t.pinned;
    var bk = h("div", { class: "ch-pinbk", onclick: closePinMenu });
    bk.addEventListener("contextmenu", function (e) { e.preventDefault(); closePinMenu(); });
    var menu = h("div", { class: "ch-pinmenu", role: "menu" }, [
      h("button", { class: "ch-mi", type: "button", role: "menuitem", onclick: function () { closePinMenu(); setPinned(t, !on); } }, [svg(on ? ICON.unpin : ICON.pin, 18), on ? "Unpin Chat" : "Pin Chat"]),
    ]);
    document.body.appendChild(bk); document.body.appendChild(menu);
    var r = row.getBoundingClientRect(), mw = 210;
    var left = Math.min(Math.max(10, r.left + r.width / 2 - mw / 2), window.innerWidth - mw - 10);
    var top = r.bottom + 6; if (top + 62 > window.innerHeight - 10) top = Math.max(10, r.top - 62);
    menu.style.left = left + "px"; menu.style.top = top + "px";
    var esc = function (e) { if (e.key === "Escape") closePinMenu(); };
    document.addEventListener("keydown", esc, true);
    S.pinUi = { menu: menu, bk: bk, esc: esc };
  }
  function setPinned(t, on) {
    // The server decides who may pin (one chat for free accounts, several for Premium); this only reacts to its answer.
    api("/api/chats/" + encodeURIComponent(t.peer.uid) + "/pin", { on: on }).then(function () {
      showToast(on ? "Chat pinned" : "Chat unpinned", { ms: 1400 });
      S.inboxDirty = true; loadInbox(true);
    }).catch(function (e) {
      if (e && e.code === "pin_premium_required") {
        showToast("Premium users can pin more than one chat.", { ms: 1800 });
        setTimeout(function () { window.location.href = "/account?premium=1"; }, 1300); // opens the existing GET VERIFIED overlay
        return;
      }
      showToast(e && e.message ? e.message : "Couldn't update this chat.");
    });
  }

  function archiveFromInbox(t, wrap, on) {
    haptic();
    api("/api/chats/" + encodeURIComponent(t.peer.uid) + "/archive", { on: on }).then(function () {
      wrap.collapse(function () { loadInbox(true); });
      showToast(on ? "Chat archived" : "Chat unarchived", { undo: function () { api("/api/chats/" + encodeURIComponent(t.peer.uid) + "/archive", { on: !on }).then(function () { loadInbox(true); }).catch(function (e) { showToast(e.message); }); }, seconds: 5 });
    }).catch(function (e) { showToast(e.message); });
  }
  function deleteFromInbox(t, wrap) {
    haptic();
    api("/api/chats/" + encodeURIComponent(t.peer.uid) + "/delete-chat", {}).then(function (d) {
      wrap.collapse(function () { wrap.remove(); });
      S.inbox = S.inbox.filter(function (x) { return x.peer.uid !== t.peer.uid; });
      showToast("Chat deleted", {
        seconds: 5,
        undo: function () { api("/api/chats/" + encodeURIComponent(t.peer.uid) + "/restore-chat", { prev: d.prev }).then(function () { loadInbox(true); }).catch(function (e) { showToast(e.message); }); },
      });
      setTimeout(function () { if (S.open) updateTabBadge(); }, 50);
    }).catch(function (e) { showToast(e.message); });
  }

  function loadInbox(quiet) {
    if (!quiet) { S.inbox = null; renderInbox(); }
    return api("/api/chats/inbox" + (S.view === "archived" ? "?archived=1" : "")).then(function (d) {
      S.inbox = d.threads || []; S.archivedInfo = d.archived || { count: 0, unread: 0 }; S.inboxDirty = false;
    }).catch(function () { if (!quiet || !S.inbox) S.inbox = { error: true }; })
      .then(function () { renderInbox(); updateTabBadge(); });
  }
  function updateTabBadge() {
    var n = S.archivedInfo.unread || 0;
    if (Array.isArray(S.inbox)) S.inbox.forEach(function (t) { n += t.unread > 0 ? 1 : 0; });
    var b = el.inboxTab.querySelector(".ch-badge");
    if (b) b.remove();
    if (n > 0) el.inboxTab.appendChild(h("span", { class: "ch-badge", text: String(n) }));
  }
  function scheduleInboxExpiry() {
    clearTimeout(S.inboxTimer);
    if (!Array.isArray(S.inbox)) return;
    var next = Infinity, now = Date.now();
    S.inbox.forEach(function (t) { if (t.last.expiresAt && t.last.expiresAt > now) next = Math.min(next, t.last.expiresAt); });
    if (next < Infinity) S.inboxTimer = setTimeout(function () { if (S.open) renderInbox(); }, Math.min(next - now + 60, 6 * 3600 * 1000));
  }

  /* ---------- Friends + search ---------- */
  function renderFriends(append) {
    var pane = el.friendsPane;
    var list = el.friendsList;
    if (!append) list.textContent = "";
    if (S.friendQuery && S.friendsLoading && !append) { list.appendChild(h("div", { class: "fs-loading" }, [h("span", { class: "fs-loading-dots" }, [h("span"), h("span"), h("span")]), "Searching"])); return; }
    if (!S.friendsLoaded && !S.friends.length) { list.appendChild(skeleton(6)); return; }
    if (S.friends === null) { list.appendChild(empty("Couldn't load friends", "Check your connection and try again.", function () { loadFriends(true); })); return; }
    if (!S.friends.length) { list.appendChild(S.friendQuery ? empty("No friends found", "Try a different name or username.") : empty("No friends yet", "Friends are people you follow who follow you back.")); return; }
    var from = append ? list.querySelectorAll(".ch-row").length : 0;
    S.friends.slice(from).forEach(function (p) {
      list.appendChild(h("div", { class: "ch-row", role: "button", tabindex: "0", onclick: function () { openChat(p); } }, [
        avatar(p), h("div", { class: "ch-mid" }, [nameLine(p), h("div", { class: "ch-sub", text: "@" + p.username })]),
      ]));
    });
  }
  function paintFriendCount() { if (el.friendCount) el.friendCount.textContent = S.friendsLoaded && typeof S.friendsTotal === "number" ? "(" + S.friendsTotal + ")" : ""; }
  function loadFriends(reset) {
    if (S.friendsLoading && !reset) return Promise.resolve();
    if (reset) { S.friends = []; S.friendsNext = 0; S.friendsLoaded = false; }
    if (S.friendsNext === null) return Promise.resolve();
    var seq = ++S.friendSeq, q = S.friendQuery, offset = S.friendsNext;
    S.friendsLoading = true;
    if (reset) renderFriends(false);
    return api("/api/chats/friends?offset=" + offset + "&limit=20" + (q ? "&q=" + encodeURIComponent(q) : "")).then(function (d) {
      if (seq !== S.friendSeq) return;
      S.friends = (S.friends || []).concat(d.friends || []); S.friendsNext = d.next; S.friendsLoaded = true; S.friendsLoading = false;
      S.friendsTotal = typeof d.total === "number" ? d.total : S.friends.length;
      renderFriends(!reset && offset > 0); paintFriendCount();
      requestAnimationFrame(function () { var pn = el.friendsPane; if (pn && S.friendsNext !== null && pn.clientHeight > 0 && pn.scrollHeight - pn.clientHeight < 160) loadFriends(false); });
    }).catch(function () {
      if (seq !== S.friendSeq) return;
      S.friendsLoading = false; if (!S.friends.length) S.friends = null; S.friendsLoaded = true; renderFriends(false);
    });
  }
  var searchTimer = 0;
  function onFriendSearch() {
    var q = el.friendInput.value.trim();
    el.friendClear.style.display = q ? "" : "none";
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () { if (q === S.friendQuery) return; S.friendQuery = q; S.friendsLoading = false; loadFriends(true); }, 150);
    if (q !== S.friendQuery) { S.friendsLoading = true; S.friends = []; renderSearching(q); }
  }
  function renderSearching(q) {
    if (!q && !S.friendQuery) return;
    el.friendsList.textContent = "";
    el.friendsList.appendChild(h("div", { class: "fs-loading" }, [h("span", { class: "fs-loading-dots" }, [h("span"), h("span"), h("span")]), "Searching"]));
  }

  function setTab(tab) {
    S.tab = tab;
    var f = tab === "friends";
    el.tabs.classList.toggle("f", f); el.panes.classList.toggle("f", f);
    el.inboxTab.classList.toggle("on", !f); el.friendsTab.classList.toggle("on", f);
    if (f && !S.friendsLoaded && !S.friendsLoading) loadFriends(true);
  }

  /* ---------- conversation ---------- */
  function openChat(peer) {
    var c = { peer: peer, messages: [], hasMore: false, peerReadAt: 0, peerDeliveredAt: 0, canSend: true, compose: null, callsBlockedByMessagePrivacy: !!peer.callsBlockedByMessagePrivacy, ttl: 0, loading: true, reply: null, image: null, onceFlag: false, editing: null, newCount: 0, token: Date.now() };
    S.chat = c;
    window.__esChatViewing = peer.uid;
    buildView();
    el.view.classList.add("on"); el.card.classList.add("chatting");
    fetchMessages(c).then(function () { if (S.chat === c) markReadSoon(); });
  }

  function fetchMessages(c, before) {
    return api("/api/chats/" + encodeURIComponent(c.peer.uid) + "/messages" + (before ? "?before=" + before : "")).then(function (d) {
      if (S.chat !== c) return;
      c.loading = false;
      if (d.peer) { c.peer = d.peer; paintHeader(); }
      c.peerReadAt = d.peerReadAt || 0; c.peerDeliveredAt = d.peerDeliveredAt || 0; c.canSend = !!d.canSend; c.compose = d.compose || null; c.ttl = d.ttl || 0; c.archived = !!d.archived;
      c.callsBlockedByMessagePrivacy = !!(c.compose && c.compose.reason === "no_one"); paintCallAvailability();
      if (before) { c.messages = d.messages.concat(c.messages); c.hasMore = d.hasMore; renderMessages({ keepScroll: true }); }
      else { c.messages = d.messages; c.hasMore = d.hasMore; renderMessages({ bottom: true }); }
      paintComposer(); paintStatus(); scheduleExpiry();
    }).catch(function (e) {
      if (S.chat !== c) return;
      c.loading = false; c.error = e.message || "Couldn't load this chat.";
      if (e.status === 403) { c.canSend = false; paintComposer(); }
      renderMessages({});
    });
  }

  function buildView() {
    if (el.view) el.view.remove();
    el.input = null; el.sendBtn = null; el.rec = null; // never carry a draft into another conversation
    el.vname = h("div", { class: "ch-vname" });
    el.stat = h("div", { class: "ch-stat" });
    el.vavatar = h("div");
    el.msgs = h("div", { class: "ch-msgs" });
    el.typing = h("div", { class: "ch-typing" }, [h("i"), h("i"), h("i")]);
    el.jump = h("button", { class: "ch-jump", type: "button", "aria-label": "Jump to latest", onclick: function () { scrollBottom(true); } }, [svg(ICON.down, 20)]);
    el.bar = h("div", { class: "ch-bar" });
    el.compWrap = h("div");
    el.msgs.addEventListener("scroll", onScroll, { passive: true });
    el.callV = h("button", { class: "ch-ic", type: "button", "aria-label": "Voice call", onclick: function () { callPeer("voice"); } }, [svg(ICON.phone, 21)]);
    el.callX = h("button", { class: "ch-ic", type: "button", "aria-label": "Video call", onclick: function () { callPeer("video"); } }, [svg(ICON.video, 22)]);
    el.vinfo = h("div", { class: "ch-vinfo", role: "button", tabindex: "0", "aria-label": "Contact info", onclick: function () { if (S.chat) openInfo(S.chat.peer); } }, [el.vavatar, h("div", { style: "min-width:0;flex:1" }, [el.vname, el.stat])]);
    el.view = h("div", { class: "ch-view", role: "region", "aria-label": "Conversation" }, [
      h("div", { class: "ch-vh" }, [h("button", { class: "ch-ic", type: "button", "aria-label": "Back to chats", onclick: closeChat }, [svg(ICON.back, 22)]), el.vinfo, el.callV, el.callX]),
      el.msgs, el.jump, el.bar, el.compWrap,
    ]);
    el.card.appendChild(el.view);
    paintHeader(); paintCallAvailability(); paintComposer(); renderMessages({});
  }

  function paintHeader() {
    var c = S.chat; if (!c || !el.vname) return;
    var av = avatar(c.peer);
    el.vavatar.replaceWith(av); el.vavatar = av;
    el.vname.textContent = ""; el.vname.appendChild(nameLine(c.peer));
    paintStatus();
  }
  function paintStatus() {
    var c = S.chat; if (!c || !el.stat) return;
    var typing = c.typingUntil && c.typingUntil > Date.now();
    el.stat.classList.toggle("live", !!typing || isOnline(c.peer));
    el.stat.textContent = "";
    if (typing) el.stat.appendChild(document.createTextNode("typing\u2026"));
    else if (isOnline(c.peer)) el.stat.appendChild(document.createTextNode("online"));
    else if (c.peer.lastActiveAt) el.stat.appendChild(document.createTextNode("last seen " + ago(c.peer.lastActiveAt)));
    if (c.ttl && !typing) { el.stat.appendChild(svg(ICON.timer, 12)); }
    el.typing.classList.toggle("show", !!typing);
    if (typing && nearBottom()) scrollBottom(false);
  }

  function nearBottom() { return el.msgs && el.msgs.scrollHeight - el.msgs.scrollTop - el.msgs.clientHeight < 90; }
  function scrollBottom(smooth) {
    if (!el.msgs) return;
    el.msgs.scrollTo({ top: el.msgs.scrollHeight, behavior: smooth ? "smooth" : "auto" });
    if (S.chat) S.chat.newCount = 0;
    paintJump();
  }
  function paintJump() {
    if (!el.jump) return;
    var c = S.chat, far = el.msgs && el.msgs.scrollHeight - el.msgs.scrollTop - el.msgs.clientHeight > 240;
    el.jump.classList.toggle("show", !!far);
    var i = el.jump.querySelector("i"); if (i) i.remove();
    if (far && c && c.newCount > 0) el.jump.appendChild(h("i", { text: String(c.newCount) }));
  }
  function onScroll() {
    var c = S.chat; if (!c) return;
    if (nearBottom()) c.newCount = 0;
    paintJump();
    if (el.msgs.scrollTop < 40 && c.hasMore && !c.loadingMore && c.messages.length) {
      c.loadingMore = true;
      var oldest = c.messages.find(function (m) { return m.createdAt && !m.pending; });
      fetchMessages(c, oldest && oldest.createdAt).then(function () { c.loadingMore = false; });
    }
  }

  /* ----- message bubbles ----- */
  function sysText(m, c) {
    if (m.sys && m.sys.type === "ttl") {
      var byMe = m.sys.by === (S.me && S.me.uid), who = byMe ? "You" : firstName(c.peer);
      if (!m.sys.seconds) return who + " turned off disappearing messages.";
      return who + " turned on disappearing messages. New messages will disappear from this chat after " + ttlLabel(m.sys.seconds) + ".";
    }
    return "";
  }

  function bubble(m, c) {
    var mine = mineMsg(m) || m.pending;
    if (m.kind === "system") return h("div", { class: "ch-sys", "data-mid": m.id }, [svg(ICON.timer, 14), sysText(m, c)]);
    var wrap = h("div", { class: "ch-bw " + (mine ? "me" : "them") + (hasReactions(m) ? " rx" : ""), "data-mid": m.id });
    var b = h("div", { class: "ch-b " + (mine ? "me" : "them") + (m.deleted ? " gone" : "") + (m.failed ? " fail" : "") });
    if (m.deleted) {
      b.appendChild(document.createTextNode(mine ? "You deleted this message" : "This message was deleted"));
    } else {
      if (m.forwarded) b.appendChild(h("div", { class: "ch-fwd" }, [svg(ICON.fwd, 12), "Forwarded"]));
      if (m.replyTo) {
        var qn = m.replyTo.from === (S.me && S.me.uid) ? "You" : firstName(c.peer);
        b.appendChild(h("div", { class: "ch-q", onclick: function (e) { e.stopPropagation(); jumpTo(m.replyTo.id); } }, [h("b", { text: qn }), h("span", { text: m.replyTo.text || "Photo" })]));
      }
      if (m.kind === "call") {
        var missed = m.call && m.call.status === "missed" && !mine;
        b.appendChild(h("div", { class: "ch-callm" + (missed ? " missed" : "") }, [h("div", { class: "ico" }, [svg(m.call && m.call.kind === "video" ? ICON.video : ICON.phone, 18)]), h("div", null, [callText(m.call, mine), h("small", { text: m.call && m.call.status === "ended" ? "Ended" : "" })])]));
        if (missed && c.canSend) {
          // Tap to return call: starts the same kind of call (voice or video) to the person who called.
          var back = b.lastChild, rk = m.call.kind === "video" ? "video" : "voice";
          back.querySelector("small").remove();
          back.lastChild.appendChild(h("button", { class: "ch-ret", type: "button", "aria-label": "Return " + rk + " call", onclick: function (e) { e.stopPropagation(); callPeer(rk); } }, ["Tap to return call"]));
        }
      } else if (m.viewOnce) {
        b.appendChild(onceNode(m, c, mine));
      } else if (m.kind === "audio") {
        b.appendChild(audioNode(m, c, mine));
      } else {
        if (m.hasImage || m.localImage) {
          var img = h("img", { class: "ph", alt: "Photo", loading: "lazy", draggable: "false", src: m.localImage || mediaUrl(c, m) });
          img.addEventListener("click", function (e) { e.stopPropagation(); zoom(img.src); });
          b.appendChild(img);
        }
        if (m.text) b.appendChild(document.createTextNode(m.text));
      }
    }
    var tm = h("div", { class: "ch-tm" });
    if (m.expiresAt && !m.deleted) tm.appendChild(svg(ICON.timer, 11));
    if (m.editedAt && !m.deleted) tm.appendChild(h("em", { text: "edited" }));
    tm.appendChild(h("span", { text: m.createdAt ? clock(m.createdAt) : "" }));
    if (mine && !m.deleted && m.kind !== "call") {
      if (m.pending) tm.appendChild(svg(ICON.clock, 13));
      else if (m.failed) tm.appendChild(h("span", { text: "Tap to retry" }));
      else tm.appendChild(tickEl(tickState(m.createdAt, c)));
    }
    b.appendChild(tm);
    wrap.appendChild(h("span", { class: "ch-swic", "aria-hidden": "true" }, [svg(ICON.reply, 16)]));
    wrap.appendChild(b);
    if (hasReactions(m) && !m.deleted) wrap.appendChild(reactionChips(m, c));
    wireBubble(wrap, b, m, c);
    return wrap;
  }
  function hasReactions(m) { return m.reactions && Object.keys(m.reactions).length > 0; }
  function reactionChips(m, c) {
    var counts = {};
    Object.keys(m.reactions).forEach(function (u) { counts[m.reactions[u]] = (counts[m.reactions[u]] || 0) + 1; });
    var mineEmoji = S.me && m.reactions[S.me.uid];
    var box = h("div", { class: "ch-rxs" });
    Object.keys(counts).forEach(function (e) {
      var chip = h("button", { class: "ch-rx" + (mineEmoji === e ? " mine" : ""), type: "button", "aria-label": "Reaction " + e, onclick: function (ev) { ev.stopPropagation(); reactTo(m, mineEmoji === e ? null : e); } }, [e]);
      if (counts[e] > 1) chip.appendChild(h("i", { text: String(counts[e]) }));
      box.appendChild(chip);
    });
    return box;
  }
  function mediaUrl(c, m) { return "/api/chats/" + encodeURIComponent(c.peer.uid) + "/messages/" + encodeURIComponent(m.id) + "/media"; }

  function onceNode(m, c, mine) {
    var opened = !!m.viewedAt;
    var node = h("div", { class: "ch-once" + (opened || mine ? " done" : ""), role: mine || opened ? null : "button", tabindex: mine || opened ? null : "0" }, [
      h("div", { class: "ch-onceic" }, [svg(ICON.once, 18)]),
      h("div", null, [mine ? "Photo" : opened ? "Opened" : "Photo", h("small", { style: "display:block;opacity:.75;font-size:.72rem", text: mine ? (opened ? "Opened" : "View once") : opened ? "View once" : "Tap to view \u00b7 View once" })]),
    ]);
    if (!mine && !opened && !m.pending) node.addEventListener("click", function (e) { e.stopPropagation(); openViewOnce(m, c); });
    return node;
  }
  function audioNode(m, c, mine) {
    var box = h("div");
    if (m.pending) { box.appendChild(h("div", { style: "display:flex;gap:8px;align-items:center;min-width:170px" }, [svg(ICON.mic, 18), "Sending voice message\u2026"])); return box; }
    loadVoice().then(function () {
      var p = window.EsVoice.player({ key: m.id, src: mediaUrl(c, m), duration: m.audioDur, wave: m.wave, mine: mine, onError: showToast });
      box.appendChild(p.root);
    }).catch(function () { box.textContent = "Voice message"; });
    return box;
  }
  var voiceP = null;
  function loadVoice() { if (!voiceP) voiceP = import("/chat-voice.js?v=1"); return voiceP.then(function () { return window.EsVoice; }); }

  function openViewOnce(m, c) {
    api("/api/chats/" + encodeURIComponent(c.peer.uid) + "/messages/" + encodeURIComponent(m.id) + "/view", {}).then(function (d) {
      m.viewedAt = d.viewedAt; m.hasImage = false;
      var close = function () { v.remove(); document.removeEventListener("keydown", esc); if (S.chat === c) renderMessages({ keepScroll: true }); };
      var esc = function (e) { if (e.key === "Escape") close(); };
      var img = h("img", { src: d.dataUrl, alt: "View once photo", draggable: "false" });
      img.addEventListener("contextmenu", function (e) { e.preventDefault(); });
      var v = h("div", { class: "ch-vo", oncontextmenu: function (e) { e.preventDefault(); } }, [
        h("button", { class: "ch-ic x", type: "button", "aria-label": "Close", onclick: close }, [svg(ICON.close, 22)]), img,
        h("div", { class: "lbl" }, [svg(ICON.once, 16), "View once \u00b7 this photo can't be opened again"]),
      ]);
      document.body.appendChild(v); document.addEventListener("keydown", esc);
      if (S.chat === c) renderMessages({ keepScroll: true });
    }).catch(function (e) {
      if (e.status === 410) { m.viewedAt = m.viewedAt || Date.now(); if (S.chat === c) renderMessages({ keepScroll: true }); }
      showToast(e.status === 410 ? "This photo has already been opened." : e.message);
    });
  }

  function renderMessages(opts) {
    var c = S.chat; if (!c || !el.msgs) return;
    var prevH = el.msgs.scrollHeight, prevTop = el.msgs.scrollTop;
    el.msgs.textContent = "";
    if (c.loading) {
      el.msgs.appendChild(h("div", { class: "ch-sk", style: "display:flex;flex-direction:column;gap:12px;padding:8px 4px" }, [skBub("55%", 0), skBub("40%", 1), skBub("65%", 0), skBub("35%", 1)]));
      return;
    }
    if (c.error) { el.msgs.appendChild(empty("Couldn't open this chat", c.error, function () { c.error = null; c.loading = true; renderMessages({}); fetchMessages(c); })); return; }
    if (c.hasMore) el.msgs.appendChild(h("button", { class: "ch-more", type: "button", text: "Load earlier messages", onclick: onScroll }));
    var visible = c.messages.filter(function (m) { return !m.expiresAt || m.expiresAt > Date.now(); });
    if (!visible.length) el.msgs.appendChild(empty("Say hi to " + (c.peer.name || "@" + c.peer.username), c.canSend ? "Your messages with this friend will show up here." : "You can only message friends."));
    var lastDay = 0;
    visible.forEach(function (m) {
      var d = dayStart(m.createdAt || Date.now());
      if (d !== lastDay) { lastDay = d; el.msgs.appendChild(h("div", { class: "ch-day", text: dayLabel(d) })); }
      el.msgs.appendChild(bubble(m, c));
    });
    el.msgs.appendChild(el.typing);
    if (opts && opts.bottom) { scrollBottom(false); requestAnimationFrame(function () { scrollBottom(false); }); }
    else if (opts && opts.keepScroll) el.msgs.scrollTop = prevTop + (el.msgs.scrollHeight - prevH);
    paintJump();
    scheduleExpiry();
  }
  function skBub(w, right) { return h("div", { class: "l", style: "height:34px;border-radius:16px;width:" + w + ";align-self:" + (right ? "flex-end" : "flex-start") }); }

  function scheduleExpiry() {
    clearTimeout(S.expiryTimer);
    var c = S.chat; if (!c) return;
    var now = Date.now(), next = Infinity;
    c.messages.forEach(function (m) { if (m.expiresAt) { if (m.expiresAt > now) next = Math.min(next, m.expiresAt); } });
    if (next < Infinity) S.expiryTimer = setTimeout(function () {
      if (S.chat !== c) return;
      c.messages = c.messages.filter(function (m) { return !m.expiresAt || m.expiresAt > Date.now(); });
      renderMessages({ keepScroll: true });
    }, Math.min(next - now + 80, 6 * 3600 * 1000));
  }

  function jumpTo(id, tries) {
    var c = S.chat; if (!c) return;
    var n = el.msgs && el.msgs.querySelector('[data-mid="' + id + '"] .ch-b');
    if (n) { n.scrollIntoView({ block: "center", behavior: "smooth" }); n.classList.remove("flash"); void n.offsetWidth; n.classList.add("flash"); return; }
    if (c.hasMore && (tries || 0) < 4) {
      var oldest = c.messages.find(function (m) { return m.createdAt && !m.pending; });
      c.loadingMore = true;
      fetchMessages(c, oldest && oldest.createdAt).then(function () { c.loadingMore = false; jumpTo(id, (tries || 0) + 1); });
    } else showToast("That message is no longer available.");
  }
  function zoom(src) {
    var z = h("div", { class: "ch-zoom", onclick: function () { z.remove(); } }, [h("img", { src: src, alt: "Photo" })]);
    document.body.appendChild(z);
  }

  /* ----- bubble gestures: slide to reply, press and hold ----- */
  function wireBubble(wrap, b, m, c) {
    var sw = wrap.querySelector(".ch-swic");
    var sx = 0, sy = 0, dx = 0, mode = "", lp = 0, id = null, fired = false, hot = false;
    function cancelLP() { clearTimeout(lp); lp = 0; }
    wrap.addEventListener("pointerdown", function (e) {
      if (e.target.closest("button,.ch-vn,a,img.ph")) { if (!e.target.closest(".ch-vn,button")) {} else return; }
      if (e.button && e.button !== 0) return;
      sx = e.clientX; sy = e.clientY; dx = 0; mode = ""; fired = false; hot = false; id = e.pointerId;
      if (e.pointerType !== "mouse") lp = setTimeout(function () { lp = 0; mode = "menu"; fired = true; haptic(); wrap.style.transform = ""; if (sw) sw.classList.remove("on", "hot"); openMenu(m, wrap, c); }, LONG_PRESS_MS);
    });
    wrap.addEventListener("pointermove", function (e) {
      if (e.pointerId !== id || mode === "menu") return;
      var mx = e.clientX - sx, my = e.clientY - sy;
      if (!mode) {
        if (Math.abs(mx) > 8 || Math.abs(my) > 8) {
          cancelLP();
          if (mx > 0 && Math.abs(mx) > Math.abs(my) * 1.4 && c.canSend && !m.deleted && !m.pending && m.kind !== "call") { mode = "swipe"; try { wrap.setPointerCapture(e.pointerId); } catch (err) {} }
          else mode = "scroll";
        }
      }
      if (mode === "swipe") {
        dx = Math.max(0, Math.min(mx, 130));
        var shown = dx < SWIPE_REPLY_PX ? dx : SWIPE_REPLY_PX + (dx - SWIPE_REPLY_PX) * 0.25;
        wrap.style.transition = "none"; wrap.style.transform = "translateX(" + shown + "px)";
        if (sw) { sw.classList.toggle("on", dx > 14); var nowHot = dx >= SWIPE_REPLY_PX; if (nowHot && !hot) haptic(); hot = nowHot; sw.classList.toggle("hot", hot); }
      }
    });
    function finish(e) {
      cancelLP();
      if (e.pointerId !== id) return; id = null;
      if (mode === "swipe") {
        wrap.style.transition = ""; wrap.style.transform = "";
        if (sw) sw.classList.remove("on", "hot");
        if (dx >= SWIPE_REPLY_PX) startReply(m, c);
        wrap.__swiped = true; setTimeout(function () { wrap.__swiped = false; }, 60);
      }
      if (mode === "menu") { wrap.__swiped = true; setTimeout(function () { wrap.__swiped = false; }, 400); }
      mode = "";
    }
    wrap.addEventListener("pointerup", finish); wrap.addEventListener("pointercancel", finish);
    wrap.addEventListener("contextmenu", function (e) { e.preventDefault(); if (!fired) { haptic(); openMenu(m, wrap, c); } });
    b.addEventListener("click", function (e) {
      if (wrap.__swiped) return;
      if (m.failed) { retrySend(m); return; }
      if (e.target.closest(".ch-vn,button")) return;
      if (!COARSE && !m.deleted && !m.pending) openMenu(m, wrap, c);
    });
  }

  function canEdit(m) { return mineMsg(m) && m.kind === "text" && !m.deleted && !m.pending && Date.now() - m.createdAt < EDIT_WINDOW_MS; }
  function canDeleteAll(m) { return mineMsg(m) && !m.deleted && !m.pending && Date.now() - m.createdAt < DELETE_WINDOW_MS && m.kind !== "system"; }

  function openMenu(m, wrap, c) {
    if (m.pending || m.kind === "system") return;
    closeMenu();
    var view = el.view, vr = view.getBoundingClientRect(), br = wrap.getBoundingClientRect();
    var mine = mineMsg(m);
    var ctx = h("div", { class: "ch-ctx", role: "dialog", "aria-label": "Message actions" });
    var clone = wrap.cloneNode(true);
    clone.classList.add("clone"); clone.querySelectorAll("[id]").forEach(function (n) { n.removeAttribute("id"); });
    var items = [];
    var reactable = !m.deleted && (m.kind === "text" || m.kind === "image" || m.kind === "audio") && c.canSend;
    if (!m.deleted && c.canSend && m.kind !== "call") items.push({ icon: ICON.reply, text: "Reply", run: function () { startReply(m, c); } });
    if (!m.deleted && (m.kind === "text" || (m.kind === "image" && m.text)) && !m.viewOnce) items.push({ icon: ICON.copy, text: "Copy", run: function () { copyText(m.text); } });
    if (!m.deleted && !m.viewOnce && (m.kind === "text" || m.kind === "image" || m.kind === "audio")) items.push({ icon: ICON.fwd, text: "Forward", run: function () { openForward(m, c); } });
    if (canEdit(m)) items.push({ icon: ICON.pencil, text: "Edit", run: function () { startEdit(m, c); } });
    items.push({ icon: ICON.trash, text: "Delete", danger: true, run: function () { openDelete(m, c); } });
    var menu = h("div", { class: "ch-menu" });
    items.forEach(function (it) { menu.appendChild(h("button", { class: "ch-mi" + (it.danger ? " danger" : ""), type: "button", onclick: function () { closeMenu(); it.run(); } }, [svg(it.icon, 18), it.text])); });
    var bar = null;
    if (reactable) {
      var cur = m.reactions && S.me && m.reactions[S.me.uid];
      bar = h("div", { class: "ch-rxbar" });
      REACTIONS.forEach(function (e) { bar.appendChild(h("button", { class: e === cur ? "cur" : "", type: "button", "aria-label": "React " + e, onclick: function () { closeMenu(); reactTo(m, e === cur ? null : e); } }, [e])); });
    }
    ctx.appendChild(clone); if (bar) ctx.appendChild(bar); ctx.appendChild(menu);
    view.appendChild(ctx);
    var rxH = bar ? 52 : 0, menuH = menu.offsetHeight || items.length * 46 + 10, vh = vr.height, bh = Math.min(br.height, vh - rxH - menuH - 40);
    var top = br.top - vr.top;
    if (top - rxH - 8 < 8) top = rxH + 16;
    if (top + bh + 8 + menuH > vh - 8) top = Math.max(rxH + 12, vh - 8 - menuH - 8 - bh);
    clone.style.top = top + "px"; clone.style.left = (br.left - vr.left) + "px"; clone.style.width = br.width + "px"; clone.style.maxHeight = bh + "px"; clone.style.overflow = "hidden";
    var side = function (node, w) { if (mine) node.style.right = Math.max(8, vr.right - br.right) + "px"; else node.style.left = Math.max(8, br.left - vr.left) + "px"; };
    if (bar) { bar.style.top = (top - rxH - 4) + "px"; side(bar); }
    menu.style.top = (top + bh + 8) + "px"; side(menu);
    requestAnimationFrame(function () { ctx.classList.add("in"); });
    var openedAt = Date.now();
    ctx.addEventListener("click", function (e) { if (e.target === ctx && Date.now() - openedAt > 450) closeMenu(); });
    el.ctx = ctx;
  }
  function closeMenu() { if (el.ctx) { var n = el.ctx; el.ctx = null; n.classList.remove("in"); setTimeout(function () { n.remove(); }, 180); } }

  function copyText(t) {
    var done = function () { showToast("Copied"); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, function () { showToast("Couldn't copy."); });
    else { var ta = h("textarea", { style: "position:fixed;opacity:0" }); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); done(); } catch (e) { showToast("Couldn't copy."); } ta.remove(); }
  }

  function openSheet(build) {
    closeSheet();
    var bk = h("div", { class: "ch-sheetbk" });
    var sheet = h("div", { class: "ch-sheet" });
    build(sheet, closeSheet);
    bk.appendChild(sheet); el.view.appendChild(bk);
    requestAnimationFrame(function () { bk.classList.add("in"); });
    var sAt = Date.now();
    bk.addEventListener("click", function (e) { if (e.target === bk && Date.now() - sAt > 450) closeSheet(); });
    el.sheet = bk;
  }
  function closeSheet() { if (el.sheet) { var n = el.sheet; el.sheet = null; n.classList.remove("in"); setTimeout(function () { n.remove(); }, 200); } }

  function openDelete(m, c) {
    openSheet(function (sheet, close) {
      sheet.appendChild(h("h4", { text: "Delete message?" }));
      sheet.appendChild(h("button", { class: "ch-opt", type: "button", onclick: function () { close(); deleteMsg(m, "me"); } }, ["Delete for me"]));
      if (canDeleteAll(m)) sheet.appendChild(h("button", { class: "ch-opt danger", type: "button", onclick: function () { close(); deleteMsg(m, "everyone"); } }, ["Delete for everyone"]));
      sheet.appendChild(h("button", { class: "ch-opt", type: "button", onclick: close }, ["Cancel"]));
    });
  }
  function deleteMsg(m, scope) {
    var c = S.chat; if (!c) return;
    api("/api/chats/" + encodeURIComponent(c.peer.uid) + "/messages/" + encodeURIComponent(m.id) + "/delete", { scope: scope }).then(function () {
      if (scope === "me") { c.messages = c.messages.filter(function (x) { return x.id !== m.id; }); }
      else { m.deleted = true; m.text = ""; m.hasImage = false; m.hasAudio = false; m.replyTo = null; m.reactions = {}; }
      renderMessages({ keepScroll: true });
    }).catch(function (e) { showToast(e.message); });
  }

  function reactTo(m, emoji) {
    var c = S.chat; if (!c || !S.me) return;
    var prev = Object.assign({}, m.reactions || {});
    m.reactions = Object.assign({}, prev); if (emoji === null) delete m.reactions[S.me.uid]; else m.reactions[S.me.uid] = emoji;
    renderMessages({ keepScroll: true });
    api("/api/chats/" + encodeURIComponent(c.peer.uid) + "/messages/" + encodeURIComponent(m.id) + "/react", { emoji: emoji }).catch(function (e) { m.reactions = prev; renderMessages({ keepScroll: true }); showToast(e.message); });
  }

  function openForward(m, c) {
    openSheet(function (sheet, close) {
      sheet.classList.add("tall");
      sheet.appendChild(h("h4", { text: "Forward to\u2026" }));
      var input = h("input", { type: "text", placeholder: "Search friends", "aria-label": "Search friends" });
      var list = h("div", { class: "list", style: "min-height:160px;max-height:340px" });
      sheet.appendChild(h("div", { class: "ch-sbox", style: "margin:0 4px 8px" }, [svg(ICON.search, 16), input]));
      sheet.appendChild(list);
      var seq = 0, tm = 0;
      function load(q) {
        var my = ++seq; list.textContent = ""; list.appendChild(h("div", { class: "fs-loading" }, [h("span", { class: "fs-loading-dots" }, [h("span"), h("span"), h("span")]), q ? "Searching" : "Loading"]));
        api("/api/chats/friends?limit=20" + (q ? "&q=" + encodeURIComponent(q) : "")).then(function (d) {
          if (my !== seq) return; list.textContent = "";
          if (!d.friends.length) list.appendChild(empty("No friends found", ""));
          d.friends.forEach(function (p) {
            list.appendChild(h("div", { class: "ch-row", role: "button", tabindex: "0", onclick: function () {
              close();
              api("/api/chats/" + encodeURIComponent(c.peer.uid) + "/messages/" + encodeURIComponent(m.id) + "/forward", { to: p.uid }).then(function () { showToast("Forwarded to " + firstName(p)); }).catch(function (e) { showToast(e.message); });
            } }, [avatar(p, false), h("div", { class: "ch-mid" }, [nameLine(p), h("div", { class: "ch-sub", text: "@" + p.username })])]));
          });
        }).catch(function () { if (my === seq) { list.textContent = ""; list.appendChild(empty("Couldn't load friends", "", function () { load(input.value.trim()); })); } });
      }
      input.addEventListener("input", function () { clearTimeout(tm); tm = setTimeout(function () { load(input.value.trim()); }, 260); });
      load("");
    });
  }

  /* ---------- reply + edit ---------- */
  function startReply(m, c) {
    c = c || S.chat; if (!c) return;
    c.editing = null;
    var label = m.kind === "audio" ? "Voice message" : m.viewOnce ? "Photo" : m.kind === "image" ? (m.text || "Photo") : m.text;
    c.reply = { id: m.id, from: m.from, text: label || "", kind: m.kind };
    paintBar(); if (el.input) { el.input.value = el.input.value; el.input.focus(); } syncSend();
  }
  function startEdit(m, c) {
    c.reply = null; c.image = null; c.editing = m;
    paintBar(); if (el.input) { el.input.value = m.text; grow(); el.input.focus(); } syncSend();
  }

  /* ---------- composer ---------- */
  function paintComposer() {
    var c = S.chat; if (!c || !el.compWrap) return;
    var keep = el.input ? el.input.value : "";
    el.compWrap.textContent = "";
    if (!c.canSend) { el.compWrap.appendChild(h("div", { class: "ch-lock", text: "You can only message friends. Follow each other to chat." })); return; }
    var cp = c.compose;
    if (cp && cp.allowed === false) {
      var nm = cp.name || c.peer.name || c.peer.username || "";
      if (cp.reason === "premium_only") {
        var who = h("a", { role: "link", tabindex: "0", text: nm, onclick: function () { window.location.href = "/u/" + encodeURIComponent(cp.username || c.peer.username); } });
        who.addEventListener("keydown", function (e) { if (e.key === "Enter") who.click(); });
        el.compWrap.appendChild(h("div", { class: "ch-only" }, ["Only ", who, " can send message"]));
      } else el.compWrap.appendChild(h("div", { class: "ch-only" }, [nm + " isn't accepting messages"]));
      el.input = null; el.sendBtn = null; el.mic = null; el.comp = null;
      return;
    }
    if (cp && cp.listed > 0) {
      var cn = cp.name || c.peer.name || c.peer.username || "";
      el.compWrap.appendChild(h("div", { class: "ch-note" + (cp.free ? " free" : "") }, [svg(ICON.coin, 15), h("span", {}, [cn + " charges ", h("b", { text: cp.listed + (cp.listed === 1 ? " coin" : " coins") }), " per message." + (cp.free ? " Free for you as a Premium member." : "")])]));
    }
    el.input = h("textarea", { class: "ch-in", rows: "1", placeholder: "Message", maxlength: "2000", "aria-label": "Message" });
    el.input.value = keep;
    el.file = h("input", { type: "file", accept: "image/*", style: "display:none" });
    el.sendBtn = h("button", { class: "ch-sendb", type: "button", "aria-label": "Send", onclick: sendNow }, [svg(ICON.send, 20, true)]);
    el.mic = h("button", { class: "ch-mic", type: "button", "aria-label": "Record a voice message", title: "Hold to record" }, [svg(ICON.mic, 21)]);
    el.attach = h("button", { class: "ch-ic", type: "button", "aria-label": "Send a photo", onclick: function () { el.file.click(); } }, [svg(ICON.image, 22)]);
    el.recStrip = h("div", { class: "ch-rec" });
    el.lockHint = h("div", { class: "ch-lockhint" }, [svg(ICON.lock, 16), svg(ICON.chevron, 14)]);
    el.comp = h("div", { class: "ch-comp" }, [el.attach, el.input, el.recStrip, el.file, el.sendBtn, el.mic, el.lockHint]);
    el.input.addEventListener("input", function () { grow(); syncSend(); sendTyping(); });
    el.input.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey && !COARSE) { e.preventDefault(); sendNow(); }
      if (e.key === "Escape" && c.editing) { c.editing = null; el.input.value = ""; paintBar(); grow(); syncSend(); e.stopPropagation(); }
    });
    el.input.addEventListener("focus", function () { setTimeout(function () { scrollBottom(false); }, 250); });
    el.file.addEventListener("change", function () { var f = el.file.files && el.file.files[0]; el.file.value = ""; if (f) pickImage(f); });
    wireMic();
    el.compWrap.appendChild(el.comp);
    paintBar(); syncSend(); grow();
  }
  function grow() { if (!el.input) return; el.input.style.height = "auto"; el.input.style.height = Math.min(120, el.input.scrollHeight) + "px"; }
  function syncSend() {
    var c = S.chat; if (!c || !el.sendBtn) return;
    var has = el.input.value.trim().length > 0 || !!c.image;
    el.sendBtn.style.display = has || c.editing ? "" : "none";
    el.mic.style.display = has || c.editing ? "none" : "";
    el.sendBtn.disabled = !has;
    el.sendBtn.replaceChildren(svg(c.editing ? ICON.check : ICON.send, 20, !c.editing));
  }
  function paintBar() {
    var c = S.chat; if (!c) return;
    el.bar.textContent = "";
    var kids = [];
    if (c.editing) kids.push(svg(ICON.pencil, 16), h("div", { class: "t" }, [h("b", { text: "Edit message" }), h("span", { text: c.editing.text })]));
    else if (c.reply) {
      var who = c.reply.from === (S.me && S.me.uid) ? "You" : firstName(c.peer);
      kids.push(svg(ICON.reply, 16), h("div", { class: "t" }, [h("b", { text: who }), h("span", { text: c.reply.text || "Photo" })]));
    }
    if (c.image) {
      kids.push(h("img", { src: c.image, alt: "Photo to send" }), h("div", { class: "t", style: "border:0" }, [h("span", { text: c.onceFlag ? "View once photo" : "Photo \u2014 add a caption below" })]));
      kids.push(h("button", { class: "ch-onceb" + (c.onceFlag ? " on" : ""), type: "button", "aria-pressed": c.onceFlag ? "true" : "false", "aria-label": "Send as view once photo", onclick: function () { c.onceFlag = !c.onceFlag; haptic(); paintBar(); } }, [svg(ICON.once, 16), "View once"]));
    }
    if (kids.length) {
      kids.forEach(function (k) { el.bar.appendChild(k); });
      el.bar.appendChild(h("button", { class: "ch-ic", type: "button", "aria-label": "Cancel", onclick: function () { if (c.editing) { el.input.value = ""; grow(); } c.reply = null; c.image = null; c.editing = null; c.onceFlag = false; paintBar(); syncSend(); } }, [svg(ICON.close, 18)]));
    }
    el.bar.classList.toggle("show", kids.length > 0);
  }

  function pickImage(file) {
    if (!/^image\//.test(file.type)) return showToast("Please choose an image.");
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      var max = 1280, r = Math.min(1, max / Math.max(img.width, img.height));
      var cv = document.createElement("canvas"); cv.width = Math.round(img.width * r); cv.height = Math.round(img.height * r);
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      var q = 0.78, data = cv.toDataURL("image/jpeg", q);
      while (data.length > 560 * 1024 && q > 0.35) { q -= 0.1; data = cv.toDataURL("image/jpeg", q); }
      URL.revokeObjectURL(url);
      if (data.length > 560 * 1024) return showToast("That photo is too large.");
      if (S.chat) { S.chat.image = data; S.chat.editing = null; paintBar(); syncSend(); el.input && el.input.focus(); }
    };
    img.onerror = function () { URL.revokeObjectURL(url); showToast("That image couldn't be read."); };
    img.src = url;
  }

  function sendTyping() {
    var c = S.chat; if (!c || !el.input.value.trim() || c.editing) return;
    if (Date.now() - S.typingSent < 3000) return;
    S.typingSent = Date.now();
    api("/api/chats/" + encodeURIComponent(c.peer.uid) + "/typing", {}).catch(function () {});
  }

  function sendNow() {
    var c = S.chat; if (!c || !c.canSend) return;
    var text = el.input.value.trim();
    if (c.editing) return submitEdit(c, text);
    if (!text && !c.image) return;
    var due = chargeDue(c);
    if (due && c.payOk !== due) {
      if (c.paying) return;
      c.paying = true;
      confirmPay(c, due).then(function (ok) { c.paying = false; if (ok && S.chat === c) { c.payOk = due; sendNow(); } });
      return;
    }
    c.payOk = 0;
    var m = { id: "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), from: S.me.uid, kind: c.image ? "image" : "text", text: c.onceFlag ? "" : text, createdAt: Date.now(), pending: true,
      cid: "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), replyTo: c.reply ? { id: c.reply.id, from: c.reply.from, text: c.reply.text } : null,
      localImage: c.image && !c.onceFlag ? c.image : null, hasImage: !!c.image, viewOnce: !!(c.image && c.onceFlag), _image: c.image || null, confirm: due };
    c.messages.push(m);
    el.input.value = ""; c.reply = null; c.image = null; c.onceFlag = false; paintBar(); grow(); syncSend();
    renderMessages({}); scrollBottom(true);
    transmit(c, m);
  }
  function transmit(c, m) {
    m.pending = true; m.failed = false;
    var body = { text: m.text, cid: m.cid, replyTo: m.replyTo ? { id: m.replyTo.id } : undefined };
    if (m.confirm) body.confirmCharge = m.confirm;
    if (m._audio) { body.attachment = { type: "audio", dataUrl: m._audio, duration: m._dur, wave: m._wave }; body.text = ""; }
    else if (m._image) { body.attachment = { type: "image", dataUrl: m._image }; body.viewOnce = !!m.viewOnce; }
    api("/api/chats/" + encodeURIComponent(c.peer.uid) + "/messages", body).then(function (d) {
      var real = d.message, i = c.messages.indexOf(m);
      var dupe = c.messages.findIndex(function (x) { return x.id === real.id; });
      if (dupe >= 0 && dupe !== i) c.messages.splice(i, 1); else if (i >= 0) c.messages[i] = real;
      if (S.chat === c) renderMessages({});
      bumpInbox(c.peer, real, true);
      scheduleExpiry();
      if (real.charged > 0) { try { window.dispatchEvent(new CustomEvent("es-coins-changed", { detail: { balance: real.balance } })); } catch (x) {} }
    }).catch(function (e) {
      if (e.code === "coins/insufficient" || e.code === "chat/payment_required" || e.code === "chat/no_one" || e.code === "chat/premium_only") return rejectedSend(c, m, e);
      m.pending = false; m.failed = true;
      if (e.status === 403 || e.status === 400) showToast(e.message);
      if (S.chat === c) renderMessages({});
    });
  }
  function chargeDue(c) { return c && c.compose && c.compose.charge > 0 ? c.compose.charge : 0; }
  function confirmPay(c, amount) {
    return new Promise(function (resolve) {
      var done = false;
      function finish(v) { if (done) return; done = true; closeSheet(); resolve(v); }
      openSheet(function (sheet) {
        var nm = (c.compose && c.compose.name) || c.peer.name || c.peer.username || "This person";
        sheet.appendChild(h("h4", { text: "Pay to send" }));
        sheet.appendChild(h("div", { class: "ch-paytxt" }, [nm + " charged you ", h("b", { text: amount + (amount === 1 ? " coin" : " coins") }), " per message."]));
        sheet.appendChild(h("button", { class: "ch-opt", type: "button", onclick: function () { finish(true); } }, ["Pay"]));
        sheet.appendChild(h("button", { class: "ch-opt", type: "button", onclick: function () { finish(false); } }, ["Cancel"]));
      });
      if (el.sheet) el.sheet.addEventListener("click", function (e) { if (e.target === el.sheet) finish(false); });
    });
  }
  function rejectedSend(c, m, e) {
    var i = c.messages.indexOf(m); if (i >= 0) c.messages.splice(i, 1);
    if (S.chat === c && el.input && !m._audio) {
      if (m._image) c.image = m._image;
      if (m.text && !el.input.value) el.input.value = m.text;
    }
    if (e.code === "chat/payment_required") { c.compose = Object.assign({}, c.compose || {}, { allowed: true, charge: e.amount || 0, listed: e.amount || 0 }); }
    else if (e.code === "chat/no_one" || e.code === "chat/premium_only") { c.compose = Object.assign({}, c.compose || {}, { allowed: false, reason: e.code.slice(5) }); }
    if (S.chat === c) { c.callsBlockedByMessagePrivacy = !!(c.compose && c.compose.reason === "no_one"); paintCallAvailability(); renderMessages({}); paintComposer(); }
    if (e.code === "coins/insufficient") {
      openSheet(function (sheet, close) {
        sheet.appendChild(h("h4", { text: "Not enough coins" }));
        sheet.appendChild(h("div", { class: "ch-paytxt", text: e.message }));
        sheet.appendChild(h("button", { class: "ch-opt", type: "button", onclick: close }, ["OK"]));
      });
    } else if (e.code === "chat/payment_required") showToast("The price changed to " + (e.amount || 0) + " coins. Tap send to confirm.");
    else showToast(e.message);
  }
  function retrySend(m) { var c = S.chat; if (!c) return; transmit(c, m); renderMessages({}); }

  function submitEdit(c, text) {
    var m = c.editing; if (!m) return;
    if (!text) return showToast("A message can't be empty.");
    if (text === m.text) { c.editing = null; el.input.value = ""; paintBar(); grow(); syncSend(); return; }
    el.sendBtn.disabled = true;
    api("/api/chats/" + encodeURIComponent(c.peer.uid) + "/messages/" + encodeURIComponent(m.id) + "/edit", { text: text }).then(function (d) {
      m.text = d.text; m.editedAt = d.editedAt; c.editing = null; el.input.value = ""; paintBar(); grow(); syncSend();
      renderMessages({ keepScroll: true });
    }).catch(function (e) { el.sendBtn.disabled = false; showToast(e.message); });
  }

  /* ---------- voice notes: hold to record, slide left to cancel, slide up to lock ---------- */
  function wireMic() {
    var R = null, state = "idle", startX = 0, startY = 0, downAt = 0, lockOnStart = false, levels = [], strip = el.recStrip, comp = el.comp;
    function reset() { state = "idle"; R = null; lockOnStart = false; levels = []; comp.classList.remove("rec", "hold"); el.mic.classList.remove("rec"); strip.textContent = ""; }
    function stripHold() {
      strip.textContent = "";
      var t = h("span", { class: "ch-rect", text: "0:00" }), wave = h("div", { class: "ch-recwave" });
      strip.appendChild(h("span", { class: "ch-recdot" })); strip.appendChild(t); strip.appendChild(wave);
      strip.appendChild(h("span", { class: "ch-rechint", text: "\u2039 Slide to cancel" }));
      strip._t = t; strip._w = wave;
    }
    function stripLocked() {
      strip.textContent = "";
      var t = h("span", { class: "ch-rect", text: fmtDur(R ? R.elapsed() : 0) }), wave = h("div", { class: "ch-recwave" });
      strip.appendChild(h("button", { class: "ch-ic", type: "button", "aria-label": "Discard recording", onclick: function () { cancelRec(); } }, [svg(ICON.trash, 20)]));
      strip.appendChild(h("span", { class: "ch-recdot" })); strip.appendChild(t); strip.appendChild(wave);
      strip.appendChild(h("button", { class: "ch-ic", type: "button", "aria-label": "Stop and preview", onclick: function () { toPreview(); } }, [svg(ICON.stop, 20, true)]));
      strip.appendChild(h("button", { class: "ch-sendb", type: "button", "aria-label": "Send voice message", onclick: function () { finish(true); } }, [svg(ICON.send, 20, true)]));
      strip._t = t; strip._w = wave;
    }
    function onTick(sec, level, limit) {
      if (!strip._t) return;
      strip._t.textContent = fmtDur(sec);
      levels.push(level); if (levels.length > 36) levels.shift();
      strip._w.textContent = "";
      levels.forEach(function (v) { var s = h("span"); s.style.height = Math.max(4, Math.round(v * 28)) + "px"; strip._w.appendChild(s); });
      if (limit && state !== "preview") toPreview();
    }
    function cancelRec(hint) {
      if (R) R.cancel();
      reset(); syncSend();
      if (hint) showToast(hint);
    }
    function toPreview() {
      if (!R) return;
      var rec = R; state = "preview";
      rec.stop().then(function (r) {
        if (r.duration < 1) { reset(); syncSend(); return showToast("Hold to record, release to send"); }
        strip.textContent = "";
        var url = URL.createObjectURL(r.blob);
        var p = window.EsVoice.player({ key: "preview" + Date.now(), src: url, duration: r.duration, wave: r.wave, mine: true, onError: showToast });
        strip.appendChild(h("button", { class: "ch-ic", type: "button", "aria-label": "Discard recording", onclick: function () { p.stop(); URL.revokeObjectURL(url); reset(); syncSend(); } }, [svg(ICON.trash, 20)]));
        strip.appendChild(h("div", { style: "flex:1;min-width:0;padding:4px 10px;border-radius:16px;background:linear-gradient(135deg,var(--accent,#00E0FF),var(--accent2,#7c5cff));color:#04141a" }, [p.root]));
        strip.appendChild(h("button", { class: "ch-sendb", type: "button", "aria-label": "Send voice message", onclick: function () { p.stop(); sendVoice(r); URL.revokeObjectURL(url); reset(); syncSend(); } }, [svg(ICON.send, 20, true)]));
        comp.classList.remove("hold");
      }).catch(function () { reset(); syncSend(); });
    }
    function finish(send) {
      if (!R) return;
      var rec = R;
      if (rec.elapsed() < 1) return cancelRec("Hold to record, release to send");
      rec.stop().then(function (r) { reset(); syncSend(); if (send) sendVoice(r); }).catch(function () { reset(); syncSend(); });
    }
    function begin(locked) {
      loadVoice().then(function (V) {
        if (!V.supported()) { reset(); return showToast("Voice messages aren't supported in this browser."); }
        R = new V.Recorder(onTick); state = "starting";
        R.start().then(function () {
          if (state !== "starting") { R.cancel(); return; }
          state = lockOnStart ? "locked" : "recording";
          comp.classList.add("rec"); el.mic.classList.add("rec");
          if (lockOnStart) { comp.classList.remove("hold"); el.mic.style.display = "none"; stripLocked(); } else { comp.classList.add("hold"); stripHold(); }
          haptic();
        }).catch(function (e) {
          reset(); syncSend();
          showToast(e && /denied|NotAllowed|Permission/i.test(String(e.name || e.message)) ? "Microphone access is blocked. Allow it in your browser settings to send voice messages." : "No microphone was found.");
        });
      });
    }
    el.mic.addEventListener("pointerdown", function (e) {
      if (e.button && e.button !== 0) return;
      if (state !== "idle") return;
      e.preventDefault();
      try { el.mic.setPointerCapture(e.pointerId); } catch (err) {}
      startX = e.clientX; startY = e.clientY; downAt = Date.now(); lockOnStart = false; state = "starting"; comp.classList.add("rec");
      begin();
    });
    el.mic.addEventListener("pointermove", function (e) {
      if (state !== "recording") return;
      var dx = startX - e.clientX, dy = startY - e.clientY;
      if (dx > 90) { cancelRec(); return; }
      if (dy > 70) { state = "locked"; comp.classList.remove("hold"); el.mic.style.display = "none"; stripLocked(); haptic(); }
    });
    function up() {
      if (state === "starting") {
        if (Date.now() - downAt < 350) { lockOnStart = true; return; } // a quick tap = hands-free recording
        state = "idle"; if (R) R.cancelled = true; reset(); syncSend(); showToast("Hold to record, release to send"); return;
      }
      if (state === "recording") {
        if (Date.now() - downAt < 350) { state = "locked"; comp.classList.remove("hold"); el.mic.style.display = "none"; stripLocked(); return; }
        finish(true);
      }
    }
    el.mic.addEventListener("pointerup", up);
    el.mic.addEventListener("pointercancel", function () { if (state === "recording") finish(true); });
    el.mic.addEventListener("keydown", function (e) { if ((e.key === "Enter" || e.key === " ") && state === "idle") { e.preventDefault(); lockOnStart = true; state = "starting"; comp.classList.add("rec"); begin(); } });
    el.micCancel = function () { if (R) cancelRec(); };
  }

  function sendVoice(r) {
    var c = S.chat; if (!c) return;
    window.EsVoice.toDataUrl(r.blob).then(function (url) {
      if (url.length > 780 * 1024) return showToast("That voice message is too long.");
      var dur = Math.max(1, Math.round(r.duration));
      var due = chargeDue(c);
      var go = function () {
      var m = { id: "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), from: S.me.uid, kind: "audio", text: "", createdAt: Date.now(), pending: true, hasAudio: true,
        cid: "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), replyTo: c.reply ? { id: c.reply.id, from: c.reply.from, text: c.reply.text } : null, _audio: url, _dur: dur, _wave: r.wave, confirm: due };
      c.messages.push(m); c.reply = null; paintBar(); renderMessages({}); scrollBottom(true);
      transmit(c, m);
      };
      if (!due) return go();
      return confirmPay(c, due).then(function (ok) { if (ok) go(); else showToast("Voice message not sent."); });
    }).catch(function () { showToast("That recording couldn't be sent."); });
  }

  /* ---------- calls ---------- */
  function loadCalls() { return import("/chat-calls.js?v=6").then(function () { return window.EsCalls; }); }
  function callBlocked(c) { return !!(c && (c.callsBlockedByMessagePrivacy || (c.compose && c.compose.reason === "no_one"))); }
  function callUnavailableMessage(kind, peer) {
    var name = peer && (peer.name || (peer.username ? "@" + peer.username : "")) || "This person";
    return name + " isn't accepting " + (kind === "video" ? "video" : "voice") + " calls.";
  }
  function paintCallAvailability() {
    var c = S.chat, blocked = callBlocked(c);
    [[el.callV, "voice"], [el.callX, "video"], [el.infoCallV, "voice"], [el.infoCallX, "video"]].forEach(function (pair) {
      var button = pair[0]; if (!button) return;
      button.classList.toggle("call-blocked", blocked);
      button.setAttribute("aria-disabled", blocked ? "true" : "false");
      if (blocked) button.setAttribute("title", callUnavailableMessage(pair[1], c && c.peer));
      else button.removeAttribute("title");
    });
  }
  function callPeer(kind) {
    var c = S.chat; if (!c) return;
    if (callBlocked(c)) return showToast(callUnavailableMessage(kind, c.peer));
    var me = S.me || {};
    if (!(me.verified || me.isAdmin)) return premiumRedirect();
    loadCalls().then(function (calls) { calls.start(c.peer, kind); }).catch(function () { showToast("Calling isn't available right now."); });
  }
  function showCallPage(peer, node) {
    if (!peer || !peer.uid || !node) return Promise.reject(new Error("Invalid call page."));
    var needsOpen = !S.open || !S.chat || S.chat.peer.uid !== peer.uid;
    var ready = needsOpen ? open({ uid: peer.uid, username: peer.username || "", name: peer.name || "", photo: peer.photo || null }) : Promise.resolve();
    return Promise.resolve(ready).then(function () {
      if (!S.open || !el.card) return false;
      if (el.info) closeInfo();
      closeMenu(); closeSheet();
      if (el.callPage && el.callPage !== node) clearCallPage(el.callPage);
      node.classList.add("in-chat");
      node.setAttribute("role", "region"); node.removeAttribute("aria-modal");
      node.setAttribute("aria-label", "Call with " + (peer.name || peer.username || "contact"));
      el.card.appendChild(node); el.callPage = node;
      return true;
    });
  }
  function clearCallPage(node) {
    if (el.callPage === node) el.callPage = null;
    if (node && node.parentNode) node.remove();
  }
  function premiumRedirect() {
    showToast("Calling is a Premium feature", { ms: 1600 });
    setTimeout(function () { window.location.href = "/account?premium=1"; }, 900);
  }

  /* ---------- contact info overlay (its own layer; the chat underneath is untouched) ---------- */
  function openInfo(peer) {
    if (el.info) return;
    var c = S.chat;
    var card = h("div", { class: "ch-ic-card", role: "dialog", "aria-modal": "true", "aria-label": "Contact info" });
    var ov = h("div", { class: "ch-info" }, [card]);
    var statusEl = h("div", { class: "ch-istat" });
    var body = h("div");
    function paintStatus2() {
      statusEl.className = "ch-istat" + (isOnline(peer) ? " live" : "");
      statusEl.textContent = isOnline(peer) ? "online" : peer.lastActiveAt ? "last seen " + ago(peer.lastActiveAt) : "";
    }
    var bigav = avatar(peer, true); bigav.className = "ch-avw ch-bigav";
    var nameRow = h("div", { class: "ch-iname" }, [h("span", { text: peer.name || "@" + peer.username })]);
    var b = badgeEl(peer); if (b) nameRow.appendChild(b);
    card.appendChild(h("div", { style: "display:flex;justify-content:flex-end" }, [h("button", { class: "ch-x", type: "button", "aria-label": "Close contact info", onclick: closeInfo }, [svg(ICON.close, 16)])]));
    card.appendChild(bigav); card.appendChild(nameRow);
    card.appendChild(h("div", { class: "ch-iuser", text: "@" + peer.username })); card.appendChild(statusEl); card.appendChild(body);
    paintStatus2();
    el.infoCallV = h("button", { class: "ch-iact", type: "button", "aria-label": "Voice call", onclick: function () { closeInfo(); callPeer("voice"); } }, [svg(ICON.phone, 22), "Voice"]);
    el.infoCallX = h("button", { class: "ch-iact", type: "button", "aria-label": "Video call", onclick: function () { closeInfo(); callPeer("video"); } }, [svg(ICON.video, 22), "Video"]);
    var acts = h("div", { class: "ch-iacts" }, [
      el.infoCallV,
      el.infoCallX,
      h("button", { class: "ch-iact", type: "button", onclick: function () { window.location.href = "/u/" + encodeURIComponent(peer.username); } }, [svg(ICON.user, 22), "Profile"]),
    ]);
    body.appendChild(acts);
    var detail = h("div"); body.appendChild(detail);
    var list = h("div", { class: "ch-ilist" });
    var ttlRow = h("button", { class: "ch-irow", type: "button", onclick: function () { openTtlPicker(); } }, [svg(ICON.timer, 20), "Disappearing messages", h("span", { class: "v", text: ttlLabel(c ? c.ttl : 0) }), svg(ICON.chevron, 16)]);
    list.appendChild(ttlRow);
    var archRow = h("button", { class: "ch-irow", type: "button", onclick: function () { toggleArchive(); } }, [svg(c && c.archived ? ICON.unarchive : ICON.archive, 20), c && c.archived ? "Unarchive chat" : "Archive chat"]);
    list.appendChild(archRow);
    body.appendChild(list);
    document.body.appendChild(ov);
    requestAnimationFrame(function () { ov.classList.add("in"); });
    ov.addEventListener("click", function (e) { if (e.target === ov) closeInfo(); });
    el.info = ov; el.infoPaint = paintStatus2; el.infoTtl = ttlRow; paintCallAvailability();
    document.documentElement.style.overflow = "hidden";

    // Public profile details come from the existing public profile endpoint (one request, nothing new on the server).
    fetch("/api/users/" + encodeURIComponent(peer.username) + "/public", { credentials: "same-origin" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (u) {
      if (!u || !el.info) return;
      var data = u.user || u;
      if (data.bio) detail.appendChild(h("div", { class: "ch-ibio", text: data.bio }));
      var stats = h("div", { class: "ch-istats" });
      [["followersCount", "Followers"], ["followingCount", "Following"], ["postsCount", "Posts"]].forEach(function (p) {
        var v = data[p[0]] != null ? data[p[0]] : (data.stats && data.stats[p[0]]);
        if (typeof v === "number") stats.appendChild(h("div", null, [h("b", { text: String(v) }), p[1]]));
      });
      if (stats.firstChild) detail.appendChild(stats);
    }).catch(function () {});

    function toggleArchive() {
      var on = !(c && c.archived);
      api("/api/chats/" + encodeURIComponent(peer.uid) + "/archive", { on: on }).then(function () {
        c.archived = on; closeInfo(); closeChat(); S.inboxDirty = true;
        showToast(on ? "Chat archived" : "Chat unarchived", { undo: function () { api("/api/chats/" + encodeURIComponent(peer.uid) + "/archive", { on: !on }).then(function () { loadInbox(true); }); }, seconds: 5 });
        setTimeout(function () { loadInbox(true); }, 150);
      }).catch(function (e) { showToast(e.message); });
    }
  }
  function closeInfo() {
    if (!el.info) return;
    var n = el.info; el.info = null; el.infoPaint = null; el.infoTtl = null; el.infoCallV = null; el.infoCallX = null;
    n.classList.remove("in"); setTimeout(function () { n.remove(); }, 260);
    document.documentElement.style.overflow = S.open ? "hidden" : "";
  }
  function openTtlPicker() {
    var c = S.chat; if (!c) return;
    var bk = h("div", { class: "ch-sheetbk", style: "position:fixed;z-index:9460" });
    var sheet = h("div", { class: "ch-sheet" });
    sheet.appendChild(h("h4", { text: "Disappearing messages" }));
    sheet.appendChild(h("p", { text: "New messages in this chat will disappear for both of you after the time you choose. Messages you already sent or received aren't affected." }));
    function close() { bk.classList.remove("in"); setTimeout(function () { bk.remove(); }, 200); }
    TTL_CHOICES.forEach(function (ch) {
      sheet.appendChild(h("button", { class: "ch-opt" + (c.ttl === ch[0] ? " sel" : ""), type: "button", onclick: function () {
        close();
        if (c.ttl === ch[0]) return;
        api("/api/chats/" + encodeURIComponent(c.peer.uid) + "/disappearing", { seconds: ch[0] }).then(function (d) {
          c.ttl = d.ttl; if (el.infoTtl) el.infoTtl.querySelector(".v").textContent = ttlLabel(d.ttl); paintStatus();
        }).catch(function (e) { showToast(e.message); });
      } }, [ch[1], h("span", { class: "rd" })]));
    });
    bk.appendChild(sheet); document.body.appendChild(bk);
    requestAnimationFrame(function () { bk.classList.add("in"); });
    bk.addEventListener("click", function (e) { if (e.target === bk) close(); });
  }

  /* ---------- reads + leaving a chat ---------- */
  function markReadSoon() {
    var c = S.chat; if (!c || document.visibilityState !== "visible") return;
    clearTimeout(S.readTimer);
    S.readTimer = setTimeout(function () {
      if (S.chat !== c) return;
      api("/api/chats/" + encodeURIComponent(c.peer.uid) + "/read", {}).catch(function () {});
      var t = Array.isArray(S.inbox) && S.inbox.find(function (x) { return x.peer.uid === c.peer.uid; });
      if (t && t.unread) { t.unread = 0; renderInbox(); updateTabBadge(); }
    }, 350);
  }
  function closeChat() {
    if (el.callPage) return;
    closeMenu(); closeSheet(); closeInfo(); if (el.micCancel) el.micCancel();
    if (el.view) el.view.classList.remove("on");
    el.card.classList.remove("chatting");
    var v = el.view; S.chat = null; window.__esChatViewing = null; clearTimeout(S.readTimer); clearTimeout(S.expiryTimer);
    setTimeout(function () { if (v && !S.chat && el.view === v) { v.remove(); el.view = null; } }, 520);
    if (S.inboxDirty) loadInbox(true); else renderInbox();
  }

  /* ---------- realtime ---------- */
  function bumpInbox(peer, message, mine) {
    if (!Array.isArray(S.inbox)) { S.inboxDirty = true; return; }
    var t = S.inbox.find(function (x) { return x.peer.uid === peer.uid; });
    if (!t) { S.inboxDirty = true; if (S.open) loadInbox(true); return; }
    t.last = { text: message.text || "", type: message.kind === "audio" ? "audio" : message.viewOnce ? "viewonce" : message.hasImage ? "image" : "", dur: message.audioDur, at: message.createdAt, mine: mine, expiresAt: message.expiresAt };
    if (mine) t.unread = 0;
    S.inbox.sort(function (a, b) { return ((b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)) || ((b.unread > 0) - (a.unread > 0)) || b.last.at - a.last.at; });
    renderInbox();
  }
  function findRow(uid) { return Array.isArray(S.inbox) ? S.inbox.find(function (x) { return x.peer.uid === uid; }) : null; }

  function onEvent(ev) {
    var d = ev.detail; if (!d || !S.open) return;
    var c = S.chat, viewing = c && c.peer.uid === d.peer;
    switch (d.t) {
      case "presence":
        S.online[d.uid] = !!d.online; paintDots();
        if (c && c.peer.uid === d.uid) paintStatus();
        if (el.infoPaint && c && c.peer.uid === d.uid) { c.peer.online = !!d.online; el.infoPaint(); }
        return;
      case "policy":
        if (viewing && d.compose) { c.compose = d.compose; c.callsBlockedByMessagePrivacy = d.compose.reason === "no_one"; paintCallAvailability(); paintComposer(); }
        return;
      case "typing":
        if (viewing) { c.typingUntil = Date.now() + TYPING_SHOW_MS; paintStatus(); clearTimeout(c.typingTimer); c.typingTimer = setTimeout(paintStatus, TYPING_SHOW_MS + 100); }
        return;
      case "delivered": case "read": {
        // One rule for both places: advance the same two watermarks, then repaint Inbox and chat.
        var at = d.at || 0, t0 = findRow(d.peer);
        if (viewing) { c.peerDeliveredAt = Math.max(c.peerDeliveredAt, at); if (d.t === "read") c.peerReadAt = Math.max(c.peerReadAt, at); renderMessages({ keepScroll: true }); }
        if (t0) { t0.peerDeliveredAt = Math.max(t0.peerDeliveredAt || 0, at); if (d.t === "read") t0.peerReadAt = Math.max(t0.peerReadAt || 0, at); renderInbox(); }
        return;
      }
      case "del": {
        if (viewing) { var dm = c.messages.find(function (x) { return x.id === d.id; }); if (dm) { dm.deleted = true; dm.text = ""; dm.hasImage = false; dm.hasAudio = false; dm.replyTo = null; dm.reactions = {}; renderMessages({ keepScroll: true }); } }
        var t1 = findRow(d.peer); if (t1 && d.last) { t1.last.type = d.last.type; t1.last.text = d.last.text; renderInbox(); }
        return;
      }
      case "hide":
        if (viewing) { c.messages = c.messages.filter(function (x) { return x.id !== d.id; }); renderMessages({ keepScroll: true }); }
        return;
      case "edit": {
        if (viewing) { var em = c.messages.find(function (x) { return x.id === d.id; }); if (em) { em.text = d.text; em.editedAt = d.editedAt; renderMessages({ keepScroll: true }); } }
        var t2 = findRow(d.peer); if (t2 && d.last) { t2.last.text = d.last.text; renderInbox(); }
        return;
      }
      case "react": {
        if (viewing) { var rm = c.messages.find(function (x) { return x.id === d.id; }); if (rm) { rm.reactions = d.reactions || {}; renderMessages({ keepScroll: true }); } }
        return;
      }
      case "viewed": {
        if (viewing) { var vm = c.messages.find(function (x) { return x.id === d.id; }); if (vm) { vm.viewedAt = d.at; vm.hasImage = false; renderMessages({ keepScroll: true }); } }
        return;
      }
      case "ttl":
        if (viewing) { c.ttl = d.seconds; if (!c.messages.some(function (x) { return x.id === d.message.id; })) { var stick = nearBottom(); c.messages.push(d.message); renderMessages({}); if (stick) scrollBottom(true); } paintStatus(); if (el.infoTtl) el.infoTtl.querySelector(".v").textContent = ttlLabel(d.seconds); }
        var t3 = findRow(d.peer); if (t3) { t3.ttl = d.seconds; renderInbox(); }
        return;
      case "archive": case "chatdeleted": case "chatrestored": case "pin":
        S.inboxDirty = true; loadInbox(true); return;
      case "msg": {
        if (viewing) {
          if (!c.messages.some(function (x) { return x.id === d.message.id || (d.message.cid && x.cid === d.message.cid); })) {
            var stick2 = nearBottom();
            c.messages.push(d.message); c.typingUntil = 0; renderMessages({});
            if (stick2 || d.mine) scrollBottom(true); else { c.newCount++; paintJump(); }
          }
          if (!d.mine) markReadSoon();
        }
        var row = findRow(d.peer);
        if (row) {
          row.last = { text: d.last ? d.last.text : d.message.text, type: d.last ? d.last.type : "", dur: d.last && d.last.dur, call: d.last && d.last.call, at: d.message.createdAt, mine: !!d.mine, expiresAt: d.message.expiresAt };
          if (!d.mine && !(viewing && document.visibilityState === "visible")) row.unread += 1;
          S.inbox.sort(function (a, b) { return ((b.unread > 0) - (a.unread > 0)) || b.last.at - a.last.at; });
          renderInbox(); updateTabBadge();
        } else { S.inboxDirty = true; loadInbox(true); }
        return;
      }
      default:
    }
  }

  /* ---------- shell ---------- */
  function build() {
    try { import("/profile-badge-ring.js?v=9").catch(function () {}); } catch (e) {}
    injectCss();
    el.inboxTab = h("button", { class: "ch-tab on", type: "button", onclick: function () { setTab("inbox"); } }, ["Inbox"]);
    el.friendsTab = h("button", { class: "ch-tab", type: "button", onclick: function () { setTab("friends"); } }, ["Friends"]);
    el.tabs = h("div", { class: "ch-tabs" }, [h("span", { class: "ch-ind" }), el.inboxTab, el.friendsTab]);
    el.inboxPane = h("div", { class: "ch-pane" });
    el.friendInput = h("input", { type: "search", placeholder: "Search friends", "aria-label": "Search friends", autocomplete: "off" });
    el.friendClear = h("button", { class: "ch-search-clear", type: "button", "aria-label": "Clear search", style: "display:none", onclick: function () { el.friendInput.value = ""; onFriendSearch(); el.friendInput.focus(); } }, ["×"]);
    el.friendInput.addEventListener("input", onFriendSearch);
    el.friendCount = h("span", { class: "ch-fcount", "aria-label": "Total friends" });
    el.friendsList = h("div");
    el.friendsPane = h("div", { class: "ch-pane" }, [h("div", { class: "ch-search" }, [h("div", { class: "ch-sbox" }, [svg(ICON.search, 16), el.friendInput, el.friendCount, el.friendClear])]), el.friendsList]);
    el.friendsPane.addEventListener("scroll", function () {
      var p = el.friendsPane;
      if (p.scrollHeight - p.scrollTop - p.clientHeight < 240) loadFriends(false);
    }, { passive: true });
    el.panes = h("div", { class: "ch-panes" }, [h("div", { class: "ch-track" }, [el.inboxPane, el.friendsPane])]);
    el.card = h("div", { class: "ch-card", role: "dialog", "aria-modal": "true", "aria-label": "Chats" }, [
      h("div", { class: "ch-head" }, [h("div", { class: "ch-title", text: "Chats" }), h("button", { class: "ch-x", type: "button", "aria-label": "Close chats", onclick: close }, [svg(ICON.close, 16)])]),
      el.tabs, el.panes,
    ]);
    el.ov = h("div", { class: "ch-ov" }, [el.card]);
    el.ov.addEventListener("click", function (e) { if (e.target === el.ov) close(); });
    document.body.appendChild(el.ov);
  }

  function fitViewport() {
    var vv = window.visualViewport; if (!vv || !el.ov) return;
    document.documentElement.style.setProperty("--ch-vh", vv.height + "px");
    el.ov.style.top = vv.offsetTop + "px"; el.ov.style.height = vv.height + "px"; el.ov.style.bottom = "auto";
    if (S.chat && nearBottom()) scrollBottom(false);
  }

  function open(arg) {
    var cached = null;
    try { cached = JSON.parse(sessionStorage.getItem("es_me") || "null"); } catch (e) {}
    if (cached && cached.uid) S.me = cached;
    return (S.me ? Promise.resolve() : api("/api/profile").catch(function () { return null; }).then(function (me) { S.me = me && me.uid ? me : null; })).then(function () {
      if (!S.me || !S.me.uid) { window.location.href = "/login"; return; }
      if (!el.ov) build();
      if (!S.open) {
        S.open = true;
        el.ov.classList.add("show"); void el.ov.offsetWidth; el.ov.classList.add("in");
        document.documentElement.style.overflow = "hidden";
        window.addEventListener("es-chat", onEvent);
        document.addEventListener("keydown", onKey);
        if (window.visualViewport) { window.visualViewport.addEventListener("resize", fitViewport); window.visualViewport.addEventListener("scroll", fitViewport); fitViewport(); }
        S.view = "main";
        if (S.inboxDirty || !Array.isArray(S.inbox)) loadInbox(); else { renderInbox(); loadInbox(true); }
      }
      if (arg && arg.tab) setTab(arg.tab);
      if (arg && arg.uid) { if (S.chat) closeChat(); openChat({ uid: arg.uid, username: "", name: "", photo: null }); }
    });
  }

  function onKey(e) {
    if (e.key !== "Escape") return;
    if (el.info) return closeInfo();
    if (el.ctx) return closeMenu();
    if (el.sheet) return closeSheet();
    if (el.callPage) return;
    if (S.chat) closeChat(); else close();
  }

  function close() {
    if (!S.open) return;
    if (el.callPage) return showToast("End the call before closing chats.");
    S.open = false; S.chat = null; window.__esChatViewing = null; clearTimeout(S.readTimer); clearTimeout(S.expiryTimer); clearTimeout(S.inboxTimer);
    if (S.toast) S.toast.close();
    closeInfo();
    el.card.classList.remove("chatting");
    el.ov.classList.remove("in");
    window.removeEventListener("es-chat", onEvent);
    document.removeEventListener("keydown", onKey);
    if (window.visualViewport) { window.visualViewport.removeEventListener("resize", fitViewport); window.visualViewport.removeEventListener("scroll", fitViewport); }
    document.documentElement.style.overflow = "";
    S.inboxDirty = true; // anything could have changed while closed; the server answers from memory
    setTimeout(function () {
      if (S.open) return;
      el.ov.classList.remove("show");
      if (el.view) { el.view.remove(); el.view = null; }
    }, 320);
  }

  document.addEventListener("visibilitychange", function () { if (S.open && S.chat && document.visibilityState === "visible") markReadSoon(); });

  window.EsChats = { open: open, close: close, showCallPage: showCallPage, clearCallPage: clearCallPage, __ready: true };
})();
