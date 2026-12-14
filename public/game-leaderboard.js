import { diamondProfileBadgeHtml } from "/rating-badges.js";
import { attachBadgeRing } from "/profile-badge-ring.js?v=9";

const GAME_TITLES = Object.freeze({
  ludo: "Ludo",
  snakes: "Snakes and Ladders",
  ttt: "Tic-Tac-Toe",
  whot: "Whot",
});

function element(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else node.setAttribute(key, String(value));
  }
  for (const child of children) if (child) node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
  return node;
}

function trend(value, title) {
  const change = value == null ? null : Number(value);
  const known = change !== null && Number.isFinite(change);
  const rising = known && change > 0;
  const falling = known && change < 0;
  const state = rising ? "increased" : falling ? "decreased" : "was unchanged";
  const wrap = element("span", {
    class: "cx-leader-trend",
    role: "img",
    "aria-label": known ? `${title} rating ${state} after the latest rated game.` : `${title} rating trend unavailable until another rated game is completed.`,
  });
  wrap.append(
    element("span", { class: `cx-leader-trend-arrows cx-leader-trend-up${rising ? " is-active" : ""}`, "aria-hidden": "true" }, ["↑"]),
    element("span", { class: `cx-leader-trend-arrows cx-leader-trend-down${falling ? " is-active" : ""}`, "aria-hidden": "true" }, ["↓"]),
  );
  return wrap;
}

function percentage(value) {
  const change = value == null ? null : Number(value);
  const known = change !== null && Number.isFinite(change);
  const rounded = known ? Math.round(change) : null;
  const text = known ? `${change > 0 ? "+" : ""}${rounded}%` : "—";
  return element("span", {
    class: `cx-leader-trend-percent${known && change > 0 ? " is-up" : known && change < 0 ? " is-down" : ""}`,
    text,
  });
}

function makeAvatar(row) {
  const initial = (row.name || row.username || "?").trim().charAt(0).toUpperCase() || "?";
  const avatar = element("div", { class: "cx-av cx-leader-av" });
  const uid = (row && row.uid) || "";
  avatar.dataset.esUid = uid;
  if (row.photo) {
    const image = element("img", { alt: "", referrerpolicy: "no-referrer", src: row.photo });
    image.addEventListener("error", () => { image.remove(); avatar.textContent = initial; });
    avatar.appendChild(image);
  } else avatar.textContent = initial;
  if (uid && !uid.startsWith("guest_")) attachBadgeRing(avatar, { uid, passive: true });
  return avatar;
}

function renderRows(tableBody, rows, title, query) {
  tableBody.replaceChildren();
  const needle = query.trim().toLowerCase();
  const filtered = rows.filter((row) => !needle || `${row.username || ""} ${row.name || ""}`.toLowerCase().includes(needle));
  if (!filtered.length) {
    tableBody.appendChild(element("tr", {}, [element("td", { class: "cx-empty", colspan: "7", text: rows.length ? "No players match your search." : "No rated players yet. Finish a rated game to appear here." })]));
    return;
  }
  for (const row of filtered) {
    const profile = element("a", {
      class: "cx-leader-profile",
      href: `/u/${encodeURIComponent(row.username || "")}`,
      "aria-label": `Open ${row.username ? `@${row.username}` : "player"} profile`,
    }, [makeAvatar(row), element("b", { text: row.username ? `@${row.username}` : row.name || "Player" })]);
    if (row.verified && window.EsBadges) {
      const vb = element("span");
      vb.innerHTML = window.EsBadges.html({ username: row.username, verified: true }, 15);
      if (vb.firstElementChild) profile.appendChild(vb.firstElementChild);
    }
    // The Diamond badge belongs to the player, not to this game's rating, so the
    // rating column itself keeps its plain game-rating styling.
    if (row.diamond) {
      const holder = element("span");
      holder.innerHTML = diamondProfileBadgeHtml(18);
      if (holder.firstElementChild) profile.appendChild(holder.firstElementChild);
    }
    const score = element("span", { class: "cx-leader-score-content" }, [
      element("span", { text: Number(row.rating || 0).toFixed(1) }),
      trend(row.ratingChangePercent, title),
    ]);
    tableBody.appendChild(element("tr", { class: "cx-leader-entry" }, [
      element("td", { class: "cx-leader-rank", text: String(row.rank) }),
      element("td", { class: "cx-leader-player" }, [profile]),
      element("td", { class: "cx-leader-score" }, [score]),
      element("td", { class: "cx-leader-support", text: Number(row.wins || 0).toLocaleString() }),
      element("td", { class: "cx-leader-support", text: Number(row.losses || 0).toLocaleString() }),
      element("td", { class: "cx-leader-support", text: Number(row.draws || 0).toLocaleString() }),
      element("td", { class: "cx-leader-support" }, [percentage(row.ratingChangePercent)]),
    ]));
  }
}

