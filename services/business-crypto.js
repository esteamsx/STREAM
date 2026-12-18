import crypto from "node:crypto";
import { db } from "../config/firebase.js";
import { getCryptoNetworkConfig, listCryptoNetworks, TRX_USD_RATE } from "./crypto-deposits.js";
import { getSpotDepositHistory, getSpotTicker } from "./weex-readonly.js";
import { getDecryptedCredentials } from "./trading-credentials.js";
import { getAdminUid } from "./auth.js";
import { BUSINESS_CRYPTO_USD } from "./business-rules.js";
import { NGN_PER_USD } from "./paystack.js";

const PAYMENTS = "businessCryptoPayments";
const HASHES = "businessCryptoHashes";
const QUOTE_TTL_MS = 2 * 60 * 60 * 1000;
const HOLD_AFTER_MS = 24 * 60 * 60 * 1000;

function fail(message, status = 400, code) {
  throw Object.assign(new Error(message), { status, code });
}

function cleanHash(raw) {
  const hash = String(raw || "").trim();
  if (!/^[a-z0-9:_-]{16,180}$/i.test(hash)) fail("Enter a valid transaction hash.");
  return hash;
}

function normalizeChain(value) {
  return String(value || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function chainMatches(network, rowChain) {
  if (!network || !rowChain) return false;
  const actual = normalizeChain(rowChain);
  return network.chainAliases.some((alias) => {
    const wanted = normalizeChain(alias);
    return wanted === actual || actual.includes(wanted);
  });
}

async function usdRate(network) {
  if (network.asset === "BTC") {
    const result = await getSpotTicker("BTCUSDT");
    const price = Number(result && result.price);
    if (!Number.isFinite(price) || price <= 0) fail("The BTC rate is temporarily unavailable. Try another network.", 503);
    return price;
  }
  if (network.network === "TRX") return TRX_USD_RATE;
  return 1;
}

async function weexCredentials() {
  if (process.env.WEEX_API_KEY && process.env.WEEX_API_SECRET && process.env.WEEX_API_PASSPHRASE) {
    return { apiKey: process.env.WEEX_API_KEY, apiSecret: process.env.WEEX_API_SECRET, passphrase: process.env.WEEX_API_PASSPHRASE };
  }
  const adminUid = await getAdminUid().catch(() => null);
  if (!adminUid) return null;
  return getDecryptedCredentials(adminUid, "weex", "live").catch(() => null);
}

export function businessCryptoNetworks() {
  return listCryptoNetworks().map((n) => ({ id: n.id, label: n.label, network: n.network, asset: n.asset, logo: n.logo }));
}

export async function businessCryptoQuote(networkId) {
  const network = getCryptoNetworkConfig(networkId);
  if (!network) fail("Select a supported crypto network.");
  const rate = await usdRate(network);
  const decimals = network.asset === "BTC" ? 8 : 6;
  const cryptoAmount = Number((BUSINESS_CRYPTO_USD / rate).toFixed(decimals));
  return {
    networkId: network.id,
    asset: network.asset,
    network: network.network,
    amountUsd: BUSINESS_CRYPTO_USD,
    amountNgnEquivalent: Math.round(BUSINESS_CRYPTO_USD * NGN_PER_USD),
    rateUsd: rate,
    cryptoAmount,
    address: network.address,
  };
}

function publicPayment(id, p) {
  return {
    id,
    status: p.status,
    asset: p.asset,
    network: p.network,
    networkId: p.networkId,
    cryptoAmount: p.cryptoAmount,
    amountUsd: p.amountUsd,
    address: p.address,
    txHash: p.txHash || null,
    createdAt: p.createdAt,
    expiresAt: p.expiresAt,
    lastCheckedAt: p.lastCheckedAt || null,
    message: p.message || "",
    applicationSubmitted: !!p.applicationSubmitted,
  };
}

export async function createBusinessCryptoPayment(uid, networkId) {
  const quote = await businessCryptoQuote(networkId);
  const now = Date.now();
  const ref = db.collection(PAYMENTS).doc();
  const doc = {
    uid,
    kind: "new",
    status: "pending",
    networkId: quote.networkId,
    asset: quote.asset,
    network: quote.network,
    address: quote.address,
    cryptoAmount: quote.cryptoAmount,
    amountUsd: quote.amountUsd,
    createdAt: now,
    updatedAt: now,
    expiresAt: now + QUOTE_TTL_MS,
  };
  await ref.set(doc);
  return publicPayment(ref.id, doc);
}

export async function getBusinessCryptoPayment(uid, id) {
  const snap = await db.collection(PAYMENTS).doc(String(id || "")).get();
  if (!snap.exists || snap.data().uid !== uid) return null;
  return { id: snap.id, ...snap.data() };
}

export async function publicBusinessCryptoPayment(uid, id) {
  const p = await getBusinessCryptoPayment(uid, id);
  return p ? publicPayment(p.id, p) : null;
}

export async function submitBusinessCryptoHash(uid, id, rawHash) {
  const hash = cleanHash(rawHash);
  const paymentRef = db.collection(PAYMENTS).doc(String(id || ""));
  const hashRef = db.collection(HASHES).doc(crypto.createHash("sha256").update(hash.toLowerCase()).digest("hex"));
  return db.runTransaction(async (tx) => {
    const [paymentSnap, hashSnap] = await Promise.all([tx.get(paymentRef), tx.get(hashRef)]);
    if (!paymentSnap.exists || paymentSnap.data().uid !== uid) fail("Payment not found.", 404);
    const payment = paymentSnap.data();
    if (payment.status === "successful") return publicPayment(paymentSnap.id, payment);
    if (payment.txHash && payment.txHash.toLowerCase() !== hash.toLowerCase()) fail("A different transaction hash was already submitted for this payment.", 409);
    if (Date.now() > payment.expiresAt && !payment.txHash) fail("This payment quote expired. Start a new crypto payment.", 410);
    if (hashSnap.exists && hashSnap.data().paymentId !== paymentSnap.id) fail("That transaction hash was already used.", 409);
    tx.set(hashRef, { paymentId: paymentSnap.id, uid, createdAt: Date.now() });
    const next = { txHash: hash, status: "pending", submittedAt: payment.submittedAt || Date.now(), updatedAt: Date.now(), message: "Hash saved. Tap Verify payment once the transfer is confirmed." };
    tx.update(paymentRef, next);
    return publicPayment(paymentSnap.id, { ...payment, ...next });
  });
}

/* Returns { payment, settled } where settled is true only for the call that moved the payment to successful. */
export async function verifyBusinessCryptoPayment(uid, id) {
  const current = await getBusinessCryptoPayment(uid, id);
  if (!current) fail("Payment not found.", 404);
  if (current.status === "successful") return { payment: publicPayment(current.id, current), settled: false };
  if (!current.txHash) fail("Submit your transaction hash first.");
  const ref = db.collection(PAYMENTS).doc(current.id);
  const now = Date.now();
  const update = async (fields) => {
    await ref.set({ ...fields, lastCheckedAt: now, updatedAt: now }, { merge: true });
    return publicPayment(current.id, { ...current, ...fields, lastCheckedAt: now });
  };

  const credentials = await weexCredentials();
  if (!credentials) return { payment: await update({ status: "hold", message: "Crypto verification is awaiting administrator setup. Please contact customer care." }), settled: false };

  let result;
  try {
    result = await getSpotDepositHistory({ coin: current.asset, txHash: current.txHash, pageNo: 1, pageSize: 50 }, credentials);
  } catch {
    return { payment: await update({ status: "hold", message: "The deposit lookup is unavailable right now. Try again in a few minutes." }), settled: false };
  }
  const rows = Array.isArray(result && result.items) ? result.items : [];
  const row = rows.find((item) => String(item.txHash || "").toLowerCase() === current.txHash.toLowerCase());
  const waited = now - (current.submittedAt || current.createdAt);
  if (!row) {
    return {
      payment: await update({ status: waited > HOLD_AFTER_MS ? "hold" : "pending", message: waited > HOLD_AFTER_MS ? "We could not find this transaction. Contact customer care with your hash." : "The transaction has not appeared yet. Wait a few minutes and verify again." }),
      settled: false,
    };
  }
  const expected = Number(current.cryptoAmount);
  const tolerance = current.asset === "BTC" ? 0.01 : 0.000001;
  const amountOk = Number(row.amount) >= expected * (1 - tolerance);
  const addressOk = String(row.address || "").toLowerCase() === String(current.address || "").toLowerCase();
  const coinOk = String(row.coin || "").toUpperCase() === current.asset;
  const chainOk = chainMatches(getCryptoNetworkConfig(current.networkId), row.network);
  const state = Number(row.status) === 1 ? "successful" : Number(row.status) === 0 ? "pending" : "hold";
  if (state !== "successful" || !amountOk || !addressOk || !coinOk || !chainOk) {
    const mismatch = !amountOk || !addressOk || !coinOk || !chainOk;
    return {
      payment: await update({ status: state === "pending" && !mismatch ? "pending" : "hold", message: mismatch ? "The transfer does not match the required amount, address or network." : "The transfer is still confirming. Verify again shortly." }),
      settled: false,
    };
  }

  let settled = false;
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.data().uid !== uid) fail("Payment not found.", 404);
    if (snap.data().status === "successful") return;
    tx.update(ref, { status: "successful", verifiedAt: now, updatedAt: now, lastCheckedAt: now, message: "Payment confirmed." });
    settled = true;
  });
  const fresh = await getBusinessCryptoPayment(uid, id);
  return { payment: publicPayment(fresh.id, fresh), settled };
}

export async function markBusinessCryptoApplicationSubmitted(id) {
  await db.collection(PAYMENTS).doc(String(id)).set({ applicationSubmitted: true, updatedAt: Date.now() }, { merge: true });
}
