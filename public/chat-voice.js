/* ES TEAMS chat voice notes: recorder (MediaRecorder + live level meter) and waveform player.
 *
 * Audio is recorded as low-bitrate mono Opus (about 3 KB per second) so a voice note stays small and
 * travels through the same attachment path as photos: no Firebase Storage, no extra Firestore reads.
 * Playback streams from the chat media route with HTTP Range support (needed by Safari).
 */
(function () {
  "use strict";
  if (window.EsVoice) return;

  var MAX_SEC = 180;
  var BARS = 44;

  function supported() {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  }
  function pickMime() {
    var list = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
    for (var i = 0; i < list.length; i++) { try { if (MediaRecorder.isTypeSupported(list[i])) return list[i]; } catch (e) {} }
    return "";
  }
  function fmt(sec) {
    sec = Math.max(0, Math.round(sec));
    return Math.floor(sec / 60) + ":" + (sec % 60 < 10 ? "0" : "") + (sec % 60);
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function icon(path, size) {
    var s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("width", size || 20); s.setAttribute("height", size || 20);
    s.setAttribute("fill", "currentColor"); s.innerHTML = path; return s;
  }
  var PLAY = '<path d="M8 5.5v13a1 1 0 001.5.86l10.5-6.5a1 1 0 000-1.72L9.5 4.64A1 1 0 008 5.5z"/>';
  var PAUSE = '<rect x="6.5" y="5" width="4" height="14" rx="1.2"/><rect x="13.5" y="5" width="4" height="14" rx="1.2"/>';

  /* ---------------- recorder ---------------- */
  function Recorder(onTick) {
    this.onTick = onTick || function () {};
    this.levels = [];
    this.chunks = [];
    this.startedAt = 0;
    this.stopped = false;
  }
  Recorder.prototype.start = function () {
    var self = this;
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } }).then(function (stream) {
      if (self.cancelled) { stream.getTracks().forEach(function (t) { t.stop(); }); throw new Error("cancelled"); }
      self.stream = stream;
      self.mime = pickMime();
      var opts = { audioBitsPerSecond: 24000 };
      if (self.mime) opts.mimeType = self.mime;
      self.rec = new MediaRecorder(stream, opts);
      self.rec.ondataavailable = function (e) { if (e.data && e.data.size) self.chunks.push(e.data); };
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        self.ctx = new AC();
        var src = self.ctx.createMediaStreamSource(stream);
        self.an = self.ctx.createAnalyser(); self.an.fftSize = 512;
        src.connect(self.an);
        self.buf = new Uint8Array(self.an.fftSize);
      } catch (e) { self.an = null; }
      self.rec.start(250);
      self.startedAt = Date.now();
      self.timer = setInterval(function () {
        var level = 0;
        if (self.an) {
          self.an.getByteTimeDomainData(self.buf);
          var sum = 0;
          for (var i = 0; i < self.buf.length; i++) { var v = (self.buf[i] - 128) / 128; sum += v * v; }
          level = Math.min(1, Math.sqrt(sum / self.buf.length) * 3.2);
        }
        self.levels.push(level);
        var sec = (Date.now() - self.startedAt) / 1000;
        self.onTick(sec, level);
        if (sec >= MAX_SEC) self.onTick(sec, level, true);
      }, 80);
      return self;
    });
  };
  Recorder.prototype.elapsed = function () { return this.startedAt ? (Date.now() - this.startedAt) / 1000 : 0; };
  Recorder.prototype._release = function () {
    clearInterval(this.timer);
    try { if (this.stream) this.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
    try { if (this.ctx) this.ctx.close(); } catch (e) {}
  };
  Recorder.prototype.cancel = function () {
    this.cancelled = true; this.stopped = true;
    try { if (this.rec && this.rec.state !== "inactive") { this.rec.ondataavailable = null; this.rec.stop(); } } catch (e) {}
    this._release();
  };
  Recorder.prototype.stop = function () {
    var self = this;
    return new Promise(function (resolve, reject) {
      if (!self.rec || self.stopped) return reject(new Error("not recording"));
      self.stopped = true;
      var duration = self.elapsed();
      self.rec.onstop = function () {
        self._release();
        var blob = new Blob(self.chunks, { type: self.mime || (self.chunks[0] && self.chunks[0].type) || "audio/webm" });
        resolve({ blob: blob, duration: Math.min(MAX_SEC, duration), wave: waveFrom(self.levels), mime: blob.type });
      };
      try { self.rec.stop(); } catch (e) { reject(e); }
    });
  };
  function waveFrom(levels) {
    var out = [], n = levels.length;
    if (!n) return new Array(BARS).fill(8);
    for (var i = 0; i < BARS; i++) {
      var a = Math.floor((i * n) / BARS), b = Math.max(a + 1, Math.floor(((i + 1) * n) / BARS)), s = 0, c = 0;
      for (var j = a; j < b && j < n; j++) { s += levels[j]; c++; }
      out.push(c ? s / c : 0);
    }
    var max = Math.max.apply(null, out) || 1;
    return out.map(function (v) { return Math.max(8, Math.round((v / max) * 92)); });
  }
  function toDataUrl(blob) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = function () { reject(new Error("read failed")); };
      r.readAsDataURL(blob);
    });
  }

  /* ---------------- player ---------------- */
  var audio = null, current = null, positions = {};
  var RATES = [1, 1.5, 2];

  function ensureAudio() {
    if (audio) return audio;
    audio = new Audio();
    audio.preload = "metadata";
    audio.addEventListener("timeupdate", function () { if (current) current.sync(); });
    audio.addEventListener("ended", function () { if (current) { positions[current.key] = 0; current.sync(true); current = null; } });
    audio.addEventListener("pause", function () { if (current) current.sync(); });
    audio.addEventListener("play", function () { if (current) current.sync(); });
    return audio;
  }

  function player(o) {
    var key = o.key, total = Math.max(1, o.duration || 1), rate = 1;
    var root = el("div", "ch-vn" + (o.mine ? " mine" : ""));
    var btn = el("button", "ch-vn-play"); btn.type = "button"; btn.setAttribute("aria-label", "Play voice message");
    var wrap = el("div", "ch-vn-mid");
    var bars = el("div", "ch-vn-bars");
    var wave = (o.wave && o.wave.length ? o.wave : new Array(BARS).fill(30));
    var spans = wave.map(function (h) { var s = el("span"); s.style.height = Math.max(8, h) + "%"; bars.appendChild(s); return s; });
    var time = el("div", "ch-vn-time", fmt(total));
    var speed = el("button", "ch-vn-speed", "1\u00d7"); speed.type = "button"; speed.setAttribute("aria-label", "Playback speed");
    wrap.appendChild(bars); wrap.appendChild(time);
    root.appendChild(btn); root.appendChild(wrap); root.appendChild(speed);
    btn.appendChild(icon(PLAY, 20));

    var api = {
      key: key, root: root,
      sync: function (reset) {
        var playing = current === api && audio && !audio.paused;
        var pos = reset ? 0 : (current === api && audio ? audio.currentTime : positions[key] || 0);
        if (current === api) positions[key] = pos;
        var frac = Math.min(1, pos / total);
        var lit = Math.round(frac * spans.length);
        spans.forEach(function (s, i) { s.classList.toggle("on", i < lit); });
        time.textContent = playing || pos > 0.05 ? fmt(pos) + " / " + fmt(total) : fmt(total);
        btn.replaceChildren(icon(playing ? PAUSE : PLAY, 20));
        btn.setAttribute("aria-label", playing ? "Pause voice message" : "Play voice message");
        root.classList.toggle("playing", playing);
      },
      stop: function () { if (current === api && audio) audio.pause(); },
    };

    function play() {
      var a = ensureAudio();
      if (current && current !== api) { var prev = current; a.pause(); current = api; prev.sync(); }
      if (current !== api || a.getAttribute("data-key") !== key) {
        current = api; a.setAttribute("data-key", key); a.src = o.src;
        var want = positions[key] || 0;
        a.addEventListener("loadedmetadata", function once() { a.removeEventListener("loadedmetadata", once); try { if (want) a.currentTime = want; } catch (e) {} });
      }
      a.playbackRate = rate;
      var p = a.play();
      if (p && p.catch) p.catch(function () { if (o.onError) o.onError("This voice message couldn't be played."); current = null; api.sync(); });
    }
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      if (current === api && audio && !audio.paused) audio.pause(); else play();
    });
    bars.addEventListener("click", function (e) {
      e.stopPropagation();
      var r = bars.getBoundingClientRect(), f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      positions[key] = f * total;
      if (current === api && audio) { try { audio.currentTime = positions[key]; } catch (err) {} } else play();
      api.sync();
    });
    speed.addEventListener("click", function (e) {
      e.stopPropagation();
      rate = RATES[(RATES.indexOf(rate) + 1) % RATES.length];
      speed.textContent = (rate === 1.5 ? "1.5" : rate) + "\u00d7";
      if (current === api && audio) audio.playbackRate = rate;
    });
    api.sync();
    return api;
  }

  window.EsVoice = { supported: supported, Recorder: Recorder, player: player, toDataUrl: toDataUrl, fmt: fmt, MAX_SEC: MAX_SEC, __ready: true };
})();
