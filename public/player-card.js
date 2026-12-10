const STYLE_ID = "esPlayerCardStyle";

const CSS = `
.pc-tap{cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .18s cubic-bezier(.22,1,.36,1),box-shadow .18s}
.pc-tap:active{transform:scale(.93)}
.pc-tap:focus-visible{outline:2px solid var(--accent,#00E0FF);outline-offset:2px}
.pc-ov{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(6,7,14,.5);-webkit-backdrop-filter:blur(10px) saturate(1.2);backdrop-filter:blur(10px) saturate(1.2);opacity:0;transition:opacity .22s ease}
.pc-ov.in{opacity:1}
.pc-card{position:relative;width:100%;max-width:340px;border-radius:30px;padding:26px 22px 22px;text-align:center;color:var(--text,#F3F3FA);font-family:var(--font-body,Inter,-apple-system,sans-serif);background:linear-gradient(150deg,rgba(255,255,255,.17),rgba(255,255,255,.05) 55%,rgba(124,92,255,.10));border:1px solid rgba(255,255,255,.2);box-shadow:0 30px 80px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.28),inset 0 -1px 0 rgba(255,255,255,.05);-webkit-backdrop-filter:blur(34px) saturate(1.7);backdrop-filter:blur(34px) saturate(1.7);transform:translateY(18px) scale(.92);opacity:0;transition:transform .42s cubic-bezier(.22,1,.36,1),opacity .28s ease}
.pc-ov.in .pc-card{transform:none;opacity:1}
.pc-card:focus{outline:none}
:root[data-theme="light"] .pc-card{color:#14141c;background:linear-gradient(150deg,rgba(255,255,255,.78),rgba(255,255,255,.5));border-color:rgba(20,20,40,.1);box-shadow:0 30px 70px rgba(30,30,60,.25),inset 0 1px 0 rgba(255,255,255,.9)}
.pc-x{position:absolute;top:12px;right:12px;width:32px;height:32px;border-radius:50%;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.08);color:inherit;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;outline:none}
.pc-x:focus-visible{box-shadow:0 0 0 2px currentColor}
.pc-x svg{width:14px;height:14px}
.pc-av{width:92px;height:92px;margin:2px auto 12px;border-radius:50%;display:flex;align-items:center;justify-content:center;font:700 2.2rem var(--font-display,'Space Grotesk',Inter,sans-serif);color:#fff;background:linear-gradient(135deg,var(--accent2,#7c5cff),var(--accent,#00E0FF));box-shadow:0 0 0 3px rgba(255,255,255,.16),0 14px 34px rgba(0,0,0,.4);overflow:hidden}
.pc-av img{width:100%;height:100%;object-fit:cover;display:block}
.pc-name{font:700 1.2rem var(--font-display,'Space Grotesk',Inter,sans-serif);letter-spacing:-.01em;word-break:break-word}
.pc-user{margin-top:2px;font-size:.82rem;color:var(--muted,rgba(255,255,255,.55))}
.pc-tag{display:inline-block;margin-top:8px;padding:3px 10px;border-radius:999px;font-size:.68rem;font-weight:600;letter-spacing:.04em;text-transform:uppercase;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.14);color:var(--muted,rgba(255,255,255,.65))}
.pc-rate{display:flex;align-items:center;justify-content:center;gap:8px;margin:16px 0 4px}
.pc-rate svg{width:30px;height:30px;filter:drop-shadow(0 2px 8px rgba(255,190,60,.45))}
.pc-rate b{font:700 2rem var(--font-display,'Space Grotesk',Inter,sans-serif);line-height:1}
.pc-rate span{font-size:.95rem;color:var(--muted,rgba(255,255,255,.55));align-self:flex-end;padding-bottom:4px}
.pc-bar{height:5px;border-radius:999px;background:rgba(255,255,255,.12);margin:8px auto 4px;max-width:200px;overflow:hidden}
.pc-bar i{display:block;height:100%;width:0;border-radius:999px;background:linear-gradient(90deg,#ffb73c,#ffe08a);transition:width .8s cubic-bezier(.22,1,.36,1) .15s}
.pc-note{font-size:.72rem;color:var(--muted,rgba(255,255,255,.5));min-height:1em}
.pc-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:16px}
.pc-breakdown{margin-top:14px;overflow-x:auto;border:1px solid rgba(255,255,255,.1);border-radius:12px;text-align:left}
.pc-card{max-height:calc(100dvh - 40px);overflow-y:auto}
.pc-breakdown table{width:100%;min-width:286px;border-collapse:collapse;table-layout:fixed;font-variant-numeric:tabular-nums}
.pc-breakdown th,.pc-breakdown td{padding:8px 5px;border-bottom:1px solid rgba(255,255,255,.07);white-space:nowrap}
.pc-breakdown th{font-size:.58rem;letter-spacing:.04em;text-transform:uppercase;color:var(--muted,rgba(255,255,255,.55));font-weight:700;text-align:right}
.pc-breakdown td{font-size:.67rem;text-align:right}
.pc-breakdown th:first-child,.pc-breakdown td:first-child{text-align:left;width:38%;padding-left:9px}
.pc-breakdown td:first-child{font-weight:700}
.pc-breakdown th:last-child,.pc-breakdown td:last-child{padding-right:9px}
.pc-breakdown td:last-child{color:var(--accent,#00E0FF);font-weight:700}
.pc-breakdown tbody tr:last-child td{border-bottom:0}
.pc-cell{padding:10px 4px;border-radius:16px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1)}
.pc-cell b{display:block;font:700 1.15rem var(--font-display,'Space Grotesk',Inter,sans-serif)}
.pc-cell small{display:block;margin-top:2px;font-size:.66rem;letter-spacing:.04em;text-transform:uppercase;color:var(--muted,rgba(255,255,255,.5))}
.pc-btn{display:flex;align-items:center;justify-content:center;width:100%;margin-top:16px;padding:13px 16px;border-radius:16px;border:0;cursor:pointer;font:700 .95rem var(--font-body,Inter,sans-serif);color:#04141a;text-decoration:none;background:linear-gradient(135deg,var(--accent,#00E0FF),var(--accent2,#7c5cff));box-shadow:0 10px 26px rgba(0,224,255,.25);transition:transform .15s}
.pc-btn:active{transform:scale(.97)}
.pc-btn.ghost{color:inherit;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.18);box-shadow:none}
.pc-hint{margin-top:8px;font-size:.74rem;color:var(--muted,rgba(255,255,255,.5))}
.pc-skel{display:grid;gap:12px;justify-items:center;padding:6px 0}
.pc-skel i{display:block;border-radius:12px;background:linear-gradient(90deg,rgba(255,255,255,.07),rgba(255,255,255,.16),rgba(255,255,255,.07));background-size:200% 100%;animation:pcShim 1.2s linear infinite}
@keyframes pcShim{to{background-position:-200% 0}}
.pc-toast{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:2147483001;max-width:88vw;padding:11px 16px;border-radius:14px;font:600 .85rem var(--font-body,Inter,sans-serif);color:#fff;background:rgba(20,22,34,.92);border:1px solid rgba(255,255,255,.16);box-shadow:0 14px 40px rgba(0,0,0,.4)}
@media (prefers-reduced-motion:reduce){.pc-ov,.pc-card,.pc-bar i{transition:none}}
`;

