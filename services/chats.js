// ES TEAMS direct messages between friends (friends = mutual follows).
//
// Storage reuses the Customer Care design: one thread document plus a `messages` subcollection.
// Realtime is an in-memory Server-Sent-Events hub, so there are no Firestore listeners and no polling.
//
// Message status (WhatsApp rules) is derived from two per-thread watermarks, never from "is online":
//   sent       accepted by the backend
//   delivered  the recipient's device acknowledged receipt   (thread.deliveredAt[uid])
//   read       the recipient opened the conversation          (thread.readAt[uid]), shown only if
//              that recipient has Read Receipts enabled
// The Inbox preview and the open conversation both use the same watermarks, so they always agree.
//
// Firestore cost per action:
//   send 2 writes | open chat 1 query then memory | read 1 write (only if unread) | delivered ack 1 write
//   edit 1-2 | delete 1-2 | react 1 | archive 1 | disappearing timer 2 | view-once 1 transaction
//   pin / unpin 1 | inbox, unread, typing, presence: memory only after one query per user.

import { createHash } from "crypto";
import { composeFor } from "./chat-policy.js";

const MESSAGE_MAX_LEN = 2000;
const IMAGE_MAX_CHARS = 600 * 1024;
const AUDIO_MAX_CHARS = 780 * 1024;
const AUDIO_MAX_SECONDS = 180;
const EDIT_WINDOW_MS = 15 * 60 * 1000;
const DELETE_WINDOW_MS = 48 * 60 * 60 * 1000;
const PAGE_SIZE = 30;
const MSG_CACHE_TTL_MS = 10 * 60 * 1000;
const INBOX_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_STREAMS_PER_USER = 5;
const PRESENCE_FANOUT_MAX = 500;
const FRIEND_SEARCH_SCAN_MAX = 400;
const PIN_MAX = 20;
export const TTL_OPTIONS = [0, 24 * 60 * 60, 7 * 24 * 60 * 60, 90 * 24 * 60 * 60];
export const REACTIONS = ["\u{1F44D}", "\u2764\uFE0F", "\u{1F602}", "\u{1F62E}", "\u{1F622}", "\u{1F64F}"];

