// Saved Snakes and Ladders game: /game-history/snakes/:gameId. Same board, snakes, ladders and tokens as the live game page.
import { startReplay, h, whoOf, playerOfSeat } from "/game-replay-core.js";
import { SEAT_COLORS, SEAT_NAMES, SIZE, LADDERS, SNAKES, cellOf } from "/snakes/snakes-engine.js";

const NS = "http://www.w3.org/2000/svg";
const SEAT_HEX = { red: "#FF3B5C", green: "#12C48B", yellow: "#FFC93C", blue: "#3B82FF" };
const SNAKE_COLORS = ["#FF3B5C", "#12C48B", "#B070FF", "#FFC93C", "#3B82FF"];
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const centerOf = (n) => { const c = cellOf(n); return { x: c.col + 0.5, y: 9 - c.row + 0.5 }; };
const spotOf = (seat) => ({ x: 1.6 + seat * 2.267, y: 10.8 });
const r2 = (n) => Math.round(n * 100) / 100;

function ladderSvg(a, b) {
  const p = centerOf(a), q = centerOf(b);
  const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy);
  const ux = dx / len, uy = dy / len, nx = -uy * 0.13, ny = ux * 0.13;
  let s = '<line class="sx-rail" x1="' + r2(p.x + nx) + '" y1="' + r2(p.y + ny) + '" x2="' + r2(q.x + nx) + '" y2="' + r2(q.y + ny) + '"/>';
  s += '<line class="sx-rail" x1="' + r2(p.x - nx) + '" y1="' + r2(p.y - ny) + '" x2="' + r2(q.x - nx) + '" y2="' + r2(q.y - ny) + '"/>';
  for (let d = 0.3; d < len - 0.15; d += 0.42) {
    const cx = p.x + ux * d, cy = p.y + uy * d;
    s += '<line class="sx-rung" x1="' + r2(cx + nx) + '" y1="' + r2(cy + ny) + '" x2="' + r2(cx - nx) + '" y2="' + r2(cy - ny) + '"/>';
  }
  return "<g>" + s + "</g>";
}
function snakeSvg(head, tail, i) {
  const p = centerOf(head), q = centerOf(tail);
  const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy);
  const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
  const waves = Math.max(2, Math.round(len / 1.4)), amp = Math.min(0.3, len * 0.12);
  const pts = [];
  for (let k = 0; k <= 30; k++) {
    const t = k / 30, off = amp * Math.sin(t * waves * Math.PI) * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.08));
    pts.push(r2(p.x + dx * t + nx * off) + " " + r2(p.y + dy * t + ny * off));
  }
  const d = "M" + pts.join(" L");
  const color = SNAKE_COLORS[i % SNAKE_COLORS.length];
  const ex = ux * 0.04, ey = uy * 0.04;
  return '<g><path class="sx-body" d="' + d + '" stroke="' + color + '" stroke-width=".26" opacity=".92"/>' +
    '<path class="sx-stripe" d="' + d + '" stroke-width=".09"/>' +
    '<circle cx="' + p.x + '" cy="' + p.y + '" r=".21" fill="' + color + '"/>' +
    '<circle class="sx-eye" cx="' + r2(p.x - 0.075 + nx * 0.02) + '" cy="' + r2(p.y - 0.05) + '" r=".055"/><circle class="sx-eye" cx="' + r2(p.x + 0.075) + '" cy="' + r2(p.y - 0.05) + '" r=".055"/>' +
    '<circle class="sx-pupil" cx="' + r2(p.x - 0.075 + ex) + '" cy="' + r2(p.y - 0.05 + ey) + '" r=".026"/><circle class="sx-pupil" cx="' + r2(p.x + 0.075 + ex) + '" cy="' + r2(p.y - 0.05 + ey) + '" r=".026"/></g>';
}
function boardSvg() {
  let s = '<svg viewBox="0 0 10 11.6" role="img" aria-label="Snakes and Ladders board, squares 1 to 100">';
  for (let n = 1; n <= SIZE; n++) { const c = cellOf(n); s += '<rect class="sx-cell" x="' + c.col + '" y="' + (9 - c.row) + '" width="1" height="1" style="fill:var(--c' + ((c.col + c.row) % 2 ? 1 : 2) + ')"/>'; }
  s += '<rect class="sx-cell" x="0" y="10.05" width="10" height="1.55" style="fill:var(--c2)"/><text class="sx-start" x="5" y="10.42" text-anchor="middle">START</text>';
  for (let seat = 0; seat < 4; seat++) { const sp = spotOf(seat); s += '<circle class="sx-spot" cx="' + sp.x + '" cy="' + sp.y + '" r=".38"/>'; }
  for (const [a, b] of Object.entries(LADDERS)) s += ladderSvg(Number(a), b);
  Object.entries(SNAKES).forEach(([a, b], i) => { s += snakeSvg(Number(a), b, i); });
  for (let n = 1; n <= SIZE; n++) { const c = cellOf(n); s += '<text class="sx-n" x="' + r2(c.col + 0.07) + '" y="' + r2(9 - c.row + 0.3) + '">' + n + "</text>"; }
  s += '<g id="grTokens"></g></svg>';
  return s;
}

