import { createActivityCrownBadge } from "/activity-crown.js";
import { Chess } from "/chess/chess-engine.js";
import { pieceSymbols, pieceInner, PIECE_SETS } from "/chess/chess-pieces.js";
import { sound } from "/chess/chess-sound.js";
import { moveSoundKind } from "/chess/chess-effects.js";
import { createVoice } from "/chess/chess-voice.js";
import { attachPlayerCard, claimGuestIfRequested } from "/player-card.js";
import { requestStreakGift } from "/game-streak-gift.js";

const GUEST_MATCH = /^\/chess\/guest\/([A-Za-z0-9_-]{6,40})\/?$/.exec(location.pathname);
const GUEST_TOKEN = GUEST_MATCH ? GUEST_MATCH[1] : null;
const ACCOUNT_INVITE = !!(GUEST_TOKEN && new URLSearchParams(location.search).get("account") === "1");
const BASE = GUEST_TOKEN && !ACCOUNT_INVITE ? "/api/chess/guest" : "/api/chess";
const SAVE_KEY = "cx_savedgame";
const CHESS_MOVE_MS = 30 * 1000;
const CHESS_GAME_MAX_MS = 30 * 60 * 1000;
const BOT_IMG = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" stroke="#04141a" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M32 10v7"/><circle cx="32" cy="8" r="2.4" fill="#04141a"/><rect x="12" y="17" width="40" height="30" rx="10"/><circle cx="24" cy="31" r="4.2" fill="#04141a"/><circle cx="40" cy="31" r="4.2" fill="#04141a"/><path d="M25 40h14"/><path d="M12 29H7M57 29h-5M24 47v6M40 47v6"/></svg>');
const TIME_LABELS = { 10: "10 minutes", 30: "30 minutes", 60: "1 hour", 180: "3 hours", 1440: "24 hours" };

const FILES = "abcdefgh";
const LEVELS = [
  { id: "easy", name: "Easy", note: "Friendly. Makes mistakes you can punish.", mark: "1" },
  { id: "medium", name: "Medium", note: "Plays sensible chess. A fair fight.", mark: "2" },
  { id: "hard", name: "Hard", note: "Thinks several moves ahead. Takes a few seconds.", mark: "3" },
];
const TIMES = [3, 5, 10, 15, 30];
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const START_COUNT = { p: 8, n: 2, b: 2, r: 2, q: 1 };

const $ = (id) => document.getElementById(id);

function h(tag, attrs, kids) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const k of Object.keys(attrs)) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    }
  }
  for (const c of [].concat(kids || [])) {
    if (c == null || c === false) continue;
    el.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
  }
  return el;
}

function pieceSvg(code, cls) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 45 45");
  if (cls) svg.setAttribute("class", cls);
  if (cls === "cx-pc") svg.setAttribute("data-piece", code);
  const use = document.createElementNS(ns, "use");
  use.setAttribute("href", "#" + code);
  svg.appendChild(use);
  return svg;
}

function store(key, fallback) {
  try { const v = localStorage.getItem("cx_" + key); return v == null ? fallback : v; } catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem("cx_" + key, String(value)); } catch { /* private mode */ }
}

const state = {
  tab: "computer",
  level: LEVELS.some((l) => l.id === store("level")) ? store("level") : "medium",
  color: ["white", "black", "random"].includes(store("color")) ? store("color") : "random",
  minutes: TIMES.includes(Number(store("minutes"))) ? Number(store("minutes")) : 10,
  challengeColor: ["white", "black", "random"].includes(store("ccolor")) ? store("ccolor") : "random",
  me: null,
  resuming: false,
  conn: "connecting",
  players: [],
  incoming: [],
  outgoing: [],
  search: "",
  offset: 0,
  game: null,
  links: null,
  guest: GUEST_TOKEN ? { token: GUEST_TOKEN, info: null, name: store("guestname", ""), choice: null, joiningAccount: false } : null,
  loadingPlayers: false,
};

let toastTimer = null;
function toast(msg) {
  let t = $("cxToast");
  if (!t) { t = h("div", { id: "cxToast", class: "cx-toast" }); document.body.appendChild(t); }
  t.textContent = msg;
  t.style.display = "none";
  void t.offsetWidth;
  t.style.display = "block";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.style.display = "none"; }, 2800);
}

function photoSrc(url) {
  if (!url) return null;
  if (GUEST_TOKEN && url.startsWith("/api/chess/avatar/")) return "/api/chess/guest/avatar/" + encodeURIComponent(GUEST_TOKEN);
  return url;
}

const pcCtx = () => ({ base: BASE, query: "", photoSrc, signupNext: GUEST_TOKEN ? "/chess/guest/" + GUEST_TOKEN + "?claim=1" : "" });
function pcAvatar(p, status) {
  const box = avatar(p, status);
  if (state.game && state.game.mode === "online") attachPlayerCard(box, p, pcCtx);
  return box;
}
function avatar(p, status) {
  const letter = (p && (p.name || p.username) || "?").trim().charAt(0).toUpperCase() || "?";
  const box = h("div", { class: "cx-av" });
  if (p && p.bot) {
    box.appendChild(h("img", { alt: "Computer", class: "bot", src: BOT_IMG }));
  } else if (p && p.photo) {
    const img = h("img", { alt: "", referrerpolicy: "no-referrer" });
    img.addEventListener("error", () => { img.remove(); box.insertBefore(document.createTextNode(letter), box.firstChild); });
    img.src = photoSrc(p.photo);
    box.appendChild(img);
  } else box.appendChild(document.createTextNode(letter));
  if (status) box.appendChild(h("i", { class: "st " + status }));
  return box;
}

function modal(content) {
  const ov = h("div", { class: "cx-ov" }, [h("div", { class: "cx-modal", role: "dialog" }, content)]);
  document.body.appendChild(ov);
  return { el: ov, close: () => ov.remove() };
}

function confirmModal(title, text, yes, no, danger) {
  return new Promise((resolve) => {
    let m;
    const done = (value) => { m.close(); resolve(value); };
    m = modal([
      h("h2", { text: title }),
      text ? h("p", { text }) : null,
      h("div", { class: "row" }, [
        h("button", { type: "button", class: "cx-btn ghost", id: "cxBackConfirmNo", onclick: () => done(false) }, [no || "Cancel"]),
        h("button", { type: "button", class: "cx-btn" + (danger ? " danger" : ""), id: "cxBackConfirmYes", onclick: () => done(true) }, [yes || "OK"]),
      ]),
    ]);
    m.el.addEventListener("click", (e) => { if (e.target === m.el) done(false); });
  });
}

function busy(btn, on) {
  if (!btn) return;
  btn.classList.toggle("cx-busy", !!on);
  btn.disabled = !!on;
}

async function api(path, body) {
  const opts = body === undefined
    ? { credentials: "same-origin" }
    : { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
  const res = await fetch(path, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || "Something went wrong. Please try again."), { code: data.code, status: res.status });
  return data;
}

let activityAwayAt = 0;
let activityGameId = null;
let activityAway = false;
function reportPageActivity(away, keepalive = false) {
  const g = state.game;
  if (!g || g.mode !== "online" || g.spectator || g.over || !g.id) { activityGameId = null; activityAway = false; activityAwayAt = 0; return; }
  if (activityGameId !== g.id) { activityGameId = g.id; activityAway = false; activityAwayAt = 0; }
  if (activityAway === away) return;
  const durationMs = away ? 0 : Math.max(0, Date.now() - activityAwayAt);
  activityAway = away;
  activityAwayAt = away ? Date.now() : 0;
  const endpoint = BASE + "/game/" + encodeURIComponent(g.id) + "/activity";
  const body = JSON.stringify({ event: away ? "away" : "return", durationMs });
  if (keepalive) { try { fetch(endpoint, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {}); } catch { /* browser may be closing */ } }
  else api(endpoint, { event: away ? "away" : "return", durationMs }).catch(() => {});
}
function refreshPageActivity() { reportPageActivity(!!document.hidden || !document.hasFocus()); }
document.addEventListener("visibilitychange", refreshPageActivity);
window.addEventListener("blur", refreshPageActivity);
window.addEventListener("focus", refreshPageActivity);
window.addEventListener("pagehide", () => reportPageActivity(true, true));

const serverNow = () => Date.now() + state.offset;

let es = null;
let retries = 0;
let retryTimer = null;

function connect() {
  clearTimeout(retryTimer);
  if (es) { es.close(); es = null; }
  setConn("connecting");
  es = new EventSource(BASE + "/stream");
  const on = (name, fn) => es.addEventListener(name, (e) => { state.lastEvent = Date.now(); let d = null; try { d = JSON.parse(e.data); } catch { return; } fn(d); });
  es.onopen = () => { state.lastEvent = Date.now(); };
  on("ping", () => {});
  on("timer", (d) => {
    const g = state.game;
    if (!g || g.mode !== "online" || g.id !== d.gameId) return;
    g.clocks = d.clocks; g.clockAt = d.serverTime || serverNow(); g.paused = !!d.paused;
    if (d.serverTime) state.offset = d.serverTime - Date.now();
    tickClocks();
  });

  on("hello", (d) => {
    retries = 0;
    state.me = d.me;
    applyTheme();
    state.resuming = false;
    state.guestWait = null;
    state.offset = (d.serverTime || Date.now()) - Date.now();
    state.incoming = d.incoming || [];
    state.outgoing = d.outgoing || [];
    setConn("online");
    if (state.game && state.game.mode === "bot") renderGameInfo();   // paint your picture on the bar
    if (d.game) {
      if (d.game.status === "active") startOnlineGame(d.game, { resume: true });
    } else if (state.game && state.game.mode === "online" && !state.game.spectator && !state.game.over) {
      finishOnline(null, "abandoned_both", true);
    }
    if (!GUEST_TOKEN && d.spectate) {
      if (state.game && state.game.spectator && state.game.id === d.spectate.id) syncSpectatorView(d.spectate, state.game.roomCode);
      else startSpectate(d.spectate);
    }
    if (GUEST_TOKEN) { if (ACCOUNT_INVITE) { if (!state.game && !state.guest.accountJoinStarted) joinAccountInvite(); } else if (!state.game) refreshGuestInfo(); return; }
    renderLobby();
    loadPlayers();
    loadLinks();
  });
  on("guest_wait", (d) => { state.guestWait = (d && d.message) || "Waiting for the host."; renderGuest(); });
  on("challenge", (c) => {
    sound.ping();
    state.incoming = state.incoming.filter((x) => x.id !== c.id).concat([c]);
    renderLobby();
    renderBanner();
  });
  on("challenge_sent", (c) => {
    state.outgoing = state.outgoing.filter((x) => x.id !== c.id).concat([c]);
    renderLobby();
  });
  on("challenge_update", (u) => {
    const mineOut = state.outgoing.find((x) => x.id === u.id);
    state.incoming = state.incoming.filter((x) => x.id !== u.id);
    state.outgoing = state.outgoing.filter((x) => x.id !== u.id);
    if (mineOut && u.status === "declined") toast(mineOut.to.username + " declined your request.");
    if (mineOut && u.status === "expired") toast("Your request to " + mineOut.to.username + " timed out.");
    renderLobby();
    renderBanner();
  });
  on("game_start", (v) => { sound.ping(); startOnlineGame(v, {}); });
  on("voice_peer", (d) => { const g = state.game; if (g && g.id === d.gameId) voice.onPeer(d); });
  on("voice_signal", (d) => { const g = state.game; if (g && g.id === d.gameId) voice.onSignal(d); });
  on("room_update", (d) => {
    const g = state.game;
    if (!g || g.id !== d.gameId) return;
    g.room = d.spectator ? { ...(g.room || {}), count: d.count, max: d.max, spectators: d.spectators, open: d.open } : d;
    paintVoice();
  });
  on("spectate_end", (d) => {
    const g = state.game;
    if (!g || !g.spectator || g.id !== d.gameId) return;
    toast(d.reason === "closed" ? "The host closed the room." : d.reason === "full" ? "The room limit was lowered." : "This game is over.");
    leaveGame();
  });
  on("move", onServerMove);
  on("game_over", (d) => onServerGameOver(d));
  on("game_reaction", (d) => {
    const g = state.game;
    if (!g || g.mode !== "online" || g.id !== d.gameId || g.spectator) return;
    if (["Good move!", "Well played!", "Wow!", "Nice!", "Good game!", "Thinking...", "Congratulations!"].includes(d.reaction)) toast("Opponent: " + d.reaction);
  });
  on("rematch_update", (d) => {
    const g = state.game;
    if (!g || g.mode !== "online" || g.id !== d.gameId || g.spectator) return;
    if (d.status === "offered") {
      g.rematchState = d.offerer === (g.myUid || (state.me && state.me.uid)) ? "outgoing" : "incoming";
      g.rematchExpiresAt = Number(d.expiresAt) || 0;
    } else {
      g.rematchState = null;
      g.rematchExpiresAt = 0;
      if (d.status === "declined") toast("Rematch request declined.");
      else if (d.status === "cancelled") toast("Rematch request cancelled.");
      else if (d.status === "expired") toast("Rematch request expired.");
    }
    renderGameInfo();
  });
  on("draw_offer", (d) => {
    const g = state.game;
    if (!g || g.mode !== "online" || g.id !== d.gameId) return;
    g.drawOffer = d.from;
    if (d.from !== g.myColor) askDraw();
    renderGameInfo();
  });
  on("draw_declined", (d) => {
    const g = state.game;
    if (!g || g.mode !== "online" || g.id !== d.gameId) return;
    g.drawOffer = null;
    toast("Draw offer declined.");
    renderGameInfo();
  });
  on("opponent_status", (d) => {
    const g = state.game;
    if (!g || g.mode !== "online" || g.id !== d.gameId) return;
    g.opponentOnline = !!d.online;
    g.forfeitAt = d.forfeitAt || null;
    renderGameInfo();
  });
  es.onerror = () => {
    setConn("offline");
    if (es && es.readyState === EventSource.CLOSED) {
      es.close();
      es = null;
      retries++;
      if (retries > 6) { state.resuming = false; setConn("unavailable"); if (GUEST_TOKEN) refreshGuestInfo(); return; }
      retryTimer = setTimeout(connect, Math.min(15000, 1500 * retries));
    }
  };
}

function setConn(c) {
  state.conn = c;
  const el = $("cxConn");
  if (!el) return;
  el.className = "cx-conn " + (c === "online" ? "on" : c === "connecting" ? "" : "off");
  if (GUEST_TOKEN) renderGuest();
  $("cxConnText").textContent = c === "online" ? "Online" : c === "connecting" ? "Connecting" : c === "unavailable" ? "Unavailable" : "Reconnecting";
  renderLobby();
}

function renderMenu() {
  const root = $("cxMenu");
  root.textContent = "";
  if (state.resuming) {
    root.appendChild(h("div", { class: "cx-card" }, [h("div", { class: "cx-loading", id: "cxResuming" }, [h("span", { class: "cx-roll" }), "Getting your game back"])]));
    return;
  }
  const pending = state.incoming.length;
  root.appendChild(h("div", { class: "cx-hero" }, [h("h1", { text: "Chess" }), h("p", { text: "Play the computer, or challenge someone who is online." })]));
  root.appendChild(h("div", { class: "cx-tabs" }, [
    h("button", { class: "cx-tab" + (state.tab === "computer" ? " on" : ""), id: "tabComputer", type: "button", onclick: () => { state.tab = "computer"; renderMenu(); } }, [html("span", "", ICON.cpu).firstChild, "Computer"]),
    h("button", { class: "cx-tab" + (state.tab === "online" ? " on" : ""), id: "tabOnline", type: "button", onclick: () => { state.tab = "online"; renderMenu(); loadPlayers(); loadLinks(); } }, [html("span", "", ICON.users).firstChild, "Online", pending ? h("span", { class: "badge", text: String(pending) }) : null]),
  ]));
  const card = h("div", { class: "cx-card", id: "cxPanel" });
  root.appendChild(card);
  if (state.tab === "computer") renderComputerPanel(card);
  else renderOnlinePanel(card);
}

function renderComputerPanel(card) {
  card.appendChild(h("div", { class: "cx-h", text: "Difficulty" }));
  card.appendChild(h("div", { class: "cx-levels" }, LEVELS.map((l) => h("button", {
    type: "button", class: "cx-level" + (state.level === l.id ? " on" : ""), "data-level": l.id,
    onclick: () => { state.level = l.id; save("level", l.id); renderMenu(); },
  }, [h("div", { class: "lv " + l.id, text: l.mark }), h("div", {}, [h("b", { text: l.name }), h("span", { text: l.note })])]))));
  card.appendChild(h("div", { class: "cx-h", text: "You play as" }));
  card.appendChild(h("div", { class: "cx-chips" }, [["white", "White"], ["random", "Random"], ["black", "Black"]].map(([id, label]) => h("button", {
    type: "button", class: "cx-chip" + (state.color === id ? " on" : ""), "data-color": id,
    onclick: () => { state.color = id; save("color", id); renderMenu(); },
  }, [label]))));
  card.appendChild(h("button", { type: "button", class: "cx-btn", id: "cxStartBot", onclick: (e) => { busy(e.currentTarget, true); setTimeout(startBotGame, 180); } }, ["Start game"]));
}

function renderOnlinePanel(card) {
  card.id = "cxPanel";
  if (state.conn !== "online") {
    card.appendChild(h("div", { class: "cx-empty", id: "cxOffline", text: state.conn === "unavailable" ? "Online play is not available right now. You can still play the computer." : "" }, state.conn === "unavailable" ? [] : [h("span", { class: "cx-roll" }), " Connecting to online play"]));
    return;
  }
  if (state.incoming.length) {
    card.appendChild(h("div", { class: "cx-h", text: "Requests for you" }));
    for (const r of state.incoming) card.appendChild(requestRow(r));
  }
  if (state.outgoing.length) {
    card.appendChild(h("div", { class: "cx-h", text: "Waiting for an answer" }));
    for (const o of state.outgoing) {
      card.appendChild(h("div", { class: "cx-wait", "data-out": o.id }, [avatar(o.to), h("div", { class: "grow" }, [h("b", { text: o.to.name || o.to.username }), h("div", { class: "cx-sub", text: modeName(o.mode) + " | " + ratingLabel(o.friendly) + " | waiting..." })]),
        h("button", { type: "button", class: "cx-btn ghost sm", onclick: () => api("/api/chess/challenge/" + encodeURIComponent(o.id) + "/cancel", {}).catch((e) => toast(e.message)) }, ["Cancel"])]));
    }
  }
  const head = h("div", { class: "cx-h" });
  head.appendChild(h("span", { class: "cx-live", text: "Players online" }));
  card.appendChild(head);
  const input = h("input", { class: "cx-search", id: "cxSearch", type: "search", placeholder: "Search by name or username", autocomplete: "off", value: state.search });
  let t = null;
  input.addEventListener("input", () => { state.search = input.value; state.players = []; state.loadingPlayers = true; paintPlayers(); clearTimeout(t); t = setTimeout(loadPlayers, 280); });
  const wrap = h("div", { class: "cx-searchwrap" });
  wrap.insertAdjacentHTML("beforeend", ICON.search);
  wrap.appendChild(input);
  card.appendChild(wrap);
  card.appendChild(h("div", { class: "cx-players", id: "cxPlayers" }));
  paintPlayers();
  card.appendChild(watchBox());
  card.appendChild(guestBox());
}

const GAME_MODES = [
  { id: "quick", name: "Quick Play", note: "30 seconds a move. A game lasts up to 30 minutes." },
  { id: "standard", name: "Standard Play", note: "10 minutes per player (20 minutes total)." },
];
const modeName = (m) => (m === "standard" ? "Standard Play" : "Quick Play");
const ratingLabel = (friendly) => friendly ? "FRIENDLY · UNRATED" : "RATED";