const IMAGE_URL = /^data:image\/(?:png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i;
const AUDIO_URL = /^data:audio\/(?:webm|ogg|mp4|mpeg|wav|x-wav|aac|x-m4a)(?:;codecs=[A-Za-z0-9.,-]+)?;base64,[A-Za-z0-9+/=]+$/i;

function bytesOf(dataUrl, n = 48) {
  const i = dataUrl.indexOf(",") + 1;
  return Buffer.from(dataUrl.slice(i, i + Math.ceil((n * 4) / 3)), "base64");
}
function sniffImage(dataUrl) {
  try {
    const b = bytesOf(dataUrl);
    if (b[0] === 0xff && b[1] === 0xd8) return true;
    if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return true;
    if (b.slice(0, 3).toString() === "GIF") return true;
    if (b.slice(0, 4).toString() === "RIFF" && b.slice(8, 12).toString() === "WEBP") return true;
  } catch { /* not an image */ }
  return false;
}
function sniffAudio(dataUrl) {
  try {
    const b = bytesOf(dataUrl);
    if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return true; // webm / matroska
    if (b.slice(0, 4).toString() === "OggS") return true;
    if (b.slice(4, 8).toString() === "ftyp") return true; // mp4 / m4a
    if (b.slice(0, 3).toString() === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return true; // mp3 / aac
    if (b.slice(0, 4).toString() === "RIFF" && b.slice(8, 12).toString() === "WAVE") return true;
  } catch { /* not audio */ }
  return false;
}

const fail = (status, message, code) => Object.assign(new Error(message), { status, code });

export function createChatsService({ db, admin, getUserProfile, getMutualUids, isVerificationActive, isAdminEmail, profilePhoto, isPremium: isPremiumDep, chargeForChatMessage }) {
  const FieldValue = admin.firestore.FieldValue;
  const threads = new Map();
  const inboxes = new Map();
  const msgCache = new Map();
  const streams = new Map();
  const typingAt = new Map();

  const isPremium = isPremiumDep || ((p) => !!p && ((isVerificationActive && isVerificationActive(p)) || (isAdminEmail && isAdminEmail(p.email))));
  const paidMessageId = (uid, cid) => createHash("sha256").update(`${uid}:${cid}`).digest("hex").slice(0, 30);

  const threadId = (a, b) => [a, b].sort().join("_");
  const threadRef = (id) => db.collection("dmThreads").doc(id);
  const msgsOf = (id) => threadRef(id).collection("messages");
  const peerOf = (t, uid) => (t.members[0] === uid ? t.members[1] : t.members[0]);
  const num = (v) => Number(v) || 0;

  /* ---------- realtime hub ---------- */

  function emit(uid, event, data) {
    const set = streams.get(uid);
    if (!set) return;
    for (const sink of set) { try { sink.send(event, data); } catch { /* closed sinks are removed on close */ } }
  }
  const isOnline = (uid) => streams.has(uid) && streams.get(uid).size > 0;
  let offlineHook = null;
  let onlineHook = null;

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
    try {
      sink.send("chat", { t: "unread", ...(await unreadSummary(uid)) });
      // Messages that arrived while this user had no connected device. The client acknowledges them,
      // which is what turns the sender's single tick into two.
      const pending = await pendingDelivery(uid);
      if (pending.length) sink.send("chat", { t: "pending", peers: pending });
    } catch { /* ignore */ }
    // Lets the call service re-present an invitation that is still waiting for this person (they were offline when it started).
    if (onlineHook) { try { onlineHook(uid, sink); } catch { /* never blocks the stream */ } }
    return true;
  }

  function disconnect(uid, sink) {
    const set = streams.get(uid);
    if (!set) return;
    set.delete(sink);
    if (set.size === 0) {
      streams.delete(uid);
      broadcastPresence(uid, sink.profile, false);
      if (offlineHook) offlineHook(uid);
    }
  }

  /* ---------- people + status rules ---------- */

  async function areFriends(a, b) {
    if (!a || !b || a === b) return false;
    return (await getMutualUids(a)).has(b);
  }

  async function loadPeer(peerUid, viewerProfile) {
    const p = await getUserProfile(peerUid).catch(() => null);
    if (!p || p.pendingDeletion || p.banned || !p.username) return null;
    const shares = p.showActiveStatus !== false && (!viewerProfile || viewerProfile.showActiveStatus !== false);
    const callsBlockedByMessagePrivacy = composeFor({ recipient: p, recipientPremium: isPremium(p), senderPremium: true }).reason === "no_one";
    return {
      profile: p,
      summary: {
        uid: peerUid,
        username: p.username,
        name: [p.firstName, p.lastName].filter(Boolean).join(" "),
        callsBlockedByMessagePrivacy,
        photo: profilePhoto(peerUid, p),
        verified: !!((isVerificationActive && isVerificationActive(p)) || (isAdminEmail && isAdminEmail(p.email))),
        // Reciprocal like WhatsApp: if either person hides Active Status, neither sees it.
        online: shares && isOnline(peerUid),
        lastActiveAt: shares ? p.lastActiveAt || null : null,
      },
    };
  }
  const summary = async (peerUid, viewerProfile) => (await loadPeer(peerUid, viewerProfile))?.summary || null;

  /* The single source of truth for ticks. `peerProfile` decides whether read state may be shown. */
  function watermarks(thread, viewerUid, peerProfile) {
    const peer = peerOf(thread, viewerUid);
    const read = num(thread.readAt && thread.readAt[peer]);
    const delivered = Math.max(num(thread.deliveredAt && thread.deliveredAt[peer]), read); // read implies delivered
    const shareRead = !peerProfile || peerProfile.readReceipts !== false;
    return { peerDeliveredAt: delivered, peerReadAt: shareRead ? read : 0 };
  }
  function statusOf(createdAt, wm) {
    if (createdAt <= wm.peerReadAt) return "read";
    if (createdAt <= wm.peerDeliveredAt) return "delivered";
    return "sent";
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
      if (!cached || num(cached.updatedAt) <= num(d.data().updatedAt)) threads.set(d.id, { id: d.id, ...d.data() });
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

  function putThread(id, patch) {
    const prev = threads.get(id) || { id, unread: {}, readAt: {}, deliveredAt: {}, archived: {}, clearedAt: {}, hiddenLast: {} };
    const next = { ...prev };
    for (const [k, v] of Object.entries(patch)) next[k] = v && typeof v === "object" && !Array.isArray(v) ? { ...(prev[k] || {}), ...v } : v;
    threads.set(id, next);
    return next;
  }
  const touchInbox = (uid, id) => { const box = inboxes.get(uid); if (box) box.ids.add(id); };

  const clearedFor = (t, uid) => num(t.clearedAt && t.clearedAt[uid]);
  const isCleared = (t, uid) => clearedFor(t, uid) >= num(t.lastMessageAt);

  async function unreadSummary(uid) {
    const ids = await loadInbox(uid);
    let total = 0;
    const byPeer = {};
    for (const id of ids) {
      const t = threads.get(id);
      const n = t && t.unread ? num(t.unread[uid]) : 0;
      if (n > 0 && !isCleared(t, uid)) { total += n; byPeer[peerOf(t, uid)] = n; }
    }
    return { total, conversations: Object.keys(byPeer).length, byPeer };
  }
  const pushUnread = async (uid) => { try { emit(uid, "chat", { t: "unread", ...(await unreadSummary(uid)) }); } catch { /* next event refreshes */ } };

  async function pendingDelivery(uid) {
    const ids = await loadInbox(uid);
    const out = [];
    for (const id of ids) {
      const t = threads.get(id);
      if (t && t.lastSenderUid && t.lastSenderUid !== uid && num(t.lastMessageAt) > num(t.deliveredAt && t.deliveredAt[uid])) out.push(peerOf(t, uid));
    }
    return out;
  }

  /* ---------- messages: shapes, visibility, previews ---------- */

  function previewOf(m) {
    if (m.deleted) return { text: "", type: "deleted" };
    if (m.kind === "call") return { text: "", type: "call", call: m.call };
    if (m.kind === "audio") return { text: "", type: "audio", dur: m.audioDur };
    if (m.kind === "image") return { text: m.viewOnce ? "" : m.text || "", type: m.viewOnce ? "viewonce" : "image" };
    return { text: String(m.text || "").slice(0, 120), type: "" };
  }

  // Raw entries are what the cache holds (never media bytes). toClient() is what a viewer receives.
  function rawFrom(id, m) {
    return {
      id, from: m.from, kind: m.kind || "text", text: m.deleted ? "" : m.text || "", createdAt: m.createdAt,
      deleted: !!m.deleted, replyTo: m.replyTo || null, editedAt: m.editedAt || null, forwarded: !!m.forwarded,
      hasImage: !!m.hasImage && !m.deleted && !m.viewedAt, hasAudio: !!m.hasAudio && !m.deleted,
      viewOnce: !!m.viewOnce && !m.deleted, viewedAt: m.viewedAt || null,
      audioDur: m.audioDur || 0, wave: m.wave || null, call: m.call || null, sys: m.sys || null,
      reactions: m.reactions || {}, expiresAt: m.expiresAt || null, cid: m.cid || null, hiddenFor: m.hiddenFor || [],
    };
  }
  function toClient(r) {
    const { hiddenFor, ...rest } = r;
    return rest;
  }
  const expired = (r, now) => !!r.expiresAt && r.expiresAt <= now;
  const visibleTo = (r, uid, thread, now) => !expired(r, now) && !r.hiddenFor.includes(uid) && r.createdAt > clearedFor(thread || {}, uid);

  function cacheMessages(id) {
    const c = msgCache.get(id);
    return c && Date.now() - c.at < MSG_CACHE_TTL_MS ? c : null;
  }
  function cachePush(id, raw) {
    const c = msgCache.get(id);
    if (c) c.messages = [...c.messages.filter((x) => x.id !== raw.id), raw].slice(-60);
  }
  function cachePatch(id, mid, patch) {
    const c = msgCache.get(id);
    if (c) c.messages = c.messages.map((x) => (x.id === mid ? { ...x, ...patch } : x));
  }
  async function purge(id, ids) {
    try { await Promise.all(ids.map((mid) => msgsOf(id).doc(mid).delete())); } catch { /* best effort; the sweeper retries */ }
  }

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
    const now = Date.now();
    let raw;
    let more;
    const cached = !before && cacheMessages(id);
    if (cached) { raw = cached.messages; more = cached.more; }
    else {
      let q = msgsOf(id).orderBy("createdAt", "desc");
      if (before) q = q.startAfter(Number(before));
      const snap = await q.limit(PAGE_SIZE).get();
      raw = snap.docs.map((d) => rawFrom(d.id, d.data())).reverse();
      more = snap.docs.length >= PAGE_SIZE;
      const dead = raw.filter((r) => expired(r, now)).map((r) => r.id);
      if (dead.length) purge(id, dead); // lazy cleanup of anything that expired but is still stored
      if (!before) { if (msgCache.size >= 400) msgCache.clear(); msgCache.set(id, { at: now, messages: raw, more }); }
    }
    const peerInfo = await loadPeer(peer, viewerProfile);
    const compose = friends ? await composeBetween(uid, peer, viewerProfile) : null;
    const wm = t ? watermarks(t, uid, peerInfo && peerInfo.profile) : { peerDeliveredAt: 0, peerReadAt: 0 };
    return {
      messages: raw.filter((r) => visibleTo(r, uid, t, now)).map(toClient),
      hasMore: more,
      peer: peerInfo && peerInfo.summary,
      ...wm,
      canSend: friends,
      compose,
      ttl: num(t && t.ttl),
      ttlBy: (t && t.ttlBy) || null,
      archived: !!(t && t.archived && t.archived[uid]),
    };
  }

  /* ---------- who can message whom, and what it costs ---------- */

  async function composeBetween(uid, peer, senderProfile) {
    const [recipient, sender] = await Promise.all([getUserProfile(peer).catch(() => null), senderProfile ? Promise.resolve(senderProfile) : getUserProfile(uid).catch(() => null)]);
    const c = composeFor({ recipient: recipient || {}, recipientPremium: isPremium(recipient), senderPremium: isPremium(sender) });
    const name = recipient ? [recipient.firstName, recipient.lastName].filter(Boolean).join(" ") || recipient.username || "" : "";
    return { ...c, name, username: (recipient && recipient.username) || "" };
  }

  async function assertMayMessage(uid, peer, senderProfile) {
    const c = await composeBetween(uid, peer, senderProfile);
    if (!c.allowed) {
      throw fail(403, c.reason === "no_one" ? `${c.name || "This person"} isn't accepting messages.` : `Only ${c.name || "Premium members"} can send message`, `chat/${c.reason}`);
    }
    return c;
  }

  async function broadcastPolicy(uid) {
    try {
      const friends = [...(await getMutualUids(uid))].slice(0, PRESENCE_FANOUT_MAX);
      for (const f of friends) {
        if (!isOnline(f)) continue;
        const c = await composeBetween(f, uid, null);
        emit(f, "chat", { t: "policy", peer: uid, compose: c });
      }
    } catch { /* best effort, the next open of the chat reads it again */ }
  }

  /* ---------- validation ---------- */

  function validateAttachment(att, viewOnce) {
    if (!att) return null;
    const url = att.dataUrl;
    if (att.type === "image") {
      if (typeof url !== "string" || !IMAGE_URL.test(url)) throw fail(400, "That image couldn't be read.");
      if (url.length > IMAGE_MAX_CHARS) throw fail(400, "That image is too large.");
      if (!sniffImage(url)) throw fail(400, "That doesn't look like a valid image.");
      return { type: "image", dataUrl: url };
    }
    if (att.type === "audio") {
      if (viewOnce) throw fail(400, "Voice messages can't be sent as view once.");
      if (typeof url !== "string" || !AUDIO_URL.test(url)) throw fail(400, "That recording couldn't be read.");
      if (url.length > AUDIO_MAX_CHARS) throw fail(400, "That recording is too long.");
      if (!sniffAudio(url)) throw fail(400, "That doesn't look like a valid recording.");
      const dur = Math.round(Number(att.duration));
      if (!(dur >= 1 && dur <= AUDIO_MAX_SECONDS)) throw fail(400, "Voice messages can be up to 3 minutes.");
      const wave = Array.isArray(att.wave) ? att.wave.slice(0, 64).map((n) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)))) : null;
      return { type: "audio", dataUrl: url, duration: dur, wave };
    }
    throw fail(400, "That attachment isn't supported.");
  }

  /* ---------- writing messages ---------- */

  async function lookupReply(id, replyToId) {
    if (!replyToId) return null;
    const cache = cacheMessages(id);
    let r = cache && cache.messages.find((m) => m.id === replyToId);
    if (!r) {
      const snap = await msgsOf(id).doc(String(replyToId)).get();
      if (snap.exists) r = rawFrom(snap.id, snap.data());
    }
    if (!r || r.deleted) return null;
    const label = r.kind === "audio" ? "Voice message" : r.kind === "image" ? (r.viewOnce ? "Photo" : r.text || "Photo") : r.text;
    return { id: r.id, from: r.from, text: String(label || "").slice(0, 200), kind: r.kind };
  }

  // Core append used by send / forward / call records.
  async function append(uid, peer, thread, fields, { unreadForPeer = true, payment = null } = {}) {
    const id = threadId(uid, peer);
    const now = Date.now();
    const ttlMs = num(thread && thread.ttl) * 1000;
    const msgRef = payment ? msgsOf(id).doc(paidMessageId(uid, payment.cid)) : msgsOf(id).doc();
    const doc = { from: uid, createdAt: now, deleted: false, kind: "text", text: "", ...fields, expiresAt: ttlMs ? now + ttlMs : null };
    if (payment) doc.charge = payment.amount;
    // `expireAt` is a real Timestamp so Firestore's own TTL policy can delete the document for free.
    if (doc.expiresAt && admin.firestore.Timestamp && admin.firestore.Timestamp.fromMillis) doc.expireAt = admin.firestore.Timestamp.fromMillis(doc.expiresAt);
    const pv = previewOf(doc);
    const prev = thread || { unread: {} };
    const patch = {
      members: [uid, peer].sort(), updatedAt: now,
      lastMessageText: pv.text, lastMessageType: pv.type, lastMessageAt: now, lastSenderUid: uid,
      lastMessageId: msgRef.id, lastExpiresAt: doc.expiresAt, lastCall: pv.call || null, lastDur: pv.dur || 0,
    };
    const writePatch = { ...patch, unread: { [uid]: 0 }, readAt: { [uid]: now }, deliveredAt: { [uid]: now } };
    if (unreadForPeer) writePatch.unread[peer] = FieldValue.increment(1);

    if (payment) {
      const paid = await chargeForChatMessage({ senderUid: uid, recipientUid: peer, amount: payment.amount, messageRef: msgRef, commit: (tx) => { tx.set(msgRef, doc); tx.set(threadRef(id), writePatch, { merge: true }); } });
      if (paid.duplicate) {
        const prior = await msgRef.get();
        return { raw: rawFrom(msgRef.id, prior.data() || doc), thread: thread || {}, duplicate: true, charged: 0, balance: null };
      }
      payment.result = paid;
    } else {
      await msgRef.set(doc);
      await threadRef(id).set(writePatch, { merge: true });
    }

    const next = putThread(id, {
      ...patch,
      unread: { [uid]: 0, [peer]: num(prev.unread && prev.unread[peer]) + (unreadForPeer ? 1 : 0) },
      readAt: { [uid]: now }, deliveredAt: { [uid]: now },
    });
    touchInbox(uid, id); touchInbox(peer, id);
    const raw = rawFrom(msgRef.id, { ...doc, hasImage: doc.kind === "image", hasAudio: doc.kind === "audio" });
    cachePush(id, raw);
    return { raw, thread: next, charged: payment && payment.result ? payment.result.spent : 0, balance: payment && payment.result ? payment.result.balance : null };
  }

  function announce(uid, peer, { raw, thread }) {
    const message = toClient(raw);
    const last = { text: thread.lastMessageText, type: thread.lastMessageType, at: thread.lastMessageAt, id: thread.lastMessageId, call: thread.lastCall, dur: thread.lastDur };
    emit(peer, "chat", { t: "msg", peer: uid, message, last });
    emit(uid, "chat", { t: "msg", peer, message, mine: true, last });
    return pushUnread(peer);
  }

  async function send(uid, peer, { text, attachment, viewOnce, replyToId, cid, forwarded = false, senderProfile = null, confirmCharge = 0 }) {
    const { t } = await assertAccess(uid, peer, { needFriends: true });
    if (!(await summary(peer, null))) throw fail(404, "User not found.");
    const policy = await assertMayMessage(uid, peer, senderProfile);
    const body = String(text || "").trim();
    const asViewOnce = !!viewOnce;
    if (asViewOnce && !(attachment && attachment.type === "image")) throw fail(400, "View once is for photos.");
    const att = validateAttachment(attachment, asViewOnce);
    if (!body && !att) throw fail(400, "Type a message first.");
    if (body.length > MESSAGE_MAX_LEN) throw fail(400, "Message is too long.");
    if (att && att.type === "audio" && body) throw fail(400, "Voice messages can't have a caption.");
    const id = threadId(uid, peer);
    const cleanCid = cid ? String(cid).slice(0, 40) : null;

    const cache = cacheMessages(id);
    if (cleanCid && cache) {
      const dup = cache.messages.find((m) => m.cid === cleanCid && m.from === uid);
      if (dup) return toClient(dup); // retry of a message that already went through
    }
    if (policy.charge > 0) {
      if (!cleanCid) throw fail(400, "This message can't be sent right now. Try again.", "chat/cid_required");
      if (Number(confirmCharge) !== policy.charge) {
        throw Object.assign(fail(402, `${policy.name || "This person"} charged you ${policy.charge} coins per message.`, "chat/payment_required"), { amount: policy.charge, peerName: policy.name });
      }
    }
    const replyTo = await lookupReply(id, replyToId);

    const fields = { text: asViewOnce ? "" : body, replyTo, cid: cleanCid, forwarded: !!forwarded };
    if (att) {
      fields.kind = att.type;
      fields.attachmentDataUrl = att.dataUrl;
      if (att.type === "image") { fields.hasImage = true; fields.viewOnce = asViewOnce; fields.viewedAt = null; }
      else { fields.hasAudio = true; fields.audioDur = att.duration; fields.wave = att.wave; }
    }
    const res = await append(uid, peer, t, fields, policy.charge > 0 ? { payment: { amount: policy.charge, cid: cleanCid } } : {});
    if (res.duplicate) return { ...toClient(res.raw), charged: 0 };
    await announce(uid, peer, res);
    return policy.charge > 0 ? { ...toClient(res.raw), charged: res.charged, balance: res.balance } : toClient(res.raw);
  }

  async function forward(uid, srcPeer, messageId, toUid, extra = {}) {
    await assertAccess(uid, srcPeer);
    const snap = await msgsOf(threadId(uid, srcPeer)).doc(String(messageId)).get();
    if (!snap.exists) throw fail(404, "Message not found.");
    const m = snap.data();
    if (m.deleted || m.viewOnce || (m.kind !== "text" && m.kind !== "image" && m.kind !== "audio")) throw fail(400, "This message can't be forwarded.");
    if (m.expiresAt && m.expiresAt <= Date.now()) throw fail(404, "Message not found.");
    const attachment = m.attachmentDataUrl
      ? (m.kind === "audio" ? { type: "audio", dataUrl: m.attachmentDataUrl, duration: m.audioDur, wave: m.wave } : { type: "image", dataUrl: m.attachmentDataUrl })
      : null;
    return send(uid, toUid, { text: m.text, attachment, forwarded: true, senderProfile: extra.senderProfile || null, confirmCharge: extra.confirmCharge || 0, cid: extra.cid || null });
  }

  async function edit(uid, peer, messageId, text) {
    const id = threadId(uid, peer);
    const { t } = await assertAccess(uid, peer);
    const ref = msgsOf(id).doc(String(messageId));
    const snap = await ref.get();
    if (!snap.exists) throw fail(404, "Message not found.");
    const m = snap.data();
    const body = String(text || "").trim();
    if (m.from !== uid) throw fail(403, "You can only edit your own messages.");
    if (m.deleted) throw fail(400, "This message was deleted.");
    if (m.kind !== "text") throw fail(400, "Only text messages can be edited.");
    if (m.expiresAt && m.expiresAt <= Date.now()) throw fail(404, "Message not found.");
    if (Date.now() - m.createdAt > EDIT_WINDOW_MS) throw fail(400, "Messages can only be edited for 15 minutes.");
    if (!body) throw fail(400, "A message can't be empty.");
    if (body.length > MESSAGE_MAX_LEN) throw fail(400, "Message is too long.");
    if (body === m.text) return { id: messageId, text: body, editedAt: m.editedAt || null };
    const editedAt = Date.now();
    await ref.update({ text: body, editedAt });
    cachePatch(id, messageId, { text: body, editedAt });
    let last = null;
    if (t && t.lastMessageId === messageId) {
      await threadRef(id).update({ lastMessageText: body.slice(0, 120) });
      putThread(id, { lastMessageText: body.slice(0, 120) });
      last = { text: body.slice(0, 120), type: "" };
    }
    emit(peer, "chat", { t: "edit", peer: uid, id: messageId, text: body, editedAt, last });
    emit(uid, "chat", { t: "edit", peer, id: messageId, text: body, editedAt, last, mine: true });
    return { id: messageId, text: body, editedAt };
  }

  async function remove(uid, peer, messageId, scope = "everyone") {
    const id = threadId(uid, peer);
    const { t } = await assertAccess(uid, peer);
    if (!t) throw fail(404, "Message not found.");
    const ref = msgsOf(id).doc(String(messageId));
    const snap = await ref.get();
    if (!snap.exists) throw fail(404, "Message not found.");
    const m = snap.data();

    if (scope === "me") {
      const hidden = Array.isArray(m.hiddenFor) ? m.hiddenFor : [];
      if (!hidden.includes(uid)) {
        await ref.update({ hiddenFor: FieldValue.arrayUnion(uid) });
        cachePatch(id, messageId, { hiddenFor: [...hidden, uid] });
      }
      if (t.lastMessageId === messageId) {
        await threadRef(id).update({ [`hiddenLast.${uid}`]: m.createdAt });
        putThread(id, { hiddenLast: { [uid]: m.createdAt } });
      }
      emit(uid, "chat", { t: "hide", peer, id: messageId });
      return { ok: true };
    }

    if (m.from !== uid) throw fail(403, "You can only delete your own messages for everyone.");
    if (m.deleted) return { ok: true };
    if (Date.now() - m.createdAt > DELETE_WINDOW_MS) throw fail(400, "This message can no longer be deleted for everyone.");
    await ref.update({ deleted: true, text: "", hasImage: false, hasAudio: false, attachmentDataUrl: null, replyTo: null, reactions: {}, viewOnce: false });

    const patch = {};
    const peerUnread = num(t.unread && t.unread[peer]);
    if (peerUnread > 0 && m.createdAt > num(t.readAt && t.readAt[peer])) patch[`unread.${peer}`] = FieldValue.increment(-1);
    const wasLast = t.lastMessageId === messageId;
    if (wasLast) { patch.lastMessageText = ""; patch.lastMessageType = "deleted"; patch.lastCall = null; }
    if (Object.keys(patch).length) await threadRef(id).update(patch);
    const local = {};
    if (patch[`unread.${peer}`]) local.unread = { [peer]: Math.max(0, peerUnread - 1) };
    if (wasLast) Object.assign(local, { lastMessageText: "", lastMessageType: "deleted", lastCall: null });
    if (Object.keys(local).length) putThread(id, local);
    cachePatch(id, messageId, { deleted: true, text: "", hasImage: false, hasAudio: false, replyTo: null, reactions: {}, viewOnce: false });
    const last = wasLast ? { text: "", type: "deleted" } : null;
    emit(peer, "chat", { t: "del", peer: uid, id: messageId, last });
    emit(uid, "chat", { t: "del", peer, id: messageId, mine: true, last });
    await pushUnread(peer);
    return { ok: true };
  }

  async function react(uid, peer, messageId, emoji) {
    const id = threadId(uid, peer);
    await assertAccess(uid, peer);
    if (emoji !== null && !REACTIONS.includes(emoji)) throw fail(400, "That reaction isn't available.");
    const ref = msgsOf(id).doc(String(messageId));
    const snap = await ref.get();
    if (!snap.exists) throw fail(404, "Message not found.");
    const m = snap.data();
    if (m.deleted || m.kind === "system" || m.kind === "call") throw fail(400, "You can't react to this message.");
    await ref.update({ [`reactions.${uid}`]: emoji === null ? FieldValue.delete() : emoji });
    const reactions = { ...(m.reactions || {}) };
    if (emoji === null) delete reactions[uid]; else reactions[uid] = emoji;
    cachePatch(id, messageId, { reactions });
    emit(peer, "chat", { t: "react", peer: uid, id: messageId, reactions });
    emit(uid, "chat", { t: "react", peer, id: messageId, reactions });
    return { reactions };
  }

  /* ---------- view once + media ---------- */

  async function viewOnce(uid, peer, messageId) {
    const id = threadId(uid, peer);
    await assertAccess(uid, peer);
    const ref = msgsOf(id).doc(String(messageId));
    const run = typeof db.runTransaction === "function"
      ? (fn) => db.runTransaction(fn)
      : (fn) => fn({ get: (r) => r.get(), update: (r, p) => r.update(p) });
    const now = Date.now();
    const out = await run(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw fail(404, "Message not found.");
      const m = snap.data();
      if (!m.viewOnce || m.kind !== "image") throw fail(400, "This isn't a view once photo.");
      if (m.from === uid) throw fail(403, "You can't open your own view once photo.");
      if (m.deleted) throw fail(410, "This message was deleted.");
      if (m.expiresAt && m.expiresAt <= now) throw fail(404, "Message not found.");
      if (m.viewedAt || !m.attachmentDataUrl) throw fail(410, "This photo has already been opened.");
      const dataUrl = m.attachmentDataUrl;
      await tx.update(ref, { viewedAt: now, viewedBy: uid, attachmentDataUrl: null, hasImage: false });
      return dataUrl;
    });
    cachePatch(id, messageId, { viewedAt: now, hasImage: false });
    emit(peer, "chat", { t: "viewed", peer: uid, id: messageId, at: now });
    emit(uid, "chat", { t: "viewed", peer, id: messageId, at: now });
    return { dataUrl: out, viewedAt: now };
  }

  async function getMedia(uid, peer, messageId) {
    await assertAccess(uid, peer);
    const snap = await msgsOf(threadId(uid, peer)).doc(String(messageId)).get();
    if (!snap.exists) return null;
    const m = snap.data();
    if (m.deleted || m.viewOnce || !m.attachmentDataUrl) return null; // view once media is never served here
    if (m.expiresAt && m.expiresAt <= Date.now()) return null;
    const t = threads.get(threadId(uid, peer));
    if ((Array.isArray(m.hiddenFor) && m.hiddenFor.includes(uid)) || m.createdAt <= clearedFor(t || {}, uid)) return null;
    const i = m.attachmentDataUrl.indexOf(",");
    const mime = m.attachmentDataUrl.slice(5, m.attachmentDataUrl.search(/[;,]/));
    return { mime, kind: m.kind, buffer: Buffer.from(m.attachmentDataUrl.slice(i + 1), "base64") };
  }

  /* ---------- receipts, typing ---------- */

  async function ack(uid, peers) {
    for (const peer of [...new Set(peers)].slice(0, 50)) {
      const id = threadId(uid, peer);
      const t = await getThread(id);
      if (!t || !t.members.includes(uid) || t.lastSenderUid === uid) continue;
      const mark = num(t.lastMessageAt);
      if (mark <= num(t.deliveredAt && t.deliveredAt[uid])) continue; // already acknowledged: no write
      await threadRef(id).update({ [`deliveredAt.${uid}`]: mark });
      putThread(id, { deliveredAt: { [uid]: mark } });
      emit(peer, "chat", { t: "delivered", peer: uid, at: mark });
    }
  }

  async function markRead(uid, peer, readerProfile) {
    const id = threadId(uid, peer);
    const t = await getThread(id);
    if (!t || !t.members.includes(uid)) return { ok: true, cleared: 0 };
    const n = num(t.unread && t.unread[uid]);
    if (n <= 0) return { ok: true, cleared: 0 }; // nothing unread: no write
    const now = Date.now();
    await threadRef(id).update({ [`unread.${uid}`]: 0, [`readAt.${uid}`]: now, [`deliveredAt.${uid}`]: now });
    putThread(id, { unread: { [uid]: 0 }, readAt: { [uid]: now }, deliveredAt: { [uid]: now } });
    if (!readerProfile || readerProfile.readReceipts !== false) emit(peer, "chat", { t: "read", peer: uid, at: now });
    else emit(peer, "chat", { t: "delivered", peer: uid, at: now }); // receipts off: the sender only learns "delivered"
    await pushUnread(uid);
    return { ok: true, cleared: n, at: now };
  }

  async function typing(uid, peer) {
    const key = `${uid}>${peer}`;
    if (Date.now() - (typingAt.get(key) || 0) < 2000) return;
    if (typingAt.size > 5000) typingAt.clear();
    typingAt.set(key, Date.now());
    if (!isOnline(peer)) return;
    if (!threads.get(threadId(uid, peer)) && !(await areFriends(uid, peer))) return;
    emit(peer, "chat", { t: "typing", peer: uid });
  }

  /* ---------- inbox, friends ---------- */

  async function getInbox(uid, viewerProfile, { archived = false } = {}) {
    const ids = await loadInbox(uid);
    const now = Date.now();
    const rows = [];
    let archivedCount = 0, archivedUnread = 0;
    for (const id of ids) {
      const t = threads.get(id);
      if (!t || !t.lastMessageAt || isCleared(t, uid)) continue;
      const isArch = !!(t.archived && t.archived[uid]);
      if (isArch && !archived) { archivedCount++; archivedUnread += num(t.unread && t.unread[uid]) > 0 ? 1 : 0; continue; }
      if (isArch !== archived) continue;
      rows.push(t);
    }
    const pinOf = (t) => (num(t.pinned && t.pinned[uid]) > 0 ? 1 : 0); // pinned chats always lead, per user
    rows.sort((a, b) => (pinOf(b) - pinOf(a)) || ((num(b.unread && b.unread[uid]) > 0) - (num(a.unread && a.unread[uid]) > 0)) || num(b.lastMessageAt) - num(a.lastMessageAt));
    const out = [];
    for (const t of rows.slice(0, 100)) {
      const info = await loadPeer(peerOf(t, uid), viewerProfile);
      if (!info) continue;
      const wm = watermarks(t, uid, info.profile);
      let last = { text: t.lastMessageText || "", type: t.lastMessageType || "", at: t.lastMessageAt, mine: t.lastSenderUid === uid, id: t.lastMessageId || null, call: t.lastCall || null, dur: t.lastDur || 0, expiresAt: t.lastExpiresAt || null };
      if (t.lastExpiresAt && t.lastExpiresAt <= now) last = { ...last, text: "", type: "expired", call: null };
      else if (num(t.hiddenLast && t.hiddenLast[uid]) === num(t.lastMessageAt)) {
        const c = cacheMessages(t.id);
        const prev = c && [...c.messages].reverse().find((r) => r.createdAt < t.lastMessageAt && visibleTo(r, uid, t, now) && r.kind !== "system");
        last = prev ? { ...last, ...previewOf(prev), at: prev.createdAt, mine: prev.from === uid, id: prev.id } : { ...last, text: "", type: "", call: null };
      }
      if (last.mine) last.status = statusOf(last.at, wm);
      out.push({ peer: info.summary, last, unread: num(t.unread && t.unread[uid]), ...wm, ttl: num(t.ttl), pinned: pinOf(t) === 1 });
    }
    return { threads: out, archived: { count: archivedCount, unread: archivedUnread } };
  }

  async function getFriends(uid, viewerProfile, offset, limit, q) {
    const mutual = [...(await getMutualUids(uid))];
    const ids = await loadInbox(uid);
    const lastAt = (peer) => { const tid = threadId(uid, peer); const t = threads.get(tid); return ids.has(tid) && t ? num(t.lastMessageAt) : 0; };
    mutual.sort((a, b) => lastAt(b) - lastAt(a));
    const needle = String(q || "").trim().toLowerCase().replace(/^@/, "");
    if (!needle) {
      const friends = [];
      for (const f of mutual.slice(offset, offset + limit)) { const s = await summary(f, viewerProfile); if (s) friends.push(s); }
      return { friends, next: offset + limit < mutual.length ? offset + limit : null, total: mutual.length };
    }
    const matches = [];
    for (const f of mutual.slice(0, FRIEND_SEARCH_SCAN_MAX)) {
      const s = await summary(f, viewerProfile);
      if (s && (s.username.toLowerCase().includes(needle) || s.name.toLowerCase().includes(needle))) matches.push(s);
    }
    matches.sort((a, b) => (a.username.toLowerCase().startsWith(needle) ? 0 : 1) - (b.username.toLowerCase().startsWith(needle) ? 0 : 1));
    return { friends: matches.slice(offset, offset + limit), next: offset + limit < matches.length ? offset + limit : null, total: matches.length };
  }

  /* ---------- per-user conversation controls ---------- */

  async function setArchived(uid, peer, on) {
    const id = threadId(uid, peer);
    const t = await getThread(id);
    if (!t || !t.members.includes(uid)) throw fail(404, "Chat not found.");
    if (!!(t.archived && t.archived[uid]) === !!on) return { ok: true };
    const unpin = !!on && num(t.pinned && t.pinned[uid]) > 0; // WhatsApp rule: archiving a chat unpins it
    await threadRef(id).update({ [`archived.${uid}`]: !!on, ...(unpin ? { [`pinned.${uid}`]: 0 } : {}) });
    putThread(id, { archived: { [uid]: !!on }, ...(unpin ? { pinned: { [uid]: 0 } } : {}) });
    emit(uid, "chat", { t: "archive", peer, on: !!on });
    return { ok: true };
  }

  /* ---------- pinned chats (per user; the Premium rule is enforced here, never only in the browser) ---------- */

  async function setPinned(uid, peer, on, profile) {
    const id = threadId(uid, peer);
    const t = await getThread(id);
    if (!t || !t.members.includes(uid) || !t.lastMessageAt || isCleared(t, uid)) throw fail(404, "Chat not found.");
    const already = num(t.pinned && t.pinned[uid]) > 0;
    if (!!on === already) return { ok: true, pinned: already };
    if (on) {
      if (t.archived && t.archived[uid]) throw fail(400, "Unarchive this chat to pin it.", "pin/archived");
      const ids = await loadInbox(uid);
      let count = 0;
      for (const x of ids) {
        const th = threads.get(x);
        if (th && num(th.pinned && th.pinned[uid]) > 0 && !isCleared(th, uid)) count++;
      }
      if (count >= 1 && !isPremium(profile)) throw fail(402, "Premium users can pin more than one chat.", "pin_premium_required");
      if (count >= PIN_MAX) throw fail(409, `You can pin up to ${PIN_MAX} chats.`, "pin_limit");
    }
    const at = on ? Date.now() : 0;
    await threadRef(id).update({ [`pinned.${uid}`]: at });
    putThread(id, { pinned: { [uid]: at } });
    emit(uid, "chat", { t: "pin", peer, on: !!on }); // other devices of this user refresh their Inbox
    return { ok: true, pinned: !!on };
  }

  async function deleteChat(uid, peer) {
    const id = threadId(uid, peer);
    const t = await getThread(id);
    if (!t || !t.members.includes(uid)) throw fail(404, "Chat not found.");
    const prev = { clearedAt: clearedFor(t, uid), archived: !!(t.archived && t.archived[uid]), unread: num(t.unread && t.unread[uid]) };
    const now = Date.now();
    await threadRef(id).update({ [`clearedAt.${uid}`]: now, [`unread.${uid}`]: 0, [`archived.${uid}`]: false, [`pinned.${uid}`]: 0 });
    putThread(id, { clearedAt: { [uid]: now }, unread: { [uid]: 0 }, archived: { [uid]: false }, pinned: { [uid]: 0 } });
    emit(uid, "chat", { t: "chatdeleted", peer });
    await pushUnread(uid);
    return { ok: true, prev };
  }

  async function restoreChat(uid, peer, prev) {
    const id = threadId(uid, peer);
    const t = await getThread(id);
    if (!t || !t.members.includes(uid)) throw fail(404, "Chat not found.");
    const clearedAt = Math.max(0, num(prev && prev.clearedAt));
    const unread = Math.max(num(t.unread && t.unread[uid]), num(prev && prev.unread));
    const archived = !!(prev && prev.archived);
    await threadRef(id).update({ [`clearedAt.${uid}`]: clearedAt, [`unread.${uid}`]: unread, [`archived.${uid}`]: archived });
    putThread(id, { clearedAt: { [uid]: clearedAt }, unread: { [uid]: unread }, archived: { [uid]: archived } });
    emit(uid, "chat", { t: "chatrestored", peer });
    await pushUnread(uid);
    return { ok: true };
  }

  async function setDisappearing(uid, peer, seconds) {
    const secs = Number(seconds);
    if (!TTL_OPTIONS.includes(secs)) throw fail(400, "That timer isn't available.");
    const { t } = await assertAccess(uid, peer, { needFriends: true });
    await assertMayMessage(uid, peer, null);
    const id = threadId(uid, peer);
    if (num(t && t.ttl) === secs) return { ttl: secs };
    const now = Date.now();
    const sys = { type: "ttl", seconds: secs, by: uid };
    const msgRef = msgsOf(id).doc();
    await msgRef.set({ from: uid, createdAt: now, kind: "system", text: "", sys, deleted: false, expiresAt: null });
    await threadRef(id).set({ members: [uid, peer].sort(), ttl: secs, ttlBy: uid, ttlAt: now, updatedAt: now }, { merge: true });
    putThread(id, { members: [uid, peer].sort(), ttl: secs, ttlBy: uid, ttlAt: now, updatedAt: now });
    const raw = rawFrom(msgRef.id, { from: uid, createdAt: now, kind: "system", sys });
    cachePush(id, raw);
    const message = toClient(raw);
    emit(peer, "chat", { t: "ttl", peer: uid, seconds: secs, by: uid, message });
    emit(uid, "chat", { t: "ttl", peer, seconds: secs, by: uid, message, mine: true });
    return { ttl: secs, message };
  }

  /* ---------- calls write their outcome into the conversation ---------- */

  async function recordCall(callerUid, calleeUid, { kind, status, duration = 0 }) {
    const t = await getThread(threadId(callerUid, calleeUid));
    const res = await append(callerUid, calleeUid, t, { kind: "call", call: { kind, status, duration } }, { unreadForPeer: status === "missed" });
    await announce(callerUid, calleeUid, res);
    return toClient(res.raw);
  }

  /* ---------- disappearing-message sweeper (the real deletion) ---------- */

  async function sweepExpired(limit = 200) {
    if (typeof db.collectionGroup !== "function") return 0;
    const snap = await db.collectionGroup("messages").where("expiresAt", "<=", Date.now()).limit(limit).get();
    let n = 0;
    for (const d of snap.docs) {
      try { await d.ref.delete(); n++; } catch { /* retried next sweep */ }
      const tid = d.ref.parent && d.ref.parent.parent && d.ref.parent.parent.id;
      if (tid) msgCache.delete(tid);
    }
    return n;
  }

  return {
    connect, disconnect, getInbox, getFriends, getMessages, send, forward, edit, remove, react, viewOnce, getMedia,
    ack, markRead, typing, unreadSummary, areFriends, isOnline, summary, setArchived, deleteChat, restoreChat,
    setDisappearing, recordCall, assertMayMessage, composeBetween, broadcastPolicy, sweepExpired, emit, setPinned,
    setOfflineHook: (fn) => { offlineHook = fn; }, setOnlineHook: (fn) => { onlineHook = fn; },
  };
}
