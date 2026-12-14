// Saved Chess game on its own link: /game-history/chess/:gameId
// Reuses the live Chess board, piece set, themes and move list styling. Only the move counter and back / play-pause / forward controls are added.
import { Chess } from "/chess/chess-engine.js";
import { pieceSymbols, PIECE_SETS } from "/chess/chess-pieces.js";
import { sound } from "/chess/chess-sound.js";
import { moveSoundKind } from "/chess/chess-effects.js";
import { createActivityCrownBadge } from "/activity-crown.js";
import { attachBadgeRing } from "/profile-badge-ring.js?v=9";

const $ = (id) => document.getElementById(id);
const FILES = "abcdefgh";
const CAPTURE_VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const CAPTURE_START_COUNT = { p: 8, n: 2, b: 2, r: 2, q: 1 };
const BOARD_IDS = ["classic", "ocean", "royal", "sunset", "wood", "mono", "midnight"];
const STEP_MS = 900;
const ICON_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 001.5.86l10.5-6.5a1 1 0 000-1.72L9.5 4.64A1 1 0 008 5.5z"/></svg>';
const ICON_PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4.2" height="14" rx="1.4"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.4"/></svg>';

const st = { replay: null, index: 0, timer: null, flipped: false, cells: {}, pieces: {}, moveEls: [], soundIndex: 0, resultSoundIndex: -1 };

function h(tag, attrs, kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of [].concat(kids || [])) if (c != null && c !== false) el.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
  return el;
}
function pieceSvg(code) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 45 45");
  svg.setAttribute("class", "cx-pc");
  svg.setAttribute("data-piece", code);
  const use = document.createElementNS(ns, "use");
  use.setAttribute("href", "#" + code);
  svg.appendChild(use);
  return svg;
}
function capturedAt(frame) {
  const lost = { w: [], b: [] };
  const fen = frame?.state?.fen;
  if (!fen) return { lost, score: 0 };
  let position;
  try { position = new Chess(fen); } catch { return { lost, score: 0 }; }
  const have = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
  for (const row of position.grid()) for (const piece of row) if (piece && have[piece.color]?.[piece.type] !== undefined) have[piece.color][piece.type]++;
  let score = 0;
  for (const color of ["w", "b"]) {
    for (const type of ["q", "r", "b", "n", "p"]) {
      const count = Math.max(0, CAPTURE_START_COUNT[type] - have[color][type]);
      for (let i = 0; i < count; i++) lost[color].push(type);
      score += (color === "w" ? -1 : 1) * count * CAPTURE_VALUE[type];
    }
  }
  return { lost, score };
}
function renderCapturedMaterial(frame) {
  const cap = capturedAt(frame);
  const fill = (color, takerColor) => {
    const box = document.querySelector('[data-cap="' + takerColor + '"]');
    if (!box) return;
    box.replaceChildren();
    const taken = cap.lost[color === "w" ? "b" : "w"];
    for (const type of taken) box.appendChild(pieceSvg((color === "w" ? "b" : "w") + type));
    const advantage = takerColor === "w" ? cap.score : -cap.score;
    if (advantage > 0) box.appendChild(h("em", { text: "+" + advantage }));
  };
  fill("b", "w");
  fill("w", "b");
}
function store(key, fallback) {
  try { const v = localStorage.getItem("cx_" + key); return v == null ? fallback : v; } catch { return fallback; }
}

/* ---- theme: same saved board and piece choice as the live Chess page ---- */
function applyTheme() {
  const pieces = PIECE_SETS[store("pieces", "glass")] ? store("pieces", "glass") : "glass";
  $("cxSymbols").innerHTML = pieceSymbols(pieces);
  const board = store("board", "es");
  if (BOARD_IDS.includes(board)) $("rpBoard").setAttribute("data-board", board);
}