function matchBadge(friendly, id) {
  return h("span", { id, class: "cx-match-badge" + (friendly ? " friendly" : ""), text: ratingLabel(friendly) });
}

function friendlyChoice(current, set) {
  const row = h("div", { class: "cx-friendly-setting" });
  row.appendChild(h("span", { class: "cx-friendly-label", text: "Friendly" }));
  row.appendChild(h("details", { class: "cx-friendly-help" }, [
    h("summary", { title: "About Friendly games", "aria-label": "About Friendly games" }, [h("span", { text: "?" })]),
    h("div", { class: "cx-friendly-popover" }, [h("p", { text: "Friendly games do not affect either player's rating. Wins, losses and draws will not increase or decrease either player's rating. Play casually, practise new strategies and enjoy the game without worrying about your rating." })]),
  ]));
  const toggle = h("button", { type: "button", class: "cx-switch", role: "switch", "aria-label": "Friendly", onclick: () => { set(!current()); paint(); } }, [h("i")]);
  const paint = () => {
    toggle.classList.toggle("on", current());
    toggle.setAttribute("aria-checked", current() ? "true" : "false");
  };
  paint();
  row.appendChild(toggle);
  return row;
}

function modeCards(current, set) {
  const wrap = h("div", { class: "cx-modes", role: "radiogroup", "aria-label": "Game mode" });
  for (const m of GAME_MODES) {
    const on = current() === m.id;
    wrap.appendChild(h("button", { type: "button", class: "cx-mode" + (on ? " on" : ""), "data-mode": m.id, role: "radio", "aria-checked": on ? "true" : "false", onclick: () => { if (current() !== m.id) set(m.id); } }, [
      h("span", { class: "cx-mode-box", "aria-hidden": "true" }),
      h("span", { class: "cx-mode-txt" }, [h("b", { text: m.name }), h("span", { text: m.note })]),
    ]));
  }
  return wrap;
}

const GUEST_VALID = [10, 30, 60, 180, 1440];
const gopt = {
  minutes: TIMES.includes(Number(store("gminutes"))) ? Number(store("gminutes")) : 10,
  valid: GUEST_VALID.includes(Number(store("gvalid"))) ? Number(store("gvalid")) : 60,
  color: ["white", "black", "random"].includes(store("gcolor")) ? store("gcolor") : "random",
};

function learnMore(paragraphs) {
  return h("details", { class: "cx-learn mini" }, [h("summary", { text: "Learn more" }), h("div", {}, paragraphs.map((t) => h("p", { text: t })))]);
}

function guestLinkUrl(token) { return location.origin + "/chess/guest/" + token; }


function guestBox() {
  const box = h("div", { class: "cx-guestbox", id: "cxGuestBox" });
  box.appendChild(h("div", { class: "cx-h", text: "Play with a guest" }));
  const chips = (label, items, current, set) => {
    box.appendChild(h("div", { class: "cx-sub", style: "margin:10px 0 6px", text: label }));
    box.appendChild(h("div", { class: "cx-chips" }, items.map(([val, text]) => h("button", {
      type: "button", class: "cx-chip" + (current() === val ? " on" : ""), onclick: () => { set(val); renderMenu(); },
    }, [text]))));
  };
  chips("You play as", [["random", "Random"], ["white", "White"], ["black", "Black"]], () => gopt.color, (v) => { gopt.color = v; save("gcolor", v); });
  box.appendChild(h("button", { type: "button", class: "cx-btn", id: "cxMakeLink", onclick: () => openCreateSheet() }, ["Create Multiplayer Link"]));
  box.appendChild(learnMore([
    "Create a multiplayer link so someone can join as a guest or sign in with Google.",
    "Pick Quick Play (30 seconds a move, up to 30 minutes total) or Standard Play (10 minutes per player, 20 minutes total) when you create the link.",
    "A link nobody plays on stops working after 24 hours, and it stops working when the game ends.",
  ]));
  if (state.links && state.links.length) {
    box.appendChild(h("div", { class: "cx-h", text: "Your active links" }));
    const list = h("div", { class: "cx-link-list cx-link-list-chess" });
    for (const l of state.links) {
      const url = guestLinkUrl(l.token), playing = l.status === "playing";
      const end = playing ? null : h("button", { type: "button", class: "cx-btn ghost sm", "data-cancel": l.token, onclick: (e) => cancelLink(l, e.currentTarget) }, ["End"]);
      const share = playing ? null : (() => { const b = h("button", { type: "button", class: "cx-vbtn sm on cx-link-share", "data-copy": l.token, "aria-label": "Share game link", onclick: () => shareLink(url) }); b.innerHTML = VI.share; return b; })();
      const status = h("span", { class: "cx-link-chip status" + (playing ? " is-playing" : " is-waiting"), text: playing ? "A player is playing" : "Waiting for a player" });
      const friendly = h("span", { class: "cx-link-chip" + (l.friendly ? " friendly" : ""), text: ratingLabel(l.friendly) });
      const expiry = playing ? null : h("span", { class: "cx-link-expiry", "data-countdown-deadline": String(Date.now() + Math.max(0, l.expiresAt - serverNow())), text: "--:--:--" });
      const rows = [
        h("div", { class: "cx-link-table-row", role: "row" }, [h("span", { class: "cx-link-table-label", role: "rowheader", text: "Access" }), h("span", { class: "cx-link-table-value", role: "cell", text: l.requireGoogle ? "Google sign-in required" : "Guests allowed" })]),
        h("div", { class: "cx-link-table-row", role: "row" }, [h("span", { class: "cx-link-table-label", role: "rowheader", text: "Status" }), h("span", { class: "cx-link-table-value", role: "cell" }, [status])]),
        h("div", { class: "cx-link-table-row", role: "row" }, [h("span", { class: "cx-link-table-label", role: "rowheader", text: "Match type" }), h("span", { class: "cx-link-table-value", role: "cell" }, [friendly])]),
      ];
      if (expiry) rows.push(h("div", { class: "cx-link-table-row", role: "row" }, [h("span", { class: "cx-link-table-label", role: "rowheader", text: "Expire in" }), h("span", { class: "cx-link-table-value", role: "cell" }, [expiry])]));
      const details = h("div", { class: "cx-link-details" }, [
        h("span", { class: "cx-link-chip mode", text: modeName(l.mode) }),
        h("div", { class: "cx-link-table", role: "table", "aria-label": "Multiplayer link details" }, rows),
      ]);
      list.appendChild(h("div", { class: "cx-linkrow cx-linkrow-chess" + (playing ? " is-playing" : ""), "data-link": l.token }, [
        h("div", { class: "cx-link-main" }, [
          h("div", { class: "cx-link-title" }, [
            h("div", { class: "cx-link-title-main" }, [h("b", { text: "Multiplayer game" }), end]),
            share,
          ]),
          details,
        ]),
      ]));
    }
    box.appendChild(list);
  }
  return box;
}

async function loadLinks() {
  if (state.conn !== "online") return;
  try {
    const d = await api("/api/chess/guest/links");
    state.links = d.links || [];
    if (state.tab === "online" && !$("cxMenu").hidden && !document.activeElement.matches("input")) renderMenu();
  } catch { /* the list just stays as it was */ }
}

function openCreateSheet() {
  let mode = "quick";
  let friendly = false;
  const requireGoogleInput = h("input", { type: "checkbox", id: "cxRequireGoogle" });
  const cards = h("div");
  const paint = () => { cards.textContent = ""; cards.appendChild(modeCards(() => mode, (v) => { mode = v; paint(); })); };
  paint();
  const m = modal([
    h("h2", { text: "Create Multiplayer Link" }),
    h("p", { text: "Choose how this game is timed." }),
    h("div", { style: "margin-top:12px" }, [cards]),
    friendlyChoice(() => friendly, (v) => { friendly = v; }),
    h("div", { class: "cx-google-access" }, [
      h("label", { class: "cx-google-toggle", for: "cxRequireGoogle" }, [requireGoogleInput, h("span", {}, [h("b", { text: "Require Google sign-in" })])]),
      h("details", { class: "cx-google-help" }, [
        h("summary", { title: "About Google sign-in", "aria-label": "About Google sign-in" }, [h("span", { text: "?" })]),
        h("div", { class: "cx-google-popover" }, [h("p", { text: "When enabled, invitees must sign in with Google." })]),
      ]),
    ]),
    h("div", { class: "row" }, [
      h("button", { type: "button", class: "cx-btn ghost", id: "cxCreateCancel", onclick: () => m.close() }, ["Cancel"]),
      h("button", { type: "button", class: "cx-btn", id: "cxCreateGo", onclick: async (e) => {
        const btn = e.currentTarget;
        busy(btn, true);
        if (await createLink(mode, friendly, requireGoogleInput.checked)) m.close(); else busy(btn, false);
      } }, ["Create"]),
    ]),
  ]);
}

async function createLink(mode, friendly = false, requireGoogle = false) {
  try {
    const d = await api("/api/chess/guest/links", { color: gopt.color, mode, friendly, requireGoogle });
    state.links = [d.link].concat(state.links || []);
    renderMenu();
    shareLink(guestLinkUrl(d.link.token), true);
    return true;
  } catch (e) { toast(e.message); return false; }
}

async function shareLink(url, fresh) {
  if (navigator.share && !fresh) {
    try { await navigator.share({ title: "Play chess with me", text: "Play chess with me on ES TEAMS TV", url }); return; } catch (e) { if (e && e.name === "AbortError") return; }
  }
  try { await navigator.clipboard.writeText(url); toast(fresh ? "Link created and copied. Send it to your guest." : "Link copied."); }
  catch { window.prompt("Copy this link", url); }
}

async function cancelLink(l, btn) {
  busy(btn, true);
  try {
    await api("/api/chess/guest/links/" + encodeURIComponent(l.token) + "/cancel", {});
    state.links = (state.links || []).filter((x) => x.token !== l.token);
    renderMenu();
  } catch (e) { busy(btn, false); toast(e.message); }
}

function requestRow(r) {
  const left = Math.max(0, Math.round((r.expiresAt - serverNow()) / 1000));
  return h("div", { class: "cx-req", "data-req": r.id }, [avatar(r.from), h("div", { class: "cx-pinfo" }, [h("b", { text: r.from.name || r.from.username }), h("span", { text: "wants to play | " + modeName(r.mode) + " | " + left + "s" }), matchBadge(r.friendly)]),
    h("div", { class: "acts" }, [
      h("button", { type: "button", class: "cx-btn sm", "data-accept": r.id, onclick: () => respondChallenge(r, true) }, ["Accept"]),
      h("button", { type: "button", class: "cx-btn ghost sm", "data-decline": r.id, onclick: () => respondChallenge(r, false) }, ["Decline"]),
    ])]);
}

async function respondChallenge(r, accept) {
  if (accept && state.game && state.game.mode === "bot" && !state.game.over && state.game.chess.history().length) {
    if (!window.confirm("Leave your game against the computer?")) return;
  }
  try {
    await api("/api/chess/challenge/" + encodeURIComponent(r.id) + "/respond", { accept });
    state.incoming = state.incoming.filter((x) => x.id !== r.id);
    renderLobby();
    renderBanner();
  } catch (e) { toast(e.message); }
}

async function loadPlayers() {
  if (state.conn !== "online") return;
  state.loadingPlayers = true;
  paintPlayers();
  try {
    const d = await api("/api/chess/online?q=" + encodeURIComponent(state.search.trim()));
    state.players = d.players || [];
  } catch { /* the list just stays as it was */ }
  state.loadingPlayers = false;
  paintPlayers();
}

function playerName(p) {
  const b = h("b", {}, [h("span", { text: p.name || p.username, style: "overflow:hidden;text-overflow:ellipsis" })]);
  if (p.verified) b.insertAdjacentHTML("beforeend", ICON.tick);
  return b;
}

function paintPlayers() {
  const box = $("cxPlayers");
  if (!box) return;
  box.textContent = "";
  if (state.loadingPlayers && !state.players.length) {
    if (state.search.trim()) {
      box.appendChild(h("div", { class: "cx-loading" }, [h("span", { class: "cx-dots" }, [h("span"), h("span"), h("span")]), "Searching"]));
    } else {
      for (let i = 0; i < 3; i++) box.appendChild(h("div", { class: "cx-sk" }, [h("i"), h("div", { class: "l" }, [h("b"), h("b")])]));
    }
    return;
  }
  if (!state.players.length) {
    box.appendChild(h("div", { class: "cx-empty", text: "No player at the moment" }));
    return;
  }
  for (const p of state.players) {
    const waiting = state.outgoing.some((o) => o.to.uid === p.uid);
    const can = p.status === "available" && !waiting && !(state.game && !state.game.over);
    const label = p.status === "offline" ? "Offline" : p.status === "playing" ? "In a game" : "Online";
    box.appendChild(h("div", { class: "cx-player", "data-uid": p.uid }, [avatar(p, p.status), h("div", { class: "cx-pinfo" }, [playerName(p), h("span", { text: "@" + p.username + " | " + label })]),
      h("button", { type: "button", class: "cx-btn pill", "data-challenge": p.uid, disabled: can ? null : true, onclick: () => openChallengeSheet(p) }, [waiting ? null : html("span", "", ICON.swords).firstChild, waiting ? "Sent" : "Challenge"])]));
  }
}

function openChallengeSheet(p) {
  let color = state.challengeColor;
  let mode = "quick";
  let friendly = false;
  const modeBox = h("div", { style: "margin-top:12px" });
  const paintMode = () => { modeBox.textContent = ""; modeBox.appendChild(modeCards(() => mode, (v) => { mode = v; paintMode(); })); };
  paintMode();
  const colorRow = h("div", { class: "cx-chips", style: "justify-content:center;margin-top:12px" });
  const paint = () => {
    colorRow.textContent = "";
    for (const [id, label] of [["random", "Random"], ["white", "White"], ["black", "Black"]]) colorRow.appendChild(h("button", { type: "button", class: "cx-chip" + (color === id ? " on" : ""), "data-pick": id, onclick: () => { color = id; paint(); } }, [label]));
  };
  paint();
  const m = modal([
    h("h2", { text: "Challenge " + (p.name || p.username) }),
    colorRow,
    modeBox,
    friendlyChoice(() => friendly, (v) => { friendly = v; }),
    learnMore([
      "They will see your request and can accept or decline.",
      "Quick Play: each player must make each move within 30 seconds, and a game lasts up to 30 minutes. If it is still undecided, the stronger position wins.",
      "Standard Play: each player has 10 minutes on their own clock (20 minutes total), which runs only on their turn.",
    ]),
    h("div", { class: "row" }, [
      h("button", { type: "button", class: "cx-btn ghost", onclick: () => m.close() }, ["Cancel"]),
      h("button", { type: "button", class: "cx-btn", id: "cxSend", onclick: async (e) => {
        const btn = e.currentTarget;
        busy(btn, true);
        try {
          await api("/api/chess/challenge", { toUid: p.uid, color, mode, friendly });
          state.challengeColor = color; save("ccolor", color);
          m.close();
          toast("Request sent to " + (p.name || p.username) + ".");
        } catch (err) { busy(btn, false); toast(err.message); }
      } }, ["Send request"]),
    ]),
  ]);
}
function renderLobby() {
  if (GUEST_TOKEN) return;
  if ($("cxMenu") && !$("cxMenu").hidden) {
    const focused = document.activeElement && document.activeElement.id === "cxSearch";
    const pos = focused ? document.activeElement.selectionStart : 0;
    renderMenu();
    if (focused && $("cxSearch")) { $("cxSearch").focus(); try { $("cxSearch").setSelectionRange(pos, pos); } catch { /* ignore */ } }
  }
}

function renderBanner() {
  if (GUEST_TOKEN) return;
  let b = $("cxBanner");
  if (!b) { b = h("div", { id: "cxBanner", class: "cx-banner" }); document.body.appendChild(b); }
  b.textContent = "";
  const inGame = state.game && state.game.mode === "online" && !state.game.over;
  if (inGame) return;
  const onList = state.tab === "online" && $("cxMenu") && !$("cxMenu").hidden;
  if (onList) return;
  for (const r of state.incoming) b.appendChild(requestRow(r));
}

setInterval(() => {
  const now = serverNow();
  const gone = state.incoming.filter((r) => r.expiresAt <= now);
  if (gone.length) { state.incoming = state.incoming.filter((r) => r.expiresAt > now); renderLobby(); renderBanner(); }
  document.querySelectorAll("[data-req]").forEach((el) => {
    const r = state.incoming.find((x) => x.id === el.getAttribute("data-req"));
    const span = el.querySelector(".cx-pinfo span");
    if (r && span) span.textContent = "wants to play | 60s a move | " + Math.max(0, Math.round((r.expiresAt - now) / 1000)) + "s";
  });
}, 1000);
setInterval(() => { if (!document.hidden && state.tab === "online" && !$("cxMenu").hidden) loadPlayers(); }, 12000);

let worker = null;
let workerBroken = false;
let botSeq = 0;
const botWaiting = new Map();

function getWorker() {
  if (workerBroken) return null;
  if (worker) return worker;
  try {
    worker = new Worker("/chess/chess-worker.js", { type: "module" });
    worker.onmessage = (e) => { const cb = botWaiting.get(e.data.id); if (cb) { botWaiting.delete(e.data.id); cb(e.data); } };
    worker.onerror = () => { workerBroken = true; worker = null; for (const [id, cb] of botWaiting) { botWaiting.delete(id); cb({ id, error: "worker" }); } };
  } catch { workerBroken = true; worker = null; }
  return worker;
}

function askBot(payload) {
  return new Promise((resolve) => {
    const id = ++botSeq;
    let done = false;
    const finish = (data) => { if (done) return; done = true; botWaiting.delete(id); resolve(data); };
    const fallback = async () => {
      try {
        const { chooseFromMoves } = await import("/chess/chess-bot.js");
        await new Promise((r) => setTimeout(r, 30));
        const r = chooseFromMoves(payload.startFen, payload.moves, payload.level);
        finish({ id, uci: r ? r.uci : null });
      } catch { finish({ id, uci: null }); }
    };
    const w = getWorker();
    if (!w) { fallback(); return; }
    botWaiting.set(id, (data) => (data.error ? fallback() : finish(data)));
    w.postMessage({ id, ...payload });
    setTimeout(() => { if (!done) fallback(); }, 15000);
  });
}

function startBotGame() {
  const color = state.color === "random" ? (Math.random() < 0.5 ? "w" : "b") : state.color === "white" ? "w" : "b";
  const level = state.level;
  const startedAt = Date.now();
  enterGame({
    mode: "bot", chess: new Chess(), myColor: color, flipped: color === "b", level,
    selected: null, targets: new Map(), legal: [], last: null, over: false, result: null, thinking: false, botToken: 0,
    opponent: botOpponent(level),
    rewardToken: null, analysisClientId: newAnalysisClientId(), humanLog: [], blur: { count: 0, ms: 0, at: 0 }, undone: false,
    minutes: 30, endsAt: startedAt + CHESS_GAME_MAX_MS, turnStart: startedAt,
    clocks: { w: CHESS_MOVE_MS, b: CHESS_MOVE_MS },
  });
  const g = state.game;
  if (level === "hard" && !GUEST_TOKEN) {
    api("/api/chess/bot/start", { level: "hard" }).then((d) => { if (state.game === g && d && d.token) { g.rewardToken = d.token; saveGame(); } }).catch(() => {});
  }
  if (g.chess.turnColor() !== g.myColor) botTurn();
}

