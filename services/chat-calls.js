// Voice / video call signalling for ES TEAMS chats (WebRTC).
//
// Media flows peer-to-peer (WebRTC). This server only relays the small offer / answer / ICE messages
// over the same live stream chats already use, keeps the call state in memory, enforces the rules,
// and writes the outcome (missed / declined / cancelled / busy / failed / duration) into the conversation.
//
// Call states (one valid final state per call, whatever happens):
//   calling  the invitation was accepted by the server; the callee's device has not shown it yet
//            (they may be offline). The caller sees "Calling...".
//   ringing  the callee's own client confirmed it is PRESENTING the incoming call (POST /call/presented).
//            "Online" alone never moves a call here. The caller sees "Ringing...".
//   active   answered.
//   ended    final.
//
// Rules enforced here, never only in the browser:
//   - only Premium accounts can START a call (402 premium_required otherwise)
//   - only friends can call each other; nobody is in two calls
//   - signalling is only relayed between the two participants of a live call
//   - screen sharing is refused unless the call is an answered video call
//   - an unanswered attempt ends by itself (CALL_TIMEOUT_MS), a connected-never call ends by itself too
// Nothing here touches Firestore except the single call record written when a call ends.

const CALL_TIMEOUT_MS = 60 * 1000;       // the whole attempt, "Calling..." and "Ringing..." together
const RECONNECT_GRACE_MS = 15 * 1000;
const CONNECT_TIMEOUT_MS = 45 * 1000;    // answered, but the media never connected
const UPGRADE_TTL_MS = 30 * 1000;        // a voice-to-video request expires after this
const UPGRADE_COOLDOWN_MS = 4 * 1000;
const SIGNAL_MAX_CHARS = 24 * 1024;
const KINDS = ["voice", "video"];
const SIGNAL_TYPES = ["offer", "answer", "ice"];
const UPGRADE_TYPES = ["video-request", "video-accept", "video-decline", "video-cancel"];
const NOTE_TYPES = ["camera", "screen"];  // relayed status notes: camera on/off, screen sharing on/off
const END_REASONS = ["hangup", "failed"];

const fail = (status, message, code) => Object.assign(new Error(message), { status, code });

