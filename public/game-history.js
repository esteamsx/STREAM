import { cardOf } from "/whot/whot-engine.js";

const ROUTES = {
  chess: { api: "/api/chess", page: "/chess", label: "Chess" },
  ludo: { api: "/api/ludo", page: "/ludo", label: "Ludo" },
  snakes: { api: "/api/snakes", page: "/snakes", label: "Snakes and Ladders" },
  ttt: { api: "/api/tictactoe", page: "/tictactoe", label: "Tic-Tac-Toe" },
  whot: { api: "/api/whot", page: "/whot", label: "Whot" },
};
const COLOR_NAMES = ["red", "green", "yellow", "blue"];
const COLOR_LABELS = { w: "White", b: "Black", red: "Red", green: "Green", yellow: "Yellow", blue: "Blue" };
const PIECES = { K: "♔", Q: "♕", R: "♖", B: "♗", N: "♘", P: "♙", k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };
const $ = (id) => document.getElementById(id);
const state = { kind: "chess", games: [], replay: null, index: 0, timer: null, selectedId: null };
let listRequest = 0;

function stopPlayback() {
  if (state.timer) clearInterval(state.timer);
  state.timer = null;
  $("ghPlay").textContent = "Play";
  $("ghPlay").setAttribute("aria-label", "Play replay");
}
function setMessage(text, kind = "info") {
  const el = $("ghMessage");
  el.textContent = text;
  el.hidden = false;
  el.dataset.kind = kind;
}
function setKind(kind, replace = false) {
  if (!ROUTES[kind]) kind = "chess";
  stopPlayback();
  state.kind = kind;
  state.games = [];
  state.replay = null;
  state.index = 0;
  state.selectedId = null;
  $("ghGames").replaceChildren();
  $("ghCount").textContent = "";
  $("ghListTitle").textContent = `${ROUTES[kind].label} matches`;
  $("ghEmpty").hidden = false;
  $("ghReplay").hidden = true;
  $("ghBackGame").href = ROUTES[kind].page;
  for (const tab of document.querySelectorAll(".gh-tab")) tab.setAttribute("aria-selected", String(tab.dataset.kind === kind));
  if (replace) history.replaceState(null, "", `/game-history?kind=${encodeURIComponent(kind)}`);
  void loadGames();
}

async function api(url) {
  const response = await fetch(url, { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } });
  let data = {};
  try { data = await response.json(); } catch { /* malformed response handled below */ }
  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return data;
}

function nameOf(player) {
  return player?.name || player?.username || COLOR_LABELS[player?.color] || (player?.seat != null ? `Player ${Number(player.seat) + 1}` : "Player");
}
function whenOf(value) {
  const n = Number(value) || 0;
  if (!n) return "Date unavailable";
  try { return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(n)); }
  catch { return new Date(n).toLocaleDateString(); }
}
function winnerName(game) {
  const winner = game?.result?.winner;
  if (winner == null) return game?.result?.reason === "draw" ? "Draw" : "Completed";
  const p = (game.players || []).find((player) => player.color === winner || player.role === winner || player.seat === winner);
  return p ? `${nameOf(p)} won` : "Completed";
}
function outcomeClass(game) {
  if (game?.result?.winner == null) return game?.result?.reason === "draw" ? "draw" : "";
  return "";
}
function renderGameList() {
  const box = $("ghGames");
  box.replaceChildren();
  $("ghCount").textContent = state.games.length ? `${state.games.length} saved` : "";
  if (!state.games.length) { setMessage("No saved multiplayer matches yet. New completed matches will appear here."); return; }
  $("ghMessage").hidden = true;
  for (const game of state.games) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "gh-game";
    button.dataset.gameId = String(game.gameId || "");
    button.setAttribute("aria-current", String(button.dataset.gameId === state.selectedId));
    const title = document.createElement("div");
    title.className = "gh-game-title";
    title.append(document.createTextNode((game.players || []).map(nameOf).join(" vs ") || ROUTES[state.kind].label));
    const outcome = document.createElement("span");
    outcome.className = `result ${outcomeClass(game)}`;
    outcome.textContent = winnerName(game);
    title.append(outcome);
    const meta = document.createElement("div");
    meta.className = "gh-game-meta";
    const date = document.createElement("span");
    date.textContent = whenOf(game.endedAt);
    const moves = document.createElement("span");
    moves.textContent = `${Math.max(0, Number(game.frameCount) - 1)} moves`;
    meta.append(date, moves);
    if (game.friendly) { const badge = document.createElement("span"); badge.className = "gh-badge"; badge.textContent = "Friendly"; meta.append(badge); }
    if (game.legacy) { const badge = document.createElement("span"); badge.className = "gh-badge"; badge.textContent = "Existing record"; meta.append(badge); }
    button.append(title, meta);
    button.addEventListener("click", () => void loadReplay(game));
    box.append(button);
  }
}

