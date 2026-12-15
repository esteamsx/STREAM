// ES TEAMS direct messages between friends.
//
// Modelled on the existing Customer Care chat: one thread document plus a `messages`
// subcollection, unread counters on the thread, reply preview, delete-for-everyone and
// image attachments. Realtime comes from an in-memory Server-Sent-Events hub (same idea as
// the chess/ludo hubs), so there are NO Firestore listeners and no polling.
//
// Firestore cost, per action:
//   send            2 writes  (message + thread merge)
//   open a chat     1 query   (latest 30 messages, then served from memory for 10 min)
//   mark read       1 write   only when the thread really had unread messages
//   delete          1-2 writes
//   inbox / unread  0 reads   after one query per user (kept up to date by events)
//   typing/presence 0         memory only
//
// Friends = mutual follows (the site's existing "Friends" state). One-way follows never count.

const MESSAGE_MAX_LEN = 2000;
const IMAGE_MAX_CHARS = 600 * 1024;
const DELETE_WINDOW_MS = 24 * 60 * 60 * 1000;
const PAGE_SIZE = 30;
const MSG_CACHE_TTL_MS = 10 * 60 * 1000;
const INBOX_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_STREAMS_PER_USER = 5;
const PRESENCE_FANOUT_MAX = 500;

const IMAGE_URL = /^data:image\/(?:png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

function sniffImage(dataUrl) {
  try {
    const b = Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1, dataUrl.indexOf(",") + 40), "base64");
    if (b[0] === 0xff && b[1] === 0xd8) return true;
    if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return true;
    if (b.slice(0, 3).toString() === "GIF") return true;
    if (b.slice(0, 4).toString() === "RIFF" && b.slice(8, 12).toString() === "WEBP") return true;
  } catch { /* fall through */ }
  return false;
}

const fail = (status, message) => Object.assign(new Error(message), { status });

