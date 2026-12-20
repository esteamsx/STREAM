// WhatsApp credentials live in MongoDB, written by the bot itself (its built-in MONGODB_URI support,
// keyed by phone number in the `authstates` collection). Heroku's disk is never used for sessions.
// This module only needs to *delete* a session when its deployment is deleted.
export async function clearSession(mongoUri, sessionId, { driver } = {}) {
  if (!mongoUri) return { cleared: 0, skipped: true };
  const { MongoClient } = driver || (await import("mongodb"));
  const client = new MongoClient(mongoUri, { serverSelectionTimeoutMS: 8000 });
  try {
    await client.connect();
    const res = await client.db().collection("authstates").deleteMany({ sessionId: String(sessionId) });
    return { cleared: res.deletedCount || 0, skipped: false };
  } finally {
    await client.close().catch(() => {});
  }
}
