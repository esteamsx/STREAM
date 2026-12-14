// Profile picture aura. Pure logic plus one stylesheet, shared by every avatar
// on the site through /profile-badge-ring.js.
//
// Hierarchy (one rule, so rating and XP can never contradict each other):
//   1. Rating tier decides WHETHER an aura exists and which family it belongs to.
//      Below Gold there is no aura. Gold, Platinum and Diamond are three families.
//   2. XP level decides the step INSIDE that family (I to IV): more layers,
//      faster energy, stronger glow.
//   3. Because every family owns four steps of its own, any Platinum aura is
//      stronger than any Gold aura, and any Diamond aura is stronger than any
//      Platinum aura, whatever the XP. XP alone can never unlock an aura.
//   4. Diamond IV is "Legendary". A perfect 10.00 rating is the completed
//      maximum rank, so it is always Legendary.
//
// Everything is derived from the player's CURRENT tier and level on each
// render, so a lost rating tier or lost XP level lowers the aura at once.

import { TIER_IDS, tierById } from "./rating-tiers.js";

const GOLD_RANK = TIER_IDS.indexOf("gold");
const FAMILIES = Object.freeze(["gold", "platinum", "diamond"]);

// Lowest XP level of each step. Level 12 is a completed default catalogue.
export const XP_STEPS = Object.freeze([1, 4, 8, 12]);
export const STEP_NAMES = Object.freeze(["I", "II", "III", "IV"]);

export function xpStepForLevel(level) {
  const n = Math.floor(Number(level));
  if (!Number.isFinite(n) || n < 1) return 1;
  let step = 1;
  for (let i = 0; i < XP_STEPS.length; i++) if (n >= XP_STEPS[i]) step = i + 1;
  return step;
}

// Returns null (no aura) or { id, family, step, power, legendary, label }.
// power runs 1..12 and only ever rises with rating tier first, XP second.
export function auraFor({ tier, level, perfect } = {}) {
  const rank = TIER_IDS.indexOf(tier);
  if (rank < GOLD_RANK) return null;
  const family = Math.min(FAMILIES.length - 1, rank - GOLD_RANK);
  const step = perfect ? 4 : xpStepForLevel(level);
  const familyId = perfect ? "diamond" : FAMILIES[family];
  const familyIndex = perfect ? 2 : family;
  const legendary = familyIndex === 2 && step === 4;
  const t = tierById(familyId);
  return {
    id: familyId + "-" + step,
    family: familyId,
    step,
    power: familyIndex * 4 + step,
    legendary,
    label: legendary ? "Legendary Diamond aura" : t.name + " aura " + STEP_NAMES[step - 1],
  };
}

const slow = (low, high, step) => (high - (high - low) * ((step - 1) / 3)).toFixed(2) + "s";

// Inline custom properties for one aura. Colours come from the existing rating
// tier palette, so the aura always matches the frame around it.
export function auraVars(aura) {
  const c = tierById(aura.family).colors;
  const s = aura.step;
  const f = FAMILIES.indexOf(aura.family);
  return [
    "--au-l:" + c.light, "--au-m:" + c.main, "--au-d:" + c.dark, "--au-g:" + c.glow,
    "--au-spin:" + slow(9, 3.6, s), "--au-spin2:" + slow(14, 6, s),
    "--au-pulse:" + slow(3.6, 1.9, s),
    "--au-glow:" + (0.5 + f * 0.12 + s * 0.07).toFixed(2),
    "--au-sweep:" + (0.62 + f * 0.08 + s * 0.04).toFixed(2),
  ].join(";");
}

// Classes that switch layers on. Each family adds a layer the one before lacks;
// each XP step adds speed and brightness through the variables above.
export function auraClasses(aura, { lite = false } = {}) {
  const list = ["esau", "esau-" + aura.family, "esau-s" + aura.step];
  if (aura.family !== "gold") list.push("esau-waves");
  if (aura.family === "diamond") list.push("esau-prism");
  if (aura.step >= 3 && aura.family !== "gold") list.push("esau-warp");
  if (aura.legendary) list.push("esau-legend");
  if (lite) list.push("esau-lite");
  return list.join(" ");
}

