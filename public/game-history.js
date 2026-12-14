import { cardOf } from "/whot/whot-engine.js";
import { createActivityCrownBadge } from "/activity-crown.js";
import { attachBadgeRing } from "/profile-badge-ring.js?v=9";

const ROUTES = {
  chess: { api: "/api/chess", page: "/chess", label: "Chess" },
  ludo: { api: "/api/ludo", page: "/ludo", label: "Ludo" },
  snakes: { api: "/api/snakes", page: "/snakes", label: "Snakes and Ladders" },
  ttt: { api: "/api/tictactoe", page: "/tictactoe", label: "Tic-Tac-Toe" },
  whot: { api: "/api/whot", page: "/whot", label: "Whot" },
};
const COLOR_NAMES = ["red", "green", "yellow", "blue"];
const COLOR_LABELS = { w: "White", b: "Black", red: "Red", green: "Green", yellow: "Yellow", blue: "Blue" };
const $ = (id) => document.getElementById(id);
const state = { kind: "chess", games: [], replay: null, index: 0, timer: null, selectedId: null };
let listRequest = 0;

function stopPlayback() {
  if (state.timer) clearInterval(state.timer);
  state.timer = null;
  $("ghPlay").textContent = "Play";
  $("ghPlay").setAttribute("aria-label", "Play replay");
}
function setViewer(open) {
  $("ghViewer").hidden = !open;
  $("ghGrid").classList.toggle("has-replay", open);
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
  setViewer(false);
  $("ghBackGame").href = ROUTES[kind].page;
  $("ghBackGame").textContent = "← Back to " + ROUTES[kind].label;
  $("ghBack").href = ROUTES[kind].page;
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

const isGuest = (player) => !!player && (player.guest === true || String(player.uid || "").startsWith("guest_"));
const GUEST_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>';
function nameOf(player) {
  const own = player?.name || player?.username;
  if (own && !/^(w|b|white|black)$/i.test(String(own))) return own;
  if (isGuest(player)) return "Guest";
  return COLOR_LABELS[player?.color] || (player?.seat != null ? `Player ${Number(player.seat) + 1}` : "Player");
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
const VERIFIED_BADGE = '<svg class="gh-verified" viewBox="0 0 24 24" aria-label="Verified"><path fill="#00E0FF" d="M12 2l2.2 1.8 2.9-.6.9 2.8 2.8.9-.6 2.9L22 12l-1.8 2.2.6 2.9-2.8.9-.9 2.8-2.9-.6L12 22l-2.2-1.8-2.9.6-.9-2.8-2.8-.9.6-2.9L2 12l1.8-2.2-.6-2.9 2.8-.9.9-2.8 2.9.6z"/><path fill="none" stroke="#04141a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M8.3 12.2l2.4 2.3 4.7-5.1"/></svg>';
const esMark = (svg, u) => (typeof window !== "undefined" && window.EsBadges ? window.EsBadges.mark(svg, u) : svg);
function playerAvatar(player) {
  const avatar = document.createElement("span");
  avatar.className = "gh-player-avatar";
  avatar.dataset.esUid = (player && player.uid) || '';
  const label = nameOf(player).trim().charAt(0).toUpperCase() || "?";
  if (isGuest(player)) {
    avatar.classList.add("is-guest");
    avatar.insertAdjacentHTML("beforeend", GUEST_ICON);
  } else if (player?.photo) {
    const img = document.createElement("img");
    img.alt = "";
    img.referrerPolicy = "no-referrer";
    img.src = player.photo;
    img.addEventListener("error", () => { img.remove(); avatar.append(document.createTextNode(label)); }, { once: true });
    avatar.append(img);
  } else avatar.textContent = label;
  if (!isGuest(player) && player?.uid) attachBadgeRing(avatar, { uid: player.uid, passive: true });
  return avatar;
}
function playerNode(player) {
  const username = isGuest(player) ? "" : String(player?.username || "").trim();
  const node = document.createElement(username ? "a" : "span");
  node.className = username ? "gh-player-profile" : "gh-player-identity";
  if (username) {
    node.href = `/u/${encodeURIComponent(username)}`;
    node.setAttribute("aria-label", `Open ${nameOf(player)} profile`);
  }
  node.append(playerAvatar(player));
  const name = document.createElement("span");
  name.className = "gh-player-name";
  name.textContent = nameOf(player);
  node.append(name);
  if (isGuest(player)) {
    const guestBadge = document.createElement("span");
    guestBadge.className = "gh-badge gh-guest-badge";
    guestBadge.textContent = "Guest";
    node.append(guestBadge);
  }
  const badges = document.createElement("span");
  badges.className = "gh-player-badges";
  if (player?.verified) badges.insertAdjacentHTML("beforeend", esMark(VERIFIED_BADGE, player));
  if (player?.uid) {
    const crown = createActivityCrownBadge(player.uid);
    if (crown) { crown.classList.add("gh-crown"); badges.append(crown); }
  }
  node.append(badges);
  return node;
}
function renderPlayers(parent, players) {
  const list = Array.isArray(players) ? players : [];
  list.forEach((player, index) => {
    if (index) {
      const vs = document.createElement("span");
      vs.className = "gh-vs";
      vs.textContent = "vs";
      parent.append(vs);
    }
    parent.append(playerNode(player));
  });
}
function renderGameList() {
  const box = $("ghGames");
  box.replaceChildren();
  $("ghCount").textContent = state.games.length ? `${state.games.length} saved` : "";
  if (!state.games.length) { setMessage("No saved multiplayer matches yet. New completed matches will appear here."); return; }
  $("ghMessage").hidden = true;
  for (const game of state.games) {
    const isReplayLink = /^[A-Za-z0-9_-]{1,100}$/.test(String(game.gameId || ""));
    const button = document.createElement(isReplayLink ? "div" : "button");
    if (isReplayLink) {
      button.setAttribute("role", "link");
      button.tabIndex = 0;
      button.dataset.href = `/game-history/${state.kind}/${encodeURIComponent(String(game.gameId))}`;
    } else button.type = "button";
    button.className = "gh-game";
    button.dataset.gameId = String(game.gameId || "");
    button.setAttribute("aria-current", String(button.dataset.gameId === state.selectedId));
    const title = document.createElement("div");
    title.className = "gh-game-title";
    const players = document.createElement("span");
    players.className = "gh-players";
    if ((game.players || []).length) renderPlayers(players, game.players);
    else players.textContent = ROUTES[state.kind].label;
    title.append(players);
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
    if (isReplayLink) {
      const open = () => { window.location.href = button.dataset.href; };
      button.addEventListener("click", (event) => { if (!event.target.closest(".gh-player-profile")) open(); });
      button.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); open(); } });
    }
    if (!isReplayLink) button.addEventListener("click", () => void loadReplay(game));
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
  setViewer(true);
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
    $("ghMatchMeta").textContent = `${(data.game.players || []).map(nameOf).join(" vs ") || "Match"} · ${whenOf(data.game.endedAt)}`;
    const playerStrip = $("ghReplayPlayers");
    if (playerStrip) { playerStrip.replaceChildren(); renderPlayers(playerStrip, data.game.players); }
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
  if (state.kind === "ludo") renderLudo(stage, frame, replay.game);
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
const standalone = location.pathname.match(/^\/game-history\/(ludo|snakes|ttt|whot)\/([A-Za-z0-9_-]{1,100})$/);
if (standalone) {
  state.kind = standalone[1];
  state.selectedId = standalone[2];
  document.body.classList.add("gh-standalone");
  $("ghGrid").classList.add("standalone");
  const tabs = document.querySelector(".gh-tabs");
  if (tabs) tabs.hidden = true;
  $("ghBack").href = "/game-history?kind=" + encodeURIComponent(state.kind);
  $("ghBackGame").href = ROUTES[state.kind].page;
  $("ghListTitle").textContent = `${ROUTES[state.kind].label} replay`;
  void loadReplay({ gameId: state.selectedId });
} else {
  const initialKind = new URLSearchParams(location.search).get("kind") || "chess";
  setKind(initialKind);
}
