// Saved Ludo game: /game-history/ludo/:gameId. Same board, dice and tokens as the live game page.
import { startReplay, h, whoOf, nameOf } from "/game-replay-core.js";
import { COLORS, COLOR_NAMES, START, SAFE, HOME } from "/ludo/ludo-engine.js";

const NS = "http://www.w3.org/2000/svg";
const svgEl = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
const COLOR_HEX = { red: "#FF3B5C", green: "#12C48B", yellow: "#FFC93C", blue: "#3B82FF" };
const COLOR_DARK = { red: "#b81f3d", green: "#0a8a62", yellow: "#c99411", blue: "#2257c9" };
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const TRACK = [
  [1, 6], [2, 6], [3, 6], [4, 6], [5, 6], [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0], [7, 0], [8, 0],
  [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6], [14, 7], [14, 8],
  [13, 8], [12, 8], [11, 8], [10, 8], [9, 8], [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14], [7, 14], [6, 14],
  [6, 13], [6, 12], [6, 11], [6, 10], [6, 9], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8], [0, 7], [0, 6],
];
const LANE = [
  [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]], [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]], [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
];
const YARD = [
  [[1.9, 1.9], [4.1, 1.9], [1.9, 4.1], [4.1, 4.1]], [[10.9, 1.9], [13.1, 1.9], [10.9, 4.1], [13.1, 4.1]],
  [[10.9, 10.9], [13.1, 10.9], [10.9, 13.1], [13.1, 13.1]], [[1.9, 10.9], [4.1, 10.9], [1.9, 13.1], [4.1, 13.1]],
];
const HOME_SPOT = [[6.7, 7.5], [7.5, 6.7], [8.3, 7.5], [7.5, 8.3]];

function coordOf(color, rel, token) {
  if (rel < 0) return YARD[color][token];
  if (rel <= 50) { const c = TRACK[(START[color] + rel) % 52]; return [c[0] + 0.5, c[1] + 0.5]; }
  if (rel < HOME) { const c = LANE[color][rel - 51]; return [c[0] + 0.5, c[1] + 0.5]; }
  return HOME_SPOT[color];
}
function starPath(cx, cy, r) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r * 0.45 : r;
    pts.push((cx + Math.cos(ang) * rad).toFixed(3) + "," + (cy + Math.sin(ang) * rad).toFixed(3));
  }
  return pts.join(" ");
}
function buildBoardSvg() {
  const svg = svgEl("svg", { viewBox: "0 0 15 15", class: "lx-svg", role: "img", "aria-label": "Ludo board" });
  const defs = svgEl("defs", {});
  for (const c of COLORS) {
    const g = svgEl("radialGradient", { id: "lxg-" + c, cx: "35%", cy: "30%", r: "75%" });
    g.appendChild(svgEl("stop", { offset: "0", "stop-color": "#fff", "stop-opacity": ".85" }));
    g.appendChild(svgEl("stop", { offset: ".35", "stop-color": COLOR_HEX[c] }));
    g.appendChild(svgEl("stop", { offset: "1", "stop-color": COLOR_DARK[c] }));
    defs.appendChild(g);
  }
  svg.appendChild(defs);
  svg.appendChild(svgEl("rect", { x: 0, y: 0, width: 15, height: 15, rx: 0.9, class: "lx-bg" }));
  const quads = [[0, 0], [9, 0], [9, 9], [0, 9]];
  COLORS.forEach((c, i) => {
    const [qx, qy] = quads[i];
    svg.appendChild(svgEl("rect", { x: qx + 0.12, y: qy + 0.12, width: 5.76, height: 5.76, rx: 0.7, fill: COLOR_HEX[c], class: "lx-quad" }));
    svg.appendChild(svgEl("rect", { x: qx + 1, y: qy + 1, width: 4, height: 4, rx: 0.6, class: "lx-yard" }));
    for (const [x, y] of YARD[i]) svg.appendChild(svgEl("circle", { cx: x, cy: y, r: 0.55, fill: COLOR_HEX[c], class: "lx-spot" }));
  });
  const cell = (x, y, fill) => svg.appendChild(svgEl("rect", { x: x + 0.03, y: y + 0.03, width: 0.94, height: 0.94, rx: 0.12, class: "lx-cell" + (fill ? " lx-col" : ""), style: fill ? "fill:" + fill : "" }));
  TRACK.forEach(([x, y], idx) => { const si = START.indexOf(idx); cell(x, y, si >= 0 ? COLOR_HEX[COLORS[si]] : ""); });
  LANE.forEach((cells, i) => cells.forEach(([x, y]) => cell(x, y, COLOR_HEX[COLORS[i]])));
  for (const idx of SAFE) {
    if (START.includes(idx)) continue;
    const [x, y] = TRACK[idx];
    svg.appendChild(svgEl("polygon", { points: starPath(x + 0.5, y + 0.5, 0.34), class: "lx-star" }));
  }
  START.forEach((idx) => { const [x, y] = TRACK[idx]; svg.appendChild(svgEl("polygon", { points: starPath(x + 0.5, y + 0.5, 0.26), class: "lx-star lx-star-w" })); });
  const tri = (pts, c) => svg.appendChild(svgEl("polygon", { points: pts, fill: COLOR_HEX[c], class: "lx-tri" }));
  tri("6,6 7.5,7.5 6,9", "red"); tri("6,6 9,6 7.5,7.5", "green"); tri("9,6 9,9 7.5,7.5", "yellow"); tri("6,9 9,9 7.5,7.5", "blue");
  svg.appendChild(svgEl("g", { id: "grTokens" }));
  return svg;
}

