/* Messaging rules shared by the settings route, the chat service and the tests. */

/* Stored on the user document (all optional, absent means the defaults): */
/*   whoCanMessage        "everyone" | "no_one" | "premium_only" */
/*   messageChargeEnabled boolean */
/*   messageChargeAmount  whole number of coins, 1 to MESSAGE_CHARGE_MAX */

/* Premium decides what is effective at the moment it is read, so a lapsed Premium account falls back to */
/* "everyone" with no charge without any background job or extra write. */

export const WHO_CAN_MESSAGE = ["everyone", "no_one", "premium_only"];
export const MESSAGE_CHARGE_MAX = 1000;
export const MESSAGE_CHARGE_MIN = 1;

const fail = (status, message, code) => Object.assign(new Error(message), { status, code });

export function storedPolicy(profile) {
  const v = profile && profile.whoCanMessage;
  return WHO_CAN_MESSAGE.includes(v) ? v : "everyone";
}

export function storedAmount(profile) {
  const n = Math.floor(Number(profile && profile.messageChargeAmount));
  return n >= MESSAGE_CHARGE_MIN && n <= MESSAGE_CHARGE_MAX ? n : 0;
}

/* What actually applies right now for this account. */
export function effectiveSettings(profile, premium) {
  if (!premium) return { whoCanMessage: "everyone", chargeEnabled: false, chargeAmount: 0 };
  const who = storedPolicy(profile);
  const amount = storedAmount(profile);
  return {
    whoCanMessage: who,
    chargeEnabled: who === "everyone" && !!(profile && profile.messageChargeEnabled) && amount > 0,
    chargeAmount: amount,
  };
}

/* What one sender may do in a conversation with one recipient. */
/*   allowed  the sender may write at all */
/*   reason   why not: "no_one" | "premium_only" */
/*   listed   the amount the recipient charges (0 when they do not charge) */
/*   charge   the amount THIS sender must pay per message (0 for Premium senders) */
/*   free     the recipient charges but this sender does not pay (Premium to Premium) */
export function composeFor({ recipient, recipientPremium, senderPremium }) {
  const s = effectiveSettings(recipient, !!recipientPremium);
  if (s.whoCanMessage === "no_one") return { allowed: false, reason: "no_one", listed: 0, charge: 0, free: false };
  if (s.whoCanMessage === "premium_only" && !senderPremium) return { allowed: false, reason: "premium_only", listed: 0, charge: 0, free: false };
  const listed = s.chargeEnabled ? s.chargeAmount : 0;
  return { allowed: true, reason: null, listed, charge: listed && !senderPremium ? listed : 0, free: !!listed && !!senderPremium };
}

/* Validates a settings change and returns the document fields to write. Throws with a status and a code. */
export function messagingPatch(profile, updates, premium) {
  const u = updates && typeof updates === "object" ? updates : {};
  const has = (k) => Object.prototype.hasOwnProperty.call(u, k) && u[k] !== undefined;
  if (!has("whoCanMessage") && !has("chargeEnabled") && !has("chargeAmount")) throw fail(400, "No valid messaging settings provided.", "chat/no_settings");

  if (has("whoCanMessage") && !WHO_CAN_MESSAGE.includes(u.whoCanMessage)) throw fail(400, "That messaging option isn't available.", "chat/bad_policy");
  if (has("chargeEnabled") && typeof u.chargeEnabled !== "boolean") throw fail(400, "Charge Per Message must be on or off.", "chat/bad_charge_flag");
  if (has("chargeAmount")) {
    const n = u.chargeAmount;
    if (typeof n !== "number" || !Number.isInteger(n) || n < MESSAGE_CHARGE_MIN || n > MESSAGE_CHARGE_MAX) {
      throw fail(400, `Choose a whole number of coins from ${MESSAGE_CHARGE_MIN} to ${MESSAGE_CHARGE_MAX.toLocaleString("en-US")}.`, "chat/bad_charge_amount");
    }
  }

  if (!premium) {
    const asksForPremium = (has("whoCanMessage") && u.whoCanMessage !== "everyone") || (has("chargeEnabled") && u.chargeEnabled === true) || has("chargeAmount");
    if (asksForPremium) throw fail(402, "This is a Premium feature.", "premium_required");
    /* Switching back to the defaults is always allowed, so a lapsed account can clean up. */
    return { whoCanMessage: "everyone", messageChargeEnabled: false };
  }

  const who = has("whoCanMessage") ? u.whoCanMessage : storedPolicy(profile);
  if (who !== "everyone") {
    if ((has("chargeEnabled") && u.chargeEnabled === true) || has("chargeAmount")) {
      throw fail(400, "Charge Per Message only works when Who Can Message Me is set to Everyone.", "chat/charge_needs_everyone");
    }
    return { whoCanMessage: who, messageChargeEnabled: false };
  }

  const amount = has("chargeAmount") ? u.chargeAmount : storedAmount(profile);
  const enabled = has("chargeEnabled") ? u.chargeEnabled : !!(profile && profile.messageChargeEnabled);
  if (enabled && !(amount >= MESSAGE_CHARGE_MIN)) throw fail(400, `Set a charge from ${MESSAGE_CHARGE_MIN} to ${MESSAGE_CHARGE_MAX.toLocaleString("en-US")} coins first.`, "chat/bad_charge_amount");
  const patch = { whoCanMessage: "everyone", messageChargeEnabled: enabled };
  if (amount >= MESSAGE_CHARGE_MIN) patch.messageChargeAmount = amount;
  return patch;
}

/* Public shape sent to the account page and to the chat client. */
export function publicSettings(profile, premium) {
  const eff = effectiveSettings(profile, !!premium);
  return { whoCanMessage: eff.whoCanMessage, chargeEnabled: eff.chargeEnabled, chargeAmount: storedAmount(profile) || 10 };
}
