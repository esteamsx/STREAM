/* ES TEAMS Chats: Inbox + Friends overlay and the one-to-one chat view.
 *
 * Loaded on demand by site-ui.js (tap on the Chats tab, or EsChats.open({ uid }) from a profile).
 * Live updates arrive through the single "es-chat" stream site-ui already keeps open, so this file
 * adds no listeners of its own while the overlay is closed, and no polling at any time.
 */
(function () {
  "use strict";
  if (window.EsChats && window.EsChats.__ready) return;

  var ROW_H = 64;
  var DELETE_WINDOW_MS = 24 * 60 * 60 * 1000;
  var SWIPE_REPLY_PX = 56;
  var TYPING_SHOW_MS = 4000;
  var COARSE = window.matchMedia && window.matchMedia("(pointer:coarse)").matches;

  var S = {
    open: false, tab: "inbox", me: null,
    inbox: null, inboxDirty: true, friends: [], friendsNext: 0, friendsLoading: false, friendsLoaded: false,
    online: {}, chat: null, readTimer: 0, typingSent: 0,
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
      else if (k.slice(0, 2) === "on") n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? "" : v);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return n;
  }
  function svg(inner, size) {
    var s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor");
    s.setAttribute("stroke-width", "1.9"); s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round");
    s.setAttribute("width", size || 20); s.setAttribute("height", size || 20); s.innerHTML = inner; return s;
  }
  var ICON = {
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    send: '<path d="M4 12l16-8-6 16-3-7z" fill="currentColor" stroke="none"/>',
    image: '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-5 4 4 3-3 4 4"/>',
    reply: '<path d="M9 7L4 12l5 5"/><path d="M4 12h9a7 7 0 017 7"/>',
    trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>',
    chat: '<path d="M21 12a8 8 0 01-11.6 7.1L4 20.5l1.4-4.7A8 8 0 1121 12z"/>',
    down: '<path d="M6 10l6 6 6-6"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  };
  function api(path, body) {
    var opts = { credentials: "same-origin", headers: { Accept: "application/json" } };
    if (body !== undefined) { opts.method = "POST"; opts.headers["Content-Type"] = "application/json"; opts.body = JSON.stringify(body || {}); }
    return fetch(path, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) { var e = new Error(d.error || "Something went wrong."); e.status = r.status; throw e; }
        return d;
      });
    });
  }
  function toast(msg) { try { if (window.EsUI && window.EsUI.toast) return window.EsUI.toast(msg); } catch (e) {} }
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
  function previewText(l) {
    if (!l) return "";
    if (l.type === "image") return "Photo";
    if (l.type === "deleted") return "This message was deleted";
    return l.text || "";
  }

  /* ---------- styles (existing glass tokens + spring easing) ---------- */
  function injectCss() {
    if (document.getElementById("chStyle")) return;
    var css = [
      "@keyframes chSk{0%{background-position:100% 0}100%{background-position:0 0}}",
      ".ch-ov{position:fixed;inset:0;z-index:9400;display:none;align-items:flex-end;justify-content:center;background:rgba(10,10,15,.6);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);opacity:0;transition:opacity .28s ease}",
      ".ch-ov.show{display:flex}.ch-ov.in{opacity:1}",
      ".ch-card{position:relative;width:100%;max-width:440px;height:min(86dvh,640px);height:min(calc(var(--ch-vh,100dvh) - 24px),640px);display:flex;flex-direction:column;overflow:hidden;isolation:isolate;color:var(--text,#F3F3FA);font-family:var(--font-body,'Inter',-apple-system,sans-serif);border-radius:24px 24px 0 0;",
      "background:linear-gradient(155deg,rgba(255,255,255,.14),rgba(255,255,255,.03) 40%,rgba(255,255,255,.05) 100%),rgba(255,255,255,.06);-webkit-backdrop-filter:blur(28px) saturate(170%);backdrop-filter:blur(28px) saturate(170%);",
      "border:1px solid rgba(255,255,255,.22);border-bottom:0;box-shadow:0 -16px 50px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.3);padding-bottom:env(safe-area-inset-bottom,0px);",
      "transform:translateY(60px) scale(.97);opacity:0;transition:transform .5s cubic-bezier(.34,1.3,.64,1),opacity .25s ease}",
      ".ch-ov.in .ch-card{transform:none;opacity:1}",
      "@media(min-width:720px){.ch-ov{align-items:center;padding:20px}.ch-card{border-radius:24px;border-bottom:1px solid rgba(255,255,255,.22)}}",
      ".ch-card *{box-sizing:border-box}",
      ".ch-head{display:flex;align-items:center;justify-content:space-between;padding:16px 18px 6px}",
      ".ch-title{font-family:var(--font-head,inherit);font-size:1.25rem;font-weight:800;letter-spacing:-.01em}",
      ".ch-x{width:32px;height:32px;border-radius:50%;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.07);color:inherit;display:flex;align-items:center;justify-content:center;cursor:pointer}",
      ".ch-x:active,.ch-ic:active{transform:scale(.9)}",
      ".ch-tabs{position:relative;display:flex;margin:6px 18px 8px;padding:3px;border-radius:14px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12)}",
      ".ch-tab{position:relative;z-index:1;flex:1;padding:9px 0;border:0;background:none;color:var(--muted,#9aa0b4);font-weight:700;font-size:.86rem;cursor:pointer;transition:color .25s}",
      ".ch-tab.on{color:var(--text,#F3F3FA)}",
      ".ch-tab .ch-badge{display:inline-block;min-width:18px;margin-left:6px;padding:1px 6px;border-radius:9px;background:var(--red,#FF3B5C);color:#fff;font-size:.68rem;line-height:1.4}",
      ".ch-ind{position:absolute;top:3px;bottom:3px;left:3px;width:calc(50% - 3px);border-radius:11px;background:linear-gradient(160deg,rgba(255,255,255,.22),rgba(255,255,255,.06));border:1px solid rgba(255,255,255,.22);box-shadow:inset 0 1px 0 rgba(255,255,255,.3);transition:transform .45s cubic-bezier(.34,1.3,.64,1)}",
      ".ch-tabs.f .ch-ind{transform:translateX(100%)}",
      ".ch-panes{position:relative;flex:1;min-height:0;overflow:hidden}",
      ".ch-track{display:flex;width:200%;height:100%;transition:transform .45s cubic-bezier(.34,1.2,.64,1)}",
      ".ch-panes.f .ch-track{transform:translateX(-50%)}",
      ".ch-pane{width:50%;height:100%;overflow-y:auto;overscroll-behavior:contain;max-height:" + (ROW_H * 10) + "px;-webkit-overflow-scrolling:touch}",
      ".ch-row{display:flex;align-items:center;gap:12px;height:" + ROW_H + "px;padding:0 18px;cursor:pointer;transition:background .2s}",
      ".ch-row:active{background:rgba(255,255,255,.07)}",
      "@media(hover:hover){.ch-row:hover{background:rgba(255,255,255,.05)}}",
      ".ch-avw{position:relative;flex:none;width:46px;height:46px}",
      ".ch-av{width:46px;height:46px;border-radius:50%;background:rgba(255,255,255,.1) center/cover no-repeat;display:flex;align-items:center;justify-content:center;font-weight:800;color:var(--accent,#00E0FF);overflow:visible}",
      ".ch-on{position:absolute;right:0;bottom:0;width:12px;height:12px;border-radius:50%;background:#2F8CFF;border:2px solid rgba(20,20,30,.9);box-shadow:0 0 6px rgba(47,140,255,.7);display:none}",
      ".ch-on.show{display:block}",
      ".ch-mid{flex:1;min-width:0}",
      ".ch-name{display:flex;align-items:center;gap:2px;font-weight:700;font-size:.92rem;white-space:nowrap;overflow:hidden}",
      ".ch-name>span:first-child{overflow:hidden;text-overflow:ellipsis}",
      ".ch-sub{margin-top:2px;font-size:.8rem;color:var(--muted,#9aa0b4);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;align-items:center;gap:4px}",
      ".ch-pv{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      ".ch-sub.un{color:var(--text,#F3F3FA);font-weight:600}",
      ".ch-meta{flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:5px;font-size:.7rem;color:var(--muted,#9aa0b4)}",
      ".ch-meta.un{color:var(--accent,#00E0FF)}",
      ".ch-pill{min-width:20px;padding:2px 6px;border-radius:10px;background:var(--red,#FF3B5C);color:#fff;font-size:.68rem;font-weight:800;text-align:center}",
      ".ch-sk .a,.ch-sk .l{background-image:linear-gradient(90deg,rgba(255,255,255,.06) 25%,rgba(255,255,255,.16) 50%,rgba(255,255,255,.06) 75%);background-size:300% 100%;animation:chSk 1.4s linear infinite}",
      ".ch-sk .a{width:46px;height:46px;border-radius:50%;flex:none}",
      ".ch-sk .l{height:10px;border-radius:5px;margin:4px 0}",
      ".ch-empty{padding:42px 28px;text-align:center;color:var(--muted,#9aa0b4);font-size:.88rem;line-height:1.5}",
      ".ch-empty b{display:block;color:var(--text,#F3F3FA);font-size:1rem;margin-bottom:4px}",
      ".ch-retry{margin-top:12px;padding:8px 18px;border-radius:12px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.08);color:inherit;font-weight:700;cursor:pointer}",
      /* conversation view */
      ".ch-view{position:absolute;inset:0;display:flex;flex-direction:column;transform:translateX(104%);transition:transform .45s cubic-bezier(.34,1.2,.64,1);background:linear-gradient(180deg,rgba(24,24,36,.5),rgba(18,18,28,.42));z-index:3}",
      ".ch-view.on{transform:none}",
      ".ch-head,.ch-tabs,.ch-panes{transition:opacity .25s ease}",
      ".ch-card.chatting .ch-head,.ch-card.chatting .ch-tabs,.ch-card.chatting .ch-panes{opacity:0;pointer-events:none}",
      ".ch-vh{display:flex;align-items:center;gap:10px;padding:12px 14px 10px 8px;border-bottom:1px solid rgba(255,255,255,.1)}",
      ".ch-ic{width:34px;height:34px;border-radius:50%;border:0;background:none;color:inherit;display:flex;align-items:center;justify-content:center;cursor:pointer;flex:none}",
      ".ch-vh .ch-avw,.ch-vh .ch-av{width:38px;height:38px}",
      ".ch-stat{font-size:.74rem;color:var(--muted,#9aa0b4);margin-top:1px;height:1em;white-space:nowrap}",
      ".ch-stat.live{color:#4DA3FF}",
      ".ch-msgs{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:10px 12px 6px;display:flex;flex-direction:column;gap:3px;-webkit-overflow-scrolling:touch}",
      ".ch-day{align-self:center;margin:10px 0 6px;padding:3px 12px;border-radius:10px;background:rgba(255,255,255,.08);font-size:.7rem;color:var(--muted,#9aa0b4)}",
      ".ch-b{position:relative;max-width:80%;padding:7px 10px 5px;border-radius:16px;font-size:.9rem;line-height:1.4;word-break:break-word;white-space:pre-wrap;touch-action:pan-y;transition:transform .2s ease}",
      ".ch-b.them{align-self:flex-start;border-bottom-left-radius:5px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.12)}",
      ".ch-b.me{align-self:flex-end;border-bottom-right-radius:5px;background:linear-gradient(135deg,var(--accent,#00E0FF),var(--accent2,#7c5cff));color:#04141a}",
      ".ch-b.gone{font-style:italic;opacity:.65;background:rgba(255,255,255,.05);color:inherit;border:1px solid rgba(255,255,255,.1)}",
      ".ch-b.fail{outline:1px solid var(--red,#FF3B5C)}",
      ".ch-b img{display:block;max-width:100%;max-height:260px;border-radius:12px;margin:2px 0 4px;cursor:zoom-in;background:rgba(255,255,255,.08);min-width:120px;min-height:80px;object-fit:cover}",
      ".ch-q{margin:0 0 5px;padding:5px 8px;border-radius:9px;border-left:3px solid var(--accent,#00E0FF);background:rgba(0,0,0,.18);font-size:.78rem;opacity:.9;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      ".ch-b.me .ch-q{background:rgba(4,20,26,.18);border-left-color:#04141a}",
      ".ch-tm{display:flex;justify-content:flex-end;align-items:center;gap:3px;margin-top:1px;font-size:.64rem;opacity:.7}",
      ".ch-tm svg{width:14px;height:14px}.ch-tm .rd{color:#1d6fe0;opacity:1}",
      ".ch-b.me .ch-tm .rd{color:#0a3d91}",
      ".ch-acts{align-self:flex-end;display:flex;gap:6px;margin:2px 0 4px}.ch-acts.them{align-self:flex-start}",
      ".ch-act{display:flex;align-items:center;gap:5px;padding:5px 11px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.1);color:inherit;font-size:.76rem;font-weight:700;cursor:pointer}",
      ".ch-typing{align-self:flex-start;display:none;gap:4px;padding:10px 12px;border-radius:16px;background:rgba(255,255,255,.1)}",
      ".ch-typing.show{display:flex}.ch-typing i{width:6px;height:6px;border-radius:50%;background:var(--muted,#9aa0b4);animation:chDot 1.1s infinite}.ch-typing i:nth-child(2){animation-delay:.15s}.ch-typing i:nth-child(3){animation-delay:.3s}",
      "@keyframes chDot{0%,60%,100%{transform:none;opacity:.5}30%{transform:translateY(-4px);opacity:1}}",
      ".ch-more{align-self:center;padding:6px 14px;border-radius:12px;border:0;background:rgba(255,255,255,.08);color:inherit;font-size:.75rem;cursor:pointer}",
      ".ch-jump{position:absolute;right:14px;bottom:78px;width:38px;height:38px;border-radius:50%;border:1px solid rgba(255,255,255,.22);background:rgba(30,30,44,.8);color:inherit;display:none;align-items:center;justify-content:center;cursor:pointer;z-index:2}",
      ".ch-jump.show{display:flex}.ch-jump i{position:absolute;top:-6px;right:-4px;min-width:18px;padding:1px 5px;border-radius:9px;background:var(--red,#FF3B5C);color:#fff;font-size:.65rem;font-style:normal;font-weight:800}",
      ".ch-bar{display:none;align-items:center;gap:8px;padding:7px 12px;border-top:1px solid rgba(255,255,255,.1);font-size:.78rem}.ch-bar.show{display:flex}",
      ".ch-bar .t{flex:1;min-width:0;border-left:3px solid var(--accent,#00E0FF);padding-left:8px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted,#9aa0b4)}",
      ".ch-bar img{width:38px;height:38px;border-radius:8px;object-fit:cover}",
      ".ch-comp{display:flex;align-items:flex-end;gap:8px;padding:8px 10px 10px;border-top:1px solid rgba(255,255,255,.1)}",
      ".ch-in{flex:1;min-height:40px;max-height:120px;resize:none;border-radius:20px;padding:10px 14px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.08);color:inherit;font:inherit;font-size:.92rem;line-height:1.35;outline:none}",
      ".ch-in:focus{border-color:rgba(0,224,255,.5)}",
      ".ch-sendb{flex:none;width:42px;height:42px;border-radius:50%;border:0;background:linear-gradient(135deg,var(--accent,#00E0FF),var(--accent2,#7c5cff));color:#04141a;display:flex;align-items:center;justify-content:center;cursor:pointer;transition:transform .2s,opacity .2s}",
      ".ch-sendb:disabled{opacity:.4}.ch-sendb:active{transform:scale(.9)}",
      ".ch-lock{padding:14px 16px;text-align:center;font-size:.8rem;color:var(--muted,#9aa0b4);border-top:1px solid rgba(255,255,255,.1)}",
      ".ch-zoom{position:fixed;inset:0;z-index:9500;background:rgba(0,0,0,.88);display:flex;align-items:center;justify-content:center}.ch-zoom img{max-width:96vw;max-height:92dvh;border-radius:10px}",
      ":root[data-theme='light'] .ch-card{background:linear-gradient(155deg,rgba(255,255,255,.55),rgba(255,255,255,.2) 40%,rgba(255,255,255,.3) 100%);border-color:rgba(255,255,255,.7);color:#14141C;box-shadow:0 -16px 50px rgba(20,20,28,.16),inset 0 1px 0 rgba(255,255,255,.7)}",
      ":root[data-theme='light'] .ch-view{background:linear-gradient(180deg,rgba(255,255,255,.7),rgba(255,255,255,.55))}",
      ":root[data-theme='light'] .ch-b.them{background:rgba(255,255,255,.75);border-color:rgba(20,20,28,.1)}",
      ":root[data-theme='light'] .ch-in{background:rgba(255,255,255,.7);border-color:rgba(20,20,28,.14)}",
      "@media(prefers-reduced-motion:reduce){.ch-ov,.ch-card,.ch-track,.ch-view,.ch-ind{transition:none!important}}"
    ].join("");
    document.head.appendChild(h("style", { id: "chStyle", text: css }));
  }

  /* ---------- avatars, rows ---------- */
  function avatar(p, withDot) {
    var a = h("div", { class: "ch-av", "data-es-uid": p.uid, "data-st-uid": p.uid });
    if (p.photo) a.style.backgroundImage = "url(" + JSON.stringify(p.photo) + ")"; else a.textContent = initial(p);
    var w = h("div", { class: "ch-avw" }, [a]);
    if (withDot !== false) {
      var d = h("span", { class: "ch-on" + (isOnline(p) ? " show" : ""), "data-ch-on": p.uid });
      w.appendChild(d);
    }
    return w;
  }
  function isOnline(p) { return S.online[p.uid] !== undefined ? S.online[p.uid] : !!p.online; }
  function nameLine(p) {
    var n = h("div", { class: "ch-name" }, [h("span", { text: p.name || "@" + p.username })]);
    if (p.verified && window.EsBadges) {
      var tmp = h("span"); tmp.innerHTML = window.EsBadges.html({ username: p.username, verified: true }, 15);
      if (tmp.firstElementChild) n.appendChild(tmp.firstElementChild);
    }
    return n;
  }
  function paintDots() {
    document.querySelectorAll(".ch-ov [data-ch-on]").forEach(function (d) {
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
  function tickIcon(read, delivered) {
    var s = svg(delivered || read ? '<path d="M3 12.5l4 4L15 8M10 14.5l1.5 1.5L20 8"/>' : '<path d="M5 12.5l4.5 4.5L19 8"/>', 14);
    if (read) s.setAttribute("class", "rd");
    return s;
  }

  /* ---------- inbox ---------- */
  function renderInbox() {
    var pane = el.inboxPane;
    pane.textContent = "";
    if (!S.inbox) { pane.appendChild(skeleton(6)); return; }
    if (S.inbox.error) { pane.appendChild(empty("Couldn't load chats", "Check your connection and try again.", loadInbox)); return; }
    if (!S.inbox.length) { pane.appendChild(empty("No conversations yet", "Open the Friends tab and say hi to a friend.")); return; }
    S.inbox.forEach(function (t) {
      var un = t.unread > 0;
      var sub = h("div", { class: "ch-sub" + (un ? " un" : "") });
      if (t.last.mine && t.last.type !== "deleted") sub.appendChild(tickIcon(t.peerReadAt >= t.last.at, true));
      sub.appendChild(h("span", { class: "ch-pv", text: previewText(t.last) }));
      var meta = h("div", { class: "ch-meta" + (un ? " un" : "") }, [h("span", { text: stamp(t.last.at) })]);
      if (un) meta.appendChild(h("span", { class: "ch-pill", text: t.unread > 99 ? "99+" : String(t.unread) }));
      pane.appendChild(h("div", { class: "ch-row", role: "button", tabindex: "0", onclick: function () { openChat(t.peer); } }, [
        avatar(t.peer), h("div", { class: "ch-mid" }, [nameLine(t.peer), sub]), meta,
      ]));
    });
  }

  function loadInbox() {
    S.inbox = null; renderInbox();
    return api("/api/chats/inbox").then(function (d) { S.inbox = d.threads || []; S.inboxDirty = false; }).catch(function () { S.inbox = { error: true }; })
      .then(function () { renderInbox(); updateTabBadge(); });
  }

  function updateTabBadge() {
    var n = 0;
    if (Array.isArray(S.inbox)) S.inbox.forEach(function (t) { n += t.unread > 0 ? 1 : 0; });
    var b = el.inboxTab.querySelector(".ch-badge");
    if (b) b.remove();
    if (n > 0) el.inboxTab.appendChild(h("span", { class: "ch-badge", text: String(n) }));
  }

  /* ---------- friends ---------- */
  function renderFriends(append) {
    var pane = el.friendsPane;
    if (!append) pane.textContent = "";
    if (!S.friendsLoaded && !S.friends.length) { pane.appendChild(skeleton(6)); return; }
    if (S.friends === null) { pane.appendChild(empty("Couldn't load friends", "Check your connection and try again.", function () { loadFriends(true); })); return; }
    if (!S.friends.length) { pane.appendChild(empty("No friends yet", "Friends are people you follow who follow you back.")); return; }
    var from = append ? pane.querySelectorAll(".ch-row").length : 0;
    S.friends.slice(from).forEach(function (p) {
      pane.appendChild(h("div", { class: "ch-row", role: "button", tabindex: "0", onclick: function () { openChat(p); } }, [
        avatar(p), h("div", { class: "ch-mid" }, [nameLine(p), h("div", { class: "ch-sub", text: "@" + p.username })]),
      ]));
    });
  }
  function loadFriends(reset) {
    if (S.friendsLoading) return Promise.resolve();
    if (reset) { S.friends = []; S.friendsNext = 0; S.friendsLoaded = false; renderFriends(false); }
    if (S.friendsNext === null) return Promise.resolve();
    S.friendsLoading = true;
    return api("/api/chats/friends?offset=" + S.friendsNext + "&limit=20").then(function (d) {
      S.friends = (S.friends || []).concat(d.friends || []); S.friendsNext = d.next; S.friendsLoaded = true;
      renderFriends(!reset && S.friends.length > (d.friends || []).length);
    }).catch(function () { if (!S.friends.length) S.friends = null; S.friendsLoaded = true; renderFriends(false); })
      .then(function () { S.friendsLoading = false; });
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
    var c = { peer: peer, messages: [], hasMore: false, peerReadAt: 0, canSend: true, loading: true, typingTimer: 0, reply: null, image: null, newCount: 0, openActs: null, token: Date.now() };
    S.chat = c;
    buildView();
    el.view.classList.add("on"); el.card.classList.add("chatting");
    fetchMessages(c).then(function () { if (S.chat === c) markReadSoon(); });
  }

  function fetchMessages(c, before) {
    return api("/api/chats/" + encodeURIComponent(c.peer.uid) + "/messages" + (before ? "?before=" + before : "")).then(function (d) {
      if (S.chat !== c) return;
      c.loading = false;
      if (d.peer) { c.peer = d.peer; paintHeader(); }
      c.peerReadAt = d.peerReadAt || 0; c.canSend = !!d.canSend;
      if (before) { c.messages = d.messages.concat(c.messages); c.hasMore = d.hasMore; renderMessages({ keepScroll: true }); }
      else { c.messages = d.messages; c.hasMore = d.hasMore; renderMessages({ bottom: true }); }
      paintComposer();
    }).catch(function (e) {
      if (S.chat !== c) return;
      c.loading = false; c.error = e.message || "Couldn't load this chat.";
      if (e.status === 403) { c.canSend = false; paintComposer(); }
      renderMessages({});
    });
  }

  function buildView() {
    if (el.view) el.view.remove();
    el.input = null; el.sendBtn = null; // never carry a draft over into another conversation
    var c = S.chat;
    el.vname = h("div", { class: "ch-vname" });
    el.stat = h("div", { class: "ch-stat" });
    el.vavatar = h("div");
    el.msgs = h("div", { class: "ch-msgs" });
    el.typing = h("div", { class: "ch-typing" }, [h("i"), h("i"), h("i")]);
    el.jump = h("button", { class: "ch-jump", type: "button", "aria-label": "Jump to latest", onclick: function () { scrollBottom(true); } }, [svg(ICON.down, 20)]);
    el.bar = h("div", { class: "ch-bar" });
    el.compWrap = h("div");
    el.msgs.addEventListener("scroll", onScroll, { passive: true });
    el.view = h("div", { class: "ch-view", role: "region", "aria-label": "Conversation" }, [
      h("div", { class: "ch-vh" }, [
        h("button", { class: "ch-ic", type: "button", "aria-label": "Back to chats", onclick: closeChat }, [svg(ICON.back, 22)]),
        el.vavatar,
        h("div", { style: "min-width:0;flex:1;cursor:pointer", onclick: function () { if (window.EsUI && window.EsUI.openProfile && S.chat) window.EsUI.openProfile(S.chat.peer.username); } }, [el.vname, el.stat]),
      ]),
      el.msgs, el.jump, el.bar, el.compWrap,
    ]);
    el.card.appendChild(el.view);
    paintHeader(); paintComposer(); renderMessages({});
  }

  function paintHeader() {
    var c = S.chat; if (!c || !el.vname) return;
    var av = avatar(c.peer);
    el.vavatar.replaceWith(av); el.vavatar = av;
    var nl = nameLine(c.peer);
    el.vname.textContent = ""; el.vname.appendChild(nl);
    paintStatus();
  }
  function paintStatus() {
    var c = S.chat; if (!c || !el.stat) return;
    var typing = c.typingUntil && c.typingUntil > Date.now();
    el.stat.classList.toggle("live", typing || isOnline(c.peer));
    if (typing) el.stat.textContent = "typing\u2026";
    else if (isOnline(c.peer)) el.stat.textContent = "online";
    else if (c.peer.lastActiveAt) el.stat.textContent = "last seen " + ago(c.peer.lastActiveAt);
    else el.stat.textContent = "";
    el.typing.classList.toggle("show", !!typing);
    if (typing && nearBottom()) scrollBottom(false);
  }

  function nearBottom() { return el.msgs && el.msgs.scrollHeight - el.msgs.scrollTop - el.msgs.clientHeight < 90; }
  function scrollBottom(smooth) {
    if (!el.msgs) return;
    el.msgs.scrollTo({ top: el.msgs.scrollHeight, behavior: smooth ? "smooth" : "auto" });
    if (S.chat) { S.chat.newCount = 0; }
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

  function bubble(m, c) {
    var mine = m.from !== c.peer.uid;
    var b = h("div", { class: "ch-b " + (mine ? "me" : "them") + (m.deleted ? " gone" : "") + (m.failed ? " fail" : ""), "data-mid": m.id });
    if (m.deleted) {
      b.appendChild(document.createTextNode("This message was deleted"));
    } else {
      if (m.replyTo) b.appendChild(h("div", { class: "ch-q", text: m.replyTo.text || "Photo", onclick: function (e) { e.stopPropagation(); jumpTo(m.replyTo.id); } }));
      if (m.hasImage || m.localImage) {
        var img = h("img", { alt: "Photo", loading: "lazy", src: m.localImage || "/api/chats/" + encodeURIComponent(c.peer.uid) + "/messages/" + encodeURIComponent(m.id) + "/image" });
        img.addEventListener("click", function (e) { e.stopPropagation(); zoom(img.src); });
        b.appendChild(img);
      }
      if (m.text) b.appendChild(document.createTextNode(m.text));
    }
    var tm = h("div", { class: "ch-tm" }, [h("span", { text: m.createdAt ? clock(m.createdAt) : "" })]);
    if (mine && !m.deleted) {
      if (m.pending) tm.appendChild(svg(ICON.clock, 14));
      else if (m.failed) tm.appendChild(h("span", { text: "Tap to retry" }));
      else tm.appendChild(tickIcon(m.createdAt <= c.peerReadAt, !!m.deliveredAt || m.createdAt <= c.peerReadAt));
    }
    b.appendChild(tm);
    b.addEventListener("click", function () { if (m.failed) return retrySend(m); if (!m.deleted && !m.pending) toggleActs(m, b); });
    if (!m.deleted && !m.pending && c.canSend) attachSwipe(b, m);
    return b;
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
    if (!c.messages.length) el.msgs.appendChild(empty("Say hi to " + (c.peer.name || "@" + c.peer.username), c.canSend ? "Your messages with this friend will show up here." : "You can only message friends."));
    var lastDay = 0;
    c.messages.forEach(function (m) {
      var d = dayStart(m.createdAt || Date.now());
      if (d !== lastDay) { lastDay = d; el.msgs.appendChild(h("div", { class: "ch-day", text: dayLabel(d) })); }
      el.msgs.appendChild(bubble(m, c));
    });
    el.msgs.appendChild(el.typing);
    if (opts && opts.bottom) { scrollBottom(false); requestAnimationFrame(function () { scrollBottom(false); }); }
    else if (opts && opts.keepScroll) el.msgs.scrollTop = prevTop + (el.msgs.scrollHeight - prevH);
    paintJump();
  }
  function skBub(w, right) { return h("div", { class: "l", style: "height:34px;border-radius:16px;width:" + w + ";align-self:" + (right ? "flex-end" : "flex-start") }); }

  function toggleActs(m, bubbleEl) {
    var c = S.chat;
    if (c.openActs) { c.openActs.remove(); var same = c.openActs.dataset.mid === m.id; c.openActs = null; if (same) return; }
    var mine = m.from !== c.peer.uid;
    var row = h("div", { class: "ch-acts" + (mine ? "" : " them"), "data-mid": m.id });
    if (c.canSend) row.appendChild(h("button", { class: "ch-act", type: "button", onclick: function (e) { e.stopPropagation(); startReply(m); row.remove(); c.openActs = null; } }, [svg(ICON.reply, 15), "Reply"]));
    if (mine && Date.now() - m.createdAt < DELETE_WINDOW_MS) row.appendChild(h("button", { class: "ch-act", type: "button", onclick: function (e) { e.stopPropagation(); deleteMsg(m); row.remove(); c.openActs = null; } }, [svg(ICON.trash, 15), "Delete"]));
    if (!row.firstChild) return;
    bubbleEl.after(row); c.openActs = row;
  }

  function attachSwipe(b, m) {
    var x0 = 0, y0 = 0, dx = 0, on = false, decided = false;
    b.addEventListener("pointerdown", function (e) { if (e.pointerType === "mouse") return; x0 = e.clientX; y0 = e.clientY; dx = 0; on = true; decided = false; });
    b.addEventListener("pointermove", function (e) {
      if (!on) return;
      var mx = e.clientX - x0, my = e.clientY - y0;
      if (!decided && (Math.abs(mx) > 8 || Math.abs(my) > 8)) { decided = true; if (Math.abs(my) > Math.abs(mx) || mx < 0) on = false; }
      if (on && decided) { dx = Math.min(80, Math.max(0, mx)); b.style.transform = "translateX(" + dx + "px)"; }
    });
    function end() { if (!on && !dx) return; on = false; b.style.transform = ""; if (dx >= SWIPE_REPLY_PX) { startReply(m); dx = 0; } dx = 0; }
    b.addEventListener("pointerup", end); b.addEventListener("pointercancel", end);
  }

  function jumpTo(id) {
    var n = el.msgs && el.msgs.querySelector('[data-mid="' + id + '"]');
    if (!n) return;
    n.scrollIntoView({ block: "center", behavior: "smooth" });
    n.animate([{ filter: "brightness(1.5)" }, { filter: "none" }], { duration: 900 });
  }
  function zoom(src) {
    var z = h("div", { class: "ch-zoom", onclick: function () { z.remove(); } }, [h("img", { src: src, alt: "Photo" })]);
    document.body.appendChild(z);
  }

  /* ---------- composer ---------- */
  function paintComposer() {
    var c = S.chat; if (!c || !el.compWrap) return;
    var keep = el.input ? el.input.value : "";
    el.compWrap.textContent = "";
    if (!c.canSend) { el.compWrap.appendChild(h("div", { class: "ch-lock", text: "You can only message friends. Follow each other to chat." })); return; }
    el.input = h("textarea", { class: "ch-in", rows: "1", placeholder: "Message", maxlength: "2000", "aria-label": "Message" });
    el.input.value = keep;
    el.file = h("input", { type: "file", accept: "image/*", style: "display:none" });
    el.sendBtn = h("button", { class: "ch-sendb", type: "button", "aria-label": "Send", onclick: sendNow }, [svg(ICON.send, 20)]);
    el.input.addEventListener("input", function () { grow(); syncSend(); sendTyping(); });
    el.input.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey && !COARSE) { e.preventDefault(); sendNow(); } });
    el.input.addEventListener("focus", function () { setTimeout(function () { if (nearBottom() || true) scrollBottom(false); }, 250); });
    el.file.addEventListener("change", function () { var f = el.file.files && el.file.files[0]; el.file.value = ""; if (f) pickImage(f); });
    el.compWrap.appendChild(h("div", { class: "ch-comp" }, [
      h("button", { class: "ch-ic", type: "button", "aria-label": "Send a photo", onclick: function () { el.file.click(); } }, [svg(ICON.image, 22)]),
      el.input, el.file, el.sendBtn,
    ]));
    paintBar(); syncSend(); grow();
  }
  function grow() { el.input.style.height = "auto"; el.input.style.height = Math.min(120, el.input.scrollHeight) + "px"; }
  function syncSend() { var c = S.chat; if (el.sendBtn) el.sendBtn.disabled = !(el.input.value.trim() || (c && c.image)); }
  function paintBar() {
    var c = S.chat; if (!c) return;
    el.bar.textContent = "";
    var kids = [];
    if (c.reply) kids.push(svg(ICON.reply, 16), h("div", { class: "t", text: c.reply.text || "Photo" }));
    if (c.image) kids.push(h("img", { src: c.image, alt: "Photo to send" }), h("div", { class: "t", text: "Photo ready to send" }));
    if (kids.length) {
      kids.forEach(function (k) { el.bar.appendChild(k); });
      el.bar.appendChild(h("button", { class: "ch-ic", type: "button", "aria-label": "Cancel", onclick: function () { c.reply = null; c.image = null; paintBar(); syncSend(); } }, [svg(ICON.close, 18)]));
    }
    el.bar.classList.toggle("show", kids.length > 0);
  }
  function startReply(m) { S.chat.reply = { id: m.id, text: m.deleted ? "" : m.text || (m.hasImage ? "Photo" : "") }; paintBar(); if (el.input) el.input.focus(); }

  function pickImage(file) {
    if (!/^image\//.test(file.type)) return toast("Please choose an image.");
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      var max = 1280, r = Math.min(1, max / Math.max(img.width, img.height));
      var cv = document.createElement("canvas"); cv.width = Math.round(img.width * r); cv.height = Math.round(img.height * r);
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      var q = 0.78, data = cv.toDataURL("image/jpeg", q);
      while (data.length > 560 * 1024 && q > 0.35) { q -= 0.1; data = cv.toDataURL("image/jpeg", q); }
      URL.revokeObjectURL(url);
      if (data.length > 560 * 1024) return toast("That photo is too large.");
      if (S.chat) { S.chat.image = data; paintBar(); syncSend(); }
    };
    img.onerror = function () { URL.revokeObjectURL(url); toast("That image couldn't be read."); };
    img.src = url;
  }

  function sendTyping() {
    var c = S.chat; if (!c || !el.input.value.trim()) return;
    if (Date.now() - S.typingSent < 3000) return;
    S.typingSent = Date.now();
    api("/api/chats/" + encodeURIComponent(c.peer.uid) + "/typing", {}).catch(function () {});
  }

  function sendNow() {
    var c = S.chat; if (!c || !c.canSend) return;
    var text = el.input.value.trim();
    if (!text && !c.image) return;
    var m = { id: "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), from: S.me.uid, text: text, createdAt: Date.now(), pending: true,
      cid: "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), replyTo: c.reply ? { id: c.reply.id, text: c.reply.text } : null,
      localImage: c.image || null, hasImage: !!c.image, _image: c.image || null };
    c.messages.push(m);
    el.input.value = ""; c.reply = null; c.image = null; paintBar(); grow(); syncSend();
    renderMessages({}); scrollBottom(true);
    transmit(c, m);
  }
  function transmit(c, m) {
    m.pending = true; m.failed = false;
    api("/api/chats/" + encodeURIComponent(c.peer.uid) + "/messages", {
      text: m.text, cid: m.cid, replyTo: m.replyTo ? { id: m.replyTo.id } : undefined,
      attachment: m._image ? { type: "image", dataUrl: m._image } : undefined,
    }).then(function (d) {
      var real = d.message;
      var i = c.messages.indexOf(m);
      var dupe = c.messages.findIndex(function (x) { return x.id === real.id; });
      if (dupe >= 0 && dupe !== i) { c.messages.splice(i, 1); } else if (i >= 0) { c.messages[i] = real; }
      if (S.chat === c) renderMessages({});
      bumpInbox(c.peer, real, true);
    }).catch(function (e) {
      m.pending = false; m.failed = true;
      if (e.status === 403 || e.status === 400) { m.failedReason = e.message; toast(e.message); }
      if (S.chat === c) renderMessages({});
    });
  }
  function retrySend(m) { var c = S.chat; if (!c) return; transmit(c, m); renderMessages({}); }

  function deleteMsg(m) {
    var c = S.chat; if (!c) return;
    api("/api/chats/" + encodeURIComponent(c.peer.uid) + "/messages/" + encodeURIComponent(m.id) + "/delete", {}).then(function () {
      m.deleted = true; m.text = ""; m.hasImage = false; m.replyTo = null; renderMessages({ keepScroll: true });
    }).catch(function (e) { toast(e.message); });
  }

  function markReadSoon() {
    var c = S.chat; if (!c || document.visibilityState !== "visible") return;
    clearTimeout(S.readTimer);
    S.readTimer = setTimeout(function () {
      if (S.chat !== c) return;
      api("/api/chats/" + encodeURIComponent(c.peer.uid) + "/read", {}).catch(function () {});
      var t = S.inbox && S.inbox.find && S.inbox.find(function (x) { return x.peer.uid === c.peer.uid; });
      if (t && t.unread) { t.unread = 0; renderInbox(); updateTabBadge(); }
    }, 350);
  }

  function closeChat() {
    if (el.view) el.view.classList.remove("on");
    el.card.classList.remove("chatting");
    var v = el.view; S.chat = null; clearTimeout(S.readTimer);
    setTimeout(function () { if (v && v !== el.view) return; if (v && !S.chat) { v.remove(); if (el.view === v) el.view = null; } }, 480);
    if (S.inboxDirty) loadInbox(); else renderInbox();
  }

  /* ---------- realtime ---------- */
  function bumpInbox(peer, message, mine) {
    if (!Array.isArray(S.inbox)) { S.inboxDirty = true; return; }
    var t = S.inbox.find(function (x) { return x.peer.uid === peer.uid; });
    var last = { text: message.text || "", type: message.hasImage && !message.text ? "image" : "", at: message.createdAt, mine: mine };
    if (!t) { S.inboxDirty = true; if (S.open) loadInbox(); return; }
    t.last = last; if (mine) t.unread = 0;
    S.inbox.sort(function (a, b) { return ((b.unread > 0) - (a.unread > 0)) || b.last.at - a.last.at; });
    renderInbox();
  }

  function onEvent(ev) {
    var d = ev.detail; if (!d || !S.open) return;
    var c = S.chat;
    if (d.t === "presence") { S.online[d.uid] = !!d.online; paintDots(); if (c && c.peer.uid === d.uid) paintStatus(); return; }
    if (d.t === "typing") {
      if (c && c.peer.uid === d.peer) { c.typingUntil = Date.now() + TYPING_SHOW_MS; paintStatus(); clearTimeout(c.typingTimer); c.typingTimer = setTimeout(paintStatus, TYPING_SHOW_MS + 100); }
      return;
    }
    if (d.t === "read") {
      if (c && c.peer.uid === d.peer) { c.peerReadAt = d.at; renderMessages({ keepScroll: true }); }
      if (Array.isArray(S.inbox)) { var t0 = S.inbox.find(function (x) { return x.peer.uid === d.peer; }); if (t0) { t0.peerReadAt = d.at; renderInbox(); } }
      return;
    }
    if (d.t === "del") {
      if (c && c.peer.uid === d.peer) { var dm = c.messages.find(function (x) { return x.id === d.id; }); if (dm) { dm.deleted = true; dm.text = ""; dm.hasImage = false; renderMessages({ keepScroll: true }); } }
      if (Array.isArray(S.inbox)) { var t1 = S.inbox.find(function (x) { return x.peer.uid === d.peer; }); if (t1 && d.last) { t1.last.type = d.last.type; t1.last.text = d.last.text; renderInbox(); } }
      return;
    }
    if (d.t === "msg") {
      var viewing = c && c.peer.uid === d.peer;
      if (viewing) {
        if (!c.messages.some(function (x) { return x.id === d.message.id || (d.message.cid && x.cid === d.message.cid); })) {
          var stick = nearBottom();
          c.messages.push(d.message); c.typingUntil = 0; renderMessages({});
          if (stick || d.mine) scrollBottom(true); else { c.newCount++; paintJump(); }
        }
        if (!d.mine) markReadSoon();
      }
      if (Array.isArray(S.inbox)) {
        var t = S.inbox.find(function (x) { return x.peer.uid === d.peer; });
        if (t) {
          t.last = { text: d.last ? d.last.text : d.message.text, type: d.last ? d.last.type : "", at: d.message.createdAt, mine: !!d.mine };
          if (!d.mine && !(viewing && document.visibilityState === "visible")) t.unread += 1;
          S.inbox.sort(function (a, b) { return ((b.unread > 0) - (a.unread > 0)) || b.last.at - a.last.at; });
          renderInbox(); updateTabBadge();
        } else { S.inboxDirty = true; loadInbox(); }
      }
    }
  }

  /* ---------- shell ---------- */
  function build() {
    injectCss();
    el.inboxTab = h("button", { class: "ch-tab on", type: "button", onclick: function () { setTab("inbox"); } }, ["Inbox"]);
    el.friendsTab = h("button", { class: "ch-tab", type: "button", onclick: function () { setTab("friends"); } }, ["Friends"]);
    el.tabs = h("div", { class: "ch-tabs" }, [h("span", { class: "ch-ind" }), el.inboxTab, el.friendsTab]);
    el.inboxPane = h("div", { class: "ch-pane" });
    el.friendsPane = h("div", { class: "ch-pane" });
    el.friendsPane.addEventListener("scroll", function () {
      var p = el.friendsPane;
      if (p.scrollHeight - p.scrollTop - p.clientHeight < 120) loadFriends(false);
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
    if (!S.me && cached && cached.uid) S.me = cached;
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
        if (S.inboxDirty || !Array.isArray(S.inbox)) loadInbox(); else { renderInbox(); loadInbox(); }
      }
      if (arg && arg.tab) setTab(arg.tab);
      if (arg && arg.uid) { if (S.chat) closeChat(); openChat({ uid: arg.uid, username: "", name: "", photo: null }); }
    });
  }

  function onKey(e) { if (e.key === "Escape") { if (S.chat) closeChat(); else close(); } }

  function close() {
    if (!S.open) return;
    S.open = false; S.chat = null; clearTimeout(S.readTimer);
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

  window.EsChats = { open: open, close: close, __ready: true };
})();