async function loadGames() {
  const kind = state.kind;
  const request = ++listRequest;
  setMessage("Loading saved games…");
  try {
    const data = await api(`${ROUTES[kind].api}/history?limit=50`);
    if (state.kind !== kind || request !== listRequest) return;
    state.games = Array.isArray(data.games) ? data.games : [];
    renderGameList();
  } catch (error) {
    if (state.kind !== kind || request !== listRequest) return;
    if (error.status === 401) {
      setMessage("Sign in to view your saved matches.");
      const signIn = document.createElement("a");
      signIn.href = "/login";
      signIn.textContent = "Sign in";
      signIn.className = "gh-back-game";
      $("ghMessage").append(document.createTextNode(" "), signIn);
    } else setMessage(error.message || "Could not load saved games.", "error");
  }
}

async function loadReplay(summary) {
  stopPlayback();
  const kind = state.kind;
  const gameId = String(summary.gameId || "");
  state.selectedId = gameId;
  renderGameList();
  $("ghEmpty").hidden = true;
  $("ghReplay").hidden = false;
  $("ghMatchTitle").textContent = "Loading replay…";
  $("ghStage").replaceChildren();
  $("ghEvent").textContent = "";
  try {
    const data = await api(`${ROUTES[kind].api}/history/${encodeURIComponent(gameId)}`);
    if (state.kind !== kind || state.selectedId !== gameId) return;
    if (!data.game || !Array.isArray(data.frames) || !data.frames.length) throw new Error("This saved game has no replay frames.");
    state.replay = data;
    state.index = 0;
    $("ghMatchTitle").textContent = `${ROUTES[state.kind].label} replay`;
    $("ghMatchMeta").textContent = `${(data.game.players || []).map(nameOf).join(" vs ") || "Match"} · ${whenOf(data.game.endedAt)}${data.game.legacy ? " · existing Chess record" : ""}`;
    $("ghBackGame").href = ROUTES[state.kind].page;
    showFrame();
  } catch (error) {
    if (state.kind !== kind || state.selectedId !== gameId) return;
    state.replay = null;
    $("ghMatchTitle").textContent = "Replay unavailable";
    $("ghMatchMeta").textContent = error.message || "Could not open this replay.";
    $("ghStage").textContent = error.message || "Could not open this replay.";
    $("ghPrev").disabled = true;
    $("ghNext").disabled = true;
    $("ghPlay").disabled = true;
  }
}

