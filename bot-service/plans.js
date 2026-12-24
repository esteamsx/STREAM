// Plan limits and free-server expiry rules. Pure functions: every rule that decides money-adjacent
// behaviour (how many servers, when they expire, when a rollover is allowed) lives here and is unit-tested.
export const DAY_MS = 24 * 60 * 60 * 1000;
export const HOUR_MS = 60 * 60 * 1000;
export const FREE_SERVER_DAYS = 5;
export const ROLLOVER_WINDOW_DAYS = 3;
export const REMINDER_BEFORE_MS = 24 * HOUR_MS;

/** Server caps per account plan. `null` means no cap (site administrators). */
export const PLAN_LIMITS = Object.freeze({ free: 1, premium: 5, business: 15, admin: null });
export const PLAN_LABELS = Object.freeze({ free: "Free", premium: "Premium", business: "Business Premium", admin: "Administrator" });

export function normalizePlan(plan) {
  const p = String(plan || "").toLowerCase();
  return Object.prototype.hasOwnProperty.call(PLAN_LIMITS, p) ? p : "free";
}
export const serverLimitFor = (plan) => PLAN_LIMITS[normalizePlan(plan)];
/** Free servers keep the legacy five-day rollover clock; paid claims carry an explicit duration. */
export const planHasExpiry = (plan) => typeof plan === "object" && plan !== null
  ? Number(plan.durationDays) > 0 || normalizePlan(plan.planTier) === "free"
  : normalizePlan(plan) === "free";

export function freeExpiryFrom(activatedAt) { return Number(activatedAt) + FREE_SERVER_DAYS * DAY_MS; }
export function expiryFrom(server, activatedAt) {
  const days = Number(server?.durationDays) > 0 ? Number(server.durationDays) : FREE_SERVER_DAYS;
  return Number(activatedAt) + days * DAY_MS;
}

/**
 * Lifecycle (running/stopped/...) is separate from subscription/expiry status. This describes only the latter.
 * state: exempt | pending | active | expired
 */
export function expiryInfo(server, now, { retentionMs = 7 * DAY_MS } = {}) {
  if (!planHasExpiry(server)) return { state: "exempt", expiresAt: null, remainingMs: null, level: "none", label: null, rolloverEligible: false };
  if (!server.expiresAt) return { state: "pending", expiresAt: null, remainingMs: null, level: "none", label: "Starts counting once the server is live", rolloverEligible: false };
  const remainingMs = Number(server.expiresAt) - now;
  if (remainingMs <= 0) {
    const paid = Number(server.durationDays) > 0;
    const deleteAt = !paid && retentionMs > 0 ? Number(server.expiresAt) + retentionMs : null;
    return { state: "expired", expiresAt: Number(server.expiresAt), remainingMs: 0, level: "expired", label: "Expired", deleteAt, rolloverEligible: !paid && (deleteAt == null || now < deleteAt) };
  }
  const days = Math.ceil(remainingMs / DAY_MS);
  let level = "none", label;
  if (remainingMs < DAY_MS) {
    level = "urgent";
    const h = Math.floor(remainingMs / HOUR_MS), m = Math.floor((remainingMs % HOUR_MS) / 60000);
    label = `${h}h ${m}m remaining`;
  } else {
    label = `${days} day${days === 1 ? "" : "s"} remaining`;
    level = days <= 1 ? "red" : days === 2 ? "strong" : days === 3 ? "amber" : "none";
  }
  return { state: "active", expiresAt: Number(server.expiresAt), remainingMs, level, label, rolloverEligible: remainingMs <= ROLLOVER_WINDOW_DAYS * DAY_MS };
}

/** Decides whether a rollover may be committed right now. Never stacks: the result is always now + 5 days. */
export function rolloverDecision(server, now, opts = {}) {
  if (Number(server?.durationDays) > 0) return { ok: false, code: "paid_expiry", message: "Paid servers do not auto-renew. Create a new claim before this term ends." };
  if (!planHasExpiry(server)) return { ok: false, code: "exempt", message: "Premium and Business Premium servers do not expire." };
  const info = expiryInfo(server, now, opts);
  if (info.state === "pending") return { ok: false, code: "not_started", message: "This server has not started counting down yet." };
  if (info.state === "expired" && !info.rolloverEligible) return { ok: false, code: "expired_removed", message: "This server expired too long ago to be reactivated." };
  if (!info.rolloverEligible) return { ok: false, code: "too_early", message: "Rollover opens when 3 days or less remain." };
  return { ok: true, reactivation: info.state === "expired", newExpiresAt: freeExpiryFrom(now) };
}

/** What the sweeper should do with this server right now. */
export function sweepAction(server, now, { retentionMs = 7 * DAY_MS, paidExpiryFrom = 0 } = {}) {
  if (!planHasExpiry(server) || !server.expiresAt) return "none";
  // Paid terms stop the dyno but are never auto-deleted. Nothing paid is stopped before `paidExpiryFrom`,
  // so servers that were already overdue when this rule arrived get notice first.
  if (Number(server.durationDays) > 0) return !server.expiredAt && now >= Math.max(Number(server.expiresAt), paidExpiryFrom) ? "expire" : "none";
  const remaining = Number(server.expiresAt) - now;
  if (remaining > 0) return remaining <= REMINDER_BEFORE_MS ? "remind" : "none";
  if (!server.expiredAt) return "expire";
  if (retentionMs > 0 && now >= Number(server.expiresAt) + retentionMs) return "delete";
  return "none";
}