/* Saved Ludo players keep their colour as a number; older records stored it as text, and red (0) as an empty string. */
function colorIndexOf(replay, p, i) {
  if (Number.isInteger(p.seat)) return p.seat;
  const named = COLORS.indexOf(String(p.color || "").toLowerCase());
  if (named >= 0) return named;
  if (/^[0-3]$/.test(String(p.color))) return Number(p.color);
  const players = replay.game.players || [];
  const taken = new Set(players.filter((x) => x !== p && (Number.isInteger(x.seat) || /^[0-3]$/.test(String(x.color)))).map((x) => (Number.isInteger(x.seat) ? x.seat : Number(x.color))));
  const state = (replay.frames[0] && replay.frames[0].state) || {};
  const free = (state.seats || [0, 1, 2, 3]).filter((c) => !taken.has(c));
  return free.length ? free[Math.min(i, free.length - 1)] : 0;
}
function annotate(replay) {
  const players = replay.game.players || [];
  players.forEach((p, i) => { if (!Number.isInteger(p.seat)) p.seat = colorIndexOf(replay, p, i); });
}
const colorName = (i) => COLOR_NAMES[COLORS[i]] || "Player";

let tokenEls = {};
function build(stage, replay) {
  stage.innerHTML = '<div class="lx-boardwrap"><div class="lx-board" id="grBoard"></div></div><div class="gr-die" id="grDie" aria-label="Last roll"></div>';
  const svg = buildBoardSvg();
  document.getElementById("grBoard").appendChild(svg);
  tokenEls = {};
  const layer = svg.querySelector("#grTokens");
  const first = (replay.frames[0] && replay.frames[0].state) || {};
  for (const c of first.seats || [0, 1, 2, 3]) {
    for (let t = 0; t < 4; t++) {
      const el = svgEl("g", { class: "lx-token", "data-c": c, "data-t": t });
      el.style.setProperty("--tc", COLOR_HEX[COLORS[c]]);
      el.style.transition = "transform .5s cubic-bezier(.4,0,.2,1)";
      el.appendChild(svgEl("circle", { r: 0.42, class: "lx-tshadow", cx: 0.04, cy: 0.07 }));
      el.appendChild(svgEl("circle", { r: 0.4, fill: "url(#lxg-" + COLORS[c] + ")", class: "lx-tbody" }));
      el.appendChild(svgEl("circle", { r: 0.17, class: "lx-tdot" }));
      layer.appendChild(el);
      tokenEls[c + ":" + t] = el;
    }
  }
}
function layoutTokens(s, moved) {
  const spots = new Map();
  for (const c of s.seats) for (let t = 0; t < 4; t++) {
    const p = s.tokens[c][t];
    const [x, y] = coordOf(c, p, t);
    if (p >= 0) { const key = x + "," + y; if (!spots.has(key)) spots.set(key, []); spots.get(key).push(c + ":" + t); }
  }
  for (const c of s.seats) for (let t = 0; t < 4; t++) {
    const id = c + ":" + t;
    const p = s.tokens[c][t];
    let [x, y] = coordOf(c, p, t);
    let scale = 1;
    if (p >= 0) {
      const group = spots.get(x + "," + y);
      if (group.length > 1) { const a = (group.indexOf(id) / group.length) * Math.PI * 2 - Math.PI / 2; x += Math.cos(a) * 0.2; y += Math.sin(a) * 0.2; scale = 0.74; }
    }
    const el = tokenEls[id];
    if (!el) continue;
    el.style.transform = "translate(" + x + "px," + y + "px) scale(" + scale + ")";
    el.classList.toggle("moving", !!moved && moved.color === c && moved.token === t);
    el.style.opacity = (s.out || []).includes(c) ? ".25" : "";
  }
}
function dieFace(value, color) {
  const die = document.getElementById("grDie");
  die.style.setProperty("--dc", color);
  die.replaceChildren();
  if (!value) { die.style.visibility = "hidden"; return; }
  die.style.visibility = "visible";
  const face = h("div", { class: "gr-face" });
  for (let i = 0; i < 9; i++) face.appendChild(h("i", { class: PIPS[value] && PIPS[value].includes(i) ? "on" : "" }));
  die.appendChild(face);
}
const labelOf = (p) => (p < 0 ? "the yard" : p >= HOME ? "home" : p > 50 ? "home lane " + (p - 50) : "square " + (p + 1));

