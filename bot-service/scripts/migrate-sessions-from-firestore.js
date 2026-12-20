#!/usr/bin/env node
// One-off migration: copies WhatsApp session files that the old bot service backed up in Firestore
// (botDeployments/{id}/sessionFiles) into the MongoDB database the bots now use (authstates, keyed by phone number),
// so already-paired bots reconnect on Heroku without a new pairing code.
//
//   npm i --no-save firebase-admin            (only needed for this script)
//   FIREBASE_SERVICE_ACCOUNT_KEY='{...}' BOT_SESSION_MONGODB_URI='mongodb+srv://...' \
//     node scripts/migrate-sessions-from-firestore.js            # dry run, writes nothing
//     node scripts/migrate-sessions-from-firestore.js --apply    # performs the copy
//
// It reads Firestore once per bot (a one-time cost) and never modifies or deletes anything in Firestore.
// Existing Mongo sessions are left alone unless --overwrite is given.
import { MongoClient } from "mongodb";
import { fileNameToKey } from "./session-keys.js";

const apply = process.argv.includes("--apply");
const overwrite = process.argv.includes("--overwrite");
const mongoUri = process.env.BOT_SESSION_MONGODB_URI;
const raw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
if (!mongoUri || !raw) {
  console.error("Set BOT_SESSION_MONGODB_URI and FIREBASE_SERVICE_ACCOUNT_KEY.");
  process.exit(1);
}

const { default: admin } = await import("firebase-admin").catch(() => {
  console.error("Run `npm i --no-save firebase-admin` first.");
  process.exit(1);
});
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) });
const fs = admin.firestore();

const mongo = new MongoClient(mongoUri);
await mongo.connect();
const col = mongo.db().collection("authstates");

let bots = 0, filesCopied = 0, skipped = 0;
const snap = await fs.collection("botDeployments").get();
for (const doc of snap.docs) {
  const { phoneNumber } = doc.data();
  if (!phoneNumber) continue;
  const files = await doc.ref.collection("sessionFiles").get();
  if (files.empty) { console.log(`- ${doc.id}: no saved session files, skipped`); skipped++; continue; }
  const existing = await col.countDocuments({ sessionId: String(phoneNumber) });
  if (existing && !overwrite) { console.log(`- ${doc.id}: Mongo already holds ${existing} keys for this number, skipped (use --overwrite)`); skipped++; continue; }
  let hasCreds = false;
  const ops = [];
  for (const f of files.docs) {
    const d = f.data();
    if (!d || !d.content) continue;
    const name = d.name || f.id;
    const key = fileNameToKey(name);
    if (key === "creds") hasCreds = true;
    ops.push({ updateOne: { filter: { sessionId: String(phoneNumber), key }, update: { $set: { value: Buffer.from(d.content, "base64").toString("utf8") } }, upsert: true } });
  }
  if (!hasCreds) { console.log(`- ${doc.id}: no creds.json in the backup, skipped (the bot will ask for a new pairing code)`); skipped++; continue; }
  console.log(`- ${doc.id}: ${ops.length} files -> sessionId ${String(phoneNumber).slice(0, 4)}\u2026${apply ? "" : " (dry run)"}`);
  if (apply) await col.bulkWrite(ops, { ordered: false });
  bots++; filesCopied += ops.length;
}
console.log(`${apply ? "Copied" : "Would copy"} ${filesCopied} files for ${bots} bot(s); ${skipped} skipped.`);
await mongo.close();
process.exit(0);