/* ---- text helpers ---- */
const colorName = (c) => (c === "b" ? "Black" : "White");
const isGuest = (p) => !!p && (p.guest === true || String(p.uid || "").startsWith("guest_"));
const GUEST_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>';
function nameOf(p, fallback) {
  const n = p && (p.name || p.username);
  if (n && !/^(w|b|white|black)$/i.test(String(n))) return n;
  return isGuest(p) ? "Guest" : fallback;
}
function playerOf(color) { return (st.replay.game.players || []).find((p) => p.color === color || p.role === color) || null; }
function reasonText(reason) {
  const r = String(reason || "").replace(/_/g, " ").trim();
  return r ? r.charAt(0).toUpperCase() + r.slice(1) : "";
}
function resultText(game) {
  const res = game.result || {};
  const reason = reasonText(res.reason);
  if (res.winner === "w" || res.winner === "b") {
    const name = nameOf(playerOf(res.winner), colorName(res.winner));
    return `${name} won${reason ? " · " + reason : ""}`;
  }
  return reason ? `Draw · ${reason}` : (res.reason === "draw" ? "Draw" : "Game over");
}
function showState(message, linkText, linkHref) {
  const box = $("rpState");
  box.textContent = message;
  if (linkText) { box.append(document.createTextNode(" "), h("a", { href: linkHref, text: linkText })); }
  box.hidden = false;
  $("rpGame").hidden = true;
}

/* ---- board ---- */
function buildBoard() {
  const board = $("rpBoard");
  board.textContent = "";
  st.cells = {};
  st.pieces = {};
  for (let i = 0; i < 64; i++) {
    const r = Math.floor(i / 8), c = i % 8;
    const file = st.flipped ? 7 - c : c;
    const rank = st.flipped ? r + 1 : 8 - r;
    const name = FILES[file] + rank;
    const light = (file + rank) % 2 === 1;
    const el = h("div", { class: "cx-sq " + (light ? "l" : "d"), "data-sq": name });
    if (c === 0) el.appendChild(h("span", { class: "cx-co r", text: String(rank) }));
    if (r === 7) el.appendChild(h("span", { class: "cx-co f", text: FILES[file] }));
    board.appendChild(el);
    st.cells[name] = el;
  }
}
function paintBoard(frame, prevFrame) {
  const fen = frame && frame.state && frame.state.fen;
  let pos = null;
  if (fen) { try { pos = new Chess(fen); } catch { pos = null; } }
  if (!pos) return false;
  const grid = pos.grid();
  const uci = frame.event && frame.event.uci;
  const from = /^[a-h][1-8][a-h][1-8]/.test(uci || "") ? uci.slice(0, 2) : "";
  const to = from ? uci.slice(2, 4) : "";
  let checkSq = "";
  const turn = pos.turnColor();
  if (pos.isCheck()) {
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const p = grid[r][f];
      if (p && p.type === "k" && p.color === turn) checkSq = FILES[f] + (8 - r);
    }
  }
  for (const [name, cell] of Object.entries(st.cells)) {
    const piece = grid[8 - Number(name[1])][FILES.indexOf(name[0])];
    const code = piece ? piece.color + piece.type : "";
    const had = st.pieces[name] || "";
    if (code !== had) {
      const old = cell.querySelector(".cx-pc");
      if (old) old.remove();
      if (code) cell.insertBefore(pieceSvg(code), cell.firstChild);
      if (code && had && prevFrame) { cell.classList.remove("cx-capture-hit"); void cell.offsetWidth; cell.classList.add("cx-capture-hit"); }
      st.pieces[name] = code;
    }
    cell.classList.toggle("last", name === from || name === to);
    cell.classList.toggle("chk", name === checkSq);
  }
  return true;
}

/* ---- move list ---- */
function buildMoves() {
  const box = $("rpMoves");
  box.textContent = "";
  st.moveEls = [];
  const frames = st.replay.frames;
  for (let i = 1; i < frames.length; i++) {
    const ev = frames[i].event || {};
    if (i % 2 === 1) box.appendChild(h("span", { class: "n", text: String((i + 1) / 2) }));
    const m = h("span", { class: "m", text: ev.san || ev.uci || "…", "data-i": String(i), role: "button", tabindex: "0" });
    box.appendChild(m);
    st.moveEls[i] = m;
  }
}
function markMove() {
  st.moveEls.forEach((el, i) => { if (el) el.classList.toggle("cur", i === st.index); });
  const cur = st.moveEls[st.index];
  const box = $("rpMoves");
  if (cur) box.scrollTop = Math.max(0, cur.offsetTop - box.clientHeight / 2 + cur.offsetHeight / 2);
  else box.scrollTop = 0;
}