function describe(frame, index, replay) {
  const ev = frame.event;
  const s = frame.state || {};
  const hex = (c) => COLOR_HEX[COLORS[c]] || "var(--accent)";
  const who = (c) => whoOf(replay, c);
  if (!ev || ev.type === "initial") return { line: "All tokens in the yard", status: "Start of the game", color: "var(--accent)" };
  if (ev.type === "out") return { line: who(ev.color) + " left the match", status: who(ev.color) + " left", color: hex(ev.color) };
  if (ev.type === "roll") {
    let line = who(ev.color) + " rolled " + ev.value;
    if (ev.skipped === "three_sixes") line += " — three sixes, turn lost";
    else if (ev.skipped === "no_move") line += " — no move possible";
    return { line, status: s.turn != null ? who(s.turn) + " to play" : line, color: hex(ev.color) };
  }
  if (ev.type === "move" && ev.move) {
    const m = ev.move;
    let line = who(m.color) + " moved token " + (m.token + 1) + (m.from < 0 ? " out of the yard" : " from " + labelOf(m.from) + " to " + labelOf(m.to));
    if (m.captured && m.captured.length) line += ", sending " + m.captured.map((c) => who(c.color) + "'s token " + (c.token + 1)).join(" and ") + " back to the yard";
    if (m.finished) line += " — token home";
    if (s.winner != null) line += " — " + who(s.winner) + " wins";
    else if (m.extra) line += " · plays again";
    return { line, status: s.winner != null ? who(s.winner) + " wins" : s.turn != null ? who(s.turn) + " to play" : line, color: hex(m.color) };
  }
  return { line: String(ev.type || "update").replace(/_/g, " "), status: "", color: "var(--accent)" };
}

function render({ stage, frame, replay }) {
  if (!document.getElementById("grBoard")) build(stage, replay);
  const s = frame.state || {};
  const ev = frame.event;
  layoutTokens(s, ev && ev.type === "move" ? ev.move : null);
  const die = document.getElementById("grDie");
  const rolled = ev && ev.type === "roll" ? ev.value : ev && ev.type === "move" && ev.move ? ev.move.roll : 0;
  const owner = ev && ev.type === "roll" ? ev.color : ev && ev.move ? ev.move.color : s.turn;
  dieFace(rolled, COLOR_HEX[COLORS[owner]] || "#00E0FF");
  if (rolled) { die.classList.remove("pop"); void die.offsetWidth; die.classList.add("pop"); }
  document.querySelectorAll("#grPlayers .gr-pl").forEach((node) => {
    const c = Number(node.dataset.seat);
    node.classList.toggle("live", s.turn === c);
    node.classList.toggle("gone", (s.out || []).includes(c));
    node.classList.toggle("won", s.winner === c);
    const sub = node.querySelector(".gr-pin span:not(.gr-guest-tag)");
    if (sub && s.tokens && s.tokens[c]) sub.textContent = s.tokens[c].filter((p) => p >= HOME).length + " of 4 home";
  });
}

startReplay({
  kind: "ludo",
  api: "/api/ludo",
  stepMs: 1000,
  prepare: annotate,
  seatColor: (p) => COLOR_HEX[COLORS[p.seat]] || "var(--accent)",
  playerSub: (p) => colorName(p.seat),
  describe,
  render,
  resultText: (replay) => {
    const last = replay.frames[replay.frames.length - 1].state || {};
    return last.winner != null ? whoOf(replay, last.winner) + " won" : "";
  },
});