function appendText(parent, tag, text, className) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.textContent = text;
  parent.append(el);
  return el;
}
function renderChess(stage, frame) {
  const fen = frame?.state?.fen;
  if (typeof fen !== "string" || !fen) return appendText(stage, "div", "This older move has no saved board position.", "gh-sub");
  const ranks = fen.split(" ")[0].split("/");
  const board = document.createElement("div"); board.className = "gh-chess"; board.setAttribute("role", "grid"); board.setAttribute("aria-label", "Chess replay board");
  for (let row = 0; row < 8; row++) {
    const chars = [];
    for (const c of ranks[row] || "") if (/^[1-8]$/.test(c)) for (let n = 0; n < Number(c); n++) chars.push(""); else chars.push(c);
    while (chars.length < 8) chars.push("");
    for (let col = 0; col < 8; col++) {
      const square = document.createElement("div");
      square.className = `gh-square ${(row + col) % 2 ? "dark" : "light"}`;
      square.setAttribute("role", "gridcell");
      square.setAttribute("aria-label", `${String.fromCharCode(97 + col)}${8 - row}${chars[col] ? " " + chars[col] : " empty"}`);
      square.textContent = PIECES[chars[col]] || "";
      board.append(square);
    }
  }
  stage.append(board);
}
function renderLudo(stage, frame, game) {
  const s = frame?.state || {};
  const wrap = document.createElement("div"); wrap.className = "gh-ludo";
  const color = typeof s.turn === "number" ? COLOR_NAMES[s.turn] : s.turn;
  const turnText = color ? `${COLOR_LABELS[color] || color} to play` : "Final position";
  const turn = appendText(wrap, "div", turnText, "gh-turn");
  if (s.roll != null) appendText(turn, "span", String(s.roll), "gh-die");
  const rows = document.createElement("div"); rows.className = "gh-token-row";
  const tokens = Array.isArray(s.tokens) ? s.tokens : [];
  const activeColors = Array.isArray(s.seats) ? s.seats : tokens.map((_, i) => i).filter((i) => tokens[i]);
  for (const index of activeColors) {
    const key = COLOR_NAMES[index] || String(index);
    const card = document.createElement("div"); card.className = "gh-token-card";
    const player = (game.players || []).find((p) => p.color === key || p.seat === index);
    appendText(card, "b", `${key} · ${player ? nameOf(player) : "Player"}`);
    const list = document.createElement("div"); list.className = "gh-token-list";
    for (const [tokenIndex, progress] of (tokens[index] || []).entries()) {
      const label = progress < 0 ? "yard" : progress >= 56 ? "home" : progress > 50 ? `lane ${progress - 50}` : `track ${progress}`;
      appendText(list, "span", `${tokenIndex + 1}: ${label}`, `gh-token ${key}`);
    }
    card.append(list); rows.append(card);
  }
  wrap.append(rows); stage.append(wrap);
}
const LADDERS = new Set([1,4,9,21,28,36,51,71,80]);
const SNAKES = new Set([16,47,49,56,62,64,87,93,95,98]);
function renderSnakes(stage, frame, game) {
  const s = frame?.state || {};
  const board = document.createElement("div"); board.className = "gh-snakes"; board.setAttribute("role", "grid"); board.setAttribute("aria-label", "Snakes and Ladders replay board");
  const positions = s.pos && typeof s.pos === "object" ? s.pos : {};
  const seats = Array.isArray(s.seats) ? s.seats : Object.keys(positions).map(Number);
  const bySquare = new Map();
  for (const seat of seats) { const n = Number(positions[seat]) || 0; if (n > 0) bySquare.set(n, [...(bySquare.get(n) || []), seat]); }
  for (let row = 9; row >= 0; row--) {
    for (let displayCol = 0; displayCol < 10; displayCol++) {
      const actualCol = row % 2 === 0 ? displayCol : 9 - displayCol;
      const number = row * 10 + actualCol + 1;
      const cell = appendText(board, "div", String(number), "gh-cell");
      cell.setAttribute("role", "gridcell");
      if (LADDERS.has(number)) appendText(cell, "span", "↗", "gh-tick");
      if (SNAKES.has(number)) appendText(cell, "span", "↘", "gh-tick");
      const markers = document.createElement("div"); markers.className = "gh-markers";
      for (const seat of bySquare.get(number) || []) {
        const p = (game.players || []).find((player) => player.seat === seat);
        const key = p?.color || COLOR_NAMES[seat] || COLOR_NAMES[seat % 4] || "red";
        const marker = document.createElement("span"); marker.className = `gh-marker ${key}`; marker.title = nameOf(p || { seat }); markers.append(marker);
      }
      cell.append(markers);
    }
  }
  stage.append(board);
}
function renderTtt(stage, frame) {
  const s = frame?.state || {};
  const board = document.createElement("div"); board.className = "gh-ttt"; board.setAttribute("role", "grid"); board.setAttribute("aria-label", "Tic-Tac-Toe replay board");
  const values = Array.isArray(s.board) ? s.board : [];
  for (let i = 0; i < 9; i++) {
    const value = values[i];
    const mark = value === 0 || value === "X" ? "X" : value === 1 || value === "O" ? "O" : "";
    const cell = appendText(board, "div", mark, `gh-ttt-cell ${mark.toLowerCase()}`);
    cell.setAttribute("role", "gridcell");
  }
  stage.append(board);
}
function renderWhot(stage, frame, game) {
  const s = frame?.state || {};
  const wrap = document.createElement("div"); wrap.className = "gh-whot";
  const center = document.createElement("div"); center.className = "gh-whot-center";
  const topCard = cardOf(Number(s.top));
  const top = appendText(center, "div", topCard ? `${topCard.shape} ${topCard.n}` : "Top card", "gh-card-face top");
  top.setAttribute("aria-label", topCard ? `Top card ${topCard.shape} ${topCard.n}` : "Top card");
  appendText(center, "div", `Market · ${Number(s.market) || 0}`, "gh-sub");
  wrap.append(center);
  const counts = document.createElement("div"); counts.className = "gh-counts";
  for (const seat of s.seats || []) {
    const player = (game.players || []).find((p) => p.seat === seat);
    const count = s.counts?.[seat];
    appendText(counts, "span", `${nameOf(player || { seat })} · ${Number(count) || 0}`, `gh-count-player ${Number(s.turn) === Number(seat) ? "active" : ""}`);
  }
  wrap.append(counts);
  const hand = document.createElement("div"); hand.className = "gh-whot-hand"; hand.setAttribute("aria-label", "Your visible hand in this replay");
  for (const id of Array.isArray(s.hand) ? s.hand : []) {
    const card = cardOf(Number(id));
    if (card) appendText(hand, "span", card.shape === "whot" ? "WHOT 20" : `${card.shape} ${card.n}`, "gh-card-small");
  }
  if (!s.hand?.length) appendText(hand, "span", "No hand cards shown", "gh-sub");
  wrap.append(hand);
  stage.append(wrap);
}
function eventDescription(frame, game) {
  const ev = frame?.event;
  if (!ev || ev.type === "initial" || ev.type === "start") return "Starting position";
  const player = (game.players || []).find((p) => p.seat === ev.seat || p.color === ev.color || p.role === ev.color);
  const who = player ? nameOf(player) : (ev.color ? COLOR_LABELS[ev.color] || ev.color : ev.seat != null ? `Player ${Number(ev.seat) + 1}` : "Player");
  if (ev.type === "move" && state.kind === "chess") return `${ev.san || ev.uci || "Move"}${ev.color ? ` · ${COLOR_LABELS[ev.color] || ev.color}` : ""}`;
  if (ev.type === "move" && state.kind === "ttt") return `${who} placed ${ev.mark || "a mark"} in square ${(Number(ev.cell) || 0) + 1}`;
  if (ev.type === "roll" && state.kind === "ludo") return `${who} rolled ${ev.value ?? ""}`;
  if (ev.type === "roll") return `${who} rolled ${ev.value ?? ""}${ev.effect ? ` · ${ev.effect}` : ""}${ev.skipped ? ` · ${ev.skipped}` : ""}`;
  if (ev.type === "play") {
    const card = cardOf(Number(ev.card));
    return `${who} played ${card ? `${card.shape} ${card.n}` : "a card"}${ev.shape ? ` · next shape ${ev.shape}` : ""}`;
  }
  if (ev.type === "draw") return `${who} drew ${Array.isArray(ev.cards) ? ev.cards.length : (ev.count || 1)} card${(ev.count || ev.cards?.length || 1) === 1 ? "" : "s"}`;
  if (ev.type === "out") return `${who} left the match`;
  return `${who} · ${String(ev.type || "position").replace(/_/g, " ")}`;
}
function showFrame() {
  const replay = state.replay;
  if (!replay) return;
  const frames = replay.frames;
  state.index = Math.max(0, Math.min(frames.length - 1, state.index));
  const frame = frames[state.index];
  const stage = $("ghStage"); stage.replaceChildren();
  if (state.kind === "chess") renderChess(stage, frame);
  else if (state.kind === "ludo") renderLudo(stage, frame, replay.game);
  else if (state.kind === "snakes") renderSnakes(stage, frame, replay.game);
  else if (state.kind === "ttt") renderTtt(stage, frame);
  else renderWhot(stage, frame, replay.game);
  $("ghMoveStatus").textContent = state.index === 0 ? "Start" : `Step ${state.index}`;
  $("ghEvent").textContent = eventDescription(frame, replay.game);
  $("ghProgressLabel").textContent = `Move ${state.index + 1} of ${frames.length}`;
  $("ghSeek").max = String(frames.length - 1);
  $("ghSeek").value = String(state.index);
  $("ghPrev").disabled = state.index === 0;
  $("ghNext").disabled = state.index >= frames.length - 1;
  $("ghPlay").disabled = frames.length < 2;
}
function step(delta) {
  if (!state.replay) return;
  state.index = Math.max(0, Math.min(state.replay.frames.length - 1, state.index + delta));
  showFrame();
  if (state.index === state.replay.frames.length - 1) stopPlayback();
}
function play() {
  if (!state.replay || state.replay.frames.length < 2) return;
  if (state.index >= state.replay.frames.length - 1) { state.index = 0; showFrame(); }
  if (state.timer) { stopPlayback(); return; }
  $("ghPlay").textContent = "Pause";
  $("ghPlay").setAttribute("aria-label", "Pause replay");
  state.timer = setInterval(() => {
    if (!state.replay || state.index >= state.replay.frames.length - 1) return stopPlayback();
    step(1);
  }, 900);
}

for (const tab of document.querySelectorAll(".gh-tab")) tab.addEventListener("click", () => setKind(tab.dataset.kind, true));
$("ghPrev").addEventListener("click", () => { stopPlayback(); step(-1); });
$("ghNext").addEventListener("click", () => { stopPlayback(); step(1); });
$("ghPlay").addEventListener("click", play);
$("ghSeek").addEventListener("input", (event) => { stopPlayback(); state.index = Number(event.target.value) || 0; showFrame(); });
document.addEventListener("keydown", (event) => {
  if (!state.replay || event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
  if (event.key === "ArrowLeft") { stopPlayback(); step(-1); }
  if (event.key === "ArrowRight") { stopPlayback(); step(1); }
  if (event.code === "Space" && $("ghReplay").hidden === false) { event.preventDefault(); play(); }
});
window.addEventListener("pagehide", stopPlayback);
const initialKind = new URLSearchParams(location.search).get("kind") || "chess";
setKind(initialKind);