const NS = "http://www.w3.org/2000/svg";

function ensureStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement("style");
  s.id = STYLE_ID;
  s.textContent = CSS;
  document.head.appendChild(s);
}

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

function starSvg() {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const defs = document.createElementNS(NS, "defs");
  const grad = document.createElementNS(NS, "linearGradient");
  grad.setAttribute("id", "pcStarGrad");
  grad.setAttribute("x1", "0");
  grad.setAttribute("y1", "0");
  grad.setAttribute("x2", "1");
  grad.setAttribute("y2", "1");
  for (const [off, color] of [["0", "#ffe08a"], ["1", "#ff9f1c"]]) {
    const stop = document.createElementNS(NS, "stop");
    stop.setAttribute("offset", off);
    stop.setAttribute("stop-color", color);
    grad.appendChild(stop);
  }
  defs.appendChild(grad);
  const path = document.createElementNS(NS, "path");
  path.setAttribute("d", "M12 2.4l2.9 6.2 6.8.9-5 4.7 1.3 6.7L12 17.6l-6 3.3 1.3-6.7-5-4.7 6.8-.9z");
  path.setAttribute("fill", "url(#pcStarGrad)");
  path.setAttribute("stroke", "rgba(255,255,255,.35)");
  path.setAttribute("stroke-width", ".6");
  path.setAttribute("stroke-linejoin", "round");
  svg.appendChild(defs);
  svg.appendChild(path);
  return svg;
}

