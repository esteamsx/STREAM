/* ES TEAMS chat calls: real WebRTC voice and video.
 *
 * Media goes peer to peer. The ES TEAMS server only relays the offer / answer / ICE messages over the
 * live chat stream and enforces the rules (Premium to start, friends only, one call at a time).
 * Loaded on demand: when someone starts a call, or when an incoming call arrives on any page.
 */
(function () {
  "use strict";
  if (window.EsCalls && window.EsCalls.__ready) return;

  var S = { call: null, pc: null, local: null, remote: null, ui: null, ice: [], timer: 0, startedAt: 0, ringTimer: 0, ringAudio: null, facing: "user", endTimer: 0, rdSet: false };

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
      ".cc-ov{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:max(46px,env(safe-area-inset-top,0px)) 20px calc(34px + env(safe-area-inset-bottom,0px));color:#F3F3FA;font-family:var(--font-body,'Inter',-apple-system,sans-serif);",
      "background:radial-gradient(120% 70% at 50% 0%,rgba(124,92,255,.1),transparent 60%),radial-gradient(90% 60% at 50% 100%,rgba(0,224,255,.05),transparent 60%),rgba(10,10,15,.34);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);animation:ccIn .5s cubic-bezier(.34,1.3,.64,1)}",
      ".cc-ov *{box-sizing:border-box}",
      ".cc-remote{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#000;display:none}",
      ".cc-ov.video.live .cc-remote{display:block}",
      ".cc-local{position:absolute;right:16px;top:max(16px,env(safe-area-inset-top,0px));width:104px;height:148px;border-radius:16px;object-fit:cover;background:#111;border:1px solid rgba(255,255,255,.3);box-shadow:0 8px 24px rgba(0,0,0,.45);transform:scaleX(-1);display:none;z-index:3}",
      ".cc-ov.video .cc-local.on{display:block}",
      ".cc-top{position:relative;z-index:2;text-align:center;margin-top:34px;text-shadow:0 1px 8px rgba(0,0,0,.5)}",
      ".cc-ov.video.live .cc-top{margin-top:0;align-self:flex-start;text-align:left}",
      ".cc-av{width:132px;height:132px;margin:0 auto 18px;border-radius:50%;background:rgba(255,255,255,.12) center/cover no-repeat;display:flex;align-items:center;justify-content:center;font-size:3rem;font-weight:800;color:var(--accent,#00E0FF);animation:ccPulse 1.8s infinite}",
      ".cc-av:has(.esbr){margin-bottom:92px!important}",
      ".cc-ov.live .cc-av{animation:none}.cc-ov.video.live .cc-av{display:none}",
      ".cc-name{display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;max-width:calc(100vw - 40px);margin:0 auto;font-size:1.5rem;line-height:1.2;font-weight:800;font-family:var(--font-head,inherit);text-align:center;position:relative;z-index:4}",
      ".cc-name-text{min-width:0;max-width:100%;overflow-wrap:anywhere}",
      ".cc-name .es-vb{display:block;width:18px;height:18px;margin-left:0!important;flex:none}",
      ".cc-ov.video.live .cc-name{justify-content:flex-start;margin-left:0;margin-right:0;text-align:left}",
      ".cc-status{margin-top:6px;font-size:.95rem;color:#c9d0e2;font-variant-numeric:tabular-nums}",
      ".cc-kind{margin-top:4px;font-size:.78rem;color:#9aa6c4;letter-spacing:.04em;text-transform:uppercase}",
      ".cc-bar{position:relative;z-index:2;display:flex;gap:16px;align-items:center;justify-content:center;flex-wrap:wrap;padding:14px 18px;border-radius:30px;background:linear-gradient(155deg,rgba(255,255,255,.16),rgba(255,255,255,.04)),rgba(30,30,44,.55);border:1px solid rgba(255,255,255,.2);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);box-shadow:0 10px 34px rgba(0,0,0,.4)}",
      ".cc-b{width:58px;height:58px;border-radius:50%;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.12);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;transition:transform .25s cubic-bezier(.34,1.45,.64,1),background .2s}",
      ".cc-b:active{transform:scale(.88)}.cc-b.on{background:#fff;color:#14141C}",
      ".cc-b.end{background:#FF3B5C;border-color:#FF3B5C;transform:none}.cc-b.end svg{transform:rotate(0)}.cc-b.end:active{transform:scale(.9)}",
      ".cc-b.ok{background:#22c55e;border-color:#22c55e}",
      ".cc-in{display:flex;gap:56px;align-items:center;justify-content:center;position:relative;z-index:2}",
      ".cc-in .cc-b{width:68px;height:68px}",
      ".cc-lbl{margin-top:8px;font-size:.75rem;text-align:center;color:#c9d0e2}",
      "@media(prefers-reduced-motion:reduce){.cc-ov,.cc-av{animation:none}}",
    ].join("") }));
  }

  /* ---------- ringtone (generated, no asset) ---------- */
  function startRing(incoming) {
    stopRing();
    try {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      var ctx = new AC(); S.ringAudio = ctx;
      var beep = function () {
        if (!S.ringAudio) return;
        var t = ctx.currentTime;
        [0, 0.38].forEach(function (off) {
          var o = ctx.createOscillator(), g = ctx.createGain();
          o.type = "sine"; o.frequency.value = incoming ? (off ? 520 : 440) : 425;
          g.gain.setValueAtTime(0.0001, t + off); g.gain.exponentialRampToValueAtTime(0.18, t + off + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + off + 0.3);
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

  /* ---------- UI ---------- */
  function showUI(mode) { // mode: "incoming" | "calling" | "active"
    injectCss();
    var c = S.call, p = c.peer;
    if (S.ui) S.ui.root.remove();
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
    var top = h("div", { class: "cc-top" }, [av, name, status, kindEl]);
    var bottom = h("div");
    var root = h("div", { class: "cc-ov " + (c.kind === "video" ? "video" : "voice"), role: "dialog", "aria-modal": "true", "aria-label": "Call with " + (p.name || p.username) }, [remote, local, audio, top, bottom]);
    document.body.appendChild(root);
    S.ui = { root: root, status: status, remote: remote, local: local, audio: audio, bottom: bottom, buttons: {} };
    if (S.remote) remote.srcObject = S.remote;
    if (S.local) { local.srcObject = S.local; if (c.kind === "video") local.classList.add("on"); }
    paintControls(mode);
  }

  function ctl(key, label, icon, cls, run) {
    var b = h("button", { class: "cc-b " + (cls || ""), type: "button", "aria-label": label, title: label, onclick: run }, [svg(icon, 26)]);
    S.ui.buttons[key] = b; return b;
  }
  function paintControls(mode) {
    var u = S.ui, c = S.call; if (!u) return;
    u.bottom.textContent = "";
    u.buttons = {};
    if (mode === "incoming") {
      setStatus("Incoming " + (c.kind === "video" ? "video" : "voice") + " call");
      var dec = h("div", null, [ctl("decline", "Decline", ICON.hang, "end", declineCall), h("div", { class: "cc-lbl", text: "Decline" })]);
      var acc = h("div", null, [ctl("accept", "Accept", c.kind === "video" ? ICON.video : ICON.phone, "ok", acceptCall), h("div", { class: "cc-lbl", text: "Accept" })]);
      u.bottom.appendChild(h("div", { class: "cc-in" }, [dec, acc]));
      return;
    }
    var bar = h("div", { class: "cc-bar" });
    bar.appendChild(ctl("mute", "Mute microphone", ICON.mic, "", toggleMute));
    if (c.kind === "video") {
      bar.appendChild(ctl("cam", "Turn camera off", ICON.video, "", toggleCamera));
      navigator.mediaDevices && navigator.mediaDevices.enumerateDevices && navigator.mediaDevices.enumerateDevices().then(function (ds) {
        if (S.ui !== u) return;
        if (ds.filter(function (d) { return d.kind === "videoinput"; }).length > 1) bar.insertBefore(ctl("flip", "Switch camera", ICON.flip, "", switchCamera), u.buttons.cam.nextSibling);
        if (HTMLMediaElement.prototype.setSinkId && ds.filter(function (d) { return d.kind === "audiooutput"; }).length > 1) bar.insertBefore(ctl("spk", "Change speaker", ICON.speaker, "", cycleSpeaker), u.buttons.mute.nextSibling);
      }).catch(function () {});
    } else {
      navigator.mediaDevices && navigator.mediaDevices.enumerateDevices && navigator.mediaDevices.enumerateDevices().then(function (ds) {
        if (S.ui !== u) return;
        if (HTMLMediaElement.prototype.setSinkId && ds.filter(function (d) { return d.kind === "audiooutput"; }).length > 1) bar.insertBefore(ctl("spk", "Change speaker", ICON.speaker, "", cycleSpeaker), u.buttons.mute.nextSibling);
      }).catch(function () {});
    }
    bar.appendChild(ctl("end", "End call", ICON.hang, "end", function () { endCall(); }));
    u.bottom.appendChild(bar);
  }
  function setStatus(t) { if (S.ui) S.ui.status.textContent = t; }
  function setLive() { if (S.ui) { S.ui.root.classList.add("live"); } }

  function toggleMute() {
    if (!S.local) return;
    var t = S.local.getAudioTracks()[0]; if (!t) return;
    t.enabled = !t.enabled;
    var b = S.ui.buttons.mute; b.classList.toggle("on", !t.enabled);
    b.replaceChildren(svg(t.enabled ? ICON.mic : ICON.micoff, 26)); b.setAttribute("aria-label", t.enabled ? "Mute microphone" : "Unmute microphone");
  }
  function toggleCamera() {
    if (!S.local) return;
    var t = S.local.getVideoTracks()[0]; if (!t) return;
    t.enabled = !t.enabled;
    var b = S.ui.buttons.cam; b.classList.toggle("on", !t.enabled);
    b.replaceChildren(svg(t.enabled ? ICON.video : ICON.videooff, 26)); b.setAttribute("aria-label", t.enabled ? "Turn camera off" : "Turn camera on");
    S.ui.local.classList.toggle("on", t.enabled);
  }
  function switchCamera() {
    if (!S.local || !S.pc) return;
    S.facing = S.facing === "user" ? "environment" : "user";
    navigator.mediaDevices.getUserMedia({ video: { facingMode: S.facing } }).then(function (ns) {
      var nt = ns.getVideoTracks()[0], old = S.local.getVideoTracks()[0];
      var sender = S.pc.getSenders().filter(function (s) { return s.track && s.track.kind === "video"; })[0];
      if (sender) sender.replaceTrack(nt);
      if (old) { S.local.removeTrack(old); old.stop(); }
      S.local.addTrack(nt);
      S.ui.local.srcObject = S.local;
      S.ui.local.style.transform = S.facing === "user" ? "scaleX(-1)" : "none";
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
  function signal(type, data) { return api("/api/chats/call/signal", { id: S.call.id, type: type, data: data }).catch(function () {}); }

  function makePC() {
    var id = S.call.id;
    return api("/api/chats/call/config?id=" + encodeURIComponent(id)).then(function (cfg) {
      if (!S.call || S.call.id !== id) return;
      var pc = new RTCPeerConnection({ iceServers: cfg.iceServers || [] });
      S.pc = pc; S.rdSet = false;
      S.local.getTracks().forEach(function (t) { pc.addTrack(t, S.local); });
      pc.onicecandidate = function (e) { if (e.candidate) signal("ice", e.candidate.toJSON()); };
      pc.ontrack = function (e) {
        S.remote = e.streams[0] || S.remote || new MediaStream([e.track]);
        if (S.ui) {
          S.ui.remote.srcObject = S.remote; var p = S.ui.remote.play(); if (p && p.catch) p.catch(function () {});
          S.ui.audio.srcObject = S.remote;
          var ap = S.ui.audio.play();
          if (ap && ap.catch) ap.catch(function () {
            /* autoplay blocked: resume on the next tap, as the game voice chat does */
            var again = function () { document.removeEventListener("pointerdown", again, true); if (S.ui) S.ui.audio.play().catch(function () {}); };
            document.addEventListener("pointerdown", again, true);
          });
        }
      };
      pc.onconnectionstatechange = function () {
        if (S.pc !== pc) return;
        var st = pc.connectionState;
        if (st === "connected") { clearTimeout(S.restartTimer); S.restarts = 0; setLive(); setStatus("00:00"); beginTimer(); }
        else if (st === "connecting") setStatus("Connecting\u2026");
        else if (st === "disconnected") { setStatus("Reconnecting\u2026"); scheduleRecovery(pc, 4000); }
        else if (st === "failed") scheduleRecovery(pc, 0);
      };
    });
  }
  /* A dropped connection gets a few ICE restarts (started by the caller) before the call is given up. */
  function restartIce(pc) {
    if (!S.call || S.call.role !== "caller" || (S.restarts || 0) >= 3) return false;
    S.restarts = (S.restarts || 0) + 1;
    pc.createOffer({ iceRestart: true }).then(function (o) { return pc.setLocalDescription(o).then(function () { return signal("offer", { type: o.type, sdp: o.sdp }); }); }).catch(function () {});
    return true;
  }
  function scheduleRecovery(pc, delay) {
    clearTimeout(S.restartTimer);
    S.restartTimer = setTimeout(function () {
      if (S.pc !== pc || pc.connectionState === "connected") return;
      if (restartIce(pc)) { scheduleRecovery(pc, 8000); return; }
      if (S.call && S.call.role === "caller") { notify("The call couldn't connect. Your network may block direct calls."); endCall(true); return; }
      S.restartTimer = setTimeout(function () { if (S.pc === pc && pc.connectionState !== "connected") { notify("The call lost its connection."); endCall(true); } }, 12000);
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
  function flushIce() { var q = S.ice; S.ice = []; q.forEach(function (c) { S.pc.addIceCandidate(c).catch(function () {}); }); }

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
    }).catch(function (e) {
      if (media) media.getTracks().forEach(function (t) { t.stop(); });
      if (e && e.status === 402) return premiumRedirect();
      if (e && e.status) return notify(e.message);
      notify(mediaError(e));
    });
  }

  function onIncoming(d) {
    if (S.call) return; // the server already prevents double calls; this is a safety net
    S.call = { id: d.id, peer: d.from, kind: d.kind, role: "callee" };
    showUI("incoming"); startRing(true);
    S.call.timeout = setTimeout(function () { if (S.call && S.call.id === d.id && !S.pc) cleanup("Missed call"); }, (d.ringMs || 45000) + 1500);
  }

  function acceptCall() {
    var c = S.call; if (!c) return;
    stopRing(); setStatus("Connecting\u2026");
    getMedia(c.kind).then(function (m) {
      S.local = m;
      if (S.ui) { S.ui.local.srcObject = m; if (c.kind === "video") S.ui.local.classList.add("on"); }
      return makePC();
    }).then(function () { return api("/api/chats/call/accept", { id: c.id }); }).then(function () {
      paintControls("active"); setStatus("Connecting\u2026");
    }).catch(function (e) {
      notify(e && e.status ? e.message : mediaError(e));
      api("/api/chats/call/decline", { id: c.id }).catch(function () {});
      cleanup();
    });
  }
  function declineCall() { var c = S.call; if (!c) return; api("/api/chats/call/decline", { id: c.id }).catch(function () {}); cleanup("Call declined"); }
  function endCall(silent) {
    var c = S.call; if (!c) return;
    api("/api/chats/call/end", { id: c.id }).catch(function () {});
    cleanup(silent ? "" : "Call ended");
  }

  function cleanup(msg) {
    stopRing(); clearInterval(S.timer); S.timer = 0; clearTimeout(S.restartTimer); S.restarts = 0;
    var c = S.call; S.call = null;
    if (c && c.timeout) clearTimeout(c.timeout);
    try { if (S.pc) { S.pc.onconnectionstatechange = null; S.pc.close(); } } catch (e) {}
    S.pc = null; S.rdSet = false; S.ice = [];
    [S.local, S.remote].forEach(function (s) { if (s) s.getTracks().forEach(function (t) { t.stop(); }); });
    S.local = null; S.remote = null;
    var ui = S.ui; S.ui = null;
    if (ui) {
      if (msg) { ui.status.textContent = msg; ui.bottom.textContent = ""; ui.root.classList.remove("live"); setTimeout(function () { ui.root.remove(); }, 1400); }
      else ui.root.remove();
    }
  }

  function handle(d) {
    if (!d || d.t !== "call") return;
    var c = S.call;
    switch (d.ev) {
      case "incoming": return onIncoming(d);
      case "accepted":
        if (!c || c.id !== d.id || c.role !== "caller") return;
        stopRing(); setStatus("Connecting\u2026"); paintControls("active");
        makePC().then(function () {
          return S.pc.createOffer();
        }).then(function (offer) { return S.pc.setLocalDescription(offer).then(function () { return signal("offer", { type: offer.type, sdp: offer.sdp }); }); })
          .catch(function () { notify("Couldn't start the call."); endCall(true); });
        return;
      case "answered":
        if (c && c.id === d.id && c.role === "callee" && !S.pc && !S.local) cleanup(""); // answered on another device
        return;
      case "signal":
        if (!c || c.id !== d.id) return;
        if (d.type === "offer" && S.pc) {
          S.pc.setRemoteDescription(d.data).then(function () { S.rdSet = true; flushIce(); return S.pc.createAnswer(); })
            .then(function (ans) { return S.pc.setLocalDescription(ans).then(function () { return signal("answer", { type: ans.type, sdp: ans.sdp }); }); })
            .catch(function () { notify("Couldn't connect the call."); endCall(true); });
        } else if (d.type === "answer" && S.pc) {
          S.pc.setRemoteDescription(d.data).then(function () { S.rdSet = true; flushIce(); }).catch(function () {});
        } else if (d.type === "ice") addIce(d.data);
        return;
      case "ended": {
        if (!c || c.id !== d.id) return;
        var mine = c.role === "caller", msg = "Call ended";
        if (d.status === "missed") msg = mine ? "No answer" : "Missed call";
        else if (d.status === "declined") msg = mine ? "Call declined" : "Call declined";
        else if (d.reason === "disconnected") msg = "Call ended (connection lost)";
        cleanup(msg);
        if (d.status === "missed" && !mine) notify("Missed " + (c.kind === "video" ? "video" : "voice") + " call from " + (c.peer.name || "@" + c.peer.username));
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
