const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function ensureStyles() {
  if (document.getElementById("es-streak-gift-style")) return;
  const style = document.createElement("style");
  style.id = "es-streak-gift-style";
  style.textContent = `
    .es-streak-gift-backdrop{position:fixed;inset:0;z-index:100000;display:grid;place-items:center;padding:22px;background:rgba(4,8,18,.68);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);animation:esGiftIn .22s ease-out}
    .es-streak-gift-card{width:min(360px,92vw);padding:26px 22px 22px;text-align:center;color:#f7f8ff;border:1px solid rgba(255,255,255,.2);border-radius:24px;background:linear-gradient(145deg,rgba(29,41,67,.96),rgba(14,21,39,.96));box-shadow:0 22px 70px rgba(0,0,0,.48),0 0 35px rgba(48,224,255,.12);font:500 15px/1.5 system-ui,sans-serif}
    .es-streak-gift-icon{font-size:48px;line-height:1;margin-bottom:13px}.es-streak-gift-title{font-size:21px;font-weight:800;margin:0 0 6px}.es-streak-gift-amount{font-size:30px;font-weight:900;color:#55e3c1;margin:6px 0}.es-streak-gift-copy{margin:0 0 18px;color:rgba(247,248,255,.78)}
    .es-streak-gift-close{border:0;border-radius:12px;padding:11px 24px;background:#40d9bd;color:#05211e;font-weight:800;font-size:14px;cursor:pointer}
    @keyframes esGiftIn{from{opacity:0}to{opacity:1}}@media(prefers-reduced-motion:reduce){.es-streak-gift-backdrop{animation:none}}
  `;
  document.head.appendChild(style);
}

function showGift(coins, streak) {
  ensureStyles();
  const backdrop = document.createElement("div");
  backdrop.className = "es-streak-gift-backdrop";
  backdrop.setAttribute("role", "dialog");
  backdrop.setAttribute("aria-modal", "true");
  backdrop.setAttribute("aria-label", "Win streak coin gift");
  const card = document.createElement("section");
  card.className = "es-streak-gift-card";
  const icon = document.createElement("div");
  icon.className = "es-streak-gift-icon";
  icon.textContent = "🎁";
  const title = document.createElement("h2");
  title.className = "es-streak-gift-title";
  title.textContent = "Win streak gift!";
  const amount = document.createElement("div");
  amount.className = "es-streak-gift-amount";
  amount.textContent = `+${coins} ${coins === 1 ? "coin" : "coins"}`;
  const copy = document.createElement("p");
  copy.className = "es-streak-gift-copy";
  copy.textContent = `${streak} multiplayer wins in a row. Your gift has been added to your account.`;
  const close = document.createElement("button");
  close.type = "button";
  close.className = "es-streak-gift-close";
  close.textContent = "Awesome";
  const dismiss = () => backdrop.remove();
  close.addEventListener("click", dismiss);
  backdrop.addEventListener("click", (event) => { if (event.target === backdrop) dismiss(); });
  card.append(icon, title, amount, copy, close);
  backdrop.appendChild(card);
  document.body.appendChild(backdrop);
  close.focus();
}

export async function requestStreakGift(gameType, gameId) {
  if (!gameType || !gameId) return;
  const seenKey = `es:streak-gift:${gameType}:${gameId}`;
  try { if (localStorage.getItem(seenKey)) return; } catch { /* storage may be unavailable */ }
  const url = `/api/multiplayer-streak-gift/${encodeURIComponent(gameType)}/${encodeURIComponent(gameId)}`;
  for (let attempt = 0; attempt < 8; attempt++) {
    if (attempt) await pause(350);
    try {
      const response = await fetch(url, { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } });
      if (response.status === 404) continue;
      if (!response.ok) return;
      const reward = await response.json();
      if (reward && reward.rewarded && Number(reward.coins) > 0) {
        try { localStorage.setItem(seenKey, "1"); } catch { /* storage may be unavailable */ }
        showGift(Number(reward.coins), Number(reward.streak) || 3);
        window.dispatchEvent(new CustomEvent("es:coin-balance-updated", { detail: { added: Number(reward.coins) } }));
      }
      return;
    } catch { /* retry a short transient failure while the server finishes the result */ }
  }
}