function closeSvg() {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2.4");
  svg.setAttribute("stroke-linecap", "round");
  const p = document.createElementNS(NS, "path");
  p.setAttribute("d", "M6 6l12 12M18 6L6 18");
  svg.appendChild(p);
  return svg;
}

function toast(message) {
  ensureStyle();
  const t = el("div", "pc-toast", message);
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 4200);
}

function avatarNode(profile, photoSrc) {
  const box = el("div", "pc-av");
  const letter = String((profile && (profile.name || profile.username)) || "?").trim().charAt(0).toUpperCase() || "?";
  if (profile && profile.photo) {
    const img = document.createElement("img");
    img.alt = "";
    img.referrerPolicy = "no-referrer";
    img.addEventListener("error", () => { img.remove(); box.textContent = letter; });
    img.src = typeof photoSrc === "function" ? photoSrc(profile.photo) : profile.photo;
    box.appendChild(img);
  } else {
    box.textContent = letter;
  }
  return box;
}

export function openPlayerCard(profile, ctx) {
  ensureStyle();
  const previous = document.querySelector(".pc-ov");
  if (previous) previous.remove();
  const ov = el("div", "pc-ov");
  const card = el("div", "pc-card");
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-modal", "true");
  card.setAttribute("aria-label", "Player profile");
  card.setAttribute("tabindex", "-1");
  const x = el("button", "pc-x");
  x.type = "button";
  x.setAttribute("aria-label", "Close");
  x.appendChild(closeSvg());
  card.appendChild(x);
  const body = el("div");
  card.appendChild(body);
  ov.appendChild(card);
  document.body.appendChild(ov);

  let closed = false;
  const onKey = (e) => { if (e.key === "Escape") close(); };
  function close() {
    if (closed) return;
    closed = true;
    document.removeEventListener("keydown", onKey);
    ov.classList.remove("in");
    setTimeout(() => ov.remove(), 260);
  }
  x.addEventListener("click", close);
  ov.addEventListener("click", (e) => { if (e.target === ov) close(); });
  document.addEventListener("keydown", onKey);
  requestAnimationFrame(() => ov.classList.add("in"));
  card.focus({ preventScroll: true });

  const skel = el("div", "pc-skel");
  for (const [w, h2, r] of [[92, 92, "50%"], [140, 16, "8px"], [100, 12, "8px"], [220, 44, "14px"]]) {
    const i = el("i");
    i.style.width = w + "px";
    i.style.height = h2 + "px";
    i.style.borderRadius = r;
    skel.appendChild(i);
  }
  body.appendChild(skel);

  const url = typeof ctx.url === "function" ? ctx.url(profile) : (ctx.url || (ctx.base + "/profile/" + encodeURIComponent(profile.uid) + (ctx.query || "")));
  fetch(url, { credentials: "same-origin", headers: { Accept: "application/json" } })
    .then(async (res) => {
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not load this profile.");
      return data;
    })
    .then((data) => {
      if (closed) return;
      render(body, data, profile, ctx, close);
    })
    .catch((err) => {
      if (closed) return;
      body.textContent = "";
      body.appendChild(avatarNode(profile, ctx.photoSrc));
      body.appendChild(el("div", "pc-name", profile.name || profile.username || "Player"));
      body.appendChild(el("p", "pc-hint", (err && err.message) || "Could not load this profile."));
    });
  return { close };
}

