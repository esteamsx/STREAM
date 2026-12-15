import { createChatsService } from "../services/chats.js";

const UID = /^[A-Za-z0-9_-]{6,128}$/;
const MSG_ID = /^[A-Za-z0-9]{6,40}$/;

export function registerChatRoutes(router, deps) {
  const { requireAuth, requireSiteOrigin, SimpleRateLimiter } = deps;
  const chats = createChatsService(deps);
  const byUid = (req) => req.uid;
  const readLimiter = new SimpleRateLimiter(180, 60 * 1000, byUid).middleware();
  const sendLimiter = new SimpleRateLimiter(40, 60 * 1000, byUid).middleware();
  const typingLimiter = new SimpleRateLimiter(90, 60 * 1000, byUid).middleware();
  const streamLimiter = new SimpleRateLimiter(30, 60 * 1000, byUid).middleware();

  const noStore = (res) => res.set("Cache-Control", "no-store");
  const fail = (res, err, fallback) => {
    const status = err && err.status ? err.status : 400;
    if (!err || !err.status) console.error("[chats]", err && err.message);
    noStore(res).status(status).json({ error: err && err.status ? err.message : fallback });
  };
  const peerParam = (req, res) => {
    const peer = String(req.params.peer || "");
    if (!UID.test(peer) || peer === req.uid) { noStore(res).status(400).json({ error: "Invalid chat." }); return null; }
    return peer;
  };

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
    let closed = false;
    let ping = null;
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

  router.get("/api/chats/unread", requireAuth, readLimiter, async (req, res) => {
    try {
      const s = await chats.unreadSummary(req.uid);
      noStore(res).json({ total: s.total, conversations: s.conversations });
    } catch (err) { fail(res, err, "Could not load."); }
  });

  router.get("/api/chats/inbox", requireAuth, readLimiter, async (req, res) => {
    try {
      const threads = await chats.getInbox(req.uid, req.userProfile);
      const s = await chats.unreadSummary(req.uid);
      noStore(res).json({ threads, total: s.total });
    } catch (err) { fail(res, err, "Could not load your chats."); }
  });

  router.get("/api/chats/friends", requireAuth, readLimiter, async (req, res) => {
    try {
      const offset = Math.max(0, parseInt(req.query.offset, 10) || 0);
      const limit = Math.min(20, Math.max(1, parseInt(req.query.limit, 10) || 20));
      noStore(res).json(await chats.getFriends(req.uid, req.userProfile, offset, limit));
    } catch (err) { fail(res, err, "Could not load friends."); }
  });

  router.get("/api/chats/:peer/messages", requireAuth, readLimiter, async (req, res) => {
    const peer = peerParam(req, res);
    if (!peer) return;
    try {
      const before = req.query.before ? Number(req.query.before) : 0;
      noStore(res).json(await chats.getMessages(req.uid, peer, req.userProfile, before > 0 ? before : 0));
    } catch (err) { fail(res, err, "Could not load this chat."); }
  });

  router.get("/api/chats/:peer/messages/:id/image", requireAuth, readLimiter, async (req, res) => {
    const peer = peerParam(req, res);
    if (!peer || !MSG_ID.test(String(req.params.id))) return res.status(404).end();
    try {
      const image = await chats.getImage(req.uid, peer, req.params.id);
      if (!image) return res.status(404).end();
      res.set({ "Content-Type": image.mime, "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" }).send(image.buffer);
    } catch { res.status(404).end(); }
  });

  router.post("/api/chats/:peer/messages", requireAuth, requireSiteOrigin, sendLimiter, async (req, res) => {
    const peer = peerParam(req, res);
    if (!peer) return;
    try {
      const b = req.body || {};
      const message = await chats.send(req.uid, peer, {
        text: b.text,
        attachment: b.attachment,
        replyToId: b.replyTo && MSG_ID.test(String(b.replyTo.id || "")) ? String(b.replyTo.id) : null,
        cid: b.cid,
      });
      noStore(res).json({ message });
    } catch (err) { fail(res, err, "Could not send your message."); }
  });

  router.post("/api/chats/:peer/read", requireAuth, requireSiteOrigin, readLimiter, async (req, res) => {
    const peer = peerParam(req, res);
    if (!peer) return;
    try { noStore(res).json(await chats.markRead(req.uid, peer)); }
    catch (err) { fail(res, err, "Could not update this chat."); }
  });

  router.post("/api/chats/:peer/messages/:id/delete", requireAuth, requireSiteOrigin, sendLimiter, async (req, res) => {
    const peer = peerParam(req, res);
    if (!peer || !MSG_ID.test(String(req.params.id))) return noStore(res).status(400).json({ error: "Invalid message." });
    try { noStore(res).json(await chats.remove(req.uid, peer, req.params.id)); }
    catch (err) { fail(res, err, "Could not delete this message."); }
  });

  router.post("/api/chats/:peer/typing", requireAuth, requireSiteOrigin, typingLimiter, async (req, res) => {
    const peer = peerParam(req, res);
    if (!peer) return;
    chats.typing(req.uid, peer).catch(() => {});
    noStore(res).json({ ok: true });
  });

  return chats;
}