/* ---- player bars (same markup as the live game) ---- */
function pbar(color) {
  const p = playerOf(color);
  const name = nameOf(p, colorName(color));
  const av = h("div", { class: "cx-av", text: name.trim().charAt(0).toUpperCase() || "?" });
  if (p?.photo) {
    const img = h("img", { alt: "", referrerpolicy: "no-referrer" });
    img.addEventListener("error", () => { img.remove(); av.insertBefore(document.createTextNode(name.trim().charAt(0).toUpperCase() || "?"), av.firstChild); }, { once: true });
    img.src = p.photo;
    av.textContent = "";
    av.append(img);
  }
  if (isGuest(p)) { av.textContent = ""; av.classList.add("is-guest"); av.insertAdjacentHTML("beforeend", GUEST_ICON); }
  if (!isGuest(p) && p?.uid) attachBadgeRing(av, { uid: p.uid, passive: true });
  const profile = p?.username && !isGuest(p)
    ? h("a", { class: "cx-rp-profile", href: `/u/${encodeURIComponent(p.username)}`, "aria-label": `Open ${name} profile` }, [av, h("span", { text: name })])
    : h("span", { class: "cx-rp-profile" }, [av, h("span", { text: name })]);
  const nameRow = h("div", { class: "cx-rp-name" }, [profile]);
  if (p?.verified) nameRow.insertAdjacentHTML("beforeend", (window.EsBadges ? window.EsBadges.mark('<svg class="cx-rp-verified" viewBox="0 0 24 24" aria-label="Verified"><path fill="#00E0FF" d="M12 2l2.2 1.8 2.9-.6.9 2.8 2.8.9-.6 2.9L22 12l-1.8 2.2.6 2.9-2.8.9-.9 2.8-2.9-.6L12 22l-2.2-1.8-2.9.6-.9-2.8-2.8-.9.6-2.9L2 12l1.8-2.2-.6-2.9 2.8-.9.9-2.8 2.9.6z"/><path fill="none" stroke="#04141a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M8.3 12.2l2.4 2.3 4.7-5.1"/></svg>', p) : '<svg class="cx-rp-verified" viewBox="0 0 24 24" aria-label="Verified"><path fill="#00E0FF" d="M12 2l2.2 1.8 2.9-.6.9 2.8 2.8.9-.6 2.9L22 12l-1.8 2.2.6 2.9-2.8.9-.9 2.8-2.9-.6L12 22l-2.2-1.8-2.9.6-.9-2.8-2.8-.9.6-2.9L2 12l1.8-2.2-.6-2.9 2.8-.9.9-2.8 2.9.6z"/><path fill="none" stroke="#04141a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M8.3 12.2l2.4 2.3 4.7-5.1"/></svg>'));
  const crown = p?.uid ? createActivityCrownBadge(p.uid) : null;
  if (crown) { crown.classList.add("cx-rp-crown"); nameRow.append(crown); }
  const who = h("div", { class: "who cx-rp-who" }, [nameRow, h("div", { class: "cx-cap", "data-cap": color })]);
  return h("div", { class: "cx-pbar cx-rp-pbar" }, [who, h("span", { class: "cx-pcol", text: colorName(color) })]);
}

/* ---- frame + playback ---- */
function moveInfoAt(index) {
  const frame = st.replay?.frames?.[index];
  const previous = st.replay?.frames?.[index - 1];
  const fen = previous?.state?.fen;
  const uci = frame?.event?.uci || "";
  if (!fen || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return null;
  try {
    const chess = new Chess(fen);
    const info = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined });
    return info ? { info, isCheck: chess.isCheck() } : null;
  } catch { return null; }
}
function playFrameSound(index) {
  if (!st.replay || index < 1 || index >= st.replay.frames.length || st.soundIndex === index) return;
  const move = moveInfoAt(index);
  const kind = move ? moveSoundKind(move.info, move.isCheck) : null;
  if (kind) sound[kind]();
  st.soundIndex = index;
}
function playResultSound(index) {
  if (!st.replay || index !== st.replay.frames.length - 1 || st.resultSoundIndex === index) return;
  const result = st.replay.game?.result || {};
  if (result.winner === "w" || result.winner === "b") {
    if (result.winner === st.replay.viewerColor) sound.win();
    else sound.lose();
  } else if (result.reason) sound.draw();
  st.resultSoundIndex = index;
}
function show() {
  const { frames, game } = st.replay;
  st.index = Math.max(0, Math.min(frames.length - 1, st.index));
  if (st.index < frames.length - 1) st.resultSoundIndex = -1;
  const frame = frames[st.index];
  const ok = paintBoard(frame, st.index > 0);
  if (ok) renderCapturedMaterial(frame);
  const last = frames.length - 1;
  const ev = frame.event || {};
  let status;
  if (!ok) status = "No saved position for this move";
  else if (st.index === 0) status = "Starting position";
  else if (st.index === last) status = resultText(game);
  else status = `${ev.san || ev.uci || "Move"} · ${colorName(ev.color || (st.index % 2 ? "w" : "b"))}`;
  $("rpStatus").textContent = status;
  $("rpCount").textContent = `Move ${st.index} / ${last}`;
  $("rpPrev").disabled = st.index === 0;
  $("rpNext").disabled = st.index >= last;
  $("rpPlay").disabled = last < 1;
  markMove();
}
function setPlayIcon(playing) {
  const btn = $("rpPlay");
  btn.innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
  btn.setAttribute("aria-label", playing ? "Pause replay" : "Play replay");
  btn.title = playing ? "Pause" : "Play";
}
function stop() {
  if (st.timer) clearInterval(st.timer);
  st.timer = null;
  setPlayIcon(false);
}
function step(delta) {
  st.index += delta;
  show();
  if (delta > 0) { playFrameSound(st.index); playResultSound(st.index); }
  if (st.index >= st.replay.frames.length - 1) stop();
}
function togglePlay() {
  if (!st.replay || st.replay.frames.length < 2) return;
  if (st.timer) { stop(); return; }
  if (st.index >= st.replay.frames.length - 1) { st.index = 0; st.soundIndex = 0; st.resultSoundIndex = -1; show(); }
  setPlayIcon(true);
  st.timer = setInterval(() => step(1), STEP_MS);
}