function newAnalysisClientId() {
  try {
    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    return [...bytes].map((value) => value.toString(16).padStart(2, "0")).join("");
  } catch { return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 20)}`; }
}

function botTurn() {
  const g = state.game;
  if (!g || g.mode !== "bot" || g.over) return;
  const token = ++g.botToken;
  g.thinking = true;
  renderGameInfo();
  paintBoard();
  const started = Date.now();
  askBot({ startFen: g.chess.startFen, moves: g.chess.uciHistory(), level: g.level }).then((res) => {
    const wait = Math.max(0, 450 - (Date.now() - started));
    setTimeout(() => {
      if (state.game !== g || g.botToken !== token || g.over) return;
      g.thinking = false;
      if (!res.uci) { checkBotEnd(); return; }
      const info = g.chess.move({ from: res.uci.slice(0, 2), to: res.uci.slice(2, 4), promotion: res.uci[4] });
      if (!info) { renderGameInfo(); return; }
      afterMove(info);
      g.turnStart = Date.now();
      checkBotEnd();
    }, wait);
  });
}

function checkBotEnd() {
  const g = state.game;
  if (!g || g.mode !== "bot") return;
  const res = g.chess.result();
  if (!res.over) { renderGameInfo(); return; }
  g.over = true;
  g.result = { winner: res.winner, reason: res.reason };
  renderGameInfo();
  paintBoard();
  showResult();
}

function saveGame() {
  const g = state.game;
  try {
    if (GUEST_TOKEN || !g || g.mode !== "bot" || g.over) { localStorage.removeItem(SAVE_KEY); return; }
    localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, mode: "bot", fen: g.chess.startFen, moves: g.chess.uciHistory(), color: g.myColor, level: g.level, flipped: !!g.flipped, rt: g.rewardToken || null, ai: g.analysisClientId || null, hl: g.humanLog || [], bl: g.blur ? { count: g.blur.count, ms: g.blur.ms } : { count: 0, ms: 0 }, un: !!g.undone, ea: g.endsAt, ts: g.turnStart, at: Date.now() }));
  } catch { /* storage full or private mode: the game just will not survive a reload */ }
}

function finishBotByTime(g, winner, reason) {
  if (!g || g.mode !== "bot" || g.over) return;
  if (reason === "move_timeout") g.clocks[g.chess.turnColor()] = 0;
  g.botToken++;
  g.thinking = false;
  g.over = true;
  g.result = { winner, reason };
  renderGameInfo();
  paintBoard();
  showResult();
}

function markOnline(id) {
  try { if (id) localStorage.setItem("cx_online", JSON.stringify({ id, at: Date.now() })); else localStorage.removeItem("cx_online"); } catch { /* ignore */ }
}

function hadOnlineGame() {
  try { const d = JSON.parse(localStorage.getItem("cx_online") || "null"); return !!(d && Date.now() - d.at < 20 * 60 * 1000); } catch { return false; }
}

function botOpponent(level) { return { name: "Computer", username: level, photo: null, bot: true }; }

function restoreBotGame() {
  if (GUEST_TOKEN) return false;
  let d = null;
  try { d = JSON.parse(localStorage.getItem(SAVE_KEY) || "null"); } catch { d = null; }
  if (!d || d.mode !== "bot" || !Array.isArray(d.moves) || !LEVELS.some((l) => l.id === d.level) || Date.now() - (d.at || 0) > 7 * 24 * 3600 * 1000) { try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ } return false; }
  try {
    const chess = new Chess(d.fen);
    for (const u of d.moves) if (!chess.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })) throw new Error("bad move");
    if (chess.result().over) { localStorage.removeItem(SAVE_KEY); return false; }
    const last = d.moves[d.moves.length - 1];
    enterGame({
      mode: "bot", chess, myColor: d.color === "b" ? "b" : "w", flipped: !!d.flipped, level: d.level,
      selected: null, targets: new Map(), legal: [], last: last ? { from: last.slice(0, 2), to: last.slice(2, 4) } : null, over: false, result: null, thinking: false, botToken: 0,
      opponent: botOpponent(d.level),
      rewardToken: typeof d.rt === "string" ? d.rt : null, analysisClientId: typeof d.ai === "string" ? d.ai : newAnalysisClientId(), humanLog: Array.isArray(d.hl) ? d.hl.slice(-400) : [],
      blur: { count: Number(d.bl && d.bl.count) || 0, ms: Number(d.bl && d.bl.ms) || 0, at: 0 }, undone: !!d.un,
      minutes: 30, endsAt: Number(d.ea) || Date.now() + CHESS_GAME_MAX_MS,
      turnStart: Number(d.ts) || Date.now(), clocks: { w: CHESS_MOVE_MS, b: CHESS_MOVE_MS },
    });
    toast("Welcome back to your game.");
    const g = state.game;
    if (g.chess.turnColor() !== g.myColor) botTurn();
    return true;
  } catch { try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ } return false; }
}

function enterGame(g) {
  state.game = g;
  g.legal = g.chess.moves();
  const back = $("cxBack");
  if (back) back.setAttribute("href", "/chess");
  $("cxMenu").hidden = true;
  $("cxGuest").hidden = true;
  $("cxGame").hidden = false;
  renderBanner();
  buildBoard();
  renderGameInfo();
  paintBoard();
  window.scrollTo(0, 0);
}

function leaveGame() {
  const g = state.game;
  if (g) g.botToken++;
  if (g && g.spectator) api("/api/chess/spectate/leave", {}).catch(() => {});
  voice.stop();
  roomUi = null;
  $("cxVoiceDock").hidden = true;
  $("cxVoiceDock").removeAttribute("data-key");
  state.game = null;
  if (!GUEST_TOKEN) { const back = $("cxBack"); if (back) back.setAttribute("href", "/"); }
  saveGame();
  markOnline(null);
  $("cxGame").hidden = true;
  $("cxMenu").hidden = false;
  renderMenu();
  renderBanner();
  if (state.tab === "online") loadPlayers();
}

let cells = {};
let dropPoint = null;   // where a dragged piece was let go, so it lands from there
const activePieceAnimations = new Map();
const PIECE_MOVE_DURATION_MS = 220;
// chess.com-style glide: quick start, soft landing with a tiny settle
const easePieceMove = (t) => {
  const c = 1 - Math.pow(1 - t, 3.2);
  return t < 0.82 ? c : c + Math.sin((t - 0.82) / 0.18 * Math.PI) * 0.012;
};
const prefs = {
  anim: () => store("anim", "1") !== "0",
  haptic: () => store("haptic", "1") !== "0",
  autoq: () => store("autoq", "0") === "1",
};
function buzz(ms) {
  if (!prefs.haptic()) return;
  try { if (navigator.vibrate) navigator.vibrate(ms); } catch { /* unsupported */ }
}
const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function stopPieceAnimation(node) {
  const animation = activePieceAnimations.get(node);
  if (animation) cancelAnimationFrame(animation.frame);
  activePieceAnimations.delete(node);
  node.classList.remove("cx-moving");
  node.style.removeProperty("transform");
  if (node.parentElement) node.parentElement.classList.remove("cx-fly");
}

// opts.lift: raise + scale while travelling, opts.arc: knight hop, opts.fromScale: start size (dropped pieces)
function animatePieceMove(node, fromX, fromY, opts = {}) {
  if (!prefs.anim() || reduceMotion() || Math.hypot(fromX, fromY) < 1) return;
  const dist = Math.hypot(fromX, fromY);
  const duration = Math.min(300, PIECE_MOVE_DURATION_MS + dist * 0.12);
  const animation = { start: performance.now(), frame: 0 };
  activePieceAnimations.set(node, animation);
  node.classList.add("cx-moving");
  if (node.parentElement) node.parentElement.classList.add("cx-fly");
  node.style.transform = `translate3d(${fromX}px, ${fromY}px, 0) scale(${opts.fromScale || 1})`;
  const step = (now) => {
    if (activePieceAnimations.get(node) !== animation) return;
    const progress = Math.min(1, Math.max(0, (now - animation.start) / duration));
    const e = easePieceMove(progress);
    const remaining = 1 - e;
    const bell = Math.sin(Math.PI * progress);
    const arc = opts.arc ? bell * Math.min(14, dist * 0.18) : 0;
    const lift = opts.lift === false ? 1 : 1 + bell * 0.09;
    const startScale = opts.fromScale || 1;
    const scale = lift * (startScale + (1 - startScale) * Math.min(1, progress * 2));
    node.style.transform = `translate3d(${fromX * remaining}px, ${fromY * remaining - arc}px, 0) scale(${scale})`;
    if (progress < 1) animation.frame = requestAnimationFrame(step);
    else {
      activePieceAnimations.delete(node);
      node.classList.remove("cx-moving");
      node.style.removeProperty("transform");
      if (node.parentElement) node.parentElement.classList.remove("cx-fly");
    }
  };
  animation.frame = requestAnimationFrame(step);
}

function shakePiece(node) {
  if (!node) return;
  buzz([18, 40, 18]);
  if (!prefs.anim() || reduceMotion()) return;
  node.classList.remove("cx-shake");
  void node.getBoundingClientRect();
  node.classList.add("cx-shake");
  setTimeout(() => node.classList.remove("cx-shake"), 460);
}

function setPieceCode(node, code) {
  node.setAttribute("data-piece", code);
  const use = node.querySelector("use");
  if (use) use.setAttribute("href", "#" + code);
}

function buildBoard() {
  const g = state.game;
  const board = $("cxBoard");
  board.textContent = "";
  cells = {};
  for (let i = 0; i < 64; i++) {
    const r = Math.floor(i / 8), c = i % 8;
    const file = g.flipped ? 7 - c : c;
    const rank = g.flipped ? r + 1 : 8 - r;
    const name = FILES[file] + rank;
    const light = (file + rank) % 2 === 1;
    const el = h("div", { class: "cx-sq " + (light ? "l" : "d"), "data-sq": name });
    if (c === 0) el.appendChild(h("span", { class: "cx-co r", text: String(rank) }));
    if (r === 7) el.appendChild(h("span", { class: "cx-co f", text: FILES[file] }));
    board.appendChild(el);
    cells[name] = el;
  }
}

function paintBoard(animationInfo = null) {
  const g = state.game;
  if (!g) return;
  const displayChess = g.analysisReviewChess || g.chess;
  const grid = displayChess.grid();
  const kingCheck = displayChess.isCheck() ? findKing(grid, displayChess.turnColor()) : null;
  const before = [];
  for (const [square, cell] of Object.entries(cells)) {
    const node = cell.querySelector(".cx-pc");
    if (node) before.push({ square, node, code: node.getAttribute("data-piece"), rect: node.getBoundingClientRect() });
  }

  const codeAt = (square) => {
    const file = FILES.indexOf(square[0]);
    const rank = 8 - Number(square[1]);
    const piece = grid[rank] && grid[rank][file];
    return piece ? piece.color + piece.type : null;
  };
  const stationary = new Set();
  for (const item of before) if (codeAt(item.square) === item.code) stationary.add(item.node);
  const missing = before.filter((item) => !stationary.has(item.node));
  const destinations = [];
  for (const [square, cell] of Object.entries(cells)) {
    const code = codeAt(square);
    if (code && !stationary.has(cell.querySelector(".cx-pc"))) destinations.push({ square, cell, code });
  }
  const used = new Set();
  const moved = [];
  for (const dest of destinations) {
    const candidates = missing.filter((item) => !used.has(item.node) && (item.code === dest.code || (animationInfo && item.square === animationInfo.from && dest.square === animationInfo.to)));
    candidates.sort((a, b) => {
      if (animationInfo && dest.square === animationInfo.to) {
        const aIsMover = a.square === animationInfo.from ? 1 : 0;
        const bIsMover = b.square === animationInfo.from ? 1 : 0;
        if (aIsMover !== bIsMover) return bIsMover - aIsMover;
      }
      const distance = (item) => Math.pow(item.rect.left - dest.cell.getBoundingClientRect().left, 2) + Math.pow(item.rect.top - dest.cell.getBoundingClientRect().top, 2);
      return distance(a) - distance(b);
    });
    const source = candidates[0];
    if (!source) continue;
    used.add(source.node);
    const captured = dest.cell.querySelector(".cx-pc");
    if (captured && captured !== source.node) {
      if (prefs.anim() && !reduceMotion()) {
        captured.classList.remove("cx-pc");
        captured.classList.add("cx-pc-out");
        setTimeout(() => captured.remove(), 320);
      } else captured.remove();
    }
    stopPieceAnimation(source.node);
    source.node.remove();
    setPieceCode(source.node, dest.code);
    dest.cell.insertBefore(source.node, dest.cell.firstChild);
    const targetRect = source.node.getBoundingClientRect();
    let dx = source.rect.left - targetRect.left, dy = source.rect.top - targetRect.top, fromScale = 1;
    const isMover = animationInfo && source.square === animationInfo.from && dest.square === animationInfo.to;
    if (isMover && dropPoint && Date.now() - dropPoint.at < 600) {
      dx = dropPoint.x - (targetRect.left + targetRect.width / 2);
      dy = dropPoint.y - (targetRect.top + targetRect.height / 2);
      fromScale = Math.min(1.3, dropPoint.size / Math.max(1, targetRect.width));
    }
    if (isMover) dropPoint = null;
    moved.push({ node: source.node, dx, dy, fromScale, knight: dest.code[1] === "n" });
  }

  for (const item of missing) if (!used.has(item.node)) {
    stopPieceAnimation(item.node);
    item.node.remove();
  }

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const name = FILES[c] + (8 - r);
      const el = cells[name];
      const p = grid[r][c];
      const code = p ? p.color + p.type : null;
      let pieceNode = el.querySelector(".cx-pc");
      if (!code && pieceNode) { stopPieceAnimation(pieceNode); pieceNode.remove(); }
      else if (code && (!pieceNode || pieceNode.getAttribute("data-piece") !== code)) {
        if (pieceNode) { stopPieceAnimation(pieceNode); pieceNode.remove(); }
        pieceNode = pieceSvg(code, "cx-pc");
        el.insertBefore(pieceNode, el.firstChild);
      }
      const lastMove = g.analysisReviewMode ? g.analysisReviewLast : g.last;
      el.classList.toggle("last", !!(lastMove && (lastMove.from === name || lastMove.to === name)));
      el.classList.toggle("sel", g.selected === name);
      el.classList.toggle("chk", kingCheck === name);
      const tg = g.selected && g.targets.has(name);
      el.classList.toggle("tgt", !!tg);
      el.classList.toggle("cap", !!(tg && (p || g.targets.get(name)[0].flags & 4)));
    }
  }

  for (const item of moved) animatePieceMove(item.node, item.dx, item.dy, { arc: item.knight, fromScale: item.fromScale });
  if (animationInfo && animationInfo.capture) {
    const landing = cells[animationInfo.to];
    if (landing) {
      landing.classList.add("cx-capture-hit");
      setTimeout(() => landing.classList.remove("cx-capture-hit"), 420);
    }
  }
  if (animationInfo) clearMarks();
  else if (marks.squares.size || marks.arrows.size) renderMarks();
  if (kingCheck && animationInfo && cells[kingCheck]) {
    const kn = cells[kingCheck].querySelector(".cx-pc");
    if (kn) setTimeout(() => shakePiece(kn), 170);
  }
  const think = $("cxThink");
  if (think) think.hidden = !(g.mode === "bot" && g.thinking);
}

function findKing(grid, color) {
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const p = grid[r][c]; if (p && p.type === "k" && p.color === color) return FILES[c] + (8 - r); }
  return null;
}

function canMove() {
  const g = state.game;
  if (!g || g.over || g.spectator) return false;
  if (g.chess.turnColor() !== g.myColor) return false;
  if (g.mode === "bot") return !g.thinking;
  return !g.pending;
}

function select(sq) {
  const g = state.game;
  g.selected = sq;
  g.targets = new Map();
  for (const m of g.legal) if (m.from === sq) { const list = g.targets.get(m.to) || []; list.push(m); g.targets.set(m.to, list); }
  paintBoard();
}

function clearSelection() {
  const g = state.game;
  g.selected = null;
  g.targets = new Map();
  paintBoard();
}

function squareAt(x, y) {
  const el = document.elementFromPoint(x, y);
  const sq = el && el.closest ? el.closest(".cx-sq") : null;
  return sq ? sq.getAttribute("data-sq") : null;
}

let drag = null;
function wireBoard() {
  const board = $("cxBoard");
  board.addEventListener("pointerdown", (e) => {
    const g = state.game;
    if (!g || e.button > 0) return;
    const sq = squareAt(e.clientX, e.clientY);
    if (!sq) return;
    if (!canMove()) return;
    if (g.selected && g.targets.has(sq)) { attemptMove(g.selected, sq); return; }
    const p = g.chess.pieceAt(sq);
    if (p && p.color === g.myColor) {
      select(sq);
      drag = { from: sq, x: e.clientX, y: e.clientY, started: false, id: e.pointerId, ghost: null, hover: null };
      try { board.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    } else if (g.selected) clearSelection();
  });
  board.addEventListener("pointermove", (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    if (!drag.started) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return;
      drag.started = true;
      const p = state.game.chess.pieceAt(drag.from);
      drag.ghost = pieceSvg(p.color + p.type, "cx-ghost");
      document.body.appendChild(drag.ghost);
      const origin = cells[drag.from].querySelector(".cx-pc");
      if (origin) origin.classList.add("ghosted");
    }
    drag.ghost.style.left = e.clientX + "px";
    drag.ghost.style.top = e.clientY + "px";
    const over = squareAt(e.clientX, e.clientY);
    if (over !== drag.hover) {
      if (drag.hover && cells[drag.hover]) cells[drag.hover].classList.remove("hover");
      drag.hover = over;
      if (over && cells[over] && state.game.targets.has(over)) cells[over].classList.add("hover");
    }
  });
  const end = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const d = drag;
    drag = null;
    let ghostBox = null;
    if (d.ghost) { ghostBox = d.ghost.getBoundingClientRect(); d.ghost.remove(); }
    if (d.hover && cells[d.hover]) cells[d.hover].classList.remove("hover");
    const origin = cells[d.from] && cells[d.from].querySelector(".cx-pc");
    if (origin) origin.classList.remove("ghosted");
    if (!d.started || e.type === "pointercancel") return;
    const to = squareAt(e.clientX, e.clientY);
    const g = state.game;
    if (g && to && g.targets.has(to)) {
      if (ghostBox) dropPoint = { x: ghostBox.left + ghostBox.width / 2, y: ghostBox.top + ghostBox.height / 2, size: ghostBox.width * 0.82, at: Date.now() };
      attemptMove(d.from, to);
    } else if (g && origin && ghostBox) {
      // illegal drop: glide back to its square, then shake
      const r = origin.getBoundingClientRect();
      animatePieceMove(origin, ghostBox.left + ghostBox.width / 2 - (r.left + r.width / 2), ghostBox.top + ghostBox.height / 2 - (r.top + r.height / 2), { lift: false, fromScale: 1.1 });
      if (to && to !== d.from) setTimeout(() => shakePiece(origin), 250);
    }
  };
  board.addEventListener("pointerup", end);
  board.addEventListener("pointercancel", end);
  wireMarks();
}

// Right-click (or right-drag) to mark squares and draw arrows. Local only, nothing is sent or stored.
const marks = { squares: new Set(), arrows: new Set() };
function clearMarks() {
  if (!marks.squares.size && !marks.arrows.size) return;
  marks.squares.clear(); marks.arrows.clear();
  renderMarks();
}
function renderMarks() {
  const board = $("cxBoard");
  if (!board) return;
  let layer = board.parentElement.querySelector(".cx-marks");
  if (!marks.squares.size && !marks.arrows.size) { if (layer) layer.innerHTML = ""; return; }
  const ns = "http://www.w3.org/2000/svg";
  if (!layer) {
    layer = document.createElementNS(ns, "svg");
    layer.setAttribute("class", "cx-marks");
    layer.setAttribute("viewBox", "0 0 100 100");
    layer.setAttribute("aria-hidden", "true");
    board.parentElement.appendChild(layer);
  }
  const br = board.getBoundingClientRect();
  if (!br.width) return;
  const box = (sq) => { const r = cells[sq] && cells[sq].getBoundingClientRect(); return r ? { x: (r.left - br.left) / br.width * 100, y: (r.top - br.top) / br.height * 100, w: r.width / br.width * 100 } : null; };
  let out = "";
  for (const sq of marks.squares) { const b = box(sq); if (b) out += `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.w}" fill="rgba(255,70,90,.5)"/>`; }
  for (const key of marks.arrows) {
    const a = box(key.slice(0, 2)), z = box(key.slice(2));
    if (!a || !z) continue;
    const x1 = a.x + a.w / 2, y1 = a.y + a.w / 2, x2 = z.x + z.w / 2, y2 = z.y + z.w / 2;
    const len = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / len, uy = (y2 - y1) / len;
    const head = 4.2, ex = x2 - ux * head, ey = y2 - uy * head;
    out += `<g fill="rgba(255,170,32,.88)" stroke="none"><line x1="${x1}" y1="${y1}" x2="${ex}" y2="${ey}" stroke="rgba(255,170,32,.88)" stroke-width="2.1" stroke-linecap="round"/>`
      + `<polygon points="${x2},${y2} ${ex - uy * 2.6},${ey + ux * 2.6} ${ex + uy * 2.6},${ey - ux * 2.6}"/></g>`;
  }
  layer.innerHTML = out;
}
function wireMarks() {
  const board = $("cxBoard");
  let start = null;
  board.addEventListener("contextmenu", (e) => e.preventDefault());
  board.addEventListener("pointerdown", (e) => {
    if (e.button !== 2) { clearMarks(); return; }
    start = squareAt(e.clientX, e.clientY);
  });
  board.addEventListener("pointerup", (e) => {
    if (e.button !== 2 || !start) return;
    const end = squareAt(e.clientX, e.clientY);
    const from = start; start = null;
    if (!end) return;
    if (end === from) { marks.squares.has(from) ? marks.squares.delete(from) : marks.squares.add(from); }
    else { const k = from + end; marks.arrows.has(k) ? marks.arrows.delete(k) : marks.arrows.add(k); }
    renderMarks();
  });
}

