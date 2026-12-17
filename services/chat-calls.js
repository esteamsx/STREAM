// Voice / video call signalling for ES TEAMS chats (WebRTC).
//
// Media flows peer-to-peer (WebRTC). This server only relays the small offer / answer / ICE messages
// over the same live stream chats already use, keeps the call state (ringing, active, ended) in memory,
// enforces the rules, and writes the outcome (missed / declined / duration) into the conversation.
//
// Rules enforced here, never only in the browser:
//   - only Premium accounts can START a call (402 premium_required otherwise)
//   - only friends can call each other; the other person must be connected; nobody is in two calls
//   - signalling is only relayed between the two participants of a live call
// Nothing here touches Firestore except the single call record written when a call ends.

const RING_MS = 45 * 1000;
const RECONNECT_GRACE_MS = 15 * 1000;
const SIGNAL_MAX_CHARS = 24 * 1024;
const KINDS = ["voice", "video"];
const SIGNAL_TYPES = ["offer", "answer", "ice"];

const fail = (status, message, code) => Object.assign(new Error(message), { status, code });

export function createCallService({ chats, isPremium, iceServers = [] }) {
  const calls = new Map(); // id -> call
  const busy = new Map(); // uid -> call id
  let seq = 0;

  const otherOf = (c, uid) => (c.from === uid ? c.to : c.from);
  const live = (id) => { const c = calls.get(id); return c && c.state !== "ended" ? c : null; };

  function stunAndTurn(forCall) {
    /* The same STUN and TURN list the multiplayer games use for voice, so one relay setup serves both. */
    const list = typeof iceServers === "function" ? iceServers() : iceServers;
    const stunOnly = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
    if (!forCall) return stunOnly;
    if (typeof iceServers === "function") return list.length ? list : stunOnly;
    return [...stunOnly, ...list];
  }

  async function invite(uid, profile, to, kind) {
    if (!KINDS.includes(kind)) throw fail(400, "Unknown call type.");
    if (!isPremium(profile)) throw fail(402, "Calling is a Premium feature.", "premium_required");
    if (!to || to === uid) throw fail(400, "Invalid call.");
    if (!(await chats.areFriends(uid, to))) throw fail(403, "You can only call friends.");
    const callee = await chats.summary(to, profile);
    if (!callee) throw fail(404, "User not found.");
    if (chats.assertMayMessage) {
      try { await chats.assertMayMessage(uid, to, profile); }
      catch (err) {
        if (err && err.code === "chat/no_one") {
          const name = callee.name || "@" + callee.username;
          throw fail(403, `${name} isn't accepting ${kind} calls.`, "call/not_accepting");
        }
        throw err;
      }
    }
    if (busy.has(uid)) throw fail(409, "You're already in a call.", "busy_self");
    if (busy.has(to)) throw fail(409, `${callee.name || "@" + callee.username} is on another call.`, "busy");
    if (!chats.isOnline(to)) throw fail(409, `${callee.name || "@" + callee.username} isn't online right now.`, "offline");

    const id = `c${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 7)}`;
    const call = { id, from: uid, to, kind, state: "ringing", createdAt: Date.now(), answeredAt: 0, timer: null, grace: null };
    calls.set(id, call);
    busy.set(uid, id);
    busy.set(to, id);
    call.timer = setTimeout(() => finish(call, "missed", "timeout"), RING_MS);
    if (call.timer.unref) call.timer.unref();
    const caller = await chats.summary(uid, null);
    chats.emit(to, "chat", { t: "call", ev: "incoming", id, kind, from: caller, ringMs: RING_MS });
    return { id, callee };
  }

  function accept(uid, id) {
    const c = live(id);
    if (!c || c.to !== uid) throw fail(404, "This call has ended.");
    if (c.state !== "ringing") return { ok: true };
    c.state = "active";
    c.answeredAt = Date.now();
    clearTimeout(c.timer);
    chats.emit(c.from, "chat", { t: "call", ev: "accepted", id });
    chats.emit(uid, "chat", { t: "call", ev: "answered", id }); // other sessions of the callee stop ringing
    return { ok: true };
  }

  function decline(uid, id) {
    const c = live(id);
    if (!c || c.to !== uid || c.state !== "ringing") throw fail(404, "This call has ended.");
    finish(c, "declined", "declined");
    return { ok: true };
  }

  function end(uid, id) {
    const c = live(id);
    if (!c || (c.from !== uid && c.to !== uid)) return { ok: true };
    if (c.state === "ringing") finish(c, c.from === uid ? "missed" : "declined", c.from === uid ? "cancelled" : "declined");
    else finish(c, "ended", "hangup");
    return { ok: true };
  }

  function signal(uid, id, type, data) {
    const c = live(id);
    if (!c || (c.from !== uid && c.to !== uid)) throw fail(404, "This call has ended.");
    if (!SIGNAL_TYPES.includes(type)) throw fail(400, "Bad signal.");
    if (type !== "ice" && c.state !== "active") throw fail(409, "The call hasn't been answered yet.");
    if (JSON.stringify(data || null).length > SIGNAL_MAX_CHARS) throw fail(413, "Signal too large.");
    chats.emit(otherOf(c, uid), "chat", { t: "call", ev: "signal", id, type, data });
    return { ok: true };
  }

  function config(uid, id) {
    const c = id ? live(id) : null;
    const participant = !!c && (c.from === uid || c.to === uid);
    return { iceServers: stunAndTurn(participant), kind: participant ? c.kind : null };
  }

  function finish(c, status, reason) {
    if (c.state === "ended") return;
    const wasActive = c.state === "active";
    c.state = "ended";
    clearTimeout(c.timer);
    clearTimeout(c.grace);
    if (busy.get(c.from) === c.id) busy.delete(c.from);
    if (busy.get(c.to) === c.id) busy.delete(c.to);
    const duration = wasActive ? Math.max(1, Math.round((Date.now() - c.answeredAt) / 1000)) : 0;
    for (const u of [c.from, c.to]) chats.emit(u, "chat", { t: "call", ev: "ended", id: c.id, status, reason, duration });
    chats.recordCall(c.from, c.to, { kind: c.kind, status, duration }).catch(() => {});
    setTimeout(() => calls.delete(c.id), 60 * 1000).unref?.();
  }

  // If a participant's connection drops, give it a moment to come back before ending the call.
  chats.setOfflineHook((uid) => {
    const id = busy.get(uid);
    const c = id && live(id);
    if (!c) return;
    clearTimeout(c.grace);
    c.grace = setTimeout(() => {
      if (!chats.isOnline(uid)) finish(c, c.state === "ringing" ? "missed" : "ended", "disconnected");
    }, RECONNECT_GRACE_MS);
    if (c.grace.unref) c.grace.unref();
  });

  const activeFor = (uid) => { const id = busy.get(uid); return id ? live(id) : null; };

  return { invite, accept, decline, end, signal, config, activeFor, _calls: calls };
}
