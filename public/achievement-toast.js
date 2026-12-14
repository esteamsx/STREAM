import { achievementBadgeHtml, ensureAchievementBadgeStyle } from "/achievement-badges.js";
import { RARITY_LABELS } from "/achievements-defs.js";

// Premium "Achievement unlocked" popup. Shown from the existing notification
// poll, one at a time. The same unlock is also stored in the notification
// centre, so nothing is lost if the popup is missed.

const STYLE_ID = "esAchToastStyle";
const CSS = `
.at-wrap{position:fixed;left:0;right:0;top:calc(env(safe-area-inset-top,0px) + 12px);z-index:9700;display:flex;justify-content:center;padding:0 12px;pointer-events:none}
.at-card{position:relative;pointer-events:auto;width:100%;max-width:380px;display:flex;align-items:center;gap:14px;padding:14px 16px;border-radius:22px;overflow:hidden;color:var(--text,#f3f3fa);text-decoration:none;
background:linear-gradient(155deg,rgba(255,255,255,.18),rgba(255,255,255,.04) 45%,rgba(255,255,255,.08)),rgba(20,20,30,.82);border:1px solid rgba(255,255,255,.22);box-shadow:0 20px 60px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.3);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);
animation:atIn .7s cubic-bezier(.34,1.56,.64,1) both}
:root[data-theme="light"] .at-card{background:linear-gradient(155deg,rgba(255,255,255,.92),rgba(255,255,255,.7)),#fff;color:#14141c;border-color:rgba(255,255,255,.8);box-shadow:0 20px 60px rgba(20,20,28,.25)}
.at-card.out{animation:atOut .4s ease-in both}
.at-badge{flex:0 0 74px;width:74px;height:74px;animation:atBadge .9s cubic-bezier(.34,1.56,.64,1) .15s both}
.at-badge .ab{width:74px;height:74px}
.at-body{min-width:0;flex:1}
.at-k{font:800 .6rem Inter,sans-serif;letter-spacing:.2em;color:#00e0ff}
.at-n{margin-top:2px;font:700 1.05rem 'Space Grotesk',Inter,sans-serif}
.at-d{margin-top:2px;font-size:.76rem;opacity:.75;line-height:1.35}
.at-r{margin-top:8px;display:flex;gap:7px;flex-wrap:wrap}
.at-r b{padding:3px 9px;border-radius:99px;font:700 .7rem 'JetBrains Mono',monospace;background:rgba(0,224,255,.14);color:#00e0ff;border:1px solid rgba(0,224,255,.35)}
.at-r b.c{background:rgba(246,195,49,.14);color:#f6c331;border-color:rgba(246,195,49,.4)}
.at-spark{position:absolute;left:50px;top:46px;width:6px;height:6px;border-radius:50%;background:#fff;opacity:0;animation:atSpark 1.5s ease-out .2s both;box-shadow:0 0 8px #fff}
@keyframes atIn{from{opacity:0;transform:translateY(-40px) scale(.9)}to{opacity:1;transform:none}}
@keyframes atOut{to{opacity:0;transform:translateY(-30px) scale(.95)}}
@keyframes atBadge{0%{transform:scale(.3) rotate(-20deg);opacity:0}60%{transform:scale(1.18) rotate(6deg);opacity:1}100%{transform:none}}
@keyframes atSpark{0%{opacity:0;transform:translate(0,0) scale(.3)}25%{opacity:1}100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(1)}}
@media (prefers-reduced-motion:reduce){.at-card,.at-badge,.at-spark{animation:none}}
`;

function soundOn() {
  // Shares the site's existing sound preference (set from the chess sound toggle).
  try { return localStorage.getItem("cx_sound") !== "0"; } catch { return true; }
}

function chime() {
  if (!soundOn()) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    [659.25, 830.61, 987.77].forEach((freq, i) => {
      const osc = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime + i * 0.09;
      osc.type = "sine"; osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.07, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.4);
    });
    setTimeout(() => ctx.close().catch(() => {}), 1200);
  } catch { /* audio is optional */ }
}

function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

let queue = [];
let showing = false;

function showNext() {
  const item = queue.shift();
  if (!item) { showing = false; return; }
  showing = true;
  ensureAchievementBadgeStyle();
  if (!document.getElementById(STYLE_ID)) { const s = document.createElement("style"); s.id = STYLE_ID; s.textContent = CSS; document.head.appendChild(s); }
  const wrap = el("div", "at-wrap");
  const card = el("a", "at-card"); card.href = "/achievements";
  card.setAttribute("role", "status");
  const badge = el("div", "at-badge");
  const holder = el("span"); holder.innerHTML = achievementBadgeHtml(item, { size: 74 });
  if (holder.firstElementChild) badge.appendChild(holder.firstElementChild);
  const body = el("div", "at-body");
  body.appendChild(el("div", "at-k", "ACHIEVEMENT UNLOCKED"));
  body.appendChild(el("div", "at-n", item.name));
  body.appendChild(el("div", "at-d", item.description + " (" + (RARITY_LABELS[item.rarity] || "") + ")"));
  const rewards = el("div", "at-r");
  rewards.appendChild(el("b", "", "+" + item.xp + " XP"));
  if (item.coins) rewards.appendChild(el("b", "c", "+" + item.coins + " Coins"));
  body.appendChild(rewards);
  card.append(badge, body);
  for (let i = 0; i < 8; i++) {
    const sp = el("i", "at-spark");
    const a = (i / 8) * Math.PI * 2;
    sp.style.setProperty("--dx", Math.round(Math.cos(a) * 60) + "px");
    sp.style.setProperty("--dy", Math.round(Math.sin(a) * 60) + "px");
    card.appendChild(sp);
  }
  wrap.appendChild(card);
  document.body.appendChild(wrap);
  chime();
  if (navigator.vibrate) { try { navigator.vibrate(30); } catch { /* ignore */ } }
  const close = () => { card.classList.add("out"); setTimeout(() => { wrap.remove(); showNext(); }, 380); };
  const timer = setTimeout(close, 6000);
  card.addEventListener("click", () => clearTimeout(timer));
}

export function showAchievementToasts(list) {
  if (!Array.isArray(list)) return;
  for (const item of list.slice(0, 5)) {
    if (item && typeof item.name === "string" && /^[a-z_]{3,16}$/.test(String(item.rarity || ""))) queue.push({ ...item, xp: Number(item.xp) || 0, coins: Number(item.coins) || 0 });
  }
  // XP just changed: let avatar auras re-check the current level straight away.
  if (list.length) { try { window.dispatchEvent(new Event("es-profile-badges-refresh")); } catch { /* optional */ } }
  if (!showing) showNext();
}