function attemptMove(from, to) {
  const g = state.game;
  const options = g.targets.get(to) || [];
  if (!options.length) return;
  if (options.some((m) => m.promotion) && prefs.autoq()) return submitMove(from, to, "q");
  if (options.some((m) => m.promotion)) {
    const color = g.myColor;
    const m = modal([
      h("h2", { text: "Promote to" }),
      h("div", { class: "cx-promo" }, ["q", "r", "b", "n"].map((t) => h("button", { type: "button", "data-promo": t, onclick: () => { m.close(); submitMove(from, to, t); } }, [pieceSvg(color + t)]))),
    ]);
    return;
  }
  submitMove(from, to, undefined);
}

function playMoveSound(info) {
  const g = state.game;
  if (!g || !info) return;
  const kind = moveSoundKind(info, g.chess.isCheck());
  if (kind) sound[kind]();
  buzz(kind === "capture" || kind === "knightCapture" ? 22 : kind === "check" ? [14, 50, 14] : 9);
}

function afterMove(info) {
  const g = state.game;
  playMoveSound(info);
  g.last = { from: info.from, to: info.to };
  g.selected = null;
  g.targets = new Map();
  g.legal = g.chess.moves();
  paintBoard(info);
  renderGameInfo();
}

function submitMove(from, to, promotion) {
  const g = state.game;
  if (!canMove()) return;
  const info = g.chess.move({ from, to, promotion });
  if (!info) { clearSelection(); return; }
  if (g.mode === "bot" && g.humanLog) {
    g.humanLog.push(Math.max(0, Date.now() - (g.turnStart || Date.now())));
    if (g.humanLog.length > 400) g.humanLog.shift();
  }
  afterMove(info);
  if (g.mode === "bot") {
    const res = g.chess.result();
    if (res.over) checkBotEnd();
    else { g.turnStart = Date.now(); botTurn(); }
    return;
  }
  g.pending = info.uci;
  const sendMove = async (attempt) => {
    try { return await api(BASE + "/game/" + encodeURIComponent(g.id) + "/move", { key: g.key, from, to, promotion }); }
    catch (e) {
      if (!e.status && attempt < 2 && state.game === g && !g.over) { await new Promise((r) => setTimeout(r, 700 * (attempt + 1))); return sendMove(attempt + 1); }
      throw e;
    }
  };
  sendMove(0).catch((e) => {
    if (state.game !== g || g.over) return;
    if (!e.status) { toast("Connection problem. Checking that your move went through..."); resyncGame(true); return; }
    g.chess.undo();
    g.pending = null;
    g.last = null;
    g.legal = g.chess.moves();
    paintBoard({ from: to, to: from, capture: false });
    renderGameInfo();
    toast(e.message);
    if (e.code === "illegal_move" || e.code === "not_your_turn") connect();   // fetch the real position
  });
}

function fmtClock(ms) {
  ms = Math.max(0, ms);
  const s = Math.ceil(ms / 1000);
  const m = Math.floor(s / 60);
  return m + ":" + String(s % 60).padStart(2, "0");
}

function capturedOf(g) {
  const have = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
  for (const row of g.chess.grid()) for (const p of row) if (p && have[p.color][p.type] !== undefined) have[p.color][p.type]++;
  const lost = { w: [], b: [] };
  let score = 0;
  for (const color of ["w", "b"]) {
    for (const t of ["q", "r", "b", "n", "p"]) {
      const n = Math.max(0, START_COUNT[t] - have[color][t]);
      for (let i = 0; i < n; i++) lost[color].push(t);
      score += (color === "w" ? -1 : 1) * n * VALUE[t];
    }
  }
  return { lost, score };    // lost.w = white pieces that were taken; score > 0 means white is ahead
}

function nameWithBadge(name, verified, uid) {
  const b = h("b", { class: "cx-nm" }, [h("span", { text: name })]);
  if (verified) b.insertAdjacentHTML("beforeend", ICON.tick);
  const crown = createActivityCrownBadge(uid);
  if (crown) b.appendChild(crown);
  return b;
}

function playerBar(who, color, name, p, id) {
  return h("div", { class: "cx-pbar", id }, [pcAvatar(p), h("div", { class: "who" }, [nameWithBadge(name, !!(p && p.verified), p && p.uid), h("div", { class: "cx-cap", "data-cap": color })]), h("div", { class: "cx-clk", id: id + "Clk", text: "" })]);
}

function renderGameInfo() {
  const g = state.game;
  if (!g) return;
  const oppColor = g.myColor === "w" ? "b" : "w";
  const top = $("cxTop"), bottom = $("cxBottom");
  top.textContent = ""; bottom.textContent = "";
  const oppName = g.mode === "bot" ? "Computer (" + LEVELS.find((l) => l.id === g.level).name + ")" : (g.opponent.name || g.opponent.username);
  const meProfile = g.spectator ? g.meProfile : state.me;
  const meName = g.spectator ? (g.meProfile.name || g.meProfile.username) : state.me ? (state.me.name || state.me.username) + " (you)" : "You";
  saveGame();
  const infoBox = $("cxStatus").parentElement;
  const oldMatchBadge = $("cxMatchLabel");
  if (oldMatchBadge) oldMatchBadge.remove();
  if (g.mode === "online") infoBox.prepend(matchBadge(g.friendly === true, "cxMatchLabel"));
  top.appendChild(playerBar("opp", oppColor, oppName, g.opponent, "cxOpp"));
  bottom.appendChild(playerBar("me", g.myColor, meName, meProfile || { name: "You" }, "cxMe"));
  if (!g.over) { const mine = g.chess.turnColor() === g.myColor; $("cxMe").classList.toggle("turn", mine); $("cxOpp").classList.toggle("turn", !mine); }
  const cap = capturedOf(g);
  const fill = (color, takerColor) => {
    const box = document.querySelector('[data-cap="' + takerColor + '"]');
    if (!box) return;
    const taken = cap.lost[color === "w" ? "b" : "w"];
    for (const t of taken) box.appendChild(pieceSvg((color === "w" ? "b" : "w") + t));
    const adv = takerColor === "w" ? cap.score : -cap.score;
    if (adv > 0) box.appendChild(h("em", { text: "+" + adv }));
  };
  fill("b", "w");
  fill("w", "b");
  const st = $("cxStatus");
  let text;
  if (g.over) text = resultText(g);
  else if (g.spectator) text = (g.chess.isCheck() ? "Check! " : "") + (g.chess.turnColor() === "w" ? "White" : "Black") + " to move";
  else if (g.mode === "bot") text = g.thinking ? "Computer is thinking..." : g.chess.turnColor() === g.myColor ? (g.chess.isCheck() ? "Check! Your move" : "Your move") : "Computer's move";
  else text = g.chess.turnColor() === g.myColor ? (g.chess.isCheck() ? "Check! Your move" : "Your move") : "Waiting for " + (g.opponent.name || g.opponent.username);
  st.textContent = text;
  const note = $("cxNote");
  note.hidden = true;
  if (g.mode === "online" && !g.over && !g.spectator) {
    if (!g.opponentOnline) { note.hidden = false; note.textContent = "Your opponent disconnected. They forfeit if they do not come back soon."; }
    else if (g.drawOffer && g.drawOffer === g.myColor) { note.hidden = false; note.textContent = "Draw offered. Waiting for an answer."; }
  }
  const mv = $("cxMoves");
  mv.textContent = "";
  const hist = g.chess.history();
  for (let i = 0; i < hist.length; i += 2) {
    mv.appendChild(h("span", { class: "n", text: i / 2 + 1 + "." }));
    mv.appendChild(h("span", { class: "m" + (i === hist.length - 1 ? " cur" : ""), text: hist[i] }));
    mv.appendChild(h("span", { class: "m" + (i + 1 === hist.length - 1 ? " cur" : ""), text: hist[i + 1] || "" }));
  }
  mv.scrollTop = mv.scrollHeight;
  const ctl = $("cxControls");
  ctl.textContent = "";
  ctl.appendChild(h("button", { type: "button", class: "cx-btn ghost sm", id: "cxFlip", onclick: () => {
    g.flipped = !g.flipped;
    if (g.spectator) { g.myColor = g.myColor === "w" ? "b" : "w"; const t = g.opponent; g.opponent = g.meProfile; g.meProfile = t; renderGameInfo(); }
    buildBoard(); paintBoard();
  } }, ["Flip"]));
  if (g.spectator) {
    ctl.appendChild(h("button", { type: "button", class: "cx-btn danger sm", id: "cxLeaveWatch", onclick: leaveGame }, ["Leave"]));
    tickClocks();
    paintVoice();
    return;
  }
  if (g.mode === "bot") {
    ctl.appendChild(h("button", { type: "button", class: "cx-btn ghost sm", id: "cxUndo", disabled: g.chess.history().length ? null : true, onclick: undoBot }, ["Undo"]));
  } else if (!g.over) {
    ctl.appendChild(h("button", { type: "button", class: "cx-btn ghost sm", id: "cxDraw", disabled: g.drawOffer ? true : null, onclick: offerDraw }, ["Offer draw"]));
  }
  if (!g.over) ctl.appendChild(h("button", { type: "button", class: "cx-btn danger sm", id: "cxResign", onclick: resign }, ["Resign"]));
  else {
    if (g.mode === "online") {
      if (g.rematchState === "incoming") {
        ctl.appendChild(h("span", { class: "cx-rematch-state", role: "status", text: "Your opponent offered a rematch." }));
        ctl.appendChild(h("button", { type: "button", class: "cx-btn sm", id: "cxRematchAccept", onclick: () => respondRematch(true) }, ["Accept rematch"]));
        ctl.appendChild(h("button", { type: "button", class: "cx-btn ghost sm", id: "cxRematchDecline", onclick: () => respondRematch(false) }, ["Decline"]));
      } else if (g.rematchState === "outgoing") {
        ctl.appendChild(h("span", { class: "cx-rematch-state", role: "status", text: "Waiting for your opponent…" }));
        ctl.appendChild(h("button", { type: "button", class: "cx-btn ghost sm", id: "cxRematchCancel", onclick: cancelRematch }, ["Cancel request"]));
      } else {
        ctl.appendChild(h("button", { type: "button", class: "cx-btn sm", id: "cxRematch", onclick: rematch }, ["Offer rematch"]));
      }
    }
    if (GUEST_TOKEN) ctl.appendChild(h("button", { type: "button", class: "cx-btn sm", id: "cxNew", onclick: showGuestEnded }, ["Finish"]));
    else {
      ctl.appendChild(h("button", { type: "button", class: "cx-btn sm", id: "cxNew", onclick: leaveGame }, ["New game"]));
    }
  }
  if (g.mode === "online" && !g.over && !g.spectator) {
    const reactions = ["Good move!", "Well played!", "Wow!", "Nice!", "Good game!", "Thinking...", "Congratulations!"];
    const group = h("div", { class: "cx-reactions", role: "group", "aria-label": "Send a live game reaction" });
    group.appendChild(h("span", { class: "cx-reactions-label", text: "React" }));
    reactions.forEach((reaction) => group.appendChild(h("button", { type: "button", class: "cx-reaction-btn", title: reaction, "aria-label": "Send reaction: " + reaction, onclick: (event) => sendReaction(reaction, event.currentTarget) }, [reaction])));
    ctl.appendChild(group);
  }
  if (!g.over && !GUEST_TOKEN) ctl.appendChild(h("button", { type: "button", class: "cx-btn ghost sm", id: "cxMenuBtn", onclick: leaveAsk }, ["Menu"]));
  const analysisPanel = $("cxPostGame");
  if (g.over && g.mode === "online" && !g.spectator) loadPostGameAnalysis(g);
  else if (g.over && g.mode === "bot" && !GUEST_TOKEN) {
    if (g.analysisGameId) loadPostGameAnalysis(g);
    else submitBotGameAnalysis(g);
  }
  else if (analysisPanel) analysisPanel.hidden = true;
  tickClocks();
  paintVoice();
}

function resultText(g) {
  const r = g.result || {};
  if (r.reason === "timeout_material_draw") return "Game ends in Draw.";
  if (g.spectator) {
    const why = { checkmate: "checkmate", resign: "resignation", timeout: "time", move_timeout: "a move taking over 30 seconds", adjudicated: "the better position when time ended", abandoned: "a player leaving", stalemate: "stalemate", agreement: "agreement", insufficient: "not enough pieces", repetition: "repetition", fifty: "the 50-move rule", timeout_insufficient: "time running out against too few pieces to win" }[r.reason] || r.reason;
    return r.winner == null ? "Draw by " + why : (r.winner === "w" ? "White" : "Black") + " won by " + why;
  }
  const you = g.myColor;
  if (r.winner == null) {
    const why = { stalemate: "stalemate", insufficient: "not enough pieces to win", repetition: "the same position three times", fifty: "the 50-move rule", agreement: "agreement", adjudicated: "an even position when the game time ended", abandoned_both: "both players left", timeout_insufficient: "time ran out but the other side cannot win" }[r.reason] || r.reason;
    return "Draw by " + why;
  }
  const won = r.winner === you;
  const why = { checkmate: "checkmate", resign: won ? "your opponent resigned" : "you resigned", timeout: "time", move_timeout: won ? "your opponent took longer than 30 seconds to move" : "taking longer than 30 seconds to move", adjudicated: won ? "a clearly better position when the game time ended" : "your opponent having a clearly better position when the game time ended", abandoned: won ? "your opponent left" : "you left" }[r.reason] || r.reason;
  return (won ? "You won by " : "You lost by ") + why;
}

let postGameAnalysisTimer = null;
let postGameAnalysisGameId = null;

function analysisLabel(label) {
  return ({ best: "Best", good: "Good", inaccuracy: "Inaccuracy", mistake: "Mistake", blunder: "Blunder", missed_win: "Missed win" })[label] || "Move";
}

function renderAppealControls(panel, game) {
  if (!game || game.mode !== "online" || game.spectator) return;
  const gameId = String(game.id || "");
  const section = h("section", { class: "cx-appeal", "aria-label": "Game appeal" }, [
    h("h3", { text: "Request a game review" }),
    h("p", { class: "cx-analysis-state", text: "An appeal is reviewed by an administrator. Approval does not change the result or ratings." }),
    h("div", { class: "cx-appeal-body", role: "status", "aria-live": "polite", text: "Checking appeal status…" }),
  ]);
  panel.appendChild(section);
  const body = section.querySelector(".cx-appeal-body");
  const endpoint = BASE + "/game/" + encodeURIComponent(gameId) + "/appeal";
  const showForm = () => {
    body.textContent = "";
    const category = h("select", { class: "cx-appeal-category", "aria-label": "Appeal category" }, [
      h("option", { value: "cheating", text: "Suspected cheating" }),
      h("option", { value: "unsporting_conduct", text: "Unsporting conduct" }),
      h("option", { value: "disconnect", text: "Disconnect or abandonment" }),
      h("option", { value: "result_dispute", text: "Result dispute" }),
      h("option", { value: "other", text: "Other" }),
    ]);
    const reason = h("textarea", { class: "cx-appeal-reason", rows: "3", minlength: "10", maxlength: "500", required: true, placeholder: "Describe what you would like reviewed (10–500 characters).", "aria-label": "Reason for appeal" });
    const submit = h("button", { type: "button", class: "cx-btn ghost sm", onclick: async (event) => {
      const text = reason.value.trim();
      if (text.length < 10 || text.length > 500) { toast("Please enter a reason between 10 and 500 characters."); return; }
      busy(event.currentTarget, true);
      try {
        const response = await api(endpoint, { category: category.value, reason: text });
        showStatus(response.appeal);
      } catch (error) {
        body.textContent = error.message || "Could not submit this appeal.";
        if (error.code === "duplicate") loadStatus();
      } finally { busy(event.currentTarget, false); }
    } }, ["Submit appeal"]);
    body.appendChild(category);
    body.appendChild(reason);
    body.appendChild(submit);
  };
  const showStatus = (appeal) => {
    if (!appeal) return showForm();
    const label = appeal.status === "approved" ? "Approved" : appeal.status === "rejected" ? "Rejected" : "Under review";
    body.textContent = "Appeal status: " + label + ". " + (appeal.status === "approved" ? "This review decision does not itself change ratings or game results." : "Your submitted reason is saved with this game.");
  };
  const loadStatus = () => api(endpoint).then((response) => showStatus(response.appeal)).catch((error) => {
    if (error.status === 404) showForm();
    else body.textContent = error.message || "Appeal status is temporarily unavailable.";
  });
  loadStatus();
}