// Layers (all positioned inside the avatar circle, under the frame art):
//   .esau-a edge glow (always)         .esau-b rotating energy sweep (always)
//   .esau-c counter-rotating warp      .esau-d outward energy waves
//   .esau-e prism colour sweep         .esau-f twinkling sparks (legendary)
// Only transform and opacity are animated, so everything stays on the GPU
// compositor. No blend modes, filters or SVG displacement are used.
export const AURA_CSS = `
.esau{--au-r:50%;position:absolute;inset:0;border-radius:var(--au-r);overflow:hidden;pointer-events:none;z-index:0;contain:layout paint style;isolation:isolate}
.esau>i{position:absolute;display:block;pointer-events:none;border-radius:50%}
.esau-a{inset:0;border-radius:inherit;box-shadow:inset 0 0 0 1.5px var(--au-l),inset 0 0 calc(var(--au-glow)*34px) calc(var(--au-glow)*6px) var(--au-g),inset 0 0 calc(var(--au-glow)*14px) calc(var(--au-glow)*2px) var(--au-m);opacity:.9;animation:esauPulse var(--au-pulse) ease-in-out infinite}
.esau-b{inset:-30%;background:conic-gradient(from 0deg,transparent 0 44%,var(--au-m) 66%,var(--au-l) 80%,#fff 85%,transparent 88%);opacity:var(--au-sweep);-webkit-mask-image:radial-gradient(circle closest-side,transparent 26%,#000 46%,#000 60%,transparent 64%);mask-image:radial-gradient(circle closest-side,transparent 26%,#000 46%,#000 60%,transparent 64%);animation:esauSpin var(--au-spin) linear infinite}
.esau-s2 .esau-b{background:conic-gradient(from 0deg,transparent 0 30%,var(--au-m) 58%,var(--au-l) 78%,#fff 84%,transparent 88%)}
.esau-s3 .esau-b{background:conic-gradient(from 0deg,transparent 0 12%,var(--au-m) 28%,var(--au-l) 38%,#fff 41%,transparent 44%,transparent 56%,var(--au-m) 78%,var(--au-l) 90%,#fff 94%,transparent 97%)}
.esau-s4 .esau-b{background:conic-gradient(from 0deg,var(--au-m) 0,var(--au-l) 12%,#fff 15%,transparent 22%,transparent 30%,var(--au-m) 46%,var(--au-l) 58%,#fff 61%,transparent 68%,transparent 72%,var(--au-m) 88%,var(--au-l) 97%,var(--au-m))}
.esau-c,.esau-d,.esau-e,.esau-f{display:none!important}
.esau-warp .esau-c{display:block!important;inset:-30%;background:conic-gradient(from 180deg,transparent 0 60%,var(--au-l) 76%,transparent 92%);opacity:.75;-webkit-mask-image:radial-gradient(circle closest-side,transparent 18%,#000 40%,transparent 62%);mask-image:radial-gradient(circle closest-side,transparent 18%,#000 40%,transparent 62%);animation:esauSpin var(--au-spin2) linear infinite reverse,esauBreathe var(--au-pulse) ease-in-out infinite}
.esau-waves .esau-d{display:block!important;inset:0;border:2.5px solid var(--au-l);box-shadow:0 0 8px var(--au-m),inset 0 0 8px var(--au-m);opacity:0;animation:esauWave calc(var(--au-pulse)*1.25) ease-out infinite}
.esau-prism .esau-e{display:block!important;inset:-30%;background:conic-gradient(from 0deg,rgba(255,92,200,.0),rgba(255,92,200,.55),rgba(92,200,255,.55),rgba(120,255,190,.5),rgba(255,236,120,.5),rgba(255,92,200,0));opacity:.55;-webkit-mask-image:radial-gradient(circle closest-side,transparent 38%,#000 52%,transparent 63%);mask-image:radial-gradient(circle closest-side,transparent 38%,#000 52%,transparent 63%);animation:esauSpin calc(var(--au-spin2)*1.3) linear infinite}
.esau-legend .esau-f{display:block!important;inset:0;background:radial-gradient(circle at 22% 28%,#fff 0 1.4px,transparent 2.6px),radial-gradient(circle at 78% 24%,#fff 0 1.2px,transparent 2.4px),radial-gradient(circle at 84% 70%,#fff 0 1.5px,transparent 2.8px),radial-gradient(circle at 30% 82%,#fff 0 1.2px,transparent 2.4px),radial-gradient(circle at 52% 10%,#fff 0 1px,transparent 2.2px);animation:esauTwinkle 1.8s ease-in-out infinite}
.esau-legend .esau-a{box-shadow:inset 0 0 0 1.5px #fff,inset 0 0 26px 4px var(--au-g),inset 0 0 10px var(--au-m)}
.esau-lite .esau-c,.esau-lite .esau-d,.esau-lite .esau-e,.esau-lite .esau-f{display:none!important}
.esau-lite .esau-b{animation-duration:calc(var(--au-spin)*1.4)}
.esau-paused>i,.es-scrolling .esau>i{animation-play-state:paused!important}
@keyframes esauSpin{to{transform:rotate(360deg)}}
@keyframes esauPulse{0%,100%{opacity:.62}50%{opacity:1}}
@keyframes esauBreathe{0%,100%{scale:1}50%{scale:1.14}}
@keyframes esauWave{0%{transform:scale(.4);opacity:0}20%{opacity:.95}100%{transform:scale(1);opacity:0}}
@keyframes esauTwinkle{0%,100%{opacity:.25}50%{opacity:1}}
@media (prefers-reduced-motion:reduce){.esau>i{animation:none!important}.esau-a{opacity:.85}.esau-c,.esau-d,.esau-e,.esau-f{display:none!important}}
`;

export function auraHtml() {
  return '<i class="esau-a"></i><i class="esau-b"></i><i class="esau-c"></i><i class="esau-d"></i><i class="esau-e"></i><i class="esau-f"></i>';
}
