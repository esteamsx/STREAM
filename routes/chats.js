import { createChatsService } from "../services/chats.js";
import { createCallService } from "../services/chat-calls.js";

const UID = /^[A-Za-z0-9_-]{6,128}$/;
const MSG_ID = /^[A-Za-z0-9]{6,40}$/;
const CALL_ID = /^c[a-z0-9]{6,40}$/;

function iceServersFromEnv(env = process.env) {
  const urls = String(env.TURN_URLS || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!urls.length) return [];
  return [{ urls, username: env.TURN_USERNAME || "", credential: env.TURN_CREDENTIAL || "" }];
}

export function registerChatRoutes(router, deps) {
  const { requireAuth, requireSiteOrigin, SimpleRateLimiter, isVerificationActive, isAdminEmail } = deps;
  const chats = createChatsService(deps);
  const isPremium = deps.isPremium || ((p) => !!p && ((isVerificationActive && isVerificationActive(p)) || (isAdminEmail && isAdminEmail(p.email))));
  const calls = createCallService({ chats, isPremium, iceServers: deps.iceServers || iceServersFromEnv() });

  const byUid = (req) => req.uid;
  const readLimiter = new SimpleRateLimiter(240, 60 * 1000, byUid).middleware();
  const sendLimiter = new SimpleRateLimiter(60, 60 * 1000, byUid).middleware();
  const typingLimiter = new SimpleRateLimiter(90, 60 * 1000, byUid).middleware();
  const streamLimiter = new SimpleRateLimiter(30, 60 * 1000, byUid).middleware();
  const callLimiter = new SimpleRateLimiter(20, 60 * 1000, byUid).middleware();
  const signalLimiter = new SimpleRateLimiter(600, 60 * 1000, byUid).middleware();

  const noStore = (res) => res.set("Cache-Control", "no-store");
  const fail = (res, err, fallback) => {
    const status = err && err.status ? err.status : 400;
    if (!err || !err.status) console.error("[chats]", err && err.message);
    noStore(res).status(status).json({ error: err && err.status ? err.message : fallback, code: err && err.code, amount: err && err.amount, peerName: err && err.peerName });
  };
  const peerParam = (req, res) => {
    const peer = String(req.params.peer || "");
    if (!UID.test(peer) || peer === req.uid) { noStore(res).status(400).json({ error: "Invalid chat." }); return null; }
    return peer;
  };
  const msgParam = (req, res) => {
    const id = String(req.params.id || "");
    if (!MSG_ID.test(id)) { noStore(res).status(400).json({ error: "Invalid message." }); return null; }
    return id;
  };

  /* ---------- live stream ---------- */
  router.get("/api/chats/stream", requireAuth, streamLimiter, async (req, res) => {
    res.status(200).set({
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    if (res.flushHeaders) res.flushHeaders();
    res.write("retry: 4000\n\n");
    const write = (text) => { res.write(text); if (typeof res.flush === "function") res.flush(); };
    const sink = { send: (event, data) => write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`) };
    let closed = false, ping = null;
    const done = () => {
      if (closed) return;
      closed = true;
      if (ping) clearInterval(ping);
      chats.disconnect(req.uid, sink);
    };
    req.on("close", done);
    res.on("close", done);
    res.on("error", done);
    const ok = await chats.connect(req.uid, req.userProfile, sink).catch(() => false);
    if (!ok) { done(); return res.end(); }
    ping = setInterval(() => { try { write(": ping\n\n"); } catch { done(); } }, 25000);
  });

  /* ---------- lists ---------- */
  router.get("/api/chats/unread", requireAuth, readLimiter, async (req, res) => {
    try { const s = await chats.unreadSummary(req.uid); noStore(res).json({ total: s.total, conversations: s.conversations }); }
    catch (err) { fail(res, err, "Could not load."); }
  });

  router.get("/api/chats/inbox", requireAuth, readLimiter, async (req, res) => {
    try {
      const out = await chats.getInbox(req.uid, req.userProfile, { archived: req.query.archived === "1" });
      const s = await chats.unreadSummary(req.uid);
      noStore(res).json({ ...out, total: s.total });
    } catch (err) { fail(res, err, "Could not load your chats."); }
  });

  router.get("/api/chats/friends", requireAuth, readLimiter, async (req, res) => {
    try {
      const offset = Math.max(0, parseInt(req.query.offset, 10) || 0);
      const limit = Math.min(20, Math.max(1, parseInt(req.query.limit, 10) || 20));
      noStore(res).json(await chats.getFriends(req.uid, req.userProfile, offset, limit, String(req.query.q || "").slice(0, 40)));
    } catch (err) { fail(res, err, "Could not load friends."); }
  });

  router.post("/api/chats/ack", requireAuth, requireSiteOrigin, readLimiter, async (req, res) => {
    try {
      const peers = (Array.isArray(req.body && req.body.peers) ? req.body.peers : []).filter((p) => typeof p === "string" && UID.test(p));
      await chats.ack(req.uid, peers);
      noStore(res).json({ ok: true });
    } catch (err) { fail(res, err, "Could not update."); }
  });

  /* ---------- conversation ---------- */
  router.get("/api/chats/:peer/messages", requireAuth, readLimiter, async (req, res) => {
    const peer = peerParam(req, res);
    if (!peer) return;
    try {
      const before = req.query.before ? Number(req.query.before) : 0;
      noStore(res).json(await chats.getMessages(req.uid, peer, req.userProfile, before > 0 ? before : 0));
    } catch (err) { fail(res, err, "Could not load this chat."); }
  });

  // Photos and voice notes. View-once media is never served here (the service refuses it).
  router.get("/api/chats/:peer/messages/:id/media", requireAuth, readLimiter, async (req, res) => {
    const peer = peerParam(req, res);
    const id = msgParam(req, res);
    if (!peer || !id) return;
    try {
      const media = await chats.getMedia(req.uid, peer, id);
      if (!media) return res.status(404).end();
      const total = media.buffer.length;
      const headers = { "Content-Type": media.mime, "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff", "Accept-Ranges": "bytes" };
      const range = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range || ""));
      if (range && (range[1] || range[2])) { // Safari requires Range support to play audio
        let start = range[1] ? parseInt(range[1], 10) : Math.max(0, total - parseInt(range[2], 10));
        let end = range[1] && range[2] ? parseInt(range[2], 10) : total - 1;
        end = Math.min(end, total - 1);
        if (start > end || start >= total) return res.status(416).set("Content-Range", `bytes */${total}`).end();
        return res.status(206).set({ ...headers, "Content-Range": `bytes ${start}-${end}/${total}`, "Content-Length": String(end - start + 1) }).send(media.buffer.subarray(start, end + 1));
      }
      res.set({ ...headers, "Content-Length": String(total) }).send(media.buffer);
    } catch { res.status(404).end(); }
  });

  router.post("/api/chats/:peer/messages", requireAuth, requireSiteOrigin, sendLimiter, async (req, res) => {
    const peer = peerParam(req, res);
    if (!peer) return;
    try {
      const b = req.body || {};
      const message = await chats.send(req.uid, peer, {
        text: b.text, attachment: b.attachment, viewOnce: !!b.viewOnce,
        replyToId: b.replyTo && MSG_ID.test(String(b.replyTo.id || "")) ? String(b.replyTo.id) : null,
        cid: b.cid, senderProfile: req.userProfile, confirmCharge: Number(b.confirmCharge) || 0,
      });
      noStore(res).json({ message });
    } catch (err) { fail(res, err, "Could not send your message."); }
  });

  router.post("/api/chats/:peer/read", requireAuth, requireSiteOrigin, readLimiter, async (req, res) => {
    const peer = peerParam(req, res);
    if (!peer) return;
    try { noStore(res).json(await chats.markRead(req.uid, peer, req.userProfile)); }
    catch (err) { fail(res, err, "Could not update this chat."); }
  });

  router.post("/api/chats/:peer/messages/:id/edit", requireAuth, requireSiteOrigin, sendLimiter, async (req, res) => {
    const peer = peerParam(req, res), id = msgParam(req, res);
    if (!peer || !id) return;
    try { noStore(res).json(await chats.edit(req.uid, peer, id, req.body && req.body.text)); }
    catch (err) { fail(res, err, "Could not edit this message."); }
  });

  router.post("/api/chats/:peer/messages/:id/delete", requireAuth, requireSiteOrigin, sendLimiter, async (req, res) => {
    const peer = peerParam(req, res), id = msgParam(req, res);
    if (!peer || !id) return;
    try { noStore(res).json(await chats.remove(req.uid, peer, id, req.body && req.body.scope === "me" ? "me" : "everyone")); }
    catch (err) { fail(res, err, "Could not delete this message."); }
  });

  router.post("/api/chats/:peer/messages/:id/react", requireAuth, requireSiteOrigin, sendLimiter, async (req, res) => {
    const peer = peerParam(req, res), id = msgParam(req, res);
    if (!peer || !id) return;
    try { noStore(res).json(await chats.react(req.uid, peer, id, req.body && req.body.emoji ? String(req.body.emoji) : null)); }
    catch (err) { fail(res, err, "Could not react."); }
  });

  router.post("/api/chats/:peer/messages/:id/forward", requireAuth, requireSiteOrigin, sendLimiter, async (req, res) => {
    const peer = peerParam(req, res), id = msgParam(req, res);
    const to = String((req.body && req.body.to) || "");
    if (!peer || !id) return;
    if (!UID.test(to) || to === req.uid) return noStore(res).status(400).json({ error: "Choose a friend to forward to." });
    try { noStore(res).json({ message: await chats.forward(req.uid, peer, id, to, { senderProfile: req.userProfile, confirmCharge: Number(req.body && req.body.confirmCharge) || 0, cid: req.body && req.body.cid ? String(req.body.cid).slice(0, 40) : null }) }); }
    catch (err) { fail(res, err, "Could not forward this message."); }
  });

  router.post("/api/chats/:peer/messages/:id/view", requireAuth, requireSiteOrigin, sendLimiter, async (req, res) => {
    const peer = peerParam(req, res), id = msgParam(req, res);
    if (!peer || !id) return;
    try { noStore(res).json(await chats.viewOnce(req.uid, peer, id)); }
    catch (err) { fail(res, err, "Could not open this photo."); }
  });

  router.post("/api/chats/:peer/typing", requireAuth, requireSiteOrigin, typingLimiter, async (req, res) => {
    const peer = peerParam(req, res);
    if (!peer) return;
    chats.typing(req.uid, peer).catch(() => {});
    noStore(res).json({ ok: true });
  });

  router.post("/api/chats/:peer/disappearing", requireAuth, requireSiteOrigin, sendLimiter, async (req, res) => {
    const peer = peerParam(req, res);
    if (!peer) return;
    try { noStore(res).json(await chats.setDisappearing(req.uid, peer, req.body && req.body.seconds)); }
    catch (err) { fail(res, err, "Could not change this setting."); }
  });

  // Pinning is stored per user on the thread. One chat for free accounts, several for Premium: decided here, never in the browser.
  router.post("/api/chats/:peer/pin", requireAuth, requireSiteOrigin, sendLimiter, async (req, res) => {
    const peer = peerParam(req, res);
    if (!peer) return;
    try { noStore(res).json(await chats.setPinned(req.uid, peer, !!(req.body && req.body.on), req.userProfile)); }
    catch (err) { fail(res, err, "Could not update this chat."); }
  });

  router.post("/api/chats/:peer/archive", requireAuth, requireSiteOrigin, sendLimiter, async (req, res) => {
    const peer = peerParam(req, res);
    if (!peer) return;
    try { noStore(res).json(await chats.setArchived(req.uid, peer, !!(req.body && req.body.on))); }
    catch (err) { fail(res, err, "Could not update this chat."); }
  });

  router.post("/api/chats/:peer/delete-chat", requireAuth, requireSiteOrigin, sendLimiter, async (req, res) => {
    const peer = peerParam(req, res);
    if (!peer) return;
    try { noStore(res).json(await chats.deleteChat(req.uid, peer)); }
    catch (err) { fail(res, err, "Could not delete this chat."); }
  });

  router.post("/api/chats/:peer/restore-chat", requireAuth, requireSiteOrigin, sendLimiter, async (req, res) => {
    const peer = peerParam(req, res);
    if (!peer) return;
    try { noStore(res).json(await chats.restoreChat(req.uid, peer, req.body && req.body.prev)); }
    catch (err) { fail(res, err, "Could not restore this chat."); }
  });

  /* ---------- messaging settings (Premium rules are enforced in the service, never in the browser) ---------- */
  router.post("/api/chats/settings", requireAuth, requireSiteOrigin, sendLimiter, async (req, res) => {
    try {
      const settings = await deps.updateMessagingSettings(req.uid, req.body || {});
      chats.broadcastPolicy(req.uid).catch(() => {});
      noStore(res).json({ ok: true, messaging: settings });
    } catch (err) { fail(res, err, "Could not save this setting."); }
  });

  /* ---------- calls ---------- */
  router.post("/api/chats/call/invite", requireAuth, requireSiteOrigin, callLimiter, async (req, res) => {
    const to = String((req.body && req.body.to) || "");
    if (!UID.test(to)) return noStore(res).status(400).json({ error: "Invalid call." });
    try { noStore(res).json(await calls.invite(req.uid, req.userProfile, to, String(req.body.kind || ""))); }
    catch (err) { fail(res, err, "Could not start the call."); }
  });

  const callAction = (name) => async (req, res) => {
    const id = String((req.body && req.body.id) || "");
    if (!CALL_ID.test(id)) return noStore(res).status(400).json({ error: "Invalid call." });
    try { noStore(res).json(calls[name](req.uid, id)); }
    catch (err) { fail(res, err, "Could not update the call."); }
  };
  router.post("/api/chats/call/accept", requireAuth, requireSiteOrigin, callLimiter, callAction("accept"));
  router.post("/api/chats/call/decline", requireAuth, requireSiteOrigin, callLimiter, callAction("decline"));
  router.post("/api/chats/call/presented", requireAuth, requireSiteOrigin, signalLimiter, callAction("presented"));
  router.post("/api/chats/call/end", requireAuth, requireSiteOrigin, callLimiter, async (req, res) => {
    const id = String((req.body && req.body.id) || "");
    if (!CALL_ID.test(id)) return noStore(res).status(400).json({ error: "Invalid call." });
    try { noStore(res).json(calls.end(req.uid, id, req.body && req.body.reason === "failed" ? "failed" : "hangup")); }
    catch (err) { fail(res, err, "Could not update the call."); }
  });

  router.post("/api/chats/call/signal", requireAuth, requireSiteOrigin, signalLimiter, async (req, res) => {
    const b = req.body || {};
    if (!CALL_ID.test(String(b.id || ""))) return noStore(res).status(400).json({ error: "Invalid call." });
    try { noStore(res).json(calls.signal(req.uid, String(b.id), String(b.type || ""), b.data)); }
    catch (err) { fail(res, err, "Could not send the signal."); }
  });

  router.get("/api/chats/call/config", requireAuth, readLimiter, (req, res) => {
    const id = String(req.query.id || "");
    noStore(res).json(calls.config(req.uid, CALL_ID.test(id) ? id : ""));
  });

  // Disappearing messages: Firestore TTL (see deploy notes) also deletes them; this sweep is the backstop.
  if (!deps.noSweeper) {
    const sweep = () => chats.sweepExpired().catch((err) => { if (!sweep.warned) { sweep.warned = true; console.warn("[chats] expiry sweep skipped:", err && err.message); } });
    const first = setTimeout(sweep, 2 * 60 * 1000);
    const every = setInterval(sweep, 60 * 60 * 1000);
    first.unref?.(); every.unref?.();
  }

  return { chats, calls };
}