function addAnalysisBoardNavigation(panel, game, moves) {
  if (!Array.isArray(moves) || !moves.length) return null;
  const nav = h("div", { class: "cx-analysis-nav", role: "group", "aria-label": "Navigate analyzed game positions" });
  const status = h("span", { class: "cx-analysis-nav-status", role: "status", "aria-live": "polite" });
  let ply = moves.length;
  const goTo = (nextPly) => {
    ply = Math.max(0, Math.min(moves.length, nextPly));
    if (ply === moves.length) {
      game.analysisReviewMode = false;
      game.analysisReviewChess = null;
      game.analysisReviewLast = null;
    } else {
      const fen = ply === 0 ? (moves[0].fenBefore || new Chess().fen()) : (moves[ply - 1].fenAfter || (moves[ply] && moves[ply].fenBefore));
      if (!fen) { status.textContent = "This position is unavailable."; return; }
      try {
        game.analysisReviewChess = new Chess(fen);
        game.analysisReviewMode = true;
        game.analysisReviewLast = null;
      } catch { status.textContent = "This position is unavailable."; return; }
    }
    status.textContent = ply === moves.length ? "Final position · result unchanged" : ply === 0 ? "Starting position" : `After ply ${ply} · ${moves[ply - 1].san || "move"}`;
    panel.querySelectorAll("[data-analysis-ply]").forEach((row) => {
      const selected = Number(row.getAttribute("data-analysis-ply")) === ply;
      row.classList.toggle("selected", selected);
      row.setAttribute("aria-pressed", selected ? "true" : "false");
    });
    buildBoard();
    paintBoard();
    const first = nav.querySelector("[data-review-first]"), previous = nav.querySelector("[data-review-prev]"), next = nav.querySelector("[data-review-next]"), last = nav.querySelector("[data-review-last]");
    first.disabled = previous.disabled = ply === 0;
    next.disabled = last.disabled = ply === moves.length;
  };
  const btn = (label, attr, nextPly) => h("button", { type: "button", class: "cx-btn ghost sm", [attr]: true, "aria-label": label, onclick: () => goTo(nextPly()) }, [label]);
  nav.appendChild(btn("First", "data-review-first", () => 0));
  nav.appendChild(btn("Previous", "data-review-prev", () => ply - 1));
  nav.appendChild(status);
  nav.appendChild(btn("Next", "data-review-next", () => ply + 1));
  nav.appendChild(btn("Final", "data-review-last", () => moves.length));
  panel.appendChild(nav);
  goTo(moves.length);
  return goTo;
}

function renderPostGameAnalysis(panel, response, game) {
  panel.textContent = "";
  panel.appendChild(h("div", { class: "cx-postgame-head" }, [
    h("div", {}, [h("h2", { text: "Post-Game Analysis" }), h("p", { text: "Stockfish review · evaluations shown from White’s perspective" })]),
    h("span", { class: "cx-engine-pill", text: "STOCKFISH" }),
  ]));
  if (response.status !== "complete" || !response.analysis) {
    const waiting = response.status === "failed" ? "Analysis could not be completed yet." : response.status === "retry" ? "The analysis will retry automatically." : "Stockfish is reviewing this completed game in the background.";
    panel.appendChild(h("p", { class: "cx-analysis-state", text: waiting }));
    if (response.retryable) panel.appendChild(h("button", { class: "cx-btn ghost sm cx-analysis-retry", type: "button", onclick: async (event) => {
      const button = event.currentTarget;
      busy(button, true);
      try { await api(BASE + "/game/" + encodeURIComponent(game.analysisGameId || game.id) + "/analysis/retry", {}); loadPostGameAnalysis(game); }
      catch (error) { toast(error.message || "Could not retry analysis."); busy(button, false); }
    } }, ["Retry analysis"]));
    renderAppealControls(panel, game);
    return;
  }
  const data = response.analysis;
  const displayName = (color) => {
    const summary = data.players[color] || {};
    const current = color === game.myColor ? state.me : game.opponent;
    return summary.name || summary.username || current?.name || current?.username || (color === "w" ? "White" : "Black");
  };
  const summaryGrid = h("div", { class: "cx-analysis-summary" });
  for (const color of ["w", "b"]) {
    const summary = data.players[color] || {};
    summaryGrid.appendChild(h("article", { class: "cx-analysis-player" }, [
      h("div", { class: "cx-analysis-playerhead" }, [h("b", { text: displayName(color) }), h("strong", { text: `${summary.accuracy || 0}%` })]),
      h("div", { class: "cx-analysis-meter" }, [h("i", { style: `width:${Math.max(0, Math.min(100, Number(summary.accuracy) || 0))}%` })]),
      h("p", { text: `${summary.analyzedMoves || 0} moves · ${summary.inaccuracies || 0} inaccuracies · ${summary.mistakes || 0} mistakes · ${summary.blunders || 0} blunders · ${summary.missedWins || 0} missed wins` }),
    ]));
  }
  panel.appendChild(summaryGrid);
  const goToPly = addAnalysisBoardNavigation(panel, game, data.moves || []);
  const list = h("div", { class: "cx-analysis-list" });
  list.appendChild(h("h3", { text: "Move-by-move" }));
  for (const [index, move] of (data.moves || []).entries()) {
    const moveNo = Math.ceil(Number(move.ply || 1) / 2);
    const side = move.color === "w" ? "White" : "Black";
    const row = h("article", { class: "cx-analysis-move " + String(move.classification || "good"), role: "button", tabindex: "0", "data-analysis-ply": String(index + 1), "aria-pressed": "false", "aria-label": `Show board after ${side}'s move ${moveNo} ${move.san || ""}`, onclick: () => goToPly && goToPly(index + 1), onkeydown: (event) => { if ((event.key === "Enter" || event.key === " ") && goToPly) { event.preventDefault(); goToPly(index + 1); } } }, [
      h("div", { class: "cx-analysis-movehead" }, [
        h("b", { text: `${moveNo}${move.color === "w" ? "." : "…"} ${move.san || "—"}` }),
        h("span", { class: "cx-analysis-tag", text: analysisLabel(move.classification) }),
        h("span", { class: "cx-analysis-eval", text: move.eval || "—" }),
      ]),
      h("p", { text: `${side}: ${move.explanation || "No further explanation is available."}${move.bestMove && move.classification !== "best" ? ` Suggested: ${move.bestMove}.` : ""}` }),
    ]);
    list.appendChild(row);
  }
  panel.appendChild(list);
  renderAppealControls(panel, game);
}

async function loadPostGameAnalysis(game) {
  const panel = $("cxPostGame");
  const gameId = game && (game.analysisGameId || game.id);
  if (!panel || !game || !["online", "bot"].includes(game.mode) || game.spectator || !gameId) return;
  if (postGameAnalysisGameId !== gameId) { clearTimeout(postGameAnalysisTimer); postGameAnalysisGameId = gameId; }
  panel.hidden = false;
  panel.textContent = "";
  panel.appendChild(h("div", { class: "cx-postgame-head" }, [h("div", {}, [h("h2", { text: "Post-Game Analysis" }), h("p", { text: "Your game is saved. The engine review runs separately from live play." })]), h("span", { class: "cx-dots" }, [h("span"), h("span"), h("span")])]));
  try {
    const response = await api(BASE + "/game/" + encodeURIComponent(gameId) + "/analysis");
    if (!state.game || (state.game.analysisGameId || state.game.id) !== gameId) return;
    renderPostGameAnalysis(panel, response, game);
    if (["queued", "running", "retry"].includes(response.status)) {
      postGameAnalysisTimer = setTimeout(() => loadPostGameAnalysis(game), response.status === "retry" ? 12000 : 5000);
    }
  } catch (error) {
    panel.textContent = "";
    panel.appendChild(h("h2", { text: "Post-Game Analysis" }));
    panel.appendChild(h("p", { class: "cx-analysis-state", text: error.status === 404 ? "Analysis is being prepared. Refresh this section shortly." : "Analysis is temporarily unavailable." }));
    renderAppealControls(panel, game);
    postGameAnalysisTimer = setTimeout(() => loadPostGameAnalysis(game), 10000);
  }
}

async function submitBotGameAnalysis(game) {
  if (!game || game.analysisSubmitting || game.analysisSubmitted || !game.analysisClientId) return;
  const panel = $("cxPostGame");
  if (!panel) return;
  game.analysisSubmitting = true;
  panel.hidden = false;
  panel.textContent = "";
  panel.appendChild(h("h2", { text: "Post-Game Analysis" }));
  panel.appendChild(h("p", { class: "cx-analysis-state", text: "Verifying your completed game and queueing Stockfish analysis…" }));
  try {
    const response = await api("/api/chess/bot/analysis", {
      clientId: game.analysisClientId,
      humanColor: game.myColor,
      moves: game.chess.uciHistory(),
      result: game.result,
    });
    if (state.game !== game) return;
    game.analysisGameId = response.gameId;
    game.analysisSubmitted = true;
    loadPostGameAnalysis(game);
  } catch (error) {
    if (state.game !== game) return;
    panel.textContent = "";
    panel.appendChild(h("h2", { text: "Post-Game Analysis" }));
    panel.appendChild(h("p", { class: "cx-analysis-state", text: error.message || "Could not queue the analysis for this bot game." }));
    panel.appendChild(h("button", { type: "button", class: "cx-btn ghost sm", onclick: () => { game.analysisSubmitted = false; submitBotGameAnalysis(game); } }, ["Try again"]));
  } finally { game.analysisSubmitting = false; }
}

function chessRatingTrend(value) {
  const change = value == null ? null : Number(value);
  const known = change !== null && Number.isFinite(change);
  const rising = known && change > 0;
  const falling = known && change < 0;
  const direction = rising ? "increased" : falling ? "decreased" : "was unchanged";
  const label = known ? `Chess rating ${direction} after the latest rated game.` : "Chess rating trend unavailable until another rated game is completed.";
  return h("span", { class: "cx-leader-trend", role: "img", "aria-label": label }, [
    h("span", { class: "cx-leader-trend-arrows cx-leader-trend-up" + (rising ? " is-active" : ""), "aria-hidden": "true" }, ["↑"]),
    h("span", { class: "cx-leader-trend-arrows cx-leader-trend-down" + (falling ? " is-active" : ""), "aria-hidden": "true" }, ["↓"]),
  ]);
}

function chessRatingPercent(value) {
  const change = value == null ? null : Number(value);
  const known = change !== null && Number.isFinite(change);
  const rounded = known ? Math.round(change) : null;
  const percent = known ? `${change > 0 ? "+" : ""}${rounded}%` : "—";
  return h("span", { class: "cx-leader-trend-percent" + (known && change > 0 ? " is-up" : known && change < 0 ? " is-down" : ""), text: percent });
}

function openChessLeaderboard() {
  let period = "all-time", metric = "rating", limit = 10, requestNo = 0;
  let page = 0;
  let rankedEntries = [];
  const pageSize = 10;
  const list = h("div", { class: "cx-leader-list" });
  const filters = h("div", { class: "cx-leader-filters" });
  const periodSelect = h("select", { "aria-label": "Leaderboard period" });
  const metricSelect = h("select", { "aria-label": "Leaderboard category" });
  const limitSelect = h("select", { "aria-label": "Number of ranked players" });
  const searchInput = h("input", { type: "search", placeholder: "Username or name", "aria-label": "Search leaderboard players", autocomplete: "off" });
  const makeFilter = (label, control) => h("label", { class: "cx-leader-filter" }, [h("span", { text: label }), control]);
  filters.append(
    makeFilter("Timeframe", periodSelect),
    makeFilter("Category", metricSelect),
    makeFilter("Players", limitSelect),
    makeFilter("Find player", searchInput),
  );
  const weekLabel = h("p", { class: "cx-leader-week" });
  const previousPage = h("button", { type: "button", class: "cx-leader-page-btn", text: "Previous", "aria-label": "Previous leaderboard page" });
  const pageLabel = h("span", { class: "cx-leader-page-label", "aria-live": "polite" });
  const nextPage = h("button", { type: "button", class: "cx-leader-page-btn", text: "Next", "aria-label": "Next leaderboard page" });
  const pageNav = h("nav", { class: "cx-leader-pagination", "aria-label": "Leaderboard pages" }, [previousPage, pageLabel, nextPage]);
  const fillSelect = (select, options, selected) => {
    select.textContent = "";
    for (const [value, label] of options) select.appendChild(h("option", { value, text: label }));
    select.value = String(selected);
  };
  const closeButton = h("button", { type: "button", class: "cx-btn ghost sm", text: "Close" });
  const modalView = modal([
    h("div", { class: "cx-leader-head" }, [h("div", {}, [h("h2", { text: "Chess Leaderboard" }), h("p", { text: "Chess ratings above 4.5, plus Chess results." })]), closeButton]),
    filters, weekLabel, list, pageNav,
  ]);
  closeButton.addEventListener("click", () => modalView.close());
  modalView.el.addEventListener("click", (event) => { if (event.target === modalView.el) modalView.close(); });

  const refreshControls = () => {
    fillSelect(periodSelect, [["all-time", "All-time"], ["weekly", "Weekly · WAT"]], period);
    const metricOptions = period === "weekly" ? [["points", "Weekly points"], ["wins", "Most wins"], ["streak", "Win streak"]] : [["rating", "Highest rated"], ["wins", "Most wins"], ["streak", "Longest streak"]];
    fillSelect(metricSelect, metricOptions, metric);
    fillSelect(limitSelect, [10, 50, 100].map((value) => [value, `Top ${value}`]), limit);
  };

  periodSelect.addEventListener("change", () => {
    period = periodSelect.value;
    if (period === "weekly" && metric === "rating") metric = "points";
    if (period === "all-time" && metric === "points") metric = "rating";
    load();
  });
  metricSelect.addEventListener("change", () => { metric = metricSelect.value; load(); });
  limitSelect.addEventListener("change", () => { limit = Number(limitSelect.value); load(); });
  searchInput.addEventListener("input", () => { page = 0; renderEntries(); });
  previousPage.addEventListener("click", () => { if (page > 0) { page -= 1; renderEntries(); } });
  nextPage.addEventListener("click", () => { page += 1; renderEntries(); });

  function renderEntries() {
    const query = searchInput.value.trim().replace(/^@/, "").toLocaleLowerCase();
    const filtered = rankedEntries.filter((row) => `${row.username || ""} ${row.name || ""}`.toLocaleLowerCase().includes(query));
    const pageCount = Math.ceil(filtered.length / pageSize);
    page = Math.min(page, Math.max(0, pageCount - 1));
    previousPage.disabled = page <= 0;
    nextPage.disabled = pageCount === 0 || page >= pageCount - 1;
    pageNav.hidden = pageCount <= 1;
    const start = page * pageSize;
    const visibleEntries = filtered.slice(start, start + pageSize);
    pageLabel.textContent = filtered.length ? `${start + 1}–${Math.min(start + pageSize, filtered.length)} of ${filtered.length} · Page ${page + 1} of ${pageCount}` : "0 players";
    list.textContent = "";
    if (!filtered.length) {
      list.appendChild(h("p", { class: "cx-empty", text: query ? "No players match that search in this ranking." : metric === "rating" ? "No Chess players are rated above 4.5 yet." : "No ranked players yet. Finish a rated Chess game to appear here." }));
      return;
    }
    const metricHeading = metric === "rating" ? "Rating" : metric === "points" ? "Points" : metric === "wins" ? "Wins" : "Streak";
    const supportHeading = metric === "points" ? "Wins" : "Games";
    const headers = [["Rank", "rank"], ["Player", "player"], [metricHeading, "metric"]];
    if (metric === "rating") headers.push(["Wins", "wins"], ["Losses", "losses"], ["Draws", "draws"], ["Change", "change"]);
    else headers.push([supportHeading, "support"]);
    const table = h("table", { class: "cx-leader-table" + (metric === "rating" ? " cx-leader-table-rating" : "") });
    table.appendChild(h("thead", {}, [h("tr", {}, headers.map(([text]) => h("th", { scope: "col", text })))]));
    const body = h("tbody");
    for (const row of visibleEntries) {
      const avatarBox = h("div", { class: "cx-av cx-leader-av" });
      const initials = (row.name || row.username || "?").trim().charAt(0).toUpperCase() || "?";
      if (row.photo) {
        const image = h("img", { alt: "", referrerpolicy: "no-referrer", src: photoSrc(row.photo) });
        image.addEventListener("error", () => { image.remove(); avatarBox.textContent = initials; });
        avatarBox.appendChild(image);
      } else avatarBox.textContent = initials;
      const profile = h("a", { class: "cx-leader-profile", href: "/u/" + encodeURIComponent(row.username || ""), "aria-label": `Open ${row.username ? "@" + row.username : "player"} profile` }, [
        avatarBox,
        h("b", { text: row.username ? "@" + row.username : row.name || "Player" }),
      ]);
      const score = metric === "rating" ? Number(row.rating).toFixed(1)
        : metric === "points" ? Number(row.points || 0).toLocaleString()
        : metric === "wins" ? Number(row.wins || 0).toLocaleString()
        : Number(row.longestStreak || 0).toLocaleString();
      const scoreContent = metric === "rating"
        ? h("span", { class: "cx-leader-score-content" }, [h("span", { text: score }), chessRatingTrend(row.ratingChangePercent)])
        : score;
      const support = metric === "points" ? `${Number(row.wins || 0).toLocaleString()} wins`
        : `${Number(row.played || 0).toLocaleString()} played`;
      const cells = [
        h("td", { class: "cx-leader-rank", text: String(row.rank) }),
        h("td", { class: "cx-leader-player" }, [profile]),
        h("td", { class: "cx-leader-score" }, [scoreContent]),
      ];
      if (metric === "rating") {
        cells.push(
          h("td", { class: "cx-leader-support", text: Number(row.wins || 0).toLocaleString() }),
          h("td", { class: "cx-leader-support", text: Number(row.losses || 0).toLocaleString() }),
          h("td", { class: "cx-leader-support", text: Number(row.draws || 0).toLocaleString() }),
          h("td", { class: "cx-leader-support" }, [chessRatingPercent(row.ratingChangePercent)]),
        );
      } else cells.push(h("td", { class: "cx-leader-support", text: support }));
      body.appendChild(h("tr", { class: "cx-leader-entry" }, cells));
    }
    table.appendChild(body);
    list.appendChild(table);
  }

  async function load() {
    const currentRequest = ++requestNo;
    page = 0;
    rankedEntries = [];
    refreshControls();
    list.textContent = "";
    pageNav.hidden = true;
    list.appendChild(h("div", { class: "cx-loading" }, [h("span", { class: "cx-roll" }), "Loading rankings"]));
    const params = new URLSearchParams({ period, metric, limit: String(limit) });
    try {
      const data = await api("/api/chess/leaderboard?" + params.toString());
      if (currentRequest !== requestNo) return;
      weekLabel.textContent = data.week ? `Week ${data.week} · Nigeria time (WAT, UTC+1)` : metric === "rating" ? "Chess ratings above 4.5" : "Verified all-time Chess results";
      rankedEntries = Array.isArray(data.entries) ? data.entries : [];
      renderEntries();
    } catch (error) {
      if (currentRequest !== requestNo) return;
      list.textContent = "";
      pageNav.hidden = true;
      list.appendChild(h("p", { class: "cx-empty", text: error.message || "Could not load the leaderboard." }));
    }
  }

  load();
}

async function claimBotReward(g, line) {
  line.hidden = false;
  line.replaceChildren(h("span", { class: "cx-roll" }), " Checking your game");
  try {
    const d = await api("/api/chess/bot/finish", {
      token: g.rewardToken, humanColor: g.myColor, moves: g.chess.uciHistory(),
      timings: g.humanLog || [], blurCount: g.blur ? g.blur.count : 0, blurMs: g.blur ? g.blur.ms : 0, undone: !!g.undone,
    });
    line.className = "cx-reward" + (d.rewarded ? " ok" : "");
    line.textContent = d.message || (d.rewarded ? "+1 coin!" : "");
    if (d.rewarded) sound.win();
  } catch (e) {
    line.className = "cx-reward";
    line.textContent = e.message || "Could not check this game.";
  }
}

