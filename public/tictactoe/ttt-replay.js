// Saved Tic-Tac-Toe game: /game-history/ttt/:gameId. Same board, marks and win line as the live game page.
import { startReplay, h, whoOf, playerOfSeat, nameOf } from "/game-replay-core.js";

const MARKS = ["X", "O"];
const MARK_HEX = { X: "#00E0FF", O: "#FF3B5C" };
const MARK_SVG = {
  X: '<svg class="tx-svg" viewBox="0 0 100 100" aria-hidden="true"><path class="x" pathLength="1" d="M24 24 76 76M76 24 24 76"/></svg>',
  O: '<svg class="tx-svg" viewBox="0 0 100 100" aria-hidden="true"><circle class="o" pathLength="1" cx="50" cy="50" r="27"/></svg>',
};
const cellName = (i) => "row " + (Math.floor(i / 3) + 1) + ", column " + ((i % 3) + 1);
let painted = Array(9).fill(undefined);

function build(stage) {
  let cells = "";
  for (let i = 0; i < 9; i++) cells += '<div class="tx-cell" data-i="' + i + '" role="gridcell"></div>';
  stage.innerHTML = '<div class="tx-boardwrap"><div class="tx-board"><div class="tx-grid" id="grGrid" role="grid" aria-label="Tic-Tac-Toe replay board">' + cells + '</div><svg class="tx-line" viewBox="0 0 3 3" aria-hidden="true"><line id="grLine" x1="0" y1="0" x2="0" y2="0" pathLength="1"/></svg></div></div>';
  painted = Array(9).fill(undefined);
}

function describe(frame, index, replay) {
  const ev = frame.event;
  const s = frame.state || {};
  const colorOf = (seat) => MARK_HEX[MARKS[seat]];
  if (!ev || ev.type === "initial") return { line: "Start of the game", status: "X plays first", color: MARK_HEX.X };
  if (ev.type === "move") {
    const text = whoOf(replay, ev.seat) + " placed " + (ev.mark || MARKS[ev.seat]) + " in " + cellName(ev.cell);
    const tail = ev.win ? " and wins" : ev.draw ? " — draw" : "";
    return { line: text + tail, status: ev.win ? whoOf(replay, ev.seat) + " wins" : ev.draw ? "Draw" : (s.turn != null ? whoOf(replay, s.turn) + " to play" : text), color: colorOf(ev.seat) };
  }
  if (ev.type === "out") return { line: whoOf(replay, ev.seat) + " left the match", status: s.winner != null ? whoOf(replay, s.winner) + " wins" : "Match ended", color: colorOf(ev.seat) };
  return { line: String(ev.type || "update").replace(/_/g, " "), status: "", color: "var(--accent)" };
}

function render({ stage, frame, index }) {
  if (!document.getElementById("grGrid")) build(stage);
  const s = frame.state || {};
  const board = Array.isArray(s.board) ? s.board : [];
  const grid = document.getElementById("grGrid");
  const lastCell = frame.event && frame.event.type === "move" ? frame.event.cell : -1;
  grid.classList.toggle("over", s.winner != null || !!s.draw);
  grid.classList.toggle("drawn", !!s.draw);
  grid.querySelectorAll(".tx-cell").forEach((b) => {
    const i = Number(b.getAttribute("data-i"));
    const m = board[i] == null ? null : board[i];
    if (m !== painted[i]) {
      b.querySelectorAll(".tx-svg").forEach((n) => n.remove());
      if (m != null) {
        b.insertAdjacentHTML("beforeend", MARK_SVG[MARKS[m]]);
        const svg = b.querySelector(".tx-svg");
        svg.style.setProperty("--mc", MARK_HEX[MARKS[m]]);
        if (painted[i] == null && i === lastCell) svg.classList.add("draw");
      }
      painted[i] = m;
    }
    b.classList.toggle("win", !!(s.line && s.line.includes(i)));
    b.setAttribute("aria-label", cellName(i) + ", " + (m == null ? "empty" : MARKS[m]));
  });
  const line = document.getElementById("grLine");
  if (s.line) {
    const c = (n) => ({ x: (n % 3) + 0.5, y: Math.floor(n / 3) + 0.5 });
    const a = c(s.line[0]), z = c(s.line[2]);
    const dx = z.x - a.x, dy = z.y - a.y, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
    line.setAttribute("x1", a.x - ux * 0.3); line.setAttribute("y1", a.y - uy * 0.3);
    line.setAttribute("x2", z.x + ux * 0.3); line.setAttribute("y2", z.y + uy * 0.3);
    line.style.setProperty("--mc", MARK_HEX[MARKS[s.winner]]);
    line.classList.add("on");
  } else line.classList.remove("on", "anim");
  document.querySelectorAll("#grPlayers .gr-pl").forEach((node) => {
    const seat = Number(node.dataset.seat);
    node.classList.toggle("live", s.turn === seat);
    node.classList.toggle("won", s.winner === seat);
  });
}

startReplay({
  kind: "ttt",
  api: "/api/tictactoe",
  stepMs: 1000,
  seatColor: (p) => MARK_HEX[MARKS[p.seat]] || "var(--accent)",
  playerSub: (p) => (MARKS[p.seat] ? "Plays " + MARKS[p.seat] : ""),
  describe,
  render,
  resultText: (replay) => {
    const last = replay.frames[replay.frames.length - 1].state || {};
    if (last.winner != null) return whoOf(replay, last.winner) + " won";
    return last.draw ? "Draw" : "";
  },
});
