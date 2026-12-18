/* ES TEAMS chat calls: real WebRTC voice and video.
 *
 * Media goes peer to peer. The ES TEAMS server only relays the offer / answer / ICE messages over the
 * live chat stream and enforces the rules (Premium to start, friends only, one call at a time).
 * Loaded on demand: when someone starts a call, or when an incoming call arrives on any page.
 */
(function () {
  "use strict";
  if (window.EsCalls && window.EsCalls.__ready) return;

  var S = { call: null, pc: null, local: null, remote: null, ui: null, ice: [], timer: 0, startedAt: 0, ringTimer: 0, ringAudio: null, facing: "user", endTimer: 0, rdSet: false,
    chain: Promise.resolve(), makingOffer: false, polite: false, ignoreOffer: false, negOn: false, connTimer: 0, vSender: null,
    screen: null, sharing: false, remoteShare: false, remoteCam: true, upPending: false, upTimer: 0, upCard: null, endSoundAt: 0 };

  function h(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === "class") n.className = v; else if (k === "text") n.textContent = v;
      else if (k.slice(0, 2) === "on" && typeof v === "function") n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? "" : v);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return n;
  }
  function svg(inner, size) {
    var s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor");
    s.setAttribute("stroke-width", "1.9"); s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round");
    s.setAttribute("width", size || 24); s.setAttribute("height", size || 24); s.innerHTML = inner; return s;
  }
  var ICON = {
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A15 15 0 013 6a2 2 0 012-2z"/>',
    hang: '<path d="M3 14.5c5-4.5 13-4.5 18 0l-1.5 2.8-3.5-1v-2.6a11 11 0 00-7 0v2.6l-3.5 1z"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21"/>',
    micoff: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21M4 4l16 16"/>',
    video: '<rect x="3" y="6.5" width="12.5" height="11" rx="2.5"/><path d="M15.5 10.5l5-3v9l-5-3z"/>',
    videooff: '<rect x="3" y="6.5" width="12.5" height="11" rx="2.5"/><path d="M15.5 10.5l5-3v9l-5-3zM4 4l16 16"/>',
    flip: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
    speaker: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M15.5 9a4 4 0 010 6M18 6.5a8 8 0 010 11"/>',
    more: '<circle cx="5.5" cy="12" r="1.8" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.8" fill="currentColor" stroke="none"/>',
    screen: '<rect x="3" y="4.5" width="18" height="12.5" rx="2.5"/><path d="M8.5 20.5h7M12 17v3.5M12 13.5V8.5M9.5 11l2.5-2.5 2.5 2.5"/>',
    screenoff: '<rect x="3" y="4.5" width="18" height="12.5" rx="2.5"/><path d="M8.5 20.5h7M12 17v3.5M9.5 8l5 5M14.5 8l-5 5"/>',
    camflip: '<path d="M4 8.5A2.5 2.5 0 016.5 6H8l1.2-1.8h5.6L16 6h1.5A2.5 2.5 0 0120 8.5v8a2.5 2.5 0 01-2.5 2.5h-11A2.5 2.5 0 014 16.5z"/><path d="M9.3 12.4a2.8 2.8 0 014.8-1.1l.4.6M14.7 13.6a2.8 2.8 0 01-4.8 1.1l-.4-.6M14.7 9.7v2.2h-2.2M9.3 16.3v-2.2h2.2"/>',
  };

  function api(path, body) {
    var opts = { credentials: "same-origin", headers: { Accept: "application/json" } };
    if (body !== undefined) { opts.method = "POST"; opts.headers["Content-Type"] = "application/json"; opts.body = JSON.stringify(body || {}); }
    return fetch(path, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) { var e = new Error(d.error || "Something went wrong."); e.status = r.status; e.code = d.code; throw e; }
        return d;
      });
    });
  }
  function notify(msg) { try { if (window.EsUI && window.EsUI.toast) return window.EsUI.toast(msg); } catch (e) {} }
  function pad(n) { return n < 10 ? "0" + n : "" + n; }
  function fmt(sec) { return pad(Math.floor(sec / 60)) + ":" + pad(Math.round(sec) % 60); }
  function premiumRedirect() {
    notify("Calling is a Premium feature");
    setTimeout(function () { window.location.href = "/account?premium=1"; }, 900);
  }

  /* ---------- styles ---------- */
  function injectCss() {
    if (document.getElementById("ccStyle")) return;
    document.head.appendChild(h("style", { id: "ccStyle", text: [
      "@keyframes ccPulse{0%{box-shadow:0 0 0 0 rgba(0,224,255,.45)}100%{box-shadow:0 0 0 34px rgba(0,224,255,0)}}",
      "@keyframes ccIn{0%{opacity:0;transform:scale(.96) translateY(24px)}100%{opacity:1;transform:none}}",
      ".cc-ov{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:max(20px,env(safe-area-inset-top,0px)) 16px calc(20px + env(safe-area-inset-bottom,0px));overflow-y:auto;color:#F3F3FA;font-family:var(--font-body,'Inter',-apple-system,sans-serif);",
      "background:radial-gradient(120% 70% at 50% 0%,rgba(124,92,255,.1),transparent 60%),radial-gradient(90% 60% at 50% 100%,rgba(0,224,255,.05),transparent 60%),rgba(10,10,15,.34);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);animation:ccIn .5s cubic-bezier(.34,1.3,.64,1)}",
      ".cc-ov *{box-sizing:border-box}",
      ".cc-ov.in-chat{position:absolute;inset:0;width:100%;height:100%;z-index:30;align-items:center;justify-content:center;padding:0;overflow:hidden;background:linear-gradient(155deg,rgba(255,255,255,.045),rgba(8,14,22,.18) 48%,rgba(8,14,22,.5)),rgba(8,14,22,.88);-webkit-backdrop-filter:none;backdrop-filter:none;animation:none}",
      ".cc-panel{position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:clamp(18px,3.5vh,28px);width:100%;height:100%;max-height:none;overflow-y:auto;padding:24px 20px;border-radius:0;background:transparent;border:0;-webkit-backdrop-filter:none;backdrop-filter:none;box-shadow:none}",
      ".cc-remote{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#000;display:none}",
      ".cc-ov.video.live .cc-remote{display:block}",
      ".cc-local{position:absolute;right:16px;top:max(16px,env(safe-area-inset-top,0px));width:104px;height:148px;border-radius:16px;object-fit:cover;background:#111;border:1px solid rgba(255,255,255,.3);box-shadow:0 8px 24px rgba(0,0,0,.45);transform:scaleX(-1);display:none;z-index:3}",
      ".cc-ov.video .cc-local.on{display:block}",
      ".cc-top{position:relative;z-index:2;width:100%;text-align:center;margin-top:0;text-shadow:0 1px 8px rgba(0,0,0,.5)}",
      ".cc-ov.video.live .cc-top{margin-top:0;align-self:flex-start;text-align:left}",
      ".cc-ov.video.live{align-items:stretch;justify-content:flex-start;padding:0;overflow:hidden}",
      ".cc-ov.video.live .cc-panel{gap:0;padding:24px 20px calc(22px + env(safe-area-inset-bottom,0px));justify-content:space-between;overflow:visible}",
      ".cc-av{width:132px;height:132px;margin:0 auto 18px;border-radius:50%;background:rgba(255,255,255,.12) center/cover no-repeat;display:flex;align-items:center;justify-content:center;font-size:3rem;font-weight:800;color:var(--accent,#00E0FF);animation:ccPulse 1.8s infinite}",
      ".cc-av:has(.esbr){margin-bottom:clamp(54px,6vh,66px)!important}",
      ".cc-ov.live .cc-av{animation:none}.cc-ov.video.live .cc-av{display:none}",
      ".cc-name{display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;max-width:calc(100vw - 40px);margin:0 auto;font-size:1.5rem;line-height:1.2;font-weight:800;font-family:var(--font-head,inherit);text-align:center;position:relative;z-index:4}",
      ".cc-name-text{min-width:0;max-width:100%;overflow-wrap:anywhere}",
      ".cc-name .es-vb{display:block;width:18px;height:18px;margin-left:0!important;flex:none}",
      ".cc-ov.video.live .cc-name{justify-content:flex-start;margin-left:0;margin-right:0;text-align:left}",
      ".cc-status{margin-top:9px;font-size:.95rem;color:#c9d0e2;font-variant-numeric:tabular-nums}",
      ".cc-kind{margin-top:8px;font-size:.78rem;color:#9aa6c4;letter-spacing:.04em;text-transform:uppercase}",
      ".cc-bar{position:relative;z-index:2;display:flex;gap:16px;align-items:center;justify-content:center;flex-wrap:wrap;padding:14px 18px;border-radius:30px;background:linear-gradient(155deg,rgba(255,255,255,.16),rgba(255,255,255,.04)),rgba(30,30,44,.55);border:1px solid rgba(255,255,255,.2);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);box-shadow:0 10px 34px rgba(0,0,0,.4)}",
      ".cc-b{width:58px;height:58px;border-radius:50%;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.12);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;transition:transform .25s cubic-bezier(.34,1.45,.64,1),background .2s}",
      ".cc-b:active{transform:scale(.88)}.cc-b.on{background:#fff;color:#14141C}",
      ".cc-b.end{background:#FF3B5C;border-color:#FF3B5C;transform:none}.cc-b.end svg{transform:rotate(0)}.cc-b.end:active{transform:scale(.9)}",
      ".cc-b.ok{background:#22c55e;border-color:#22c55e}",
      ".cc-in{display:flex;gap:56px;align-items:center;justify-content:center;position:relative;z-index:2}",
      ".cc-in .cc-b{width:68px;height:68px}",
      ".cc-lbl{margin-top:8px;font-size:.75rem;text-align:center;color:#c9d0e2}",
      /* top banners (screen sharing, video request) */
      ".cc-banners{position:relative;z-index:4;display:flex;flex-direction:column;align-items:center;gap:8px;margin-top:10px}",
      ".cc-pill{display:flex;align-items:center;gap:10px;max-width:calc(100vw - 40px);padding:8px 8px 8px 14px;border-radius:999px;font-size:.8rem;font-weight:600;color:#F3F3FA;background:linear-gradient(155deg,rgba(255,255,255,.18),rgba(255,255,255,.05)),rgba(30,30,44,.5);border:1px solid rgba(255,255,255,.22);-webkit-backdrop-filter:blur(18px) saturate(1.4);backdrop-filter:blur(18px) saturate(1.4);box-shadow:0 8px 24px rgba(0,0,0,.35);animation:ccIn .35s cubic-bezier(.34,1.3,.64,1)}",
      ".cc-pill:not(:has(button)){padding-right:14px}.cc-pill i{width:8px;height:8px;border-radius:50%;background:#22c55e;flex:none;box-shadow:0 0 0 4px rgba(34,197,94,.22)}",
      ".cc-pill button{border:0;border-radius:999px;padding:6px 12px;font:inherit;font-size:.76rem;font-weight:700;cursor:pointer;color:#fff;background:#FF3B5C}",
      ".cc-ov.rshare .cc-remote,.cc-ov.sharing .cc-local{object-fit:contain;background:#000}",
      ".cc-ov.rcamoff .cc-remote{display:none!important}.cc-ov.video.live.rcamoff:not(.rshare) .cc-av{display:flex}.cc-ov.video.live.rcamoff:not(.rshare) .cc-top{align-self:center;text-align:center;margin-top:0}",
      /* three-dot menu: the same liquid glass as the rest of the call screen */
      ".cc-more{position:relative;display:flex}",
      ".cc-menu{position:absolute;right:-6px;bottom:calc(100% + 18px);min-width:230px;padding:6px;border-radius:20px;z-index:6;background:linear-gradient(155deg,rgba(255,255,255,.2),rgba(255,255,255,.04) 45%,rgba(255,255,255,.08)),rgba(24,24,38,.34);-webkit-backdrop-filter:blur(22px) saturate(1.5);backdrop-filter:blur(22px) saturate(1.5);border:1px solid rgba(255,255,255,.26);box-shadow:0 18px 50px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.3);transform-origin:bottom right;animation:ccIn .28s cubic-bezier(.34,1.3,.64,1)}",
      ".cc-mi{display:flex;align-items:center;gap:12px;width:100%;padding:12px 12px;border:0;border-radius:14px;background:none;color:#F3F3FA;font:inherit;font-size:.88rem;font-weight:700;letter-spacing:.02em;text-transform:uppercase;cursor:pointer;text-align:left}",
      ".cc-mi:hover,.cc-mi:active{background:rgba(255,255,255,.12)}.cc-mi svg{flex:none;color:var(--accent,#00E0FF)}.cc-mi small{display:block;margin-top:2px;font-size:.66rem;font-weight:500;letter-spacing:0;text-transform:none;color:#b3bad0}",
      ".cc-mi.dis{opacity:.5;cursor:not-allowed}.cc-mi.dis svg{color:#9aa6c4}.cc-mi.dis:hover,.cc-mi.dis:active{background:none}",
      /* popups: the same glass card the game challenges use */
      ".cc-stack{position:fixed;left:0;right:0;top:calc(12px + env(safe-area-inset-top,0px));display:flex;flex-direction:column;align-items:center;gap:10px;padding:0 12px;pointer-events:none}",
      ".cc-card{pointer-events:auto;width:100%;max-width:380px;padding:14px;border-radius:20px;color:var(--text,#F3F3FA);font-family:var(--font-body,Inter,-apple-system,sans-serif);background:linear-gradient(155deg,rgba(255,255,255,.16),rgba(255,255,255,.03) 40%,rgba(255,255,255,.06) 100%),rgba(255,255,255,.06);-webkit-backdrop-filter:blur(22px) saturate(1.4);backdrop-filter:blur(22px) saturate(1.4);border:1px solid rgba(255,255,255,.24);box-shadow:0 18px 50px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.3);animation:ccCardIn .4s cubic-bezier(.2,.9,.3,1.2) both}",
      "@keyframes ccCardIn{from{opacity:0;transform:translateY(-16px) scale(.96)}to{opacity:1;transform:none}}",
      ":root[data-theme='light'] .cc-card{background:linear-gradient(155deg,rgba(255,255,255,.8),rgba(255,255,255,.45)),rgba(255,255,255,.7);border-color:rgba(255,255,255,.8);box-shadow:0 18px 50px rgba(20,20,28,.2),inset 0 1px 0 rgba(255,255,255,.9)}",
      ".cc-crow{display:flex;align-items:center;gap:12px}",
      ".cc-cav{width:46px;height:46px;border-radius:50%;flex-shrink:0;background:linear-gradient(135deg,var(--accent,#00E0FF),var(--accent2,#7c5cff)) center/cover no-repeat;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:1.1rem;color:#04141a}",
      ".cc-ctxt{min-width:0;flex:1}.cc-ctxt b{display:flex;align-items:center;gap:5px;font-size:.92rem;font-weight:700}.cc-ctxt b span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      ".cc-ctxt em{display:flex;align-items:center;gap:6px;margin-top:2px;font-style:normal;font-size:.76rem;color:var(--muted,rgba(255,255,255,.6))}",
      ".cc-cacts{display:flex;gap:10px;margin-top:12px}",
      ".cc-cbtn{flex:1;padding:11px;border-radius:13px;font-family:inherit;font-weight:700;font-size:.86rem;cursor:pointer;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.08);color:var(--text,#F3F3FA)}",
      ".cc-cbtn.go{border:none;color:#04141a;background:linear-gradient(90deg,var(--accent,#00E0FF),var(--accent2,#7c5cff));box-shadow:0 8px 22px rgba(0,224,255,.25)}.cc-cbtn[disabled]{opacity:.6;cursor:default}",
      ":root[data-theme='light'] .cc-cbtn{border-color:rgba(20,20,40,.16);background:rgba(255,255,255,.6)}",
      "@media(prefers-reduced-motion:reduce){.cc-ov,.cc-av,.cc-card,.cc-pill,.cc-menu{animation:none}}",
    ].join("") }));
  }

  /* ---------- sounds (generated in the browser: original, nothing copied from any app) ---------- */
  function audioCtx() {
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    var ctx = new AC();
    try { if (ctx.state === "suspended" && ctx.resume) ctx.resume().catch(function () {}); } catch (e) {} // autoplay rules: stays silent if the browser refuses
    return ctx;
  }
  function startRing(incoming) {
    stopRing(); // one sound at a time, so quick state changes never overlap
    try {
      var ctx = audioCtx(); if (!ctx) return; S.ringAudio = ctx;
      var beep = function () {
        if (S.ringAudio !== ctx) return;
        var t = ctx.currentTime;
        [0, 0.38].forEach(function (off) {
          var o = ctx.createOscillator(), g = ctx.createGain();
          o.type = "sine"; o.frequency.value = incoming ? (off ? 520 : 440) : 425;
          g.gain.setValueAtTime(0.0001, t + off); g.gain.exponentialRampToValueAtTime(incoming ? 0.16 : 0.1, t + off + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + off + 0.3);
          o.connect(g); g.connect(ctx.destination); o.start(t + off); o.stop(t + off + 0.32);
        });
      };
      beep(); S.ringTimer = setInterval(beep, incoming ? 2000 : 3000);
      if (incoming && navigator.vibrate) navigator.vibrate([400, 200, 400, 1400]);
    } catch (e) {}
  }
  function stopRing() {
    clearInterval(S.ringTimer); S.ringTimer = 0;
    try { if (S.ringAudio) S.ringAudio.close(); } catch (e) {}
    S.ringAudio = null; try { if (navigator.vibrate) navigator.vibrate(0); } catch (e) {}
  }
  // A short, soft two-note "call ended" tone. Always stops the ringing first and never plays twice in a row.
  function endTone() {
    stopRing();
    if (Date.now() - S.endSoundAt < 700) return;
    S.endSoundAt = Date.now();
    try {
      var ctx = audioCtx(); if (!ctx) return;
      var t = ctx.currentTime + 0.02;
      [[480, 0], [340, 0.14]].forEach(function (n) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "sine"; o.frequency.value = n[0];
        g.gain.setValueAtTime(0.0001, t + n[1]); g.gain.exponentialRampToValueAtTime(0.11, t + n[1] + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + n[1] + 0.2);
        o.connect(g); g.connect(ctx.destination); o.start(t + n[1]); o.stop(t + n[1] + 0.22);
      });
      setTimeout(function () { try { ctx.close(); } catch (e) {} }, 700);
    } catch (e) {}
  }

  /* ---------- UI ---------- */
  function stackEl(id, z) {
    var st = document.getElementById(id);
    if (!st) { st = h("div", { class: "cc-stack", id: id, style: "z-index:" + z }); document.body.appendChild(st); }
    return st;
  }
  function popCard(stackId, z, peer, line, icon, acts, cardId) {
    injectCss();
    var av = h("div", { class: "cc-cav", "data-es-uid": peer.uid });
    if (peer.photo) av.style.backgroundImage = "url(" + JSON.stringify(peer.photo) + ")"; else av.textContent = ((peer.name || peer.username || "?")[0] || "?").toUpperCase();
    var nm = h("b", null, [h("span", { text: peer.name || "@" + peer.username })]);
    if (peer.verified && window.EsBadges && typeof window.EsBadges.html === "function") {
      var bx = h("span"); bx.innerHTML = window.EsBadges.html(peer, 14); if (bx.firstElementChild) nm.appendChild(bx.firstElementChild);
    }
    var sub = h("em", null, [icon ? svg(icon, 14) : null, h("span", { text: line })]);
    var card = h("div", { class: "cc-card", role: "alertdialog", "aria-label": line, "data-id": cardId || "" }, [
      h("div", { class: "cc-crow" }, [av, h("div", { class: "cc-ctxt" }, [nm, sub])]),
      h("div", { class: "cc-cacts" }, acts),
    ]);
    stackEl(stackId, z).appendChild(card);
    return { card: card, sub: sub.lastChild };
  }
  function dropCard(card) {
    if (!card) return;
    var st = card.parentNode; card.remove();
    if (st && st.classList && st.classList.contains("cc-stack") && !st.children.length) st.remove();
  }

  function mountCallPage(root, peer) {
    var ready = window.EsChats && window.EsChats.__ready ? Promise.resolve() : import("/chats.js?v=7");
    ready.then(function () {
      if (!S.ui || S.ui.root !== root || S.ui.card) return;
      if (!window.EsChats || typeof window.EsChats.showCallPage !== "function") throw new Error("Chat call page unavailable");
      return window.EsChats.showCallPage(peer, root);
    }).catch(function () {
      if (S.ui && S.ui.root === root) { notify("Couldn't open the call screen."); endCall(true, "failed"); }
    });
  }
  function removeCallPage(root) {
    if (!root) return;
    if (window.EsChats && typeof window.EsChats.clearCallPage === "function") window.EsChats.clearCallPage(root);
    else root.remove();
  }

  function showUI(mode) { // mode: "incoming" | "calling" | "active"
    injectCss();
    var c = S.call, p = c.peer;
    if (S.ui) { if (S.ui.card) dropCard(S.ui.root); else removeCallPage(S.ui.root); S.ui = null; }
    if (mode === "incoming") {
      /* The incoming call is the same glass popup the game challenges use; it sits below the browser's permission prompt. */
      var acts = [
        h("button", { type: "button", class: "cc-cbtn", "data-act": "no", onclick: declineCall }, ["Decline"]),
        h("button", { type: "button", class: "cc-cbtn go", "data-act": "yes", onclick: acceptCall }, ["Accept"]),
      ];
      var pc = popCard("ccStackIn", 9990, p, c.kind === "video" ? "Incoming video call" : "Incoming voice call", c.kind === "video" ? ICON.video : ICON.phone, acts, c.id);
      S.ui = { card: true, root: pc.card, status: pc.sub, buttons: {} };
      return;
    }
    var av = h("div", { class: "cc-av", "data-es-uid": p.uid });
    if (p.photo) av.style.backgroundImage = "url(" + JSON.stringify(p.photo) + ")"; else av.textContent = ((p.name || p.username || "?")[0] || "?").toUpperCase();
    var status = h("div", { class: "cc-status" });
    var kindEl = h("div", { class: "cc-kind", text: c.kind === "video" ? "ES TEAMS video call" : "ES TEAMS voice call" });
    var name = h("div", { class: "cc-name" }, [h("span", { class: "cc-name-text", text: p.name || "@" + p.username })]);
    if (p.verified && window.EsBadges && typeof window.EsBadges.html === "function") {
      var badgeBox = h("span");
      badgeBox.innerHTML = window.EsBadges.html(p, 18);
      var verifiedBadge = badgeBox.firstElementChild;
      if (verifiedBadge) {
        name.appendChild(verifiedBadge);
      }
    }
    var remote = h("video", { class: "cc-remote", autoplay: true, playsinline: true });
    var local = h("video", { class: "cc-local", autoplay: true, playsinline: true, muted: true });
    var audio = h("audio", { autoplay: true, playsinline: true, style: "display:none" });
    local.muted = true;
    var banners = h("div", { class: "cc-banners" });
    var top = h("div", { class: "cc-top" }, [av, name, status, kindEl, banners]);
    var bottom = h("div");
    var panel = h("div", { class: "cc-panel" }, [top, bottom]);
    var root = h("div", { class: "cc-ov in-chat " + (c.kind === "video" ? "video" : "voice"), role: "region", "aria-label": "Call with " + (p.name || p.username) }, [remote, local, audio, panel]);
    S.ui = { root: root, status: status, kindEl: kindEl, remote: remote, local: local, audio: audio, bottom: bottom, banners: banners, buttons: {}, pills: {} };
    mountCallPage(root, p);
    if (S.remote) remote.srcObject = S.remote;
    if (S.local) { local.srcObject = S.local; if (c.kind === "video") local.classList.add("on"); }
    paintControls(mode);
  }

  function ctl(key, label, icon, cls, run) {
    var b = h("button", { class: "cc-b " + (cls || ""), type: "button", "aria-label": label, title: label, onclick: run }, [svg(icon, 26)]);
    S.ui.buttons[key] = b; return b;
  }
  function paintControls(mode) {
    var u = S.ui, c = S.call; if (!u || !c || u.card) return;
    closeMenu();
    u.bottom.textContent = "";
    u.buttons = {};
    var pid = u.paint = (u.paint || 0) + 1; // a later repaint makes older async device lookups harmless
    var bar = h("div", { class: "cc-bar" });
    bar.appendChild(ctl("mute", "Mute microphone", ICON.mic, "", toggleMute));
    var t0 = S.local && S.local.getAudioTracks()[0];
    if (t0 && !t0.enabled) { u.buttons.mute.classList.add("on"); u.buttons.mute.replaceChildren(svg(ICON.micoff, 26)); }
    if (c.kind === "video") {
      bar.appendChild(ctl("cam", "Turn camera off", ICON.video, "", toggleCamera));
      var vt = S.local && S.local.getVideoTracks()[0];
      if (!vt || !vt.enabled) { u.buttons.cam.classList.add("on"); u.buttons.cam.replaceChildren(svg(ICON.videooff, 26)); u.buttons.cam.setAttribute("aria-label", "Turn camera on"); }
      navigator.mediaDevices && navigator.mediaDevices.enumerateDevices && navigator.mediaDevices.enumerateDevices().then(function (ds) {
        if (S.ui !== u || u.paint !== pid) return;
        if (ds.filter(function (d) { return d.kind === "videoinput"; }).length > 1 && !u.buttons.flip) bar.insertBefore(ctl("flip", "Switch camera", ICON.flip, "", switchCamera), u.buttons.cam.nextSibling);
        if (HTMLMediaElement.prototype.setSinkId && ds.filter(function (d) { return d.kind === "audiooutput"; }).length > 1 && !u.buttons.spk) bar.insertBefore(ctl("spk", "Change speaker", ICON.speaker, "", cycleSpeaker), u.buttons.mute.nextSibling);
      }).catch(function () {});
    } else {
      /* Either person can ask to turn this voice call into a video call; the other person has to approve. */
      if (mode === "active") bar.appendChild(ctl("upg", S.upPending ? "Waiting for approval" : "Switch to video", ICON.video, S.upPending ? "on" : "", requestVideo));
      navigator.mediaDevices && navigator.mediaDevices.enumerateDevices && navigator.mediaDevices.enumerateDevices().then(function (ds) {
        if (S.ui !== u || u.paint !== pid) return;
        if (HTMLMediaElement.prototype.setSinkId && ds.filter(function (d) { return d.kind === "audiooutput"; }).length > 1 && !u.buttons.spk) bar.insertBefore(ctl("spk", "Change speaker", ICON.speaker, "", cycleSpeaker), u.buttons.mute.nextSibling);
      }).catch(function () {});
    }
    var moreBtn = ctl("more", "More options", ICON.more, "", function (e) { e.stopPropagation(); toggleMenu(moreBtn); });
    moreBtn.setAttribute("aria-haspopup", "menu");
    bar.appendChild(h("div", { class: "cc-more" }, [moreBtn]));
    bar.appendChild(ctl("end", "End call", ICON.hang, "end", function () { endCall(); }));
    u.bottom.appendChild(bar);
  }
  function setStatus(t) { if (S.ui && S.ui.status) S.ui.status.textContent = t; }
  function setLive() { if (S.ui && !S.ui.card) { S.ui.root.classList.add("live"); } }

  /* ---- banners ---- */
  function pill(key, text, btnLabel, run, live) {
    var u = S.ui; if (!u || u.card) return;
    dropPill(key);
    var kids = [live ? h("i") : null, h("span", { text: text })];
    if (btnLabel) kids.push(h("button", { type: "button", onclick: run }, [btnLabel]));
    var n = h("div", { class: "cc-pill", role: "status" }, kids);
    u.pills[key] = n; u.banners.appendChild(n);
  }
  function dropPill(key) { var u = S.ui; if (!u || !u.pills || !u.pills[key]) return; u.pills[key].remove(); delete u.pills[key]; }

  /* ---- three-dot menu: Share screen / Switch camera ---- */
  function closeMenu() {
    if (S.menu) { S.menu.remove(); S.menu = null; }
    document.removeEventListener("pointerdown", menuAway, true);
    document.removeEventListener("keydown", menuKey, true);
  }
  function menuAway(e) { if (S.menu && !S.menu.contains(e.target) && !(S.ui && S.ui.buttons.more && S.ui.buttons.more.contains(e.target))) closeMenu(); }
  function menuKey(e) { if (e.key === "Escape") closeMenu(); }
  function canShareScreen() { return !!(navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === "function"); }
  function toggleMenu(anchor) {
    if (S.menu) return closeMenu();
    var c = S.call; if (!c || !S.ui || S.ui.card) return;
    var video = c.kind === "video";
    var items = [];
    var shareReason = !video ? "Available in video calls" : !canShareScreen() ? "Not supported on this device" : !S.pc || S.pc.connectionState !== "connected" ? "Available once connected" : "";
    items.push({
      icon: S.sharing ? ICON.screenoff : ICON.screen, label: S.sharing ? "Stop sharing" : "Share screen", note: S.sharing ? "Go back to your camera" : shareReason,
      off: !S.sharing && !!shareReason, msg: shareReason === "Available in video calls" ? "Screen sharing is only available in video calls." : shareReason === "Not supported on this device" ? "Screen sharing isn't supported on this device or browser." : "Screen sharing is available once the call connects.",
      run: function () { if (S.sharing) stopShare(); else startShare(); },
    });
    items.push({
      icon: ICON.camflip, label: "Switch camera", note: video ? "" : "Available in video calls", off: !video,
      msg: "Camera switching is only available in video calls.", run: switchCamera,
    });
    var menu = h("div", { class: "cc-menu", role: "menu" });
    items.forEach(function (it) {
      menu.appendChild(h("button", { class: "cc-mi" + (it.off ? " dis" : ""), type: "button", role: "menuitem", "aria-disabled": it.off ? "true" : "false", onclick: function () {
        closeMenu();
        if (it.off) return notify(it.msg);
        it.run();
      } }, [svg(it.icon, 22), h("span", null, [it.label, it.note ? h("small", { text: it.note }) : null])]));
    });
    anchor.parentNode.appendChild(menu);
    S.menu = menu;
    setTimeout(function () { document.addEventListener("pointerdown", menuAway, true); document.addEventListener("keydown", menuKey, true); }, 0);
  }

  function toggleMute() {
    if (!S.local) return;
    var t = S.local.getAudioTracks()[0]; if (!t) return;
    t.enabled = !t.enabled;
    var b = S.ui.buttons.mute; b.classList.toggle("on", !t.enabled);
    b.replaceChildren(svg(t.enabled ? ICON.mic : ICON.micoff, 26)); b.setAttribute("aria-label", t.enabled ? "Mute microphone" : "Unmute microphone");
  }
  /* Turning the camera off is the way back to voice-only: no approval is needed, and the call keeps running. */
  function toggleCamera() {
    if (!S.local) return;
    var t = S.local.getVideoTracks()[0]; if (!t) return;
    t.enabled = !t.enabled;
    var b = S.ui.buttons.cam; b.classList.toggle("on", !t.enabled);
    b.replaceChildren(svg(t.enabled ? ICON.video : ICON.videooff, 26)); b.setAttribute("aria-label", t.enabled ? "Turn camera off" : "Turn camera on");
    S.ui.local.classList.toggle("on", t.enabled || S.sharing);
    signalQ("camera", { on: t.enabled });
  }
  function camTrack() { return S.local && S.local.getVideoTracks()[0]; }
  function switchCamera() {
    var c = S.call;
    if (!c || c.kind !== "video" || !S.local) return notify("Camera switching is only available in video calls.");
    var md = navigator.mediaDevices;
    if (!md || !md.enumerateDevices) return notify("Switching cameras isn't supported on this device.");
    var old = camTrack();
    md.enumerateDevices().then(function (ds) {
      var cams = ds.filter(function (d) { return d.kind === "videoinput"; });
      if (cams.length < 2) { notify("No other camera was found on this device."); return; }
      var curId = old && old.getSettings ? old.getSettings().deviceId : "";
      var idx = -1; cams.forEach(function (d, i) { if (d.deviceId && d.deviceId === curId) idx = i; });
      var next = cams[(idx + 1) % cams.length];
      var rear = /back|rear|environment/i.test(next.label || "");
      var wantFacing = next.label ? (rear ? "environment" : "user") : (S.facing === "user" ? "environment" : "user");
      var enabled = old ? old.enabled : true;
      if (old) old.stop(); // some phones cannot open two cameras at once
      var constraints = { video: next.deviceId ? { deviceId: { exact: next.deviceId } } : { facingMode: wantFacing } };
      return md.getUserMedia(constraints).catch(function () { return md.getUserMedia({ video: { facingMode: wantFacing } }); }).then(function (ns) {
        var nt = ns.getVideoTracks()[0]; nt.enabled = enabled;
        if (old) S.local.removeTrack(old);
        S.local.addTrack(nt);
        S.facing = wantFacing;
        if (S.vSender && !S.sharing) S.vSender.replaceTrack(nt).catch(function () {});
        if (S.ui && !S.sharing) { S.ui.local.srcObject = S.local; S.ui.local.style.transform = S.facing === "user" ? "scaleX(-1)" : "none"; }
      }).catch(function () {
        // Put the old camera back so the call is not left without video.
        return md.getUserMedia({ video: { facingMode: S.facing } }).then(function (ns) {
          var rt = ns.getVideoTracks()[0]; rt.enabled = enabled;
          if (old) { try { S.local.removeTrack(old); } catch (e) {} }
          S.local.addTrack(rt); if (S.vSender && !S.sharing) S.vSender.replaceTrack(rt).catch(function () {});
        }).catch(function () {}).then(function () { notify("Couldn't switch cameras."); });
      });
    }).catch(function () { notify("Couldn't switch cameras."); });
  }
  var spkIdx = 0;
  function cycleSpeaker() {
    navigator.mediaDevices.enumerateDevices().then(function (ds) {
      var outs = ds.filter(function (d) { return d.kind === "audiooutput"; }); if (!outs.length) return;
      spkIdx = (spkIdx + 1) % outs.length;
      S.ui.remote.setSinkId(outs[spkIdx].deviceId).then(function () { notify("Audio: " + (outs[spkIdx].label || "Speaker")); }).catch(function () { notify("Couldn't change the speaker."); });
    });
  }

  /* ---------- screen sharing (video calls only) ---------- */
  function startShare() {
    var c = S.call;
    if (!c || c.kind !== "video" || !S.pc) return notify("Screen sharing is only available in video calls.");
    if (S.sharing) return;
    if (!canShareScreen()) return notify("Screen sharing isn't supported on this device or browser.");
    var id = c.id;
    navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 15, max: 30 } }, audio: false }).then(function (ds) {
      var t = ds.getVideoTracks()[0];
      if (!t || !S.call || S.call.id !== id || S.call.kind !== "video" || !S.pc) { ds.getTracks().forEach(function (x) { x.stop(); }); return; }
      S.screen = ds; S.sharing = true;
      t.addEventListener("ended", function () { if (S.screen === ds) stopShare(); }); // the browser's own "Stop sharing" control
      var send = S.vSender ? S.vSender.replaceTrack(t) : Promise.resolve().then(function () { S.vSender = S.pc.addTrack(t, ds); });
      return send.then(function () {
        signalQ("screen", { on: true });
        if (S.ui) {
          S.ui.root.classList.add("sharing"); S.ui.local.srcObject = ds; S.ui.local.style.transform = "none"; S.ui.local.classList.add("on");
          pill("share", "You're sharing your screen", "Stop", stopShare, true);
        }
      });
    }).catch(function (e) {
      if (S.screen) { S.screen.getTracks().forEach(function (x) { x.stop(); }); S.screen = null; }
      S.sharing = false;
      var n = String((e && e.name) || "");
      if (/NotAllowed|Permission|Abort/i.test(n)) notify("Screen sharing was cancelled or isn't allowed.");
      else if (/NotSupported|TypeError/i.test(n)) notify("Screen sharing isn't supported on this device or browser.");
      else notify("Couldn't start screen sharing.");
    });
  }
  function stopShare() {
    if (!S.sharing) return;
    S.sharing = false;
    var ds = S.screen; S.screen = null;
    var cam = camTrack();
    var restore = S.vSender ? S.vSender.replaceTrack(cam || null) : Promise.resolve();
    if (ds) ds.getTracks().forEach(function (x) { x.stop(); });
    restore.catch(function () {}).then(function () {
      if (!S.call) return;
      signalQ("screen", { on: false });
      if (S.ui) {
        S.ui.root.classList.remove("sharing"); dropPill("share");
        S.ui.local.srcObject = S.local; S.ui.local.style.transform = S.facing === "user" ? "scaleX(-1)" : "none";
        S.ui.local.classList.toggle("on", !!(cam && cam.enabled));
      }
    });
  }

  /* ---------- voice to video (the other person must approve) ---------- */
  function requestVideo() {
    var c = S.call;
    if (!c || c.kind !== "voice" || !S.pc) return;
    if (S.upPending) return notify("Still waiting for a reply to your video request.");
    sigRaw("video-request").then(function () {
      S.upPending = true;
      clearTimeout(S.upTimer); S.upTimer = setTimeout(function () { endPending("Your video request expired."); }, 31000);
      pill("req", "Waiting for " + firstName(c.peer) + " to accept video\u2026", "Cancel", function () { sigRaw("video-cancel").catch(function () {}); endPending(); }, false);
      paintControls("active");
    }).catch(function (e) { notify(e && e.message ? e.message : "Couldn't send the video request."); });
  }
  function endPending(msg) {
    clearTimeout(S.upTimer); S.upTimer = 0;
    var was = S.upPending; S.upPending = false; dropPill("req");
    if (was && S.ui && !S.ui.card && S.call && S.call.kind === "voice") paintControls("active");
    if (msg) notify(msg);
  }
  function firstName(p) { return ((p && p.name) || "").split(" ")[0] || (p && p.username ? "@" + p.username : "They"); }
  function showUpgradeCard() {
    var c = S.call; if (!c || S.upCard) return;
    var nm = (c.peer && (c.peer.name || "@" + c.peer.username)) || "Your contact";
    var done = function (kind) { dropCard(S.upCard); S.upCard = null; sigRaw(kind).catch(function () {}); };
    var acts = [
      h("button", { type: "button", class: "cc-cbtn", onclick: function () { done("video-decline"); } }, ["Decline"]),
      h("button", { type: "button", class: "cc-cbtn go", onclick: function () { done("video-accept"); } }, ["Accept"]),
    ];
    var pc = popCard("ccStackUp", 2147483200, c.peer, nm + " wants to switch this voice call to video.", ICON.video, acts, "upgrade");
    S.upCard = pc.card;
    pc.sub.parentNode.style.alignItems = "flex-start"; pc.sub.parentNode.style.lineHeight = "1.35";
  }
  function dropUpgradeCard() { if (S.upCard) { dropCard(S.upCard); S.upCard = null; } }
  // Both sides run this once the server confirms the approval. The peer connection and the audio are kept.
  function upgradeToVideo() {
    var c = S.call; if (!c || c.kind === "video") return;
    c.kind = "video"; S.remoteCam = false;
    dropUpgradeCard(); endPending();
    if (S.ui && !S.ui.card) {
      S.ui.root.classList.remove("voice"); S.ui.root.classList.add("video", "rcamoff");
      if (S.ui.kindEl) S.ui.kindEl.textContent = "ES TEAMS video call";
    }
    paintControls("active");
    navigator.mediaDevices.getUserMedia({ video: { facingMode: S.facing, width: { ideal: 1280 }, height: { ideal: 720 } } }).then(function (vs) {
      var vt = vs.getVideoTracks()[0];
      if (!S.call || !S.pc) { vt.stop(); return; }
      S.local.addTrack(vt);
      var sender = S.pc.addTrack(vt, S.local); // renegotiates on the same connection
      if (sender) S.vSender = sender;
      if (S.ui) { S.ui.local.srcObject = S.local; S.ui.local.classList.add("on"); }
      paintControls("active");
      signalQ("camera", { on: true });
    }).catch(function () {
      notify("Couldn't turn on your camera. You can still see the other person.");
      signalQ("camera", { on: false });
    });
  }

  /* ---------- media + peer connection ---------- */
  function getMedia(kind) {
    var constraints = { audio: { echoCancellation: true, noiseSuppression: true }, video: kind === "video" ? { facingMode: S.facing, width: { ideal: 1280 }, height: { ideal: 720 } } : false };
    /* The same permission explainer the multiplayer games show before the microphone prompt. */
    return import("/permission-gate.js").then(function (g) {
      return g.requestMedia(constraints, { kind: kind === "video" ? "camera" : "microphone", title: kind === "video" ? "Use your camera and microphone" : "Use your microphone", reason: "ES TEAMS only uses your microphone" + (kind === "video" ? " and camera" : "") + " during the call." });
    });
  }
  function mediaError(e) {
    var n = String((e && e.name) || "");
    if (n === "PermissionGateError" && e.message) return e.message;
    if (/NotAllowed|Permission|denied/i.test(n)) return "Microphone or camera access is blocked. Allow it in your browser settings to call.";
    if (/NotFound|Overconstrained/i.test(n)) return "No microphone or camera was found.";
    return "Couldn't access your microphone or camera.";
  }
  // Signals that the UI waits on (they can be refused, e.g. a video request that expired).
  function sigRaw(type, data) { return api("/api/chats/call/signal", { id: S.call.id, type: type, data: data }); }
  // Offers, answers and ICE go through one queue so the other side always receives them in the order they were made.
  function signalQ(type, data) {
    if (!S.call) return Promise.resolve();
    var id = S.call.id;
    S.chain = S.chain.then(function () {
      if (!S.call || S.call.id !== id) return;
      return api("/api/chats/call/signal", { id: id, type: type, data: data }).catch(function () {});
    });
    return S.chain;
  }

  function makePC() {
    var id = S.call.id;
    return fetchConfig(id).then(function (cfg) {
      if (!S.call || S.call.id !== id) return;
      var pc = new RTCPeerConnection({ iceServers: cfg.iceServers || [] });
      S.pc = pc; S.rdSet = false; S.negOn = false; S.makingOffer = false; S.ignoreOffer = false; S.vSender = null;
      S.polite = S.call.role === "callee"; // the caller wins a clash of simultaneous offers
      S.local.getTracks().forEach(function (t) { var snd = pc.addTrack(t, S.local); if (t.kind === "video") S.vSender = snd; });
      pc.onicecandidate = function (e) { if (e.candidate) signalQ("ice", e.candidate.toJSON()); };
      pc.onnegotiationneeded = function () { if (S.pc === pc && S.negOn) negotiate(pc, false); };
      pc.ontrack = function (e) {
        S.remote = e.streams[0] || S.remote || new MediaStream([e.track]);
        if (e.track.kind === "video" && S.ui && !S.ui.card && S.remoteCam) S.ui.root.classList.remove("rcamoff");
        if (S.ui && !S.ui.card) {
          S.ui.remote.srcObject = S.remote; var p = S.ui.remote.play(); if (p && p.catch) p.catch(function () {});
          S.ui.audio.srcObject = S.remote;
          var ap = S.ui.audio.play();
          if (ap && ap.catch) ap.catch(function () {
            /* autoplay blocked: resume on the next tap, as the game voice chat does */
            var again = function () { document.removeEventListener("pointerdown", again, true); if (S.ui && !S.ui.card) S.ui.audio.play().catch(function () {}); };
            document.addEventListener("pointerdown", again, true);
          });
        }
      };
      pc.onconnectionstatechange = function () {
        if (S.pc !== pc) return;
        var st = pc.connectionState;
        if (st === "connected") {
          clearTimeout(S.restartTimer); clearTimeout(S.connTimer); S.restarts = 0; setLive(); if (!S.timer) setStatus("00:00"); beginTimer();
          if (S.call && !S.call.connectedSent) { S.call.connectedSent = true; signalQ("connected"); }
        }
        else if (st === "connecting") { if (!S.timer) setStatus("Connecting\u2026"); }
        else if (st === "disconnected") { setStatus("Reconnecting\u2026"); scheduleRecovery(pc, 4000); }
        else if (st === "failed") scheduleRecovery(pc, 0);
      };
      // An answered call that never connects is closed as failed, with a clear message.
      clearTimeout(S.connTimer);
      S.connTimer = setTimeout(function () {
        if (S.pc === pc && pc.connectionState !== "connected") { notify("Couldn't connect the call. Check your connection and try again."); endCall(true, "failed"); }
      }, 35000);
    });
  }
  function fetchConfig(id) {
    return api("/api/chats/call/config?id=" + encodeURIComponent(id)).catch(function () { // one quick retry on a network blip
      return new Promise(function (r) { setTimeout(r, 700); }).then(function () { return api("/api/chats/call/config?id=" + encodeURIComponent(id)); });
    });
  }
  /* Offer / answer with "perfect negotiation": either side can renegotiate (video upgrade, ICE restart) without clashing. */
  function negotiate(pc, restart) {
    if (S.makingOffer || S.pc !== pc) return Promise.resolve();
    S.makingOffer = true;
    return pc.createOffer(restart ? { iceRestart: true } : undefined).then(function (o) {
      if (pc.signalingState !== "stable" || S.pc !== pc) return;
      var sent = signalQ("offer", { type: o.type, sdp: o.sdp }); // queued first, so candidates follow the offer
      return pc.setLocalDescription(o).then(function () { return sent; });
    }).catch(function () {}).then(function () { S.makingOffer = false; });
  }
  function onRemoteOffer(desc) {
    var pc = S.pc; if (!pc) return;
    var collision = S.makingOffer || pc.signalingState !== "stable";
    S.ignoreOffer = !S.polite && collision;
    if (S.ignoreOffer) return;
    var first = !S.negOn;
    (collision ? pc.setLocalDescription({ type: "rollback" }) : Promise.resolve())
      .then(function () { return pc.setRemoteDescription(desc); })
      .then(function () { S.rdSet = true; flushIce(); return pc.createAnswer(); })
      .then(function (ans) { var sent = signalQ("answer", { type: ans.type, sdp: ans.sdp }); return pc.setLocalDescription(ans).then(function () { return sent; }); })
      .then(function () { S.negOn = true; })
      .catch(function () { if (first && S.pc === pc) { notify("Couldn't connect the call. Check your connection and try again."); endCall(true, "failed"); } });
  }
  function onRemoteAnswer(desc) {
    var pc = S.pc; if (!pc || pc.signalingState !== "have-local-offer") return;
    pc.setRemoteDescription(desc).then(function () { S.rdSet = true; S.negOn = true; flushIce(); }).catch(function () {});
  }
  /* A dropped connection gets a few ICE restarts (started by the caller) before the call is given up. */
  function restartIce(pc) {
    if (!S.call || S.call.role !== "caller" || (S.restarts || 0) >= 3) return false;
    S.restarts = (S.restarts || 0) + 1;
    negotiate(pc, true);
    return true;
  }
  function scheduleRecovery(pc, delay) {
    clearTimeout(S.restartTimer);
    S.restartTimer = setTimeout(function () {
      if (S.pc !== pc || pc.connectionState === "connected") return;
      if (restartIce(pc)) { scheduleRecovery(pc, 8000); return; }
      if (S.call && S.call.role === "caller") { notify("The call couldn't connect. Your network may block direct calls."); endCall(true, "failed"); return; }
      S.restartTimer = setTimeout(function () { if (S.pc === pc && pc.connectionState !== "connected") { notify("The call lost its connection."); endCall(true, "failed"); } }, 12000);
    }, delay);
  }
  function beginTimer() {
    if (S.timer) return;
    S.startedAt = Date.now();
    S.timer = setInterval(function () { setStatus(fmt((Date.now() - S.startedAt) / 1000)); }, 500);
  }
  function addIce(cand) {
    if (!S.pc || !S.rdSet) { S.ice.push(cand); return; }
    S.pc.addIceCandidate(cand).catch(function () {});
  }
  function flushIce() { var q = S.ice; S.ice = []; q.forEach(function (c) { if (S.pc) S.pc.addIceCandidate(c).catch(function () {}); }); }

  /* ---------- flows ---------- */
  function start(peer, kind) {
    if (S.call) return notify("You're already in a call.");
    var me = null; try { me = JSON.parse(sessionStorage.getItem("es_me") || "null"); } catch (e) {}
    if (me && me.verified === false && !me.isAdmin) return premiumRedirect();
    if (!window.RTCPeerConnection) return notify("Calls aren't supported in this browser.");
    var media;
    return getMedia(kind).then(function (m) { media = m; return api("/api/chats/call/invite", { to: peer.uid, kind: kind }); }).then(function (d) {
      S.local = media; S.call = { id: d.id, peer: Object.assign({}, peer, d.callee || {}), kind: kind, role: "caller" };
      showUI("calling"); setStatus("Calling\u2026"); startRing(false);
      // Safety net: if every live event is lost, the attempt still ends on its own shortly after the server's timeout.
      var cid = d.id;
      S.call.failsafe = setTimeout(function () { if (S.call && S.call.id === cid && !S.pc) { api("/api/chats/call/end", { id: cid }).catch(function () {}); cleanup("No answer", true); } }, (d.timeoutMs || 60000) + 6000);
    }).catch(function (e) {
      if (media) media.getTracks().forEach(function (t) { t.stop(); });
      if (e && e.status === 402) return premiumRedirect();
      if (e && e.status) return notify(e.message);
      notify(mediaError(e));
    });
  }

  function onIncoming(d) {
    if (S.call) return; // the server already prevents double calls, and a re-sent invitation for the same call is ignored
    if (document.querySelector('.cc-card[data-id="' + d.id + '"]')) return;
    S.call = { id: d.id, peer: d.from, kind: d.kind, role: "callee" };
    showUI("incoming"); startRing(true);
    S.call.timeout = setTimeout(function () { if (S.call && S.call.id === d.id && !S.pc) cleanup("Missed call"); }, (d.ringMs || 45000) + 1500);
    // The call is on screen: this confirmation is what turns the caller's "Calling..." into "Ringing...".
    api("/api/chats/call/presented", { id: d.id }).catch(function (e) { if (e && e.status === 404 && S.call && S.call.id === d.id && !S.pc) cleanup(""); });
  }

  function acceptCall() {
    var c = S.call; if (!c || c.accepting) return;
    c.accepting = true;
    if (S.ui && S.ui.card) S.ui.root.querySelectorAll("button").forEach(function (b) { b.disabled = true; });
    stopRing(); setStatus("Connecting\u2026");
    getMedia(c.kind).then(function (m) {
      if (!S.call || S.call.id !== c.id) { m.getTracks().forEach(function (t) { t.stop(); }); throw Object.assign(new Error("gone"), { status: 404, message: "This call has ended." }); }
      S.local = m;
      showUI("active"); setStatus("Connecting\u2026");
      return makePC();
    }).then(function () { return api("/api/chats/call/accept", { id: c.id }); }).catch(function (e) {
      if (!(e && e.message === "This call has ended.")) { notify(e && e.status ? e.message : mediaError(e)); api("/api/chats/call/decline", { id: c.id }).catch(function () {}); }
      if (S.call && S.call.id === c.id) cleanup("");
    });
  }
  function declineCall() { var c = S.call; if (!c) return; api("/api/chats/call/decline", { id: c.id }).catch(function () {}); cleanup("", false); }
  function endCall(silent, reason) {
    var c = S.call; if (!c) return;
    api("/api/chats/call/end", { id: c.id, reason: reason || "hangup" }).catch(function () {});
    cleanup(silent ? "" : "Call ended", true);
  }

  // `sound`: play the short end-of-call tone (not for a call that never started or was answered on another device).
  function cleanup(msg, sound) {
    stopRing(); closeMenu(); dropUpgradeCard();
    clearInterval(S.timer); S.timer = 0; clearTimeout(S.restartTimer); clearTimeout(S.connTimer); clearTimeout(S.upTimer); S.restarts = 0;
    var c = S.call; S.call = null;
    if (c && c.timeout) clearTimeout(c.timeout);
    if (c && c.failsafe) clearTimeout(c.failsafe);
    try { if (S.pc) { S.pc.onconnectionstatechange = null; S.pc.onnegotiationneeded = null; S.pc.onicecandidate = null; S.pc.ontrack = null; S.pc.close(); } } catch (e) {}
    S.pc = null; S.rdSet = false; S.ice = []; S.negOn = false; S.makingOffer = false; S.vSender = null; S.chain = Promise.resolve();
    if (S.screen) S.screen.getTracks().forEach(function (t) { t.stop(); });
    S.screen = null; S.sharing = false; S.remoteShare = false; S.remoteCam = true; S.upPending = false;
    [S.local, S.remote].forEach(function (s) { if (s) s.getTracks().forEach(function (t) { t.stop(); }); });
    S.local = null; S.remote = null;
    var ui = S.ui; S.ui = null;
    if (c && sound) endTone();
    if (ui) {
      if (ui.card) dropCard(ui.root);
      else if (msg) { ui.status.textContent = msg; ui.bottom.textContent = ""; ui.banners.textContent = ""; ui.root.classList.remove("live"); setTimeout(function () { removeCallPage(ui.root); }, 1400); }
      else removeCallPage(ui.root);
    }
  }

  function handle(d) {
    if (!d || d.t !== "call") return;
    var c = S.call;
    switch (d.ev) {
      case "incoming": return onIncoming(d);
      case "ringing":
        if (!c || c.id !== d.id || c.role !== "caller" || S.pc) return;
        setStatus("Ringing\u2026");
        return;
      case "calling":
        if (!c || c.id !== d.id || c.role !== "caller" || S.pc) return;
        setStatus("Calling\u2026");
        return;
      case "accepted":
        if (!c || c.id !== d.id || c.role !== "caller" || S.pc) return;
        stopRing(); clearTimeout(c.failsafe); setStatus("Connecting\u2026"); paintControls("active");
        makePC().then(function () { return negotiate(S.pc, false); })
          .catch(function () { notify("Couldn't start the call."); endCall(true, "failed"); });
        return;
      case "answered":
        if (c && c.id === d.id && c.role === "callee" && !S.pc && !S.local) cleanup(""); // answered on another device
        return;
      case "signal":
        if (!c || c.id !== d.id) return;
        if (d.type === "offer" && S.pc) onRemoteOffer(d.data);
        else if (d.type === "answer" && S.pc) onRemoteAnswer(d.data);
        else if (d.type === "ice") { if (!S.ignoreOffer) addIce(d.data); }
        else if (d.type === "camera") {
          S.remoteCam = !!(d.data && d.data.on);
          if (S.ui && !S.ui.card) S.ui.root.classList.toggle("rcamoff", !S.remoteCam && !S.remoteShare);
        }
        else if (d.type === "screen") {
          S.remoteShare = !!(d.data && d.data.on);
          if (S.ui && !S.ui.card) {
            S.ui.root.classList.toggle("rshare", S.remoteShare);
            S.ui.root.classList.toggle("rcamoff", !S.remoteCam && !S.remoteShare);
            if (S.remoteShare) pill("rshare", firstName(c.peer) + " is sharing their screen", "", null, true); else dropPill("rshare");
          }
        }
        else if (d.type === "video-request") { if (c.kind === "voice") showUpgradeCard(); }
        else if (d.type === "video-upgraded") upgradeToVideo();
        else if (d.type === "video-decline") endPending(firstName(c.peer) + " declined the video request.");
        else if (d.type === "video-cancel") dropUpgradeCard();
        else if (d.type === "video-expired") { dropUpgradeCard(); if (S.upPending) endPending(firstName(c.peer) + " didn't reply to the video request."); }
        return;
      case "ended": {
        if (!c || c.id !== d.id) return;
        var mine = c.role === "caller", msg = "Call ended", sound = true;
        if (d.status === "missed") msg = mine ? "No answer" : "Missed call";
        else if (d.status === "declined") msg = "Call declined";
        else if (d.status === "cancelled") { msg = mine ? "Call cancelled" : ""; }
        else if (d.status === "failed") msg = "Call failed";
        else if (d.reason === "disconnected") msg = "Call ended (connection lost)";
        cleanup(msg, sound);
        if (d.status === "missed" && !mine) notify("Missed " + (c.kind === "video" ? "video" : "voice") + " call from " + (c.peer.name || "@" + c.peer.username));
        else if (d.status === "cancelled" && !mine) notify((c.peer.name || "@" + c.peer.username) + " cancelled the call");
        return;
      }
      default:
    }
  }

  window.addEventListener("es-chat", function (ev) { if (ev.detail && ev.detail.t === "call" && !ev.detail.__direct) handle(ev.detail); });
  window.addEventListener("pagehide", function () {
    if (S.call && navigator.sendBeacon) { try { navigator.sendBeacon("/api/chats/call/end", new Blob([JSON.stringify({ id: S.call.id })], { type: "application/json" })); } catch (e) {} }
  });

  window.EsCalls = { start: start, handle: handle, active: function () { return !!S.call; }, __ready: true };
})();