function showResult() {
  const g = state.game;
  if (!g) return;
  const r = g.result || {};
  if (r.winner == null) sound.draw(); else sound.win();     // whoever wins, the winner tune plays
  const materialProtectionDraw = r.reason === "timeout_material_draw";
  const title = materialProtectionDraw ? "DRAW" : r.winner == null ? "Draw" : g.spectator ? (r.winner === "w" ? "White wins" : "Black wins") : r.winner === g.myColor ? "You won!" : "You lost";
  const canRematch = g.mode === "online" && !g.spectator;
  const rewardLine = h("p", { id: "cxReward", class: "cx-reward", hidden: true });
  const m = modal([
    h("h2", { id: "cxResultTitle", text: title }),
    materialProtectionDraw ? h("details", { class: "cx-learn mini cx-result-learn" }, [
      h("summary", { text: "Learn More" }),
      h("div", {}, [h("p", { text: "The player who ran out of time had a material advantage of at least 3 points." })]),
    ]) : null,
    h("p", { id: "cxResultText", text: resultText(g) }),
    rewardLine,
    h("div", { class: "row" }, [
      h("button", { type: "button", class: "cx-btn ghost", id: "cxResultClose", onclick: () => m.close() }, ["View board"]),
      canRematch ? h("button", { type: "button", class: "cx-btn", id: "cxResultRematch", onclick: () => { m.close(); rematch(); } }, ["Offer rematch"])
        : GUEST_TOKEN ? h("button", { type: "button", class: "cx-btn", id: "cxResultNew", onclick: () => { m.close(); showGuestEnded(); } }, ["Continue"])
          : h("button", { type: "button", class: "cx-btn", id: "cxResultNew", onclick: () => { m.close(); leaveGame(); } }, ["New game"]),
    ]),
  ]);
  if (g.mode === "bot" && g.level === "hard" && g.rewardToken && r.winner === g.myColor && !g.rewardAsked) {
    g.rewardAsked = true;
    claimBotReward(g, rewardLine);
  }
}

let lowTickSec = 0;
function tickClocks() {
  const g = state.game;
  updateGameTimer(g);
  if (!g || (g.mode !== "online" && g.mode !== "bot")) {
    const a = $("cxOppClk"), b = $("cxMeClk");
    if (a) a.style.display = "none";
    if (b) b.style.display = "none";
    return;
  }
  if (g.mode === "bot" && !g.over) {
    if (Date.now() >= g.endsAt) {
      const score = capturedOf(g).score;
      finishBotByTime(g, score >= 2 ? "w" : score <= -2 ? "b" : null, "adjudicated");
      return;
    }
    if (Date.now() - g.turnStart >= CHESS_MOVE_MS) {
      const turn = g.chess.turnColor();
      finishBotByTime(g, turn === g.myColor ? (g.myColor === "w" ? "b" : "w") : g.myColor, "move_timeout");
      return;
    }
  }
  const turn = g.chess.turnColor();
  const elapsed = g.over || g.paused ? 0 : g.mode === "bot" ? Date.now() - g.turnStart : serverNow() - g.clockAt;
  const left = (c) => (g.clocks[c] - (!g.over && turn === c ? elapsed : 0));
  const oppC = g.myColor === "w" ? "b" : "w";
  const paint = (id, c) => {
    const el = $(id);
    if (!el) return;
    const ms = left(c);
    el.textContent = fmtClock(ms);
    el.classList.toggle("run", !g.over && !g.paused && turn === c);
    el.classList.toggle("low", ms < (g.gameMode === "standard" ? 60000 : 10000) && ms >= 0);
    if (id === "cxMeClk" && !g.over && !g.paused && turn === c && ms > 0 && ms <= 10000) {
      const sec = Math.ceil(ms / 1000);
      if (sec !== lowTickSec) { lowTickSec = sec; sound.tick(); buzz(8); }
    }
  };
  paint("cxOppClk", oppC);
  paint("cxMeClk", g.myColor);
}
const CLOCK_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
const HIDE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>';
const DIAL_R = 84;
const DIAL_C = 2 * Math.PI * DIAL_R;
let gtBtn = null;
let gtDial = null;

function setGameTimerHidden(on) {
  save("gthide", on ? "1" : "0");
  if (gtBtn) gtBtn.classList.toggle("min", on);
}

function closeGameTimer() {
  if (!gtDial) return;
  gtDial.modal.close();
  gtDial = null;
}

function paintDial(g, left) {
  if (!gtDial) return;
  const total = Math.max(1, (g.minutes || 30) * 60000);
  const frac = Math.max(0, Math.min(1, left / total));
  const secs = Math.ceil(left / 1000);
  gtDial.prog.style.strokeDashoffset = String(DIAL_C * (1 - frac));
  gtDial.hand.style.transform = "rotate(" + (secs % 60) * 6 + "deg)";
  gtDial.time.textContent = fmtClock(left);
  gtDial.sub.textContent = left <= 0 ? "Judging the position" : "Game ends in";
  gtDial.svg.classList.toggle("low", left < 120000);
}

function openGameTimer() {
  const g = state.game;
  if (!g || gtDial) return;
  const ticks = [];
  for (let i = 0; i < 60; i++) {
    const major = i % 5 === 0;
    ticks.push('<line x1="100" y1="' + (major ? 30 : 30) + '" x2="100" y2="' + (major ? 41 : 35) + '" transform="rotate(' + i * 6 + ' 100 100)"' + (major ? ' class="M"' : "") + "/>");
  }
  const svg = html("div", "cx-dialwrap", "");
  svg.innerHTML = '<svg class="cx-dial" viewBox="0 0 200 200" aria-hidden="true">'
    + '<circle class="trk" cx="100" cy="100" r="' + DIAL_R + '"/>'
    + '<circle class="prog" cx="100" cy="100" r="' + DIAL_R + '" stroke-dasharray="' + DIAL_C + '" stroke-dashoffset="0" transform="rotate(-90 100 100)"/>'
    + '<g class="ticks">' + ticks.join("") + "</g>"
    + '<line class="hand" x1="100" y1="100" x2="100" y2="48"/><circle class="hub" cx="100" cy="100" r="4.5"/></svg>'
    + '<div class="cx-dialtxt"><b></b><span></span></div>';
  const mins = g.minutes || 30;
  const learn = h("details", { class: "cx-learn mini" }, [
    h("summary", { text: "Learn more" }),
    h("div", {}, [
      h("p", { text: "Each player must make each move within 30 seconds. If you run out of time, your opponent wins." }),
      h("p", { text: "Every game lasts up to " + mins + " minutes. If it is still going when the time is up, the player with the stronger position wins, or it is a draw if both sides are equal." }),
      h("p", { text: "If a player is away or reconnecting, their move clock waits for them." }),
    ]),
  ]);
  const closeBtn = h("button", { type: "button", class: "cx-ulink", id: "cxGameTimerClose", onclick: closeGameTimer }, ["Close"]);
  const m = modal([h("h2", { text: "Game time" }), svg, learn, closeBtn]);
  m.el.addEventListener("click", (e) => { if (e.target === m.el) closeGameTimer(); });
  const root = svg.firstChild;
  gtDial = { modal: m, svg: root, prog: root.querySelector(".prog"), hand: root.querySelector(".hand"), time: svg.querySelector(".cx-dialtxt b"), sub: svg.querySelector(".cx-dialtxt span") };
  paintDial(g, Math.max(0, g.endsAt - serverNow()));
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeGameTimer(); });

function updateGameTimer(g) {
  const gameEl = $("cxGame");
  const show = !!(g && (g.mode === "online" || g.mode === "bot") && g.gameMode !== "standard" && !g.over && g.endsAt && gameEl && !gameEl.hidden);
  if (!show) {
    if (gtBtn) { gtBtn.remove(); gtBtn = null; }
    closeGameTimer();
    return;
  }
  const left = Math.max(0, g.endsAt - serverNow());
  if (!gtBtn) {
    const main = h("button", { type: "button", class: "cx-gt-main", "aria-label": "Game time", onclick: () => { if (gtBtn.classList.contains("min")) setGameTimerHidden(false); else openGameTimer(); } });
    main.innerHTML = CLOCK_ICON + '<span class="t"></span>';
    const hide = h("button", { type: "button", class: "cx-gt-hide", "aria-label": "Hide game time", onclick: () => setGameTimerHidden(true) });
    hide.innerHTML = HIDE_ICON;
    gtBtn = h("div", { class: "cx-gt" + (store("gthide") === "1" ? " min" : ""), id: "cxGameTimer" }, [main, hide]);
    document.body.appendChild(gtBtn);
  }
  gtBtn.querySelector(".t").textContent = fmtClock(left);
  gtBtn.classList.toggle("low", left < 120000);
  if (gtDial) paintDial(g, left);
}

setInterval(tickClocks, 250);

function undoBot() {
  if (state.game) state.game.undone = true;
  const g = state.game;
  if (!g || g.mode !== "bot" || !g.chess.history().length) return;
  g.botToken++;
  g.thinking = false;
  g.over = false;
  g.result = null;
  let n = 0;
  while (n < 2 && g.chess.undo()) n++;
  if (g.chess.turnColor() !== g.myColor && g.chess.history().length) g.chess.undo();
  const u = g.chess.uciHistory();
  const lastUci = u[u.length - 1];
  g.last = lastUci ? { from: lastUci.slice(0, 2), to: lastUci.slice(2, 4) } : null;
  g.selected = null; g.targets = new Map();
  g.legal = g.chess.moves();
  paintBoard();
  renderGameInfo();
  if (g.chess.turnColor() !== g.myColor) botTurn();
}

function leaveAsk() {
  const g = state.game;
  if (g && !g.over && !g.spectator) { resign(); return; }
  if (g && g.mode === "bot" && !g.over && g.chess.history().length) {
    const m = modal([h("h2", { text: "Leave this game?" }), h("p", { text: "Your game against the computer will be lost." }), h("div", { class: "row" }, [
      h("button", { type: "button", class: "cx-btn ghost", onclick: () => m.close() }, ["Stay"]),
      h("button", { type: "button", class: "cx-btn danger", id: "cxLeaveYes", onclick: () => { m.close(); leaveGame(); } }, ["Leave"]),
    ])]);
    return;
  }
  if (g && g.mode === "online" && !g.over) { toast("Resign if you want to stop this game."); return; }
  leaveGame();
}

function resign() {
  const g = state.game;
  if (!g || g.over) return;
  const m = modal([h("h2", { text: "Resign?" }), h("p", { text: "You will lose this game." }), h("div", { class: "row" }, [
    h("button", { type: "button", class: "cx-btn ghost", onclick: () => m.close() }, ["Keep playing"]),
    h("button", { type: "button", class: "cx-btn danger", id: "cxResignYes", onclick: async () => {
      m.close();
      if (g.mode === "bot") { g.botToken++; g.thinking = false; g.over = true; g.result = { winner: g.myColor === "w" ? "b" : "w", reason: "resign" }; renderGameInfo(); paintBoard(); showResult(); return; }
      try { await api(BASE + "/game/" + encodeURIComponent(g.id) + "/resign", { key: g.key }); } catch (e) { toast(e.message); }
    } }, ["Resign"]),
  ])]);
}

async function backFromGame() {
  const g = state.game;
  if (!g) return;
  if (g.spectator) {
    await stopWatching();
    if (GUEST_TOKEN) location.assign("/chess");
    return;
  }
  if (g.over) {
    leaveGame();
    if (GUEST_TOKEN) location.assign("/chess");
    return;
  }
  const online = g.mode === "online";
  const confirmed = await confirmModal(online ? "Leave this open game?" : "Leave this game?", online ? "Leaving now will forfeit this Chess match and return you to Chess settings." : "Leaving now will close your game and return you to Chess settings.", online ? "Forfeit" : "Leave game", "Keep playing", true);
  if (!confirmed || state.game !== g) return;
  if (g.over) { leaveGame(); if (GUEST_TOKEN) location.assign("/chess"); return; }
  if (online) {
    try { await api(BASE + "/game/" + encodeURIComponent(g.id) + "/resign", { key: g.key }); }
    catch (e) { toast(e.message); return; }
  }
  if (state.game === g) leaveGame();
  if (GUEST_TOKEN) location.assign("/chess");
}

function offerDraw() {
  const g = state.game;
  if (!g || g.mode !== "online" || g.over) return;
  api(BASE + "/game/" + encodeURIComponent(g.id) + "/draw", { key: g.key }).then(() => toast("Draw offered.")).catch((e) => toast(e.message));
}

function askDraw() {
  const g = state.game;
  const m = modal([h("h2", { text: "Draw offer" }), h("p", { text: (g.opponent.name || g.opponent.username) + " offers a draw." }), h("div", { class: "row" }, [
    h("button", { type: "button", class: "cx-btn ghost", id: "cxDrawNo", onclick: () => { m.close(); api(BASE + "/game/" + encodeURIComponent(g.id) + "/draw/respond", { key: g.key, accept: false }).catch(() => {}); } }, ["Decline"]),
    h("button", { type: "button", class: "cx-btn", id: "cxDrawYes", onclick: () => { m.close(); api(BASE + "/game/" + encodeURIComponent(g.id) + "/draw/respond", { key: g.key, accept: true }).catch((e) => toast(e.message)); } }, ["Accept"]),
  ])]);
  g.drawModal = m;
}

async function sendReaction(reaction, button) {
  const g = state.game;
  if (!g || g.mode !== "online" || g.over || g.spectator) return;
  busy(button, true);
  try { await api(BASE + "/game/" + encodeURIComponent(g.id) + "/reaction", { key: g.key, reaction }); toast("Reaction sent."); }
  catch (e) { toast(e.message); }
  finally { busy(button, false); }
}

async function rematch() {
  const g = state.game;
  if (!g || g.mode !== "online" || !g.over || g.spectator || g.rematchState) return;
  try {
    await api(BASE + "/game/" + encodeURIComponent(g.id) + "/rematch", { key: g.key });
    if (state.game === g) { g.rematchState = "outgoing"; renderGameInfo(); }
    toast("Rematch offer sent. Waiting for your opponent to accept.");
  } catch (e) { toast(e.message); }
}

async function respondRematch(accept) {
  const g = state.game;
  if (!g || g.mode !== "online" || !g.over || g.spectator || g.rematchState !== "incoming") return;
  try {
    await api(BASE + "/game/" + encodeURIComponent(g.id) + "/rematch/respond", { key: g.key, accept: !!accept });
    if (!accept && state.game === g) { g.rematchState = null; renderGameInfo(); }
    if (!accept) toast("Rematch declined.");
  } catch (e) { toast(e.message); }
}

async function cancelRematch() {
  const g = state.game;
  if (!g || g.mode !== "online" || !g.over || g.spectator || g.rematchState !== "outgoing") return;
  try { await api(BASE + "/game/" + encodeURIComponent(g.id) + "/rematch/cancel", { key: g.key }); }
  catch (e) { toast(e.message); }
}

function startOnlineGame(v, { resume }) {
  const chess = new Chess();
  let ok = true;
  for (const m of v.moves || []) if (!chess.move({ from: m.uci.slice(0, 2), to: m.uci.slice(2, 4), promotion: m.uci[4] })) { ok = false; break; }
  const board = ok && chess.fen().split(" ").slice(0, 4).join(" ") === v.fen.split(" ").slice(0, 4).join(" ") ? chess : new Chess(v.fen);
  if (state.game && state.game.mode === "bot") state.game.botToken++;
  if (state.game && state.game.drawModal) state.game.drawModal.close();
  const uci = (v.moves || []).length ? v.moves[v.moves.length - 1].uci : null;
  const g = {
    mode: "online", gameMode: v.gameMode === "standard" ? "standard" : "quick", friendly: v.friendly === true, chess: board, myColor: v.color, flipped: v.color === "b", id: v.id, key: v.key, myUid: state.me && state.me.uid || null,
    opponent: v.opponent, minutes: v.minutes, endsAt: v.endsAt, paused: !!v.paused, clocks: v.clocks, clockAt: Date.now() + state.offset - 0, pending: null,
    selected: null, targets: new Map(), legal: [], last: uci ? { from: uci.slice(0, 2), to: uci.slice(2, 4) } : null,
    over: v.status === "over", result: v.result, opponentOnline: v.opponentOnline !== false, drawOffer: v.drawOffer, forfeitAt: null,
  };
  g.clockAt = v.serverTime || serverNow();
  if (v.serverTime) state.offset = v.serverTime - Date.now();
  const same = state.game && state.game.mode === "online" && state.game.id === v.id;
  markOnline(v.status === "over" ? null : v.id);
  enterGame(g);
  refreshPageActivity();
  if (!resume || !same) toast(resume ? "Welcome back to your game." : "Game started. You are " + (v.color === "w" ? "White." : "Black."));
  if (v.status !== "over") { startVoiceFor(state.game); ackMove(state.game); }
  const m = document.querySelectorAll(".cx-ov");
  m.forEach((x) => x.remove());
  renderBanner();
}

function ackMove(g) {
  if (!g || g.mode !== "online" || g.spectator || g.over || !g.key) return;
  if (g.chess.turnColor() !== g.myColor) return;
  api(BASE + "/game/" + encodeURIComponent(g.id) + "/ack", { key: g.key, ply: g.chess.uciHistory().length }).catch(() => {});
}

async function resyncGame(loud) {
  const g = state.game;
  if (!g || g.mode !== "online" || g.over) return;
  try {
    const v = await api(BASE + "/game/" + encodeURIComponent(g.id) + "/state", { key: g.key });
    const cur = state.game;
    if (!cur || cur.id !== v.id) return;
    const localPlies = cur.chess.uciHistory().length;
    if (v.status === "over") { if (!cur.over) onServerGameOver({ gameId: v.id, winner: v.result && v.result.winner, reason: v.result && v.result.reason, clocks: v.clocks, fen: v.fen }); return; }
    if ((v.moves || []).length !== localPlies) {
      state.lastEvent = Date.now();
      if (cur.spectator) syncSpectatorView(v, cur.roomCode);
      else {
        for (const move of (v.moves || []).slice(localPlies)) {
          const info = cur.chess.move({ from: move.uci.slice(0, 2), to: move.uci.slice(2, 4), promotion: move.uci[4] });
          if (info) playMoveSound(info);
        }
        startOnlineGame(v, { resume: true });
      }
      toast(loud ? "Board updated." : "Your opponent had already played. Board updated.");
    } else if (loud) toast("You are up to date.");
  } catch (e) {
    if (loud) toast("Could not reach the server. Check your internet.");
  }
}

function netWatch() {
  const g = state.game;
  let box = $("cxNet");
  if (!box) {
    const col = document.querySelector(".cx-boardcol");
    if (!col) return;
    box = h("div", { id: "cxNet", class: "cx-net", hidden: true });
    col.insertBefore(box, col.firstChild);
  }
  const hide = () => { if (!box.hidden) { box.hidden = true; box.textContent = ""; box.removeAttribute("data-msg"); } };
  if (!g || g.mode !== "online" || g.over) { hide(); return; }
  const silent = Date.now() - (state.lastEvent || Date.now());
  let msg = null;
  if (navigator.onLine === false) msg = "You are offline. Check your internet connection.";
  else if (state.conn !== "online") msg = "Reconnecting to the game...";
  else if (silent > 24000) msg = g.chess.turnColor() === g.myColor
    ? "No updates from the server. Check your internet, or refresh the page."
    : "No updates from the server yet. Your opponent may have moved. Check your internet, or refresh the page.";
  if (silent > 24000 && state.conn === "online" && Date.now() - (state.lastKick || 0) > 20000) { state.lastKick = Date.now(); connect(); }
  if (msg) {
    if (box.getAttribute("data-msg") !== msg) {
      box.setAttribute("data-msg", msg);
      box.textContent = "";
      box.appendChild(h("span", { class: "cx-roll" }));
      box.appendChild(h("span", { class: "t", text: msg }));
      box.appendChild(h("button", { type: "button", class: "cx-btn sm", id: "cxNetRefresh", onclick: (e) => { busy(e.currentTarget, true); resyncGame(true).finally(() => busy(e.currentTarget, false)); } }, ["Refresh"]));
    }
    box.hidden = false;
  } else hide();
  if (!msg && !g.spectator && g.chess.turnColor() !== g.myColor && Date.now() - (state.lastPoll || 0) > 5000) { state.lastPoll = Date.now(); resyncGame(false); }
  else if (!msg && g.spectator && Date.now() - (state.lastPoll || 0) > 8000) { state.lastPoll = Date.now(); resyncGame(false); }
}