/* ---- load ---- */
async function load() {
  const m = location.pathname.match(/^\/game-history\/chess\/([A-Za-z0-9_-]{1,100})\/?$/);
  if (!m) return showState("This replay link is not valid.", "Back to history", "/game-history?kind=chess");
  try {
    const res = await fetch(`/api/chess/history/${encodeURIComponent(m[1])}`, { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } });
    let data = {};
    try { data = await res.json(); } catch { /* handled below */ }
    if (res.status === 401) return showState("Sign in to view your saved games.", "Sign in", "/login");
    if (!res.ok) return showState(data.error || "Could not open this saved game.", "Back to history", "/game-history?kind=chess");
    if (!data.game || !Array.isArray(data.frames) || !data.frames.length) return showState("This saved game has no replay frames.", "Back to history", "/game-history?kind=chess");
    st.replay = data;
  } catch {
    return showState("Could not open this saved game. Check your connection and try again.", "Back to history", "/game-history?kind=chess");
  }
  st.flipped = st.replay.viewerColor === "b";
  const top = st.flipped ? "w" : "b";
  const bottom = st.flipped ? "b" : "w";
  $("rpTop").replaceChildren(pbar(top));
  $("rpBottom").replaceChildren(pbar(bottom));
  const names = (st.replay.game.players || []).map((p) => nameOf(p, "")).filter(Boolean);
  if (names.length) document.title = `${names.join(" vs ")} | Chess Replay | ES TEAMS TV`;
  applyTheme();
  buildBoard();
  buildMoves();
  $("rpState").hidden = true;
  $("rpGame").hidden = false;
  setPlayIcon(false);
  st.index = 0;
  st.soundIndex = 0;
  st.resultSoundIndex = -1;
  show();
}

$("rpPrev").addEventListener("click", () => { stop(); step(-1); });
$("rpNext").addEventListener("click", () => { stop(); step(1); });
$("rpPlay").addEventListener("click", togglePlay);
$("rpMoves").addEventListener("click", (e) => {
  const el = e.target.closest && e.target.closest(".m");
  if (!el || !st.replay) return;
  stop(); st.index = Number(el.getAttribute("data-i")) || 0; show(); playFrameSound(st.index); playResultSound(st.index);
});
$("rpMoves").addEventListener("keydown", (e) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  const el = e.target.closest && e.target.closest(".m");
  if (!el || !st.replay) return;
  e.preventDefault(); stop(); st.index = Number(el.getAttribute("data-i")) || 0; show(); playFrameSound(st.index); playResultSound(st.index);
});
document.addEventListener("keydown", (e) => {
  if (!st.replay || e.target.closest("input,textarea,.m")) return;
  if (e.key === "ArrowLeft") { e.preventDefault(); stop(); step(-1); }
  else if (e.key === "ArrowRight") { e.preventDefault(); stop(); step(1); }
  else if (e.code === "Space" && e.target.tagName !== "BUTTON") { e.preventDefault(); togglePlay(); }
});
window.addEventListener("pagehide", stop);
document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
void load();
