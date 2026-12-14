import { attachBadgeRing } from "/profile-badge-ring.js?v=9";
// Shared controller for the saved-game replay pages (/game-history/<game>/<id>).
// It loads the saved frames, draws the player strip and move list, and runs previous / play / pause / next.
// Each game supplies its own drawing code, so nothing from another game (or from Chess) appears in a replay.
import { createActivityCrownBadge } from "/activity-crown.js";

const $ = (id) => document.getElementById(id);
const ICON_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 001.5.86l10.5-6.5a1 1 0 000-1.72L9.5 4.64A1 1 0 008 5.5z"/></svg>';
const ICON_PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4.2" height="14" rx="1.4"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.4"/></svg>';
const VERIFIED = '<svg viewBox="0 0 24 24" aria-label="Verified"><path fill="#00E0FF" d="M12 2l2.2 1.8 2.9-.6.9 2.8 2.8.9-.6 2.9L22 12l-1.8 2.2.6 2.9-2.8.9-.9 2.8-2.9-.6L12 22l-2.2-1.8-2.9.6-.9-2.8-2.8-.9.6-2.9L2 12l1.8-2.2-.6-2.9 2.8-.9.9-2.8 2.9.6z"/><path fill="none" stroke="#04141a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M8.3 12.2l2.4 2.3 4.7-5.1"/></svg>';
const esMark = (svg, u) => (typeof window !== "undefined" && window.EsBadges ? window.EsBadges.mark(svg, u) : svg);
const GUEST_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>';

export function h(tag, attrs, kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k === "html") el.innerHTML = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of [].concat(kids || [])) if (c != null && c !== false) el.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
  return el;
}
export const isGuest = (p) => !!p && (p.guest === true || String(p.uid || "").startsWith("guest_"));
export function nameOf(p) {
  const own = p && (p.name || p.username);
  if (own && !/^(w|b|white|black)$/i.test(String(own))) return own;
  if (isGuest(p)) return "Guest";
  return p && p.seat != null ? "Player " + (Number(p.seat) + 1) : "Player";
}
export const playerOfSeat = (replay, seat) => (replay.game.players || []).find((p) => p.seat === seat) || null;
export const whoOf = (replay, seat) => { const p = playerOfSeat(replay, seat); return p ? nameOf(p) : "Player " + (Number(seat) + 1); };

function avatar(p) {
  const a = h("span", { class: "gr-av" + (isGuest(p) ? " guest" : "") });
  a.dataset.esUid = (p && p.uid) || '';
  if (isGuest(p)) a.innerHTML = GUEST_ICON;
  else if (p.photo) {
    const img = h("img", { alt: "", referrerpolicy: "no-referrer", src: p.photo });
    img.addEventListener("error", () => { img.remove(); a.textContent = nameOf(p).charAt(0).toUpperCase(); }, { once: true });
    a.appendChild(img);
  } else a.textContent = nameOf(p).charAt(0).toUpperCase() || "?";
  if (!isGuest(p) && p?.uid) attachBadgeRing(a, { uid: p.uid, passive: true });
  return a;
}