function onServerMove(ev) {
  const g = state.game;
  if (!g || g.mode !== "online" || g.id !== ev.gameId) return;
  if (ev.serverTime) state.offset = ev.serverTime - Date.now();
  const mine = !g.spectator && ev.move.color === g.myColor;
  let animationInfo = null;
  if (mine && g.pending === ev.move.uci) {
    g.pending = null;
  } else if (!mine) {
    const info = g.chess.move({ from: ev.move.from, to: ev.move.to, promotion: ev.move.promotion || undefined });
    if (!info) { connect(); return; }
    animationInfo = info;
    playMoveSound(info);
    g.last = { from: ev.move.from, to: ev.move.to };
    g.selected = null; g.targets = new Map();
    g.legal = g.chess.moves();
  }
  g.clocks = ev.clocks;
  g.clockAt = ev.serverTime || serverNow();
  g.paused = !!ev.paused;
  if (ev.drawOfferCleared) g.drawOffer = null;
  if (g.chess.fen().split(" ").slice(0, 4).join(" ") !== ev.fen.split(" ").slice(0, 4).join(" ")) { connect(); return; }
  paintBoard(animationInfo);
  renderGameInfo();
  ackMove(g);
}

function onServerGameOver(d) {
  const g = state.game;
  if (!g || g.mode !== "online" || g.id !== d.gameId) return;
  if (d.winner != null && d.winner === g.myColor && !g.spectator) requestStreakGift("chess", g.id);
  finishOnline(d.winner, d.reason, false, d.clocks);
}

function finishOnline(winner, reason, silent, clocks) {
  const g = state.game;
  if (!g) return;
  g.over = true;
  markOnline(null);
  g.result = { winner, reason };
  if (clocks) g.clocks = clocks;
  g.pending = null;
  if (g.drawModal) g.drawModal.close();
  renderGameInfo();
  paintBoard();
  if (!silent) showResult();
}

const ICON = {
  cpu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 4.5a3.2 3.2 0 010 6.2M18 14.3c2 .8 3 2.6 3 5.7"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
  swords: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2"/><path d="M9.5 6.5L21 18v3h-3L6.5 9.5M11 5L5 11M8 8L4 4M5 3L3 5"/></svg>',
  tick: '<svg viewBox="0 0 24 24" aria-label="Verified"><path fill="#00E0FF" d="M12 2l2.2 1.8 2.9-.6.9 2.8 2.8.9-.6 2.9L22 12l-1.8 2.2.6 2.9-2.8.9-.9 2.8-2.9-.6L12 22l-2.2-1.8-2.9.6-.9-2.8-2.8-.9.6-2.9L2 12l1.8-2.2-.6-2.9 2.8-.9.9-2.8 2.9.6z"/><path fill="none" stroke="#04141a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M8.3 12.2l2.4 2.3 4.7-5.1"/></svg>',
};
const html = (tag, cls, markup) => { const el = h(tag, { class: cls }); el.innerHTML = markup; return el; };


const voice = createVoice({
  post: (path, body) => api(BASE + path, body),
  getIce: () => api(BASE + "/ice"),
  onChange: () => paintVoice(),
});
const VI = {
  mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/></svg>',
  micOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 9v2a3 3 0 005 2.2M15 9.3V6a3 3 0 00-5.9-.8"/><path d="M5 11a7 7 0 0011.2 5.6M19 11a7 7 0 01-.6 2.8M12 18v3M3 3l18 18"/></svg>',
  spk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13"/></svg>',
  spkOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M22 9l-6 6M16 9l6 6"/></svg>',
  room: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17.5" cy="9.5" r="2.3"/><path d="M16.5 14.2c2.6.2 4.5 2.1 4.5 5.3"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 012-2h9"/></svg>',
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.9l7.6-4.3M8.2 13.1l7.6 4.3"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
};
let voiceRaf = 0;
let voiceLast = 0;
let roomUi = null;

function voiceAvailable() {
  const g = state.game;
  return !!(g && g.mode === "online" && g.id);
}

function startVoiceFor(g) {
  if (!g || g.mode !== "online" || !state.me) return;
  const myUid = state.me.uid;
  if (g.spectator) {
    voice.start({ gameId: g.id, key: null, uid: myUid, role: "spectator", color: null, players: { w: g.meProfile && g.meProfile.uid, b: g.opponent && g.opponent.uid } });
  } else {
    const opp = g.opponent && g.opponent.uid;
    voice.start({ gameId: g.id, key: g.key, uid: myUid, role: "player", color: g.myColor, players: g.myColor === "w" ? { w: myUid, b: opp } : { w: opp, b: myUid } });
  }
}

function paintVoice() {
  const dock = $("cxVoiceDock");
  if (!dock) return;
  if (!voiceAvailable() || state.game.over && !state.game.spectator) { dock.hidden = true; return; }
  const g = state.game;
  dock.hidden = false;
  const spectator = !!g.spectator;
  const vs = voice.status();
  const vnote = vs.state === "connecting" ? "connecting" : vs.state === "failed" ? "failed:" + (vs.message || "") : vs.audioBlocked ? "blocked" : "";
  const key = [spectator, voice.micOn, voice.mutedAll, (g.room && g.room.count) || 0, vnote].join("|");
  if (dock.getAttribute("data-key") !== key) {
    dock.setAttribute("data-key", key);
    dock.textContent = "";
    if (!spectator) {
      const mic = h("button", { type: "button", class: "cx-vbtn" + (voice.micOn ? " on" : ""), id: "cxMic", "aria-label": voice.micOn ? "Turn microphone off" : "Turn microphone on", "aria-pressed": String(voice.micOn) });
      mic.innerHTML = voice.micOn ? VI.mic : VI.micOff;
      mic.addEventListener("click", async () => {
        busy(mic, true);
        try { await voice.setMic(!voice.micOn); }
        catch (e) { toast(e.message); }
        busy(mic, false);
        paintVoice();
      });
      dock.appendChild(h("div", { class: "cx-vwrap" }, [mic, h("span", { text: voice.micOn ? "Mic on" : "Mic off" })]));
    }
    const spk = h("button", { type: "button", class: "cx-vbtn" + (voice.mutedAll ? "" : " on"), id: "cxSpk", "aria-label": voice.mutedAll ? "Hear everyone" : "Mute everyone" });
    spk.innerHTML = voice.mutedAll ? VI.spkOff : VI.spk;
    spk.addEventListener("click", () => { voice.muteAll(!voice.mutedAll); });
    dock.appendChild(h("div", { class: "cx-vwrap" }, [spk, h("span", { text: voice.mutedAll ? "Muted" : "Sound" })]));
    const room = h("button", { type: "button", class: "cx-vbtn", id: "cxRoom", "aria-label": "Room settings" });
    room.innerHTML = VI.room;
    if (g.room && g.room.count) room.appendChild(h("i", { class: "cx-vbadge", text: String(g.room.count) }));
    room.addEventListener("click", openRoom);
    dock.appendChild(h("div", { class: "cx-vwrap" }, [room, h("span", { text: spectator ? "Room" : "Room" })]));
    if (vs.state === "connecting") dock.appendChild(h("div", { class: "cx-vstate" }, [h("span", { class: "cx-roll" }), " Connecting voice"]));
    else if (vs.state === "failed") dock.appendChild(h("div", { class: "cx-vstate cx-verr" }, [h("span", { text: vs.message || "Voice could not connect." }), h("button", { type: "button", class: "cx-btn sm", id: "cxVoiceRetry", onclick: () => { voice.retry(); toast("Trying voice again."); } }, ["Retry"])]));
    else if (vs.audioBlocked) dock.appendChild(h("div", { class: "cx-vstate" }, [h("button", { type: "button", class: "cx-btn sm", id: "cxVoiceSound", onclick: () => voice.resumeAudio() }, ["Tap to hear voice"])]));
  }
  if (!voiceRaf) voiceRaf = requestAnimationFrame(voiceLoop);
  if (roomUi && roomUi.box.isConnected) roomUi.draw();
}

function voiceLoop(ts) {
  voiceRaf = 0;
  if (!voiceAvailable() || $("cxVoiceDock").hidden) return;
  if (ts - voiceLast > 40) {
    voiceLast = ts;
    const mic = $("cxMic"), spk = $("cxSpk");
    if (mic) mic.style.setProperty("--lv", voice.myLevel().toFixed(2));
    if (spk) spk.style.setProperty("--lv", voice.incomingLevel().toFixed(2));
    document.querySelectorAll("[data-lv]").forEach((el) => {
      const uid = el.getAttribute("data-lv");
      el.style.setProperty("--lv", (uid === "me" ? voice.myLevel() : voice.peerLevel(uid)).toFixed(2));
    });
  }
  if (voice.active) voiceRaf = requestAnimationFrame(voiceLoop);
}

function roomLink(code) { return location.origin + "/chess?watch=" + encodeURIComponent(code); }

async function shareText(text, url) {
  if (navigator.share) { try { await navigator.share({ title: "Watch my chess game", text, url }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(url); toast("Link copied."); } catch { window.prompt("Copy this link", url); }
}

async function openRoom() {
  const g = state.game;
  if (!g || g.mode !== "online") return;
  const spectator = !!g.spectator;
  let info = spectator
    ? { code: g.roomCode || "", open: true, pinSet: false, max: (g.room && g.room.max) || 0, count: (g.room && g.room.count) || 0, spectators: (g.room && g.room.spectators) || [], isHost: false }
    : (g.room && g.room.code ? g.room : null);
  const box = h("div", { class: "cx-set cx-roomui" });
  const ov = modal([
    h("h2", { text: "Room" }),
    box,
    h("div", { class: "row" }, [h("button", { type: "button", class: "cx-btn", id: "cxRoomDone", onclick: (e) => e.currentTarget.closest(".cx-ov").remove() }, ["Done"])]),
  ]);
  ov.el.classList.add("cx-ovwide");

  const post = async (body) => {
    const d = await api(BASE + "/room/settings", { gameId: g.id, key: g.key, ...body });
    g.room = d; info = d; draw();
  };
  const sw = (label, sub, on, onToggle, id) => {
    const b = h("button", { type: "button", class: "cx-switch" + (on ? " on" : ""), role: "switch", "aria-checked": String(on), id });
    b.appendChild(h("i"));
    b.addEventListener("click", async () => { busy(b, true); try { await onToggle(!on); } catch (e) { toast(e.message); } busy(b, false); });
    return h("div", { class: "cx-roomrow" }, [h("div", { class: "grow" }, [h("b", { text: label }), sub ? h("small", { text: sub }) : null]), b]);
  };

  function draw() {
    box.textContent = "";
    const room = spectator ? info : (g.room && g.room.code ? g.room : info);
    if (!room) { box.appendChild(h("div", { class: "cx-loading" }, [h("span", { class: "cx-roll" }), "Loading room"])); return; }
    const host = !spectator && room.isHost;
    if (room.code) {
      const codeEl = h("div", { class: "cx-code", text: room.code });
      const copy = h("button", { type: "button", class: "cx-vbtn sm", "aria-label": "Copy room code" });
      copy.innerHTML = VI.copy;
      copy.addEventListener("click", async () => { try { await navigator.clipboard.writeText(room.code); toast("Room code copied."); } catch { window.prompt("Room code", room.code); } });
      const share = h("button", { type: "button", class: "cx-vbtn sm", "aria-label": "Share room link" });
      share.innerHTML = VI.share;
      share.addEventListener("click", () => shareText("Watch my chess game. Room code " + room.code + (room.pinSet ? " (needs the PIN)" : ""), roomLink(room.code)));
      box.appendChild(h("div", { class: "cx-codebox" }, [h("small", { text: spectator ? "You are watching room" : "Room code" }), h("div", { class: "cx-coderow" }, [codeEl, copy, share])]));
    }
    if (host) {
      box.appendChild(sw("Allow spectators", room.open ? "People with the code can watch" : "Nobody can join to watch", !!room.open, (v) => post({ open: v }), "cxAllow"));
      if (room.open) {
        box.appendChild(sw("PIN lock", room.pinSet ? "A 4 digit PIN is needed to watch" : "Anyone with the code can watch", !!room.pinSet, async (v) => {
          if (!v) return post({ pin: null });
          const pin = String(Math.floor(1000 + Math.random() * 9000));
          await post({ pin });
          toast("PIN set to " + pin + ". Share it with your guests.");
        }, "cxPinSw"));
        if (room.pinSet) {
          const input = h("input", { class: "cx-field", id: "cxPinInput", type: "text", inputmode: "numeric", maxlength: "4", placeholder: "New 4 digit PIN", autocomplete: "off" });
          const setBtn = h("button", { type: "button", class: "cx-btn sm", id: "cxPinSave", onclick: async (e) => {
            const v = input.value.trim();
            if (!/^\d{4}$/.test(v)) { toast("The PIN must be 4 digits."); return; }
            busy(e.currentTarget, true);
            try { await post({ pin: v }); toast("PIN changed."); } catch (err) { toast(err.message); }
            busy(e.currentTarget, false);
          } }, ["Change PIN"]);
          box.appendChild(h("div", { class: "cx-pinrow" }, [input, setBtn]));
        }
        const minus = h("button", { type: "button", class: "cx-step", "aria-label": "Fewer spectators", text: "-" });
        const plus = h("button", { type: "button", class: "cx-step", "aria-label": "More spectators", text: "+" });
        const change = async (btn, n) => { busy(btn, true); try { await post({ max: n }); } catch (err) { toast(err.message); } busy(btn, false); };
        minus.addEventListener("click", () => { if (room.max > 1) change(minus, room.max - 1); });
        plus.addEventListener("click", () => { if (room.max < 20) change(plus, room.max + 1); });
        box.appendChild(h("div", { class: "cx-roomrow" }, [h("div", { class: "grow" }, [h("b", { text: "Spectator limit" }), h("small", { text: "How many people can watch at once" })]), h("div", { class: "cx-stepper" }, [minus, h("span", { text: String(room.max) }), plus])]));
      }
    } else if (!spectator) {
      box.appendChild(h("div", { class: "cx-hint", text: "Only the host can change who watches." }));
    }
    const watchers = room.spectators || [];
    box.appendChild(h("div", { class: "cx-h" }, [h("span", { text: "People" })]));
    const people = h("div", { class: "cx-people" });
    const peerState = new Map(voice.peers().map((p) => [p.uid, p]));
    const row = (uid, name, photo, role, canMute, verified) => {
      const ps = peerState.get(uid);
      const ring = h("div", { class: "cx-pring", "data-lv": uid });
      ring.appendChild(avatar({ name, photo }));
      const kids = [ring, h("div", { class: "grow" }, [nameWithBadge(name, verified, uid), h("small", { text: role + (ps ? (ps.state === "connected" ? " | voice connected" : ps.state === "failed" ? " | voice failed" : " | connecting") : "") })])];
      if (canMute && ps) {
        const m = h("button", { type: "button", class: "cx-vbtn sm" + (ps.muted ? "" : " on"), "aria-label": ps.muted ? "Hear " + name : "Mute " + name });
        m.innerHTML = ps.muted ? VI.spkOff : VI.spk;
        m.addEventListener("click", () => voice.mutePeer(uid, !ps.muted));
        kids.push(m);
      }
      people.appendChild(h("div", { class: "cx-person" }, kids));
    };
    const meUid = state.me && state.me.uid;
    if (spectator) {
      for (const p of [g.meProfile, g.opponent]) if (p) row(p.uid, p.name || p.username, p.photo, "Player", true, p.verified);
    } else {
      const opp = g.opponent;
      row(meUid, (state.me && (state.me.name || state.me.username) || "You") + " (you)", state.me && state.me.photo, "Player", false, state.me && state.me.verified);
      if (opp) row(opp.uid, opp.name || opp.username, opp.photo, "Player", true, opp.verified);
    }
    for (const w of watchers) if (w.uid !== meUid) row(w.uid, w.name || w.username, w.photo, "Watching", false, w.verified);
    box.appendChild(people);
    box.appendChild(sw("Mute everyone", "Stops all voices on this phone", voice.mutedAll, (v) => { voice.muteAll(v); return Promise.resolve(); }, "cxMuteAll"));
    const more = h("details", { class: "cx-learn" }, [
      h("summary", { text: "Learn more" }),
      h("div", {}, [
        h("p", { text: "The two players can talk to each other with their microphones. Spectators can only listen." }),
        h("p", { text: "Voice goes straight between phones, so the site does not record it. Turn your mic on or off any time with the mic button." }),
        h("p", { text: "The host can let people watch with a room code, add a 4 digit PIN, and choose how many can watch." }),
        h("p", { text: "You can mute any voice just for yourself. Others will not know." }),
      ]),
    ]);
    box.appendChild(more);
  }
  roomUi = { box, draw };
  draw();
  if (!spectator && !(g.room && g.room.code)) {
    try { const d = await api(BASE + "/room", { gameId: g.id, key: g.key }); g.room = d; info = d; draw(); }
    catch (e) { toast(e.message); }
  }
}

function startSpectate(v, code) {
  const chess = new Chess();
  for (const m of v.moves || []) if (!chess.move({ from: m.uci.slice(0, 2), to: m.uci.slice(2, 4), promotion: m.uci[4] })) break;
  if (state.game && state.game.mode === "bot") state.game.botToken++;
  voice.stop();
  const uci = (v.moves || []).length ? v.moves[v.moves.length - 1].uci : null;
  if (v.serverTime) state.offset = v.serverTime - Date.now();
  const g = {
    mode: "online", gameMode: v.gameMode === "standard" ? "standard" : "quick", spectator: true, chess, myColor: "w", flipped: false, id: v.id, key: null,
    opponent: v.players.b, meProfile: v.players.w, minutes: v.minutes, endsAt: v.endsAt, paused: !!v.paused, clocks: v.clocks, clockAt: v.serverTime || serverNow(), pending: null,
    selected: null, targets: new Map(), legal: [], last: uci ? { from: uci.slice(0, 2), to: uci.slice(2, 4) } : null,
    over: v.status === "over", result: v.result, opponentOnline: true, drawOffer: null, forfeitAt: null,
    room: v.room || null, roomCode: code || (state.game && state.game.roomCode) || "",
  };
  enterGame(g);
  document.querySelectorAll(".cx-ov").forEach((x) => x.remove());
  toast("You are watching this game.");
  startVoiceFor(g);
  paintVoice();
}

function syncSpectatorView(v, code) {
  const g = state.game;
  if (!g || !g.spectator || g.id !== v.id) return startSpectate(v, code);
  const moves = v.moves || [];
  const localPlies = g.chess.uciHistory().length;
  const added = moves.slice(localPlies);
  let animationInfo = null;
  if (added.length === 1) {
    const move = added[0];
    animationInfo = g.chess.move({ from: move.uci.slice(0, 2), to: move.uci.slice(2, 4), promotion: move.uci[4] });
    if (animationInfo) playMoveSound(animationInfo);
    else g.chess = new Chess(v.fen);
  } else if (added.length > 1 || moves.length < localPlies) {
    const updated = new Chess();
    let valid = true;
    for (let index = 0; index < moves.length; index++) {
      const move = moves[index];
      const info = updated.move({ from: move.uci.slice(0, 2), to: move.uci.slice(2, 4), promotion: move.uci[4] });
      if (!info) { valid = false; break; }
      if (index >= localPlies) playMoveSound(info);
    }
    g.chess = valid ? updated : new Chess(v.fen);
  }
  const last = moves.length ? moves[moves.length - 1].uci : null;
  g.last = last ? { from: last.slice(0, 2), to: last.slice(2, 4) } : null;
  g.clocks = v.clocks;
  g.clockAt = v.serverTime || serverNow();
  g.paused = !!v.paused;
  g.endsAt = v.endsAt;
  g.opponent = v.players.b;
  g.meProfile = v.players.w;
  g.room = v.room || g.room;
  g.over = v.status === "over";
  g.result = v.result;
  if (v.serverTime) state.offset = v.serverTime - Date.now();
  if (added.length || moves.length < localPlies) {
    paintBoard(added.length === 1 ? animationInfo : null);
    renderGameInfo();
  } else tickClocks();
}

async function watchRoom(code, pin, btn) {
  busy(btn, true);
  try {
    const d = await api("/api/chess/spectate", { code, pin: pin || undefined });
    busy(btn, false);
    startSpectate(d.view, String(code).toUpperCase());
    return null;
  } catch (e) {
    busy(btn, false);
    return e;
  }
}

function watchBox() {
  const wrap = h("div", { class: "cx-guestbox", id: "cxWatchBox" });
  wrap.appendChild(h("div", { class: "cx-h", text: "Watch a game" }));
  const code = h("input", { class: "cx-field", id: "cxWatchCode", type: "text", maxlength: "6", placeholder: "Room code", autocomplete: "off", autocapitalize: "characters", value: state.watchCode || "" });
  const pin = h("input", { class: "cx-field", id: "cxWatchPin", type: "text", inputmode: "numeric", maxlength: "4", placeholder: "4 digit PIN", autocomplete: "off", hidden: !state.watchNeedsPin });
  const go = h("button", { type: "button", class: "cx-btn", id: "cxWatchGo" }, [h("span", { class: "ico" }), "Watch"]);
  go.firstChild.innerHTML = VI.eye;
  go.addEventListener("click", async () => {
    const c = code.value.trim().toUpperCase();
    if (c.length < 6) { toast("Enter the 6 character room code."); return; }
    state.watchCode = c;
    const e = await watchRoom(c, pin.value.trim(), go);
    if (e) {
      if (e.code === "pin_required" || e.code === "bad_pin") { state.watchNeedsPin = true; pin.hidden = false; pin.focus(); }
      toast(e.message);
    }
  });
  wrap.appendChild(code);
  wrap.appendChild(pin);
  wrap.appendChild(go);
  wrap.appendChild(learnMore([
    "Got a room code from a friend? Enter it to watch their game and listen in.",
    "Some rooms also ask for a 4 digit PIN from the host.",
  ]));
  return wrap;
}

const BOARD_THEMES = [
  { id: "es", name: "ES Glass", a: "#3d4d69", b: "#25314a", free: true },
  { id: "classic", name: "Classic", a: "#e9e2d0", b: "#6f8f72" },
  { id: "ocean", name: "Ocean", a: "#cfe3ee", b: "#4f7fa3" },
  { id: "royal", name: "Royal", a: "#d9cdf0", b: "#7357b5" },
  { id: "sunset", name: "Sunset", a: "#ffe3c4", b: "#d9774f" },
  { id: "wood", name: "Wood", a: "#e8c999", b: "#a8743f" },
  { id: "mono", name: "Mono", a: "#e6e6ea", b: "#8d8f99" },
  { id: "midnight", name: "Midnight", a: "#2a2f45", b: "#12151f" },
];
function isVerifiedMe() { return !!(state.me && state.me.verified); }
function activeTheme() {
  const board = store("board", "es");
  const pieces = store("pieces", "glass");
  const v = isVerifiedMe() && !GUEST_TOKEN;
  return {
    board: v && BOARD_THEMES.some((t) => t.id === board) ? board : "es",
    pieces: v && PIECE_SETS[pieces] ? pieces : "glass",
  };
}
function applyTheme() {
  const t = activeTheme();
  const sym = $("cxSymbols");
  if (sym && sym.getAttribute("data-set") !== t.pieces) { sym.innerHTML = pieceSymbols(t.pieces); sym.setAttribute("data-set", t.pieces); }
  const board = $("cxBoard");
  if (board) { if (t.board === "es") board.removeAttribute("data-board"); else board.setAttribute("data-board", t.board); }
}

function openSettings() {
  const verified = isVerifiedMe() && !GUEST_TOKEN;
  const cur = activeTheme();
  const box = h("div", { class: "cx-set" });
  const draw = () => {
    box.textContent = "";
    const now = activeTheme();
    box.appendChild(h("div", { class: "cx-h", text: "Board colours" }));
    const sw = h("div", { class: "cx-sw" });
    for (const t of BOARD_THEMES) {
      const locked = !verified && !t.free;
      const b = h("button", { type: "button", class: "cx-swatch" + (now.board === t.id ? " on" : "") + (locked ? " locked" : ""), "data-board": t.id, "aria-label": t.name });
      b.style.setProperty("--a", t.a); b.style.setProperty("--b", t.b);
      b.appendChild(h("i", {}, [h("b"), h("b"), h("b"), h("b")]));
      b.addEventListener("click", () => {
        if (locked) { toast("Verified members can change the board colours."); return; }
        save("board", t.id); applyTheme(); draw();
      });
      sw.appendChild(h("div", {}, [b, h("div", { class: "cx-swlabel", text: t.name })]));
    }
    box.appendChild(sw);
    box.appendChild(h("div", { class: "cx-h", text: "Pieces" }));
    const pc = h("div", { class: "cx-pcs" });
    for (const [id, set] of Object.entries(PIECE_SETS)) {
      const locked = !verified && id !== "glass";
      const b = h("button", { type: "button", class: "cx-pcset" + (now.pieces === id ? " on" : "") + (locked ? " locked" : ""), "data-pieces": id });
      const row = h("div", { class: "pr" });
      row.innerHTML = '<svg viewBox="0 0 45 45">' + pieceInner("n", set.W) + '</svg><svg viewBox="0 0 45 45">' + pieceInner("n", set.B) + '</svg>';
      b.appendChild(row);
      b.appendChild(h("span", { text: set.name }));
      b.addEventListener("click", () => {
        if (locked) { toast("Verified members can change the pieces."); return; }
        save("pieces", id); applyTheme(); draw();
      });
      pc.appendChild(b);
    }
    box.appendChild(pc);
    box.appendChild(h("div", { class: "cx-h", text: "Gameplay" }));
    const pref = (label, sub, key, def, id) => {
      const on = store(key, def) === "1";
      const b = h("button", { type: "button", class: "cx-switch" + (on ? " on" : ""), role: "switch", "aria-checked": String(on), id });
      b.appendChild(h("i"));
      b.addEventListener("click", () => { save(key, on ? "0" : "1"); draw(); });
      return h("div", { class: "cx-roomrow" }, [h("div", { class: "grow" }, [h("b", { text: label }), h("small", { text: sub })]), b]);
    };
    box.appendChild(pref("Piece animation", "Smooth gliding, lift and shake", "anim", "1", "cxPrefAnim"));
    box.appendChild(pref("Vibration", "Light buzz on moves (phones)", "haptic", "1", "cxPrefHaptic"));
    box.appendChild(pref("Auto-queen", "Promote to a queen without asking", "autoq", "0", "cxPrefAutoq"));
    if (!verified) {
      box.appendChild(h("div", { class: "cx-upsell" }, GUEST_TOKEN
        ? ["Board themes are for verified members."]
        : ["Board themes and piece styles are for ", h("b", { text: "verified members" }), ". ", h("a", { href: "/account" }, ["Get verified"]), " to unlock them."]));
    }
  };
  draw();
  modal([
    h("h2", { text: "Board settings" }),
    box,
    h("div", { class: "row" }, [h("button", { type: "button", class: "cx-btn", id: "cxSettingsDone", onclick: (e) => e.currentTarget.closest(".cx-ov").remove() }, ["Done"])]),
  ]);
}

const SPEAKER_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
const SPEAKER_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="m22 9-6 6M16 9l6 6"/></svg>';

function wireSound() {
  const b = $("cxSound");
  const paint = () => { b.classList.toggle("on", sound.isOn()); b.setAttribute("aria-pressed", String(sound.isOn())); b.innerHTML = sound.isOn() ? SPEAKER_ON : SPEAKER_OFF; };
  const flip = () => { sound.setOn(!sound.isOn()); paint(); };
  b.addEventListener("click", flip);
  b.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); } });
  paint();
  document.addEventListener("pointerdown", () => sound.unlock(), { once: true, capture: true });
}