export function createCallService({ chats, isPremium, iceServers = [] }) {
  const calls = new Map(); // id -> call
  const busy = new Map(); // uid -> call id
  let seq = 0;

  const otherOf = (c, uid) => (c.from === uid ? c.to : c.from);
  const live = (id) => { const c = calls.get(id); return c && c.state !== "ended" ? c : null; };
  const remainingMs = (c) => Math.max(1000, CALL_TIMEOUT_MS - (Date.now() - c.createdAt));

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
    const calleeName = callee.name || "@" + callee.username;
    if (chats.assertMayMessage) {
      try { await chats.assertMayMessage(uid, to, profile); }
      catch (err) {
        if (err && err.code === "chat/no_one") throw fail(403, `${calleeName} isn't accepting ${kind} calls.`, "call/not_accepting");
        throw err;
      }
    }
    if (busy.has(uid)) throw fail(409, "You're already in a call.", "busy_self");
    if (busy.has(to)) {
      // The other person is on a call: the attempt is recorded as "busy" (never as a missed call).
      chats.recordCall(uid, to, { kind, status: "busy", duration: 0 }).catch(() => {});
      throw fail(409, `${calleeName} is on another call.`, "busy");
    }
    // An offline callee is fine: the attempt starts as "Calling..." and continues until it times out.

    const id = `c${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 7)}`;
    const call = {
      id, from: uid, to, kind, state: "calling", createdAt: Date.now(), answeredAt: 0, connectedAt: 0,
      timer: null, grace: null, connTimer: null, upgrade: null, upgradeTimer: null, upgradeCool: 0, caller: null, shares: {},
    };
    calls.set(id, call);
    busy.set(uid, id);
    busy.set(to, id);
    call.timer = setTimeout(() => finish(call, "missed", "timeout"), CALL_TIMEOUT_MS);
    if (call.timer.unref) call.timer.unref();
    call.caller = await chats.summary(uid, null);
    if (chats.isOnline(to)) present(call);
    return { id, callee, timeoutMs: CALL_TIMEOUT_MS };
  }

  // Sends the invitation to every connected session of the callee. It does NOT change the state:
  // only the callee's client confirming that it is showing the call does that (see presented()).
  function present(call, sink) {
    const payload = { t: "call", ev: "incoming", id: call.id, kind: call.kind, from: call.caller, ringMs: remainingMs(call) };
    if (sink) { try { sink.send("chat", payload); } catch { /* closed */ } return; }
    chats.emit(call.to, "chat", payload);
  }

  // The callee's device is now showing the incoming call: only now does the caller see "Ringing...".
  function presented(uid, id) {
    const c = live(id);
    if (!c || c.to !== uid) throw fail(404, "This call has ended.");
    if (c.state === "calling") {
      c.state = "ringing";
      chats.emit(c.from, "chat", { t: "call", ev: "ringing", id });
    }
    return { ok: true, state: c.state };
  }

  function accept(uid, id) {
    const c = live(id);
    if (!c || c.to !== uid) throw fail(404, "This call has ended.");
    if (c.state === "active") return { ok: true };
    c.state = "active";
    c.answeredAt = Date.now();
    clearTimeout(c.timer);
    // Answered, but the media must connect soon or the call is closed as failed.
    c.connTimer = setTimeout(() => { if (c.state === "active" && !c.connectedAt) finish(c, "failed", "connect_timeout"); }, CONNECT_TIMEOUT_MS);
    if (c.connTimer.unref) c.connTimer.unref();
    chats.emit(c.from, "chat", { t: "call", ev: "accepted", id });
    chats.emit(uid, "chat", { t: "call", ev: "answered", id }); // other sessions of the callee stop ringing
    return { ok: true };
  }

  function decline(uid, id) {
    const c = live(id);
    if (!c || c.to !== uid || (c.state !== "ringing" && c.state !== "calling")) throw fail(404, "This call has ended.");
    finish(c, "declined", "declined");
    return { ok: true };
  }

  function end(uid, id, reason) {
    const c = live(id);
    if (!c || (c.from !== uid && c.to !== uid)) return { ok: true };
    if (c.state === "calling" || c.state === "ringing") {
      // The caller hung up before anyone answered: "cancelled", never a missed call.
      if (c.from === uid) finish(c, "cancelled", "cancelled");
      else finish(c, "declined", "declined");
    } else if (reason === "failed" && !c.connectedAt) finish(c, "failed", "connect_failed");
    else finish(c, "ended", reason === "failed" ? "connection_lost" : "hangup");
    return { ok: true };
  }

  function connected(uid, id) {
    const c = live(id);
    if (!c || (c.from !== uid && c.to !== uid) || c.state !== "active") return { ok: true };
    if (!c.connectedAt) { c.connectedAt = Date.now(); clearTimeout(c.connTimer); }
    return { ok: true };
  }

  function clearUpgrade(c) { c.upgrade = null; clearTimeout(c.upgradeTimer); c.upgradeTimer = null; }

  function upgradeSignal(c, uid, type) {
    const other = otherOf(c, uid);
    const note = (ev, to, extra) => chats.emit(to, "chat", { t: "call", ev: "signal", id: c.id, type: ev, data: extra || null });
    if (type === "video-request") {
      if (c.kind === "video") throw fail(409, "This is already a video call.", "already_video");
      if (c.upgrade && c.upgrade.by === uid) return { ok: true, duplicate: true };            // duplicate request: ignored
      if (c.upgrade && c.upgrade.by === other) return upgradeSignal(c, uid, "video-accept");   // both asked at once: that is consent from both
      if (Date.now() < c.upgradeCool) throw fail(429, "Give it a moment before asking again.", "upgrade_cooldown");
      c.upgrade = { by: uid, at: Date.now() };
      c.upgradeTimer = setTimeout(() => {
        if (!c.upgrade || c.state !== "active") return;
        clearUpgrade(c); c.upgradeCool = Date.now() + UPGRADE_COOLDOWN_MS;
        note("video-expired", c.from); note("video-expired", c.to);
      }, UPGRADE_TTL_MS);
      if (c.upgradeTimer.unref) c.upgradeTimer.unref();
      note("video-request", other);
      return { ok: true };
    }
    if (!c.upgrade) throw fail(409, "That video request is no longer active.", "upgrade_gone");
    if (type === "video-cancel") {
      if (c.upgrade.by !== uid) throw fail(403, "Only the person who asked can cancel.");
      clearUpgrade(c); note("video-cancel", other);
      return { ok: true };
    }
    if (c.upgrade.by === uid) throw fail(403, "You can't answer your own request.");
    if (type === "video-decline") {
      clearUpgrade(c); c.upgradeCool = Date.now() + UPGRADE_COOLDOWN_MS;
      note("video-decline", other);
      return { ok: true };
    }
    // video-accept: the existing call becomes a video call; the peer connection and audio are kept.
    clearUpgrade(c);
    c.kind = "video";
    note("video-upgraded", c.from); note("video-upgraded", c.to);
    return { ok: true };
  }

  function signal(uid, id, type, data) {
    const c = live(id);
    if (!c || (c.from !== uid && c.to !== uid)) throw fail(404, "This call has ended.");
    if (type === "connected") return connected(uid, id);
    if (UPGRADE_TYPES.includes(type)) {
      if (c.state !== "active") throw fail(409, "The call hasn't been answered yet.");
      return upgradeSignal(c, uid, type);
    }
    if (NOTE_TYPES.includes(type)) {
      if (c.state !== "active") throw fail(409, "The call hasn't been answered yet.");
      const on = !!(data && data.on);
      if (type === "screen") {
        if (on && c.kind !== "video") throw fail(409, "Screen sharing is only available in video calls.", "screen_video_only");
        c.shares[uid] = on;
      }
      chats.emit(otherOf(c, uid), "chat", { t: "call", ev: "signal", id, type, data: { on } });
      return { ok: true };
    }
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
    if (c.state === "ended") return; // one final state only: later events for this call are ignored
    const wasActive = c.state === "active";
    c.state = "ended";
    clearTimeout(c.timer); clearTimeout(c.grace); clearTimeout(c.connTimer); clearUpgrade(c);
    if (busy.get(c.from) === c.id) busy.delete(c.from);
    if (busy.get(c.to) === c.id) busy.delete(c.to);
    const since = c.connectedAt || c.answeredAt;
    const duration = wasActive && status === "ended" ? Math.max(1, Math.round((Date.now() - since) / 1000)) : 0;
    for (const u of [c.from, c.to]) chats.emit(u, "chat", { t: "call", ev: "ended", id: c.id, status, reason, duration, kind: c.kind });
    // Only a genuinely unanswered call (status "missed") counts as unread for the callee.
    chats.recordCall(c.from, c.to, { kind: c.kind, status, duration }).catch(() => {});
    setTimeout(() => calls.delete(c.id), 60 * 1000).unref?.();
  }

  // If a participant's connection drops, give it a moment to come back before changing the call.
  chats.setOfflineHook((uid) => {
    const id = busy.get(uid);
    const c = id && live(id);
    if (!c) return;
    clearTimeout(c.grace);
    c.grace = setTimeout(() => {
      if (c.state === "ended" || chats.isOnline(uid)) return;
      if (c.state === "active") return finish(c, "ended", "disconnected");
      if (uid === c.from) return finish(c, "cancelled", "disconnected"); // the caller is gone: nothing to ring for
      if (c.state === "ringing") {
        // The callee's device stopped presenting the call: back to "Calling..." until it reconnects or the call times out.
        c.state = "calling";
        chats.emit(c.from, "chat", { t: "call", ev: "calling", id: c.id });
      }
    }, RECONNECT_GRACE_MS);
    if (c.grace.unref) c.grace.unref();
  });

  // A callee who was offline (or reconnected) while an attempt is still running gets the invitation now.
  chats.setOnlineHook((uid, sink) => {
    const id = busy.get(uid);
    const c = id && live(id);
    if (!c) return;
    clearTimeout(c.grace);
    if (c.to === uid && (c.state === "calling" || c.state === "ringing")) present(c, sink);
  });

  const activeFor = (uid) => { const id = busy.get(uid); return id ? live(id) : null; };

  return { invite, presented, accept, decline, end, signal, config, activeFor, _calls: calls };
}