export function startReplay(cfg) {
  const match = location.pathname.match(new RegExp("^/game-history/" + cfg.kind + "/([A-Za-z0-9_-]{1,100})$"));
  const st = { replay: null, index: 0, timer: null };
  const stage = $("grStage");
  const stepMs = cfg.stepMs || 900;

  const message = (text, signIn) => {
    $("grState").hidden = false;
    $("grGame").hidden = true;
    $("grState").textContent = text;
    if (signIn) $("grState").append(" ", h("a", { href: "/login", text: "Sign in" }));
  };
  if (!match) return message("This replay link is not valid.");

  function stop() {
    if (st.timer) clearInterval(st.timer);
    st.timer = null;
    const play = $("grPlay");
    play.innerHTML = ICON_PLAY;
    play.setAttribute("aria-label", "Play replay");
    play.title = "Play";
  }
  function strip(replay) {
    const box = $("grPlayers");
    box.replaceChildren();
    for (const p of replay.game.players || []) {
      const href = !isGuest(p) && p.username ? "/u/" + encodeURIComponent(p.username) : null;
      const node = h(href ? "a" : "div", { class: "gr-pl", "data-seat": p.seat, href, style: cfg.seatColor ? "--pc:" + cfg.seatColor(p) : null });
      const nm = h("b");
      nm.appendChild(document.createTextNode(nameOf(p)));
      if (p.verified) nm.insertAdjacentHTML("beforeend", esMark(VERIFIED, p));
      if (!isGuest(p) && p.uid) { const crown = createActivityCrownBadge(p.uid); if (crown) nm.appendChild(crown); }
      const sub = cfg.playerSub ? cfg.playerSub(p) : "";
      node.append(avatar(p), h("span", { class: "gr-pin" }, [nm, sub ? h("span", { text: sub }) : null, isGuest(p) ? h("span", { class: "gr-guest-tag", text: "Guest" }) : null]));
      box.appendChild(node);
    }
  }
  function show() {
    const r = st.replay;
    const frames = r.frames;
    st.index = Math.max(0, Math.min(frames.length - 1, st.index));
    const frame = frames[st.index];
    const prev = st.index ? frames[st.index - 1] : null;
    cfg.render({ stage, frame, prev, index: st.index, replay: r, players: $("grPlayers") });
    const d = cfg.describe(frame, st.index, r, prev);
    $("grStatus").textContent = d.status || "";
    $("grStatus").style.setProperty("--sc", d.color || "var(--accent)");
    $("grCount").textContent = "Step " + st.index + " of " + (frames.length - 1);
    $("grPrev").disabled = st.index === 0;
    $("grNext").disabled = st.index >= frames.length - 1;
    $("grPlay").disabled = frames.length < 2;
    $("grSeek").max = String(frames.length - 1);
    $("grSeek").value = String(st.index);
    document.querySelectorAll("#grLog button").forEach((b, i) => b.classList.toggle("on", i === st.index));
    const on = document.querySelector("#grLog button.on");
    if (on) { const log = $("grLog"); log.scrollTop = Math.max(0, on.offsetTop - log.clientHeight / 2); }
    const end = $("grResult");
    end.textContent = st.index === frames.length - 1 && cfg.resultText ? cfg.resultText(r) : "";
  }
  function go(i) { st.index = i; show(); }
  function step(delta) { go(st.index + delta); if (st.index >= st.replay.frames.length - 1) stop(); }
  function play() {
    const r = st.replay;
    if (!r || r.frames.length < 2) return;
    if (st.timer) return stop();
    if (st.index >= r.frames.length - 1) go(0);
    const btn = $("grPlay");
    btn.innerHTML = ICON_PAUSE;
    btn.setAttribute("aria-label", "Pause replay");
    btn.title = "Pause";
    st.timer = setInterval(() => { if (!st.replay || st.index >= st.replay.frames.length - 1) return stop(); step(1); }, stepMs);
  }

  $("grPrev").addEventListener("click", () => { stop(); step(-1); });
  $("grNext").addEventListener("click", () => { stop(); step(1); });
  $("grPlay").addEventListener("click", play);
  $("grSeek").addEventListener("input", (e) => { stop(); go(Number(e.target.value) || 0); });
  document.addEventListener("keydown", (e) => {
    if (!st.replay || e.target instanceof HTMLInputElement) return;
    if (e.key === "ArrowLeft") { stop(); step(-1); }
    if (e.key === "ArrowRight") { stop(); step(1); }
    if (e.code === "Space") { e.preventDefault(); play(); }
  });
  window.addEventListener("pagehide", stop);
  $("grPlay").innerHTML = ICON_PLAY;

  fetch(cfg.api + "/history/" + encodeURIComponent(match[1]), { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } })
    .then(async (res) => {
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw Object.assign(new Error(data.error || "Could not open this replay."), { status: res.status });
      return data;
    })
    .then((data) => {
      if (!data.game || !Array.isArray(data.frames) || !data.frames.length) throw new Error("This saved game has no replay frames.");
      if (cfg.prepare) cfg.prepare(data);
      st.replay = data;
      $("grState").hidden = true;
      $("grGame").hidden = false;
      $("grMeta").textContent = (data.game.players || []).map(nameOf).join(" vs ") + (data.game.endedAt ? " · " + new Date(Number(data.game.endedAt)).toLocaleString() : "");
      strip(data);
      if (cfg.setup) cfg.setup({ stage, replay: data });
      const log = $("grLog");
      data.frames.forEach((frame, i) => {
        const text = cfg.describe(frame, i, data, i ? data.frames[i - 1] : null).line;
        log.appendChild(h("button", { type: "button", text: (i ? i + ". " : "") + text, onclick: null }));
        log.lastChild.addEventListener("click", () => { stop(); go(i); });
      });
      show();
    })
    .catch((error) => message(error.status === 401 ? "Sign in to view this replay." : (error.message || "Could not open this replay."), error.status === 401));
}