async function loadMe() {
  if (GUEST_TOKEN) return;
  try {
    const d = await api("/api/chess/me");
    if (!state.me) { state.me = d.me; applyTheme(); if (state.game) renderGameInfo(); }
  } catch { /* the live connection sends the same details */ }
}

const KING_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v4M10 4h4"/><path d="M7 21h10M8 21l1-8M16 21l-1-8"/><path d="M6.5 13h11a2 2 0 000-4 3 3 0 00-5.5-1 3 3 0 00-5.5 1 2 2 0 000 4z"/></svg>';
const OUT_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6"/><path d="M15 3h6v6"/><path d="M10 14L21 3"/></svg>';
function endedCard(title, text) {
  const btn = h("button", { type: "button", class: "cx-btn", id: "cxCreateGame", onclick: (e) => { busy(e.currentTarget, true); location.href = "/chess"; } });
  btn.innerHTML = 'CREATE GAME <span class="ico">' + OUT_ICON + "</span>";
  const ic = h("div", { class: "ic" }, []);
  ic.innerHTML = KING_ICON;
  return h("div", { class: "cx-card cx-ended", id: "cxEnded" }, [ic, h("h1", { text: title }), h("p", { text }), btn]);
}

const ENDED_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';

function showGuestEnded() {
  if (!GUEST_TOKEN) return;
  const fin = state.game && state.game.over ? state.game.result : null;
  if (state.game) { state.game.botToken = (state.game.botToken || 0) + 1; state.game = null; }
  state.guest.info = fin ? { status: "finished", result: fin } : { status: "ended" };
  $("cxGame").hidden = true;
  renderGuest();
}

async function refreshGuestInfo() {
  try { state.guest.info = await api("/api/chess/guest/info/" + encodeURIComponent(GUEST_TOKEN)); }
  catch (e) { state.guest.info = { status: "error", error: e.message }; }
  renderGuest();
}

function renderGuest() {
  if (!GUEST_TOKEN) return;
  const root = $("cxGuest");
  if (state.game) { root.hidden = true; return; }
  const keepName = $("cxGuestName") ? $("cxGuestName").value : state.guest.name;
  root.hidden = false;
  root.textContent = "";
  const info = state.guest.info;
  const card = (kids) => root.appendChild(h("div", { class: "cx-card", style: "text-align:center" }, kids));
  if (!info) { card([h("div", { class: "cx-loading", id: "cxGuestLoading" }, [h("span", { class: "cx-roll" }), "Opening game link"])]); return; }
  const ended = (title, text) => { root.appendChild(endedCard(title, text)); };
  if (info.status === "finished") {
    const r = info.result || {};
    const who = r.winner == null ? "The game ended in a draw." : (r.winner === "w" ? "White" : "Black") + " won the game.";
    ended("Game Finished", who + " This link expires 5 minutes after the game ends. Create your own game to play again.");
    return;
  }
  if (info.status === "ended" || info.status === "expired") {
    ended("Game Link Expired", "This game link is no longer active. Create your own game to play with friends.");
    return; }
  if (info.status === "error") {
    card([h("h2", { text: "Could not open the game" }), h("p", { class: "cx-hint", style: "margin-top:8px", text: info.error || "Check your connection and try again." }), h("button", { type: "button", class: "cx-btn", id: "cxGuestRetry", onclick: (e) => { busy(e.currentTarget, true); initGuest(); } }, ["Try again"])]);
    return;
  }
  if (info.status === "playing" && !info.you) { ended("This link is already in use", "Someone is already playing on this link. Create your own game to play."); return; }
  const host = info.host || {};
  const hostLine = h("div", { class: "cx-hostline" }, [avatar({ name: host.name || host.username, photo: host.photo })]);
  if (ACCOUNT_INVITE && state.guest.joiningAccount) {
    card([hostLine, h("h2", { text: "Joining as your account" }), h("p", { class: "cx-hint", text: "Connecting to your Chess account…" })]);
    return;
  }
  if (state.guest.joined) {
    const waiting = state.conn === "unavailable"
      ? [h("p", { class: "cx-hint", text: "Could not connect. Check your internet and try again." }), h("button", { type: "button", class: "cx-btn", id: "cxGuestReconnect", onclick: () => { retries = 0; connect(); } }, ["Reconnect"])]
      : state.guestWait
        ? [h("p", { class: "cx-hint", id: "cxGuestWait", text: state.guestWait }), h("button", { type: "button", class: "cx-btn", id: "cxGuestStart", onclick: async (e) => { const btn = e.currentTarget; busy(btn, true); try { await api("/api/chess/guest/start", {}); state.guestWait = null; renderGuest(); } catch (err) { busy(btn, false); state.guestWait = err.message; toast(err.message); } } }, ["Try again"])]
        : [h("div", { class: "cx-loading" }, [h("span", { class: "cx-roll" }), "Starting your game"])];
    card([hostLine, h("h2", { text: "Playing " + (host.name || host.username || "the host") }), ...waiting]);
    return;
  }
  const input = h("input", { class: "cx-field", id: "cxGuestName", type: "text", maxlength: "20", placeholder: "Your name", autocomplete: "off", value: keepName || "" });
  const choose = (choice) => { state.guest.choice = choice; renderGuest(); };
  const kids = [
    hostLine,
    h("h2", { text: (host.name || host.username || "Someone") + " invited you to play chess" }),
    matchBadge(info.friendly === true),
    h("p", { class: "cx-hint", style: "margin-top:8px", text: info.requireGoogle ? "This invite requires Google sign-in." : (info.mode === "standard" ? "10 minutes per player (20 minutes total)." : "30 seconds a move, up to 30 minutes total.") + " Choose how you want to join." }),
  ];
  if (!state.guest.choice) {
    if (!info.requireGoogle) kids.push(h("button", { type: "button", class: "cx-btn", id: "cxPlayAsGuest", onclick: () => choose("guest") }, ["Play as Guest"]));
    kids.push(h("a", { class: "cx-google-link", id: "cxContinueGoogle", href: "/login?next=" + encodeURIComponent("/chess/guest/" + encodeURIComponent(GUEST_TOKEN) + "?account=1") + "&game=1" }, ["Continue with Google"]));
  } else {
    kids.push(input, h("button", { type: "button", class: "cx-btn", id: "cxGuestJoin", onclick: (e) => joinGuest(e.currentTarget, input) }, ["Join game"]));
  }
  card(kids);
}

async function joinGuest(btn, input) {
  const name = input.value.trim();
  if (name.length < 2) { toast("Enter a name (at least 2 letters)."); return; }
  busy(btn, true);
  try {
    await api("/api/chess/guest/join/" + encodeURIComponent(GUEST_TOKEN), { name });
    save("guestname", name);
    state.guest.name = name;
    state.guest.joined = true;
    state.guest.info.you = true;
    state.guest.info.status = "playing";
    renderGuest();
    retries = 0;
    connect();
  } catch (e) {
    busy(btn, false);
    toast(e.message);
    if (e.code === "ended" || e.code === "playing" || e.code === "expired") refreshGuestInfo();
  }
}

async function joinAccountInvite() {
  state.guest.accountJoinStarted = true;
  try {
    await api("/api/chess/guest/account/join/" + encodeURIComponent(GUEST_TOKEN), {});
    state.guest.joined = true;
    state.guest.joiningAccount = false;
    renderGuest();
  } catch (e) {
    state.guest.joiningAccount = false;
    state.guest.accountJoinStarted = false;
    toast(e.message);
    if (e.code === "ended" || e.code === "playing" || e.code === "expired") refreshGuestInfo();
    else renderGuest();
  }
}

async function initGuest() {
  if (!ACCOUNT_INVITE && await claimGuestIfRequested({ base: BASE })) return;
  $("cxMenu").hidden = true;
  const back = $("cxBack");
  if (back) back.setAttribute("href", "/chess");
  renderGuest();
  try { state.guest.info = await api("/api/chess/guest/info/" + encodeURIComponent(GUEST_TOKEN)); }
  catch (e) { state.guest.info = { status: "error", error: e.message }; }
  if (ACCOUNT_INVITE) {
    if (state.guest.info.status === "open" || (state.guest.info.status === "playing" && state.guest.info.you)) { state.guest.joined = true; state.guest.joiningAccount = state.guest.info.status === "open"; connect(); }
  } else if (state.guest.info.you && state.guest.info.status === "playing") { state.guest.joined = true; retries = 0; connect(); }
  renderGuest();
}

function init() {
  $("cxSymbols").innerHTML = pieceSymbols();
  wireBoard();
  wireSound();
  const back = $("cxBack");
  if (back) back.addEventListener("click", (e) => {
    if (!state.game) return;
    e.preventDefault();
    backFromGame();
  });
  const cog = $("cxCog");
  if (cog) { cog.addEventListener("click", openSettings); cog.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openSettings(); } }); }
  const leaderboard = $("cxLeaderboard");
  if (leaderboard) {
    leaderboard.hidden = !!GUEST_TOKEN;
    if (!GUEST_TOKEN) leaderboard.addEventListener("click", openChessLeaderboard);
  }
  applyTheme();
  document.addEventListener("visibilitychange", () => {
    const bg = state.game;
    if (bg && bg.mode === "bot" && bg.blur && !bg.over) {
      if (document.hidden) { if (bg.chess.turnColor() === bg.myColor) { bg.blur.count++; bg.blur.at = Date.now(); } }
      else if (bg.blur.at) { bg.blur.ms += Date.now() - bg.blur.at; bg.blur.at = 0; }
    }
    if (document.hidden) { saveGame(); return; }
    if (GUEST_TOKEN && !state.guest.joined) return;
    if (!es || es.readyState === EventSource.CLOSED) { retries = 0; connect(); }
    const g = state.game;
    if (g && g.mode === "bot" && !g.over && g.chess.turnColor() !== g.myColor && !g.thinking) botTurn();
  });
  window.addEventListener("pagehide", saveGame);
  setInterval(netWatch, 1000);
  window.addEventListener("online", () => { retries = 0; connect(); setTimeout(() => resyncGame(false), 800); });
  window.addEventListener("offline", () => netWatch());
  window.addEventListener("beforeunload", (e) => {
    const g = state.game;
    if (g && g.mode === "online" && !g.over) { e.preventDefault(); e.returnValue = ""; }
  });
  if (GUEST_TOKEN) { initGuest(); return; }
  try { const w = new URLSearchParams(location.search).get("watch"); if (w) { state.watchCode = w.toUpperCase().slice(0, 6); state.tab = "online"; } } catch { /* ignore */ }
  state.resuming = hadOnlineGame();
  if (state.resuming) setTimeout(() => { if (state.resuming) { state.resuming = false; renderLobby(); } }, 12000);
  if (!restoreBotGame()) renderMenu();
  loadMe();
  connect();
}
init();
window.__chess = { state, voice, refresh: () => { const g = state.game; if (!g) return; g.selected = null; g.targets = new Map(); g.legal = g.chess.moves(); paintBoard(); renderGameInfo(); } };
