// Saved Whot game: /game-history/whot/:gameId. The same cards, market and discard pile as the live table.
// The saved frames follow the player who opened the replay: you see your own hand and only the number of cards the others held.
import { startReplay, h, whoOf } from "/game-replay-core.js";
import { cardOf, SHAPE_NAMES, SEAT_COLORS } from "/whot/whot-engine.js";

const SEAT_HEX = { red: "#FF3B5C", green: "#12C48B", yellow: "#FFC93C", blue: "#3B82FF" };
const SHAPE_COLOR = { circle: "#FF3B5C", triangle: "#12C48B", cross: "#3B82FF", square: "#E8A100", star: "#9B5CFF" };
const SHAPE_PATH = {
  circle: '<circle cx="12" cy="12" r="9.5"/>',
  triangle: '<path d="M12 2.5 22.5 21h-21z"/>',
  cross: '<path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z"/>',
  square: '<rect x="3" y="3" width="18" height="18" rx="2.5"/>',
  star: '<path d="m12 1.8 3.1 6.9 7.5.8-5.6 5 1.6 7.4L12 18l-6.6 3.9L7 14.5l-5.6-5 7.5-.8z"/>',
};
const shapeSvg = (shape, cls, color) => '<svg class="' + (cls || "") + '" viewBox="0 0 24 24" aria-hidden="true"' + (color ? ' style="fill:' + color + '"' : "") + ">" + SHAPE_PATH[shape] + "</svg>";
const cardName = (id) => { const c = cardOf(id); return !c ? "a card" : c.shape === "whot" ? "Whot 20" : SHAPE_NAMES[c.shape] + " " + c.n; };
const numberWord = (n) => ({ 2: "two", 3: "three", 4: "four", 5: "five", 6: "six", 7: "seven", 8: "eight", 9: "nine" }[n] || String(n));

function cardEl(id, extra) {
  const c = cardOf(id);
  const el = h("div", { class: "wx-card" + (c.shape === "whot" ? " whot" : "") + (extra ? " " + extra : ""), "data-id": id, "data-shape": c.shape, role: "img", "aria-label": cardName(id) });
  el.style.setProperty("--sc", SHAPE_COLOR[c.shape] || "#fff");
  if (c.shape === "whot") {
    el.appendChild(h("span", { class: "n tl", text: "20" }));
    el.appendChild(h("span", { class: "w", text: "WHOT" }));
    el.appendChild(h("span", { class: "n br", text: "20" }));
  } else {
    el.appendChild(h("span", { class: "n tl", text: String(c.n) }));
    el.insertAdjacentHTML("beforeend", shapeSvg(c.shape, "sm") + shapeSvg(c.shape, "big") + shapeSvg(c.shape, "smb"));
    el.appendChild(h("span", { class: "n br", text: String(c.n) }));
  }
  return el;
}
const backEl = () => h("div", { class: "wx-card back", "aria-hidden": "true" });

function build(stage) {
  stage.innerHTML = '<div class="wx-tablewrap"><div class="wx-table" id="grTable"></div></div><div class="wx-hand mine" id="grHand" aria-label="Cards in your hand"></div>';
}

function describe(frame, index, replay) {
  const ev = frame.event;
  const s = frame.state || {};
  const who = (seat) => whoOf(replay, seat);
  const hex = (seat) => SEAT_HEX[SEAT_COLORS[seat]] || "var(--accent)";
  const turnText = s.winner != null ? who(s.winner) + " wins" : s.turn != null ? who(s.turn) + " to play" : "Match ended";
  if (!ev) return { line: "Cards dealt, first card turned over", status: "Start of the game", color: "var(--accent)" };
  if (ev.type === "play") {
    let line = who(ev.seat) + " played " + cardName(ev.card);
    if (ev.effect === "whot" && ev.shape) line += " and asked for " + (SHAPE_NAMES[ev.shape] || ev.shape);
    if (ev.effect === "hold") line += " · Hold On, plays again";
    if (ev.effect === "pick") line += " · next player picks " + numberWord(ev.pick);
    if (ev.effect === "skip") line += " · " + who(ev.skipped) + " is suspended";
    if (ev.effect === "market") line += " · General Market, everyone else picks one";
    if (ev.penalty) line += " · Last card not called, picks " + numberWord((ev.penalty.cards || []).length || ev.penalty.count || 2);
    if (ev.win) line += " and is out of cards";
    return { line, status: turnText, color: hex(ev.seat) };
  }
  if (ev.type === "draw") {
    const n = Array.isArray(ev.cards) ? ev.cards.length : ev.count || 1;
    const named = Array.isArray(ev.cards) && ev.cards.length ? " (" + ev.cards.map(cardName).join(", ") + ")" : "";
    return { line: who(ev.seat) + " picked " + n + " card" + (n === 1 ? "" : "s") + " from the market" + named + (ev.forced ? " as a penalty" : ""), status: turnText, color: hex(ev.seat) };
  }
  if (ev.type === "call") return { line: who(ev.seat) + " called Last card", status: turnText, color: hex(ev.seat) };
  if (ev.type === "out") return { line: who(ev.seat) + " left the match", status: turnText, color: hex(ev.seat) };
  return { line: String(ev.type || "update").replace(/_/g, " "), status: turnText, color: "var(--accent)" };
}