export function createChatsService({ db, admin, getUserProfile, getMutualUids, isVerificationActive, isAdminEmail, profilePhoto }) {
  const FieldValue = admin.firestore.FieldValue;
  const threads = new Map(); // threadId -> thread data (kept in sync by events)
  const inboxes = new Map(); // uid -> { at, ids:Set }
  const msgCache = new Map(); // threadId -> { at, messages:[ascending, no image data] }
  const streams = new Map(); // uid -> Set(sink)
  const typingAt = new Map();

  const threadId = (a, b) => [a, b].sort().join("_");
  const threadRef = (id) => db.collection("dmThreads").doc(id);
  const peerOf = (t, uid) => (t.members[0] === uid ? t.members[1] : t.members[0]);

  /* ---------- realtime hub ---------- */

  function emit(uid, event, data) {
    const set = streams.get(uid);
    if (!set) return;
    for (const sink of set) {
      try { sink.send(event, data); } catch { /* closed sinks are removed by the close handler */ }
    }
  }
  const isOnline = (uid) => streams.has(uid) && streams.get(uid).size > 0;

  async function broadcastPresence(uid, profile, online) {
    if (profile && profile.showActiveStatus === false) return; // privacy: never announce
    try {
      const friends = [...(await getMutualUids(uid))].slice(0, PRESENCE_FANOUT_MAX);
      for (const f of friends) if (isOnline(f)) emit(f, "chat", { t: "presence", uid, online });
    } catch { /* presence is best effort */ }
  }

  async function connect(uid, profile, sink) {
    let set = streams.get(uid);
    if (set && set.size >= MAX_STREAMS_PER_USER) return false;
    const first = !set || set.size === 0;
    if (!set) streams.set(uid, (set = new Set()));
    set.add(sink);
    sink.profile = profile;
    if (first) broadcastPresence(uid, profile, true);
    try { sink.send("chat", { t: "unread", ...(await unreadSummary(uid)) }); } catch { /* ignore */ }
    return true;
  }

  function disconnect(uid, sink) {
    const set = streams.get(uid);
    if (!set) return;
    set.delete(sink);
    if (set.size === 0) {
      streams.delete(uid);
      broadcastPresence(uid, sink.profile, false);
    }
  }

  /* ---------- people ---------- */

  async function areFriends(a, b) {
    if (!a || !b || a === b) return false;
    const mine = await getMutualUids(a);
    return mine.has(b);
  }

  async function summary(peerUid, viewerProfile) {
    const p = await getUserProfile(peerUid).catch(() => null);
    if (!p || p.pendingDeletion || p.banned || !p.username) return null;
    const shares = p.showActiveStatus !== false && (!viewerProfile || viewerProfile.showActiveStatus !== false);
    return {
      uid: peerUid,
      username: p.username,
      name: [p.firstName, p.lastName].filter(Boolean).join(" "),
      photo: profilePhoto(peerUid, p),
      verified: !!((isVerificationActive && isVerificationActive(p)) || (isAdminEmail && isAdminEmail(p.email))),
      // WhatsApp-style reciprocity: if either person hides Active Status, neither sees it.
      online: shares && isOnline(peerUid),
      lastActiveAt: shares ? p.lastActiveAt || null : null,
    };
  }

  /* ---------- threads ---------- */

  async function loadInbox(uid) {
    const hit = inboxes.get(uid);
    if (hit && Date.now() - hit.at < INBOX_TTL_MS) return hit.ids;
    const snap = await db.collection("dmThreads").where("members", "array-contains", uid).limit(200).get();
    const ids = new Set();
    snap.forEach((d) => {
      ids.add(d.id);
      const cached = threads.get(d.id);
      if (!cached || (cached.updatedAt || 0) <= (d.data().updatedAt || 0)) threads.set(d.id, { id: d.id, ...d.data() });
    });
    if (inboxes.size >= 5000) inboxes.clear();
    inboxes.set(uid, { at: Date.now(), ids });
    return ids;
  }

  async function getThread(id) {
    if (threads.has(id)) return threads.get(id);
    const snap = await threadRef(id).get();
    if (!snap.exists) return null;
    const t = { id, ...snap.data() };
    threads.set(id, t);
    return t;
  }

  function touchInbox(uid, id) {
    const box = inboxes.get(uid);
    if (box) box.ids.add(id);
  }

  async function unreadSummary(uid) {
    const ids = await loadInbox(uid);
    let total = 0;
    const byPeer = {};
    for (const id of ids) {
      const t = threads.get(id);
      const n = t && t.unread ? Number(t.unread[uid]) || 0 : 0;
      if (n > 0) { total += n; byPeer[peerOf(t, uid)] = n; }
    }
    return { total, conversations: Object.keys(byPeer).length, byPeer };
  }

  const pushUnread = async (uid) => { try { emit(uid, "chat", { t: "unread", ...(await unreadSummary(uid)) }); } catch { /* the next event refreshes it */ } };

  async function getInbox(uid, viewerProfile) {
    const ids = await loadInbox(uid);
    const rows = [];
    for (const id of ids) {
      const t = threads.get(id);
      if (!t || !t.lastMessageAt) continue;
      rows.push(t);
    }
    rows.sort((a, b) => {
      const ua = (a.unread && a.unread[uid]) > 0 ? 1 : 0;
      const ub = (b.unread && b.unread[uid]) > 0 ? 1 : 0;
      return ub - ua || (b.lastMessageAt || 0) - (a.lastMessageAt || 0);
    });
    const out = [];
    for (const t of rows.slice(0, 100)) {
      const peer = await summary(peerOf(t, uid), viewerProfile);
      if (!peer) continue;
      out.push({
        peer,
        last: { text: t.lastMessageText || "", type: t.lastMessageType || "", at: t.lastMessageAt, mine: t.lastSenderUid === uid },
        unread: Number(t.unread && t.unread[uid]) || 0,
        peerReadAt: Number(t.readAt && t.readAt[peerOf(t, uid)]) || 0,
      });
    }
    return out;
  }

  async function getFriends(uid, viewerProfile, offset, limit) {
    const mutual = [...(await getMutualUids(uid))];
    const ids = await loadInbox(uid);
    const lastAt = (peer) => { const t = threads.get(threadId(uid, peer)); return ids.has(threadId(uid, peer)) && t ? t.lastMessageAt || 0 : 0; };
    mutual.sort((a, b) => lastAt(b) - lastAt(a));
    const page = mutual.slice(offset, offset + limit);
    const friends = [];
    for (const f of page) {
      const s = await summary(f, viewerProfile);
      if (s) friends.push(s);
    }
    return { friends, next: offset + limit < mutual.length ? offset + limit : null, total: mutual.length };
  }

  /* ---------- messages ---------- */

  const publicMessage = (id, m) => ({
    id,
    from: m.from,
    text: m.deleted ? "" : m.text || "",
    createdAt: m.createdAt,
    deleted: !!m.deleted,
    replyTo: m.replyTo || null,
    hasImage: !!m.hasImage && !m.deleted,
    deliveredAt: m.deliveredAt || null,
    cid: m.cid || null,
  });

  async function assertAccess(uid, peer, { needFriends = false } = {}) {
    if (!peer || peer === uid) throw fail(400, "Invalid chat.");
    const t = await getThread(threadId(uid, peer));
    const friends = await areFriends(uid, peer);
    if (needFriends && !friends) throw fail(403, "You can only message friends.");
    if (!t && !friends) throw fail(403, "You can only message friends.");
    return { t, friends };
  }

  async function getMessages(uid, peer, viewerProfile, before) {
    const { t, friends } = await assertAccess(uid, peer);
    const id = threadId(uid, peer);
    let messages;
    const cached = msgCache.get(id);
    if (!before && cached && Date.now() - cached.at < MSG_CACHE_TTL_MS) {
      messages = cached.messages;
    } else {
      let q = threadRef(id).collection("messages").orderBy("createdAt", "desc");
      if (before) q = q.startAfter(Number(before));
      const snap = await q.limit(PAGE_SIZE).get();
      messages = snap.docs.map((d) => publicMessage(d.id, d.data())).reverse();
      if (!before) {
        if (msgCache.size >= 400) msgCache.clear();
        msgCache.set(id, { at: Date.now(), messages });
      }
    }
    return {
      messages,
      hasMore: messages.length >= PAGE_SIZE,
      peer: await summary(peer, viewerProfile),
      peerReadAt: Number(t && t.readAt && t.readAt[peer]) || 0,
      canSend: friends,
    };
  }

  function validateImage(att) {
    if (!att) return null;
    const url = att.dataUrl;
    if (att.type !== "image" || typeof url !== "string" || !IMAGE_URL.test(url)) throw fail(400, "That image couldn't be read.");
    if (url.length > IMAGE_MAX_CHARS) throw fail(400, "That image is too large.");
    if (!sniffImage(url)) throw fail(400, "That doesn't look like a valid image.");
    return url;
  }

  async function send(uid, peer, { text, attachment, replyToId, cid }) {
    const { t } = await assertAccess(uid, peer, { needFriends: true });
    const peerSummary = await summary(peer, null);
    if (!peerSummary) throw fail(404, "User not found.");
    const body = String(text || "").trim();
    const image = validateImage(attachment);
    if (!body && !image) throw fail(400, "Type a message first.");
    if (body.length > MESSAGE_MAX_LEN) throw fail(400, "Message is too long.");
    const id = threadId(uid, peer);
    const cleanCid = cid ? String(cid).slice(0, 40) : null;

    const cache = msgCache.get(id);
    if (cleanCid && cache) {
      const dup = cache.messages.find((m) => m.cid === cleanCid && m.from === uid);
      if (dup) return dup; // retry of a message that already went through
    }

    let replyTo = null;
    if (replyToId) {
      let replied = cache && cache.messages.find((m) => m.id === replyToId);
      if (!replied) {
        const snap = await threadRef(id).collection("messages").doc(String(replyToId)).get();
        if (snap.exists) replied = publicMessage(snap.id, snap.data());
      }
      if (replied && !replied.deleted) {
        replyTo = { id: replied.id, from: replied.from, text: (replied.text || (replied.hasImage ? "Photo" : "")).slice(0, 200) };
      }
    }

    const now = Date.now();
    const delivered = isOnline(peer) ? now : null;
    const msgRef = threadRef(id).collection("messages").doc();
    const doc = {
      from: uid,
      text: body,
      createdAt: now,
      replyTo,
      hasImage: !!image,
      attachmentDataUrl: image || null,
      deliveredAt: delivered,
      cid: cleanCid,
      deleted: false,
    };
    await msgRef.set(doc);
    const preview = body || "Photo";
    await threadRef(id).set(
      {
        members: [uid, peer].sort(),
        lastMessageText: preview.slice(0, 120),
        lastMessageType: body ? "" : "image",
        lastMessageAt: now,
        lastSenderUid: uid,
        updatedAt: now,
        unread: { [uid]: 0, [peer]: FieldValue.increment(1) },
        readAt: { [uid]: now },
      },
      { merge: true }
    );

    const prev = t || { id, members: [uid, peer].sort(), unread: {}, readAt: {} };
    const next = {
      ...prev,
      lastMessageText: preview.slice(0, 120),
      lastMessageType: body ? "" : "image",
      lastMessageAt: now,
      lastSenderUid: uid,
      updatedAt: now,
      unread: { ...(prev.unread || {}), [uid]: 0, [peer]: (Number(prev.unread && prev.unread[peer]) || 0) + 1 },
      readAt: { ...(prev.readAt || {}), [uid]: now },
    };
    threads.set(id, next);
    touchInbox(uid, id);
    touchInbox(peer, id);

    const message = publicMessage(msgRef.id, doc);
    const c = msgCache.get(id);
    if (c) c.messages = [...c.messages, message].slice(-60);

    emit(peer, "chat", { t: "msg", peer: uid, message, last: { text: next.lastMessageText, type: next.lastMessageType, at: now } });
    emit(uid, "chat", { t: "msg", peer, message, mine: true, last: { text: next.lastMessageText, type: next.lastMessageType, at: now } });
    await pushUnread(peer);
    return message;
  }

  async function markRead(uid, peer) {
    const id = threadId(uid, peer);
    const t = await getThread(id);
    if (!t || !t.members.includes(uid)) return { ok: true, cleared: 0 };
    const n = Number(t.unread && t.unread[uid]) || 0;
    if (n <= 0) return { ok: true, cleared: 0 }; // nothing unread: no write
    const now = Date.now();
    await threadRef(id).update({ [`unread.${uid}`]: 0, [`readAt.${uid}`]: now });
    threads.set(id, { ...t, unread: { ...(t.unread || {}), [uid]: 0 }, readAt: { ...(t.readAt || {}), [uid]: now } });
    emit(peer, "chat", { t: "read", peer: uid, at: now });
    await pushUnread(uid); // keeps every open tab/device of the reader in sync
    return { ok: true, cleared: n, at: now };
  }

  async function remove(uid, peer, messageId) {
    const id = threadId(uid, peer);
    const t = await getThread(id);
    if (!t) throw fail(404, "Message not found.");
    const ref = threadRef(id).collection("messages").doc(String(messageId));
    const snap = await ref.get();
    if (!snap.exists) throw fail(404, "Message not found.");
    const m = snap.data();
    if (m.from !== uid) throw fail(403, "You can only delete your own messages.");
    if (m.deleted) return { ok: true };
    if (Date.now() - m.createdAt > DELETE_WINDOW_MS) throw fail(400, "This message can no longer be deleted.");
    await ref.update({ deleted: true, text: "", hasImage: false, attachmentDataUrl: null, replyTo: null });

    const patch = {};
    const peerUnread = Number(t.unread && t.unread[peer]) || 0;
    const peerReadAt = Number(t.readAt && t.readAt[peer]) || 0;
    if (peerUnread > 0 && m.createdAt > peerReadAt) patch[`unread.${peer}`] = FieldValue.increment(-1);
    if (m.createdAt === t.lastMessageAt) { patch.lastMessageText = ""; patch.lastMessageType = "deleted"; }
    if (Object.keys(patch).length) await threadRef(id).update(patch);

    const next = { ...t, unread: { ...(t.unread || {}) } };
    if (patch[`unread.${peer}`]) next.unread[peer] = Math.max(0, peerUnread - 1);
    if (patch.lastMessageType) { next.lastMessageText = ""; next.lastMessageType = "deleted"; }
    threads.set(id, next);
    const c = msgCache.get(id);
    if (c) c.messages = c.messages.map((x) => (x.id === messageId ? { ...x, text: "", deleted: true, hasImage: false, replyTo: null } : x));
    emit(peer, "chat", { t: "del", peer: uid, id: messageId, last: { text: next.lastMessageText, type: next.lastMessageType } });
    emit(uid, "chat", { t: "del", peer, id: messageId, mine: true, last: { text: next.lastMessageText, type: next.lastMessageType } });
    await pushUnread(peer);
    return { ok: true };
  }

  async function getImage(uid, peer, messageId) {
    await assertAccess(uid, peer);
    const snap = await threadRef(threadId(uid, peer)).collection("messages").doc(String(messageId)).get();
    if (!snap.exists) return null;
    const m = snap.data();
    if (m.deleted || !m.attachmentDataUrl) return null;
    const i = m.attachmentDataUrl.indexOf(",");
    const mime = m.attachmentDataUrl.slice(5, m.attachmentDataUrl.indexOf(";"));
    return { mime, buffer: Buffer.from(m.attachmentDataUrl.slice(i + 1), "base64") };
  }

  async function typing(uid, peer) {
    const key = `${uid}>${peer}`;
    const last = typingAt.get(key) || 0;
    if (Date.now() - last < 2000) return;
    if (typingAt.size > 5000) typingAt.clear();
    typingAt.set(key, Date.now());
    if (!isOnline(peer)) return;
    const t = threads.get(threadId(uid, peer));
    if (!t && !(await areFriends(uid, peer))) return;
    emit(peer, "chat", { t: "typing", peer: uid });
  }

  return { connect, disconnect, getInbox, getFriends, getMessages, send, markRead, remove, getImage, typing, unreadSummary, areFriends, isOnline };
}