function openLeaderboard(game) {
  const title = GAME_TITLES[game];
  if (!title) return;
  let rows = [];
  let requestNo = 0;
  const close = element("button", { type: "button", class: "cx-btn ghost sm", text: "Close" });
  const search = element("input", { type: "search", placeholder: "Username or name", "aria-label": "Search leaderboard players", autocomplete: "off" });
  const limit = element("select", { "aria-label": "Number of ranked players" });
  for (const value of [10, 50, 100]) limit.appendChild(element("option", { value, text: `Top ${value}` }));
  const filters = element("div", { class: "cx-leader-filters cx-game-leader-filters" }, [
    element("label", { class: "cx-leader-filter" }, [element("span", { text: "Players" }), limit]),
    element("label", { class: "cx-leader-filter" }, [element("span", { text: "Find player" }), search]),
  ]);
  const info = element("p", { class: "cx-leader-week", text: `${title} ratings above 4.5, plus ${title} wins, losses, and draws.` });
  const list = element("div", { class: "cx-leader-list" });
  const table = element("table", { class: "cx-leader-table cx-leader-table-rating" });
  const headings = ["Rank", "Player", "Rating", "Wins", "Losses", "Draws", "Change"];
  table.appendChild(element("thead", {}, [element("tr", {}, headings.map((text) => element("th", { scope: "col", text })))]));
  const body = element("tbody");
  table.appendChild(body);
  list.appendChild(table);
  const modal = element("div", { class: "cx-ov" }, [element("div", { class: "cx-modal", role: "dialog", "aria-modal": "true", "aria-labelledby": "cxGameLeaderboardTitle" }, [
    element("div", { class: "cx-leader-head" }, [
      element("div", {}, [element("h2", { id: "cxGameLeaderboardTitle", text: `${title} Leaderboard` }), element("p", { text: `Ranked by ${title} game rating only.` })]),
      close,
    ]), filters, info, list,
  ])]);
  const onEscape = (event) => { if (event.key === "Escape" && modal.isConnected) closeModal(); };
  const closeModal = () => { modal.remove(); document.removeEventListener("keydown", onEscape); };
  close.addEventListener("click", closeModal);
  modal.addEventListener("click", (event) => { if (event.target === modal) closeModal(); });
  document.addEventListener("keydown", onEscape);
  search.addEventListener("input", () => renderRows(body, rows, title, search.value));
  limit.addEventListener("change", () => load());
  document.body.appendChild(modal);

  async function load() {
    const currentRequest = ++requestNo;
    body.replaceChildren(element("tr", {}, [element("td", { class: "cx-empty", colspan: "7", text: "Loading leaderboard…" })]));
    try {
      const response = await fetch(`/api/games/${encodeURIComponent(game)}/leaderboard?limit=${encodeURIComponent(limit.value)}`, { credentials: "same-origin" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw Object.assign(new Error(data.error || "Could not load the leaderboard."), { status: response.status });
      if (currentRequest !== requestNo || !modal.isConnected) return;
      rows = Array.isArray(data.entries) ? data.entries : [];
      info.textContent = `${title} ratings above 4.5, plus ${title} wins, losses, and draws.`;
      renderRows(body, rows, title, search.value);
    } catch (error) {
      if (currentRequest !== requestNo || !modal.isConnected) return;
      const message = error.status === 401 ? "Sign in to view the leaderboard." : error.message || "Could not load the leaderboard.";
      body.replaceChildren(element("tr", {}, [element("td", { class: "cx-empty", colspan: "7", text: message })]));
    }
  }
  load();
  close.focus();
}

for (const button of document.querySelectorAll("[data-game-leaderboard]")) {
  const game = button.getAttribute("data-game-leaderboard");
  if (location.pathname.includes("/guest/")) { button.remove(); continue; }
  button.addEventListener("click", () => openLeaderboard(game));
}