function render({ stage, frame, index, replay }) {
  if (!document.getElementById("grTable")) build(stage);
  const s = frame.state || {};
  const table = document.getElementById("grTable");
  table.textContent = "";
  const market = h("div", { class: "wx-market" }, [backEl(), h("span", { class: "wx-count", text: String(s.market || 0) })]);
  table.appendChild(h("div", { class: "wx-slot" }, [market, h("small", { text: "Market" })]));
  // the last few cards that were played, newest on top
  const played = [];
  for (let i = index; i >= 0 && played.length < 3; i--) {
    const top = replay.frames[i].state && replay.frames[i].state.top;
    if (top != null && played[played.length - 1] !== top) played.push(top);
  }
  played.reverse();
  const pile = h("div", { class: "wx-pile" });
  played.forEach((id, i) => {
    const isTop = i === played.length - 1;
    const el = cardEl(id, isTop ? (frame.event && frame.event.type === "play" ? "drop" : "") : "under");
    if (!isTop) { el.style.setProperty("--rot", (i % 2 ? 7 : -6) + "deg"); el.style.setProperty("--tx", (i % 2 ? 5 : -5) + "px"); }
    pile.appendChild(el);
  });
  const slot = h("div", { class: "wx-slot" }, [pile]);
  const topCard = cardOf(s.top);
  if (topCard && topCard.shape === "whot" && s.shape) slot.appendChild(h("div", { class: "wx-want", html: shapeSvg(s.shape, "", SHAPE_COLOR[s.shape]) + "<span>Wants " + SHAPE_NAMES[s.shape] + "</span>" }));
  else slot.appendChild(h("small", { text: "Played" }));
  table.appendChild(slot);
  if (s.pending && s.winner == null) table.appendChild(h("div", { class: "wx-pending", text: "Pick " + numberWord(s.pending.count) }));

  const hand = document.getElementById("grHand");
  hand.textContent = "";
  const prevHand = index ? (replay.frames[index - 1].state && replay.frames[index - 1].state.hand) || [] : [];
  const handIds = Array.isArray(s.hand) ? s.hand : [];
  hand.dataset.size = handIds.length > 14 ? "s" : handIds.length > 9 ? "m" : "l";
  for (const id of handIds) hand.appendChild(cardEl(id, index && !prevHand.includes(id) ? "fresh" : ""));
  if (!handIds.length) hand.appendChild(h("small", { class: "gr-count", text: s.winner != null || index ? "No cards left in this hand" : "" }));

  document.querySelectorAll("#grPlayers .gr-pl").forEach((node) => {
    const seat = Number(node.dataset.seat);
    node.classList.toggle("live", s.turn === seat);
    node.classList.toggle("gone", (s.out || []).includes(seat));
    node.classList.toggle("won", s.winner === seat);
    const sub = node.querySelector(".gr-pin span:not(.gr-guest-tag)");
    const count = s.counts ? s.counts[seat] : null;
    if (sub && count != null) sub.textContent = count + " card" + (count === 1 ? "" : "s") + (s.lastCall && s.lastCall.seat === seat && s.lastCall.called ? " · Last card" : "");
  });
}

startReplay({
  kind: "whot",
  api: "/api/whot",
  stepMs: 1100,
  seatColor: (p) => SEAT_HEX[SEAT_COLORS[p.seat]] || "var(--accent)",
  playerSub: () => "6 cards",
  describe,
  render,
  resultText: (replay) => {
    const last = replay.frames[replay.frames.length - 1].state || {};
    return last.winner != null ? whoOf(replay, last.winner) + " won" : "";
  },
});