function build(stage) {
  stage.innerHTML = '<div class="sx-boardwrap"><div class="sx-board" id="grBoard">' + boardSvg() + '</div></div><div class="gr-die" id="grDie" aria-label="Last roll"></div>';
}

function placeTokens(frame, slideSeat) {
  const layer = document.getElementById("grTokens");
  const s = frame.state || {};
  const seats = Array.isArray(s.seats) ? s.seats : [];
  const pos = s.pos || {};
  const out = s.out || [];
  const bySquare = {};
  for (const seat of seats) if (!out.includes(seat)) (bySquare[pos[seat] || 0] = bySquare[pos[seat] || 0] || []).push(seat);
  for (const seat of seats) {
    let el = layer.querySelector('[data-seat="' + seat + '"]');
    if (!el) {
      el = document.createElementNS(NS, "g");
      el.setAttribute("class", "sx-tok");
      el.setAttribute("data-seat", seat);
      el.innerHTML = '<circle class="base" r=".27" fill="' + SEAT_HEX[SEAT_COLORS[seat]] + '"/><circle class="shine" cx="-.08" cy="-.09" r=".08"/>';
      el.style.transform = "translate(" + spotOf(seat).x + "px," + spotOf(seat).y + "px)";
      layer.appendChild(el);
    }
    const gone = out.includes(seat);
    el.style.display = gone ? "none" : "";
    if (gone) continue;
    const sq = pos[seat] || 0;
    const list = bySquare[sq] || [seat];
    let xy;
    if (sq <= 0) xy = spotOf(seat);
    else {
      xy = centerOf(sq);
      if (list.length > 1) { const o = [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]][list.indexOf(seat) % 4]; xy = { x: xy.x + o[0], y: xy.y + o[1] }; }
    }
    el.classList.toggle("slide", slideSeat === seat);
    el.classList.toggle("live", s.turn === seat);
    el.style.transform = "translate(" + xy.x + "px," + xy.y + "px)";
    el.setAttribute("aria-label", SEAT_NAMES[SEAT_COLORS[seat]] + (sq ? " on square " + sq : " at the start"));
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

function describe(frame, index, replay) {
  const ev = frame.event;
  const s = frame.state || {};
  const hex = (seat) => SEAT_HEX[SEAT_COLORS[seat]] || "var(--accent)";
  if (!ev || ev.type === "initial") return { line: "Everyone starts off the board", status: "Start of the game", color: "var(--accent)" };
  if (ev.type === "out") return { line: whoOf(replay, ev.seat) + " left the match", status: whoOf(replay, ev.seat) + " left", color: hex(ev.seat) };
  if (ev.type === "roll") {
    const who = whoOf(replay, ev.seat);
    let line = who + " rolled " + ev.value;
    if (ev.skipped === "three_sixes") line += " — three sixes, turn lost";
    else if (ev.bounced) line += " — too high to finish, stays on " + ev.from;
    else {
      line += " and moved " + (ev.from || "start") + " → " + ev.landed;
      if (ev.effect === "ladder") line += ", ladder up to " + ev.to;
      if (ev.effect === "snake") line += ", snake down to " + ev.to;
      if (ev.win) line += " and reaches 100";
      else if (ev.extra) line += " · rolls again";
    }
    return { line, status: ev.win ? who + " wins" : s.turn != null ? whoOf(replay, s.turn) + " to roll" : line, color: hex(ev.seat) };
  }
  return { line: String(ev.type || "update").replace(/_/g, " "), status: "", color: "var(--accent)" };
}

function render({ stage, frame, prev }) {
  if (!document.getElementById("grBoard")) build(stage);
  const ev = frame.event;
  placeTokens(frame, ev && ev.type === "roll" ? ev.seat : null);
  const die = document.getElementById("grDie");
  if (ev && ev.type === "roll") { dieFace(ev.value, SEAT_HEX[SEAT_COLORS[ev.seat]]); die.classList.remove("pop"); void die.offsetWidth; die.classList.add("pop"); }
  else dieFace(0, "var(--accent)");
  const s = frame.state || {};
  document.querySelectorAll("#grPlayers .gr-pl").forEach((node) => {
    const seat = Number(node.dataset.seat);
    node.classList.toggle("live", s.turn === seat);
    node.classList.toggle("gone", (s.out || []).includes(seat));
    node.classList.toggle("won", s.winner === seat);
    const sub = node.querySelector(".gr-pin span:not(.gr-guest-tag)");
    if (sub) sub.textContent = s.pos && s.pos[seat] ? "Square " + s.pos[seat] : "At the start";
  });
}

startReplay({
  kind: "snakes",
  api: "/api/snakes",
  stepMs: 1100,
  seatColor: (p) => SEAT_HEX[SEAT_COLORS[p.seat]] || "var(--accent)",
  playerSub: () => "At the start",
  describe,
  render,
  resultText: (replay) => {
    const last = replay.frames[replay.frames.length - 1].state || {};
    return last.winner != null ? whoOf(replay, last.winner) + " won" : "";
  },
});