function render(body, data, fallback, ctx, close) {
  body.textContent = "";
  const p = { ...fallback, ...(data.profile || {}) };
  const stats = data.stats || {};
  body.appendChild(avatarNode(p, ctx.photoSrc));
  body.appendChild(el("div", "pc-name", p.name || p.username || "Player"));
  if (p.username) body.appendChild(el("div", "pc-user", "@" + p.username));
  else if (p.guest) body.appendChild(el("div", "pc-user", "Playing as a guest"));
  if (data.self) body.appendChild(el("span", "pc-tag", "You"));

  const rate = el("div", "pc-rate");
  rate.appendChild(starSvg());
  const value = Number(stats.rating);
  rate.appendChild(el("b", "", Number.isFinite(value) ? value.toFixed(1) : "5.0"));
  rate.appendChild(el("span", "", "/ 10"));
  body.appendChild(rate);
  const bar = el("div", "pc-bar");
  const fill = el("i");
  bar.appendChild(fill);
  body.appendChild(bar);
  const unratedNote = Number(stats.played) > 0 ? "Unrated matches count toward your record, not your rating" : "New player, rating starts at 5.0";
  body.appendChild(el("div", "pc-note", stats.byGame ? (stats.rated ? "Average rating across games" : unratedNote) : (stats.rated ? "Player rating" : unratedNote)));
  requestAnimationFrame(() => { fill.style.width = Math.max(0, Math.min(100, (Number.isFinite(value) ? value : 5) * 10)) + "%"; });

  const grid = el("div", "pc-grid");
  for (const [label, key] of [["Games", "played"], ["Wins", "wins"], ["Losses", "losses"], ["Draws", "draws"]]) {
    const cell = el("div", "pc-cell");
    cell.appendChild(el("b", "", String(Number(stats[key]) || 0)));
    cell.appendChild(el("small", "", label));
    grid.appendChild(cell);
  }
  body.appendChild(grid);

  if (stats.byGame) {
    const names = { chess: "Chess", ttt: "Tic-tac-toe", whot: "Whot", ludo: "Ludo", snakes: "Snakes and Ladders" };
    const breakdown = el("div", "pc-breakdown");
    const table = el("table");
    const head = el("thead");
    const header = el("tr");
    for (const label of ["Game", "P", "W", "D", "L", "Rating"]) {
      const th = el("th", "", label);
      th.scope = "col";
      header.appendChild(th);
    }
    head.appendChild(header);
    table.appendChild(head);
    const rows = el("tbody");
    for (const [key, name] of Object.entries(names)) {
      const game = stats.byGame[key] || {};
      const row = el("tr");
      const gameCell = el("th", "", name);
      gameCell.scope = "row";
      row.appendChild(gameCell);
      for (const value of [game.played, game.wins, game.draws, game.losses]) {
        row.appendChild(el("td", "", String(Number(value) || 0)));
      }
      const gameRating = Number(game.rating);
      row.appendChild(el("td", "", Number.isFinite(gameRating) ? gameRating.toFixed(1) : "5.0"));
      rows.appendChild(row);
    }
    table.appendChild(rows);
    breakdown.appendChild(table);
    body.appendChild(breakdown);
  }

  if (data.self && data.viewerIsGuest) {
    const btn = el("button", "pc-btn", "Sign Up");
    btn.type = "button";
    btn.addEventListener("click", () => {
      window.addEventListener("beforeunload", (e) => e.stopImmediatePropagation(), true);
      const next = ctx.signupNext || location.pathname;
      location.href = "/login?next=" + encodeURIComponent(next);
    });
    body.appendChild(btn);
    body.appendChild(el("div", "pc-hint", "Create an account to keep your stats and rating. You come straight back to this game."));
  } else if (data.self) {
    const edit = el("a", "pc-btn ghost", "Edit profile");
    edit.href = ctx.editUrl || "/account";
    edit.addEventListener("click", () => { window.addEventListener("beforeunload", (e) => e.stopImmediatePropagation(), true); });
    body.appendChild(edit);
  }
}

export function attachPlayerCard(box, profile, ctx) {
  if (!box || !profile || !profile.uid || profile.bot) return box;
  box.classList.add("pc-tap");
  box.setAttribute("role", "button");
  box.setAttribute("tabindex", "0");
  box.setAttribute("aria-label", "View " + (profile.name || profile.username || "player") + " profile");
  const open = (e) => { e.stopPropagation(); e.preventDefault(); openPlayerCard(profile, typeof ctx === "function" ? ctx() : ctx); };
  box.addEventListener("click", open);
  box.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") open(e); });
  return box;
}

export async function claimGuestIfRequested({ base, query = "" }) {
  let wanted = false;
  try { wanted = new URLSearchParams(location.search).get("claim") === "1"; } catch { wanted = false; }
  if (!wanted) return false;
  const strip = () => {
    try {
      const u = new URL(location.href);
      u.searchParams.delete("claim");
      u.searchParams.delete("welcome");
      history.replaceState(null, "", u.pathname + (u.search || "") + u.hash);
    } catch { /* keep the url as it is */ }
  };
  try {
    const res = await fetch(base + "/claim" + query, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: "{}" });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ok) {
      location.replace(data.next || "/");
      return true;
    }
    strip();
    toast((data && data.error) || "Could not move your game to your account.");
    return false;
  } catch {
    strip();
    toast("Could not move your game to your account.");
    return false;
  }
}
