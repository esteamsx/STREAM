import { tierById, formatRating, PERFECT_TEN_KEY } from "../public/rating-tiers.js";

const escapeHtml = (str) => String(str || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Builds the milestone email using the same dark card layout as the other
// ES TEAMS TV emails. The badge is a PNG served by /rating-badge/<tier>.png
// because email clients do not render inline SVG.
export function ratingMilestoneEmailContent({ origin, name, username, tier, rating, coins = 0 }) {
  const perfect = tier === PERFECT_TEN_KEY;
  const def = tierById(perfect ? "diamond" : tier);
  if (!def) throw new Error("Unknown rating tier.");
  const accent = def.colors.main;
  const shown = formatRating(rating);
  const safeName = escapeHtml(name || "Player");
  const safeOrigin = escapeHtml(origin);
  const profileUrl = username ? `${origin}/u/${encodeURIComponent(username)}` : origin;
  const title = perfect ? "Perfect 10 reached" : `${def.name} unlocked`;
  const kicker = perfect ? "MAXIMUM RANK" : "RATING MILESTONE";
  const intro = perfect
    ? `You have reached the highest rating possible on ES TEAMS TV: ${shown}. Congratulations, that is a perfect 10.`
    : `Congratulations! Your global player rating just reached ${shown}, and you have unlocked the ${def.name} tier.`;
  const explain = perfect
    ? `A perfect 10 is the completed maximum rank. ${coins ? `We added ${coins} free coins to your balance to celebrate.` : "Your Diamond badge stays with you."}`
    : def.blurb;
  const diamondNote = def.id === "diamond"
    ? `<p style="margin:14px 0 0;color:#c1c6d4;font-size:14px;line-height:1.6">You have also unlocked the exclusive <strong style="color:${accent}">Diamond profile badge</strong>. It now shows beside your name and stays unlocked permanently, even if your rating changes later.</p>`
    : "";
  const text = `${title}, ${name || "Player"}! ${intro} ${explain}${def.id === "diamond" ? " Your Diamond profile badge is now permanently unlocked." : ""}\n\nView your profile: ${profileUrl}\n\nThe ES TEAMS TV team`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
      <body style="margin:0;padding:0;background:#090b12;color:#f3f4fa;font-family:Arial,Helvetica,sans-serif">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#090b12;padding:26px 12px"><tr><td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background:#111521;border:1px solid #32394b;border-radius:20px;overflow:hidden">
            <tr><td style="height:4px;background:${accent}"></td></tr>
            <tr><td style="padding:28px 28px 26px">
              <table role="presentation" cellspacing="0" cellpadding="0"><tr><td style="vertical-align:middle;padding-right:11px"><img src="${safeOrigin}/favicon.svg" width="42" height="42" alt="ES Teams TV" style="display:block;border:0;border-radius:10px"></td><td style="vertical-align:middle;color:#f3f4fa;font-size:18px;font-weight:700;letter-spacing:.4px">ES TEAMS TV</td></tr></table>
              <p style="margin:28px 0 8px;color:${accent};font-size:11px;font-weight:700;letter-spacing:1.7px">${kicker}</p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:6px 0 4px"><img src="${safeOrigin}/rating-badge/${escapeHtml(def.id)}.png" width="132" alt="${escapeHtml(def.name)} badge" style="display:block;border:0;width:132px;height:auto"></td></tr></table>
              <h1 style="margin:10px 0 6px;color:#f3f4fa;font-size:26px;line-height:1.25;text-align:center">${escapeHtml(title)}</h1>
              <p style="margin:0 0 18px;color:${accent};font-size:30px;font-weight:800;text-align:center;letter-spacing:.5px">${escapeHtml(shown)} <span style="font-size:14px;color:#8f98ad;font-weight:600">/ 10</span></p>
              <p style="margin:0 0 10px;color:#f3f4fa;font-size:15px;line-height:1.65">Hi ${safeName},</p>
              <p style="margin:0;color:#c1c6d4;font-size:15px;line-height:1.65">${escapeHtml(intro)}</p>
              <p style="margin:14px 0 0;color:#c1c6d4;font-size:15px;line-height:1.65">${escapeHtml(explain)}</p>
              ${diamondNote}
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:25px 0 18px"><tr><td align="center" style="border-radius:11px;background:${accent}"><a href="${escapeHtml(profileUrl)}" style="display:inline-block;padding:14px 24px;color:#06141a;font-size:13px;font-weight:800;letter-spacing:1px;text-decoration:none;border-radius:11px">VIEW MY PROFILE</a></td></tr></table>
              <p style="margin:0;color:#8f98ad;font-size:13px;line-height:1.6">Keep winning rated games to reach the next tier. Milestones are awarded once and stay in your history.</p>
            </td></tr>
            <tr><td style="padding:18px 28px 24px;border-top:1px solid #262d3c;color:#7f899e;font-size:12px;line-height:1.6">Congratulations from,<br><strong style="color:#c1c6d4">The ES TEAMS TV team</strong></td></tr>
          </table>
        </td></tr></table>
      </body></html>`;
  return { subject: perfect ? "Perfect 10! You reached the maximum rating on ES TEAMS TV" : `You unlocked ${def.name} on ES TEAMS TV`, text, html };
}
