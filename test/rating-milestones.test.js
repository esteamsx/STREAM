import test from "node:test";
import assert from "node:assert/strict";
import { createPlayerStats, evaluateMilestones, overallRatingOf } from "../services/player-stats.js";
import { createRatingMilestones, milestoneMessage } from "../services/rating-milestones.js";
import { ratingMilestoneEmailContent } from "../services/rating-milestone-email.js";
import { createFakeFirestore } from "./helpers/fake-firestore.js";

const quiet = { log() {}, warn() {}, error() {} };
const tick = () => new Promise((resolve) => setImmediate(resolve));
const seedGame = (rating, ratedGames = 40) => ({ played: ratedGames, wins: 0, losses: 0, draws: 0, rating, ratedGames, pairs: {}, recent: [] });

async function setup(seed = {}) {
  const fake = createFakeFirestore();
  for (const [uid, doc] of Object.entries(seed)) await fake.db.collection("playerStats").doc(uid).set(doc);
  const events = [];
  const stats = createPlayerStats({ db: fake.db, now: () => 1_800_000_000_000, log: quiet, onMilestones: (e) => { events.push(e); } });
  return { fake, stats, events };
}
const duel = (gameId, a, b, outcomeA) => ({ kind: "chess", gameId, reason: "checkmate", length: 30, players: [{ uid: a, outcome: outcomeA }, { uid: b, outcome: outcomeA === "win" ? "loss" : "win" }] });

test("new players start in Iron and a first game that leaves the rating at 5.0 announces nothing", async () => {
  const { stats, events, fake } = await setup();
  await stats.recordResult({ ...duel("g1", "A", "B", "win"), players: [{ uid: "A", outcome: "draw" }, { uid: "B", outcome: "draw" }] });
  await tick();
  assert.deepEqual(events, []);
  const s = await stats.getOverallStats("A");
  assert.equal(s.tier, "iron");
  assert.deepEqual(fake.raw("playerStats", "A").ratingMilestones.iron.silent, true);
});

test("crossing a threshold upward unlocks that tier once, with the new rating", async () => {
  const { stats, events, fake } = await setup({ A: { games: { chess: seedGame(5.45) } } });
  const res = await stats.recordResult(duel("g1", "A", "B", "win"));
  await tick();
  assert.equal(events.length, 1);
  assert.equal(events[0].uid, "A");
  assert.equal(events[0].unlocked[0].key, "bronze");
  assert.ok(events[0].unlocked[0].rating >= 5.5);
  assert.ok(res.unlocks.A);
  assert.ok(fake.raw("playerStats", "A").ratingMilestones.bronze.at);
  assert.equal((await stats.getOverallStats("A")).tier, "bronze");
});

test("a replayed game result cannot award or announce twice", async () => {
  const { stats, events } = await setup({ A: { games: { chess: seedGame(5.45) } } });
  await stats.recordResult(duel("g1", "A", "B", "win"));
  const again = await stats.recordResult(duel("g1", "A", "B", "win"));
  await tick();
  assert.equal(again.skipped, "duplicate");
  assert.equal(events.length, 1);
});

test("ordinary gains inside a tier do not announce anything", async () => {
  const { stats, events } = await setup({ A: { games: { chess: seedGame(6.0) } } });
  await stats.recordResult(duel("g1", "A", "B", "win"));
  await tick();
  assert.deepEqual(events, []);
});

test("falling a tier keeps history, and regaining it never announces again", async () => {
  const { stats, events, fake } = await setup({ A: { games: { chess: seedGame(5.52) } }, B: { games: { chess: seedGame(5.0) } } });
  await stats.recordResult(duel("g0", "A", "B", "win")); // silent: already Bronze
  await stats.recordResult(duel("g1", "B", "A", "win")); // A loses
  const dropped = await stats.getOverallStats("A");
  for (let i = 2; i < 8 && (await stats.getOverallStats("A")).tier === "bronze"; i++) await stats.recordResult(duel("L" + i, "B", "A", "win"));
  const low = await stats.getOverallStats("A");
  assert.equal(low.tier, "iron");
  assert.ok(low.milestones.includes("bronze"), "unlocked history is kept");
  for (let i = 20; i < 40 && (await stats.getOverallStats("A")).tier === "iron"; i++) await stats.recordResult(duel("W" + i, "A", "B", "win"));
  await tick();
  assert.equal((await stats.getOverallStats("A")).tier, "bronze");
  assert.deepEqual(events.filter((e) => e.uid === "A"), []);
  assert.ok(dropped.milestones.length >= 1 && fake.raw("playerStats", "A").ratingMilestones.bronze);
});

test("Diamond unlocks at 9.50 and stays unlocked after the rating falls", async () => {
  const { stats, events } = await setup({ A: { games: { chess: seedGame(9.49) } }, B: { games: { chess: seedGame(5.0) } } });
  assert.equal((await stats.getOverallStats("A")).diamond, false);
  await stats.recordResult(duel("g1", "A", "B", "win"));
  await tick();
  assert.equal(events[0].unlocked.at(-1).key, "diamond");
  assert.equal((await stats.getOverallStats("A")).diamond, true);
  for (let i = 0; i < 40 && (await stats.getOverallStats("A")).tier === "diamond"; i++) await stats.recordResult(duel("f" + i, "B", "A", "win"));
  const after = await stats.getOverallStats("A");
  assert.notEqual(after.tier, "diamond", "rating fell out of Diamond");
  assert.equal(after.diamond, true, "badge is permanent");
  assert.equal((await stats.getBadgeState("A")).diamond, true);
});

test("evaluateMilestones records skipped tiers and never removes records", () => {
  const out = evaluateMilestones({ gold: { at: 1, rating: 7.6 } }, 5.0, 8.6, 99);
  assert.deepEqual(out.unlocked.map((u) => u.key), ["bronze", "silver", "platinum"]);
  assert.ok(out.records.gold && out.records.iron.silent);
  const lower = evaluateMilestones(out.records, 8.6, 4.0, 100);
  assert.equal(lower.changed, false);
  assert.deepEqual(Object.keys(lower.records).sort(), Object.keys(out.records).sort());
});

test("overall rating is the rated-games weighted average of every game", () => {
  const games = { chess: seedGame(6, 10), whot: seedGame(8, 30) };
  assert.equal(overallRatingOf(games), 7.5);
  assert.equal(overallRatingOf({}), 5);
});

test("per-game ratings and counters are unchanged by milestone tracking", async () => {
  const { stats } = await setup({ A: { games: { chess: seedGame(5.45) } } });
  await stats.recordResult(duel("g1", "A", "B", "win"));
  const chess = await stats.getStats("A", "chess");
  assert.equal(chess.played, 41);
  assert.equal(chess.wins, 1);
});

test("delivery sends one in-site notification and one email per unlock", async () => {
  const notes = [], mails = [];
  const svc = createRatingMilestones({
    addNotification: async (...a) => { notes.push(a); },
    getUserProfile: async () => ({ email: "ada@example.com", firstName: "Ada", username: "ada" }),
    sendMilestoneEmail: async (m) => { mails.push(m); },
    log: quiet,
  });
  await svc.handle({ uid: "A", unlocked: [{ key: "silver", rating: 6.5 }, { key: "gold", rating: 7.51 }] });
  assert.equal(notes.length, 2);
  assert.equal(notes[0][1], "rating_milestone");
  assert.match(notes[1][2], /Gold unlocked/);
  assert.equal(mails.length, 1);
  assert.equal(mails[0].tier, "gold");
  assert.equal(mails[0].email, "ada@example.com");
});

test("Diamond and perfect 10 messages, coins credited once by the reward hook", async () => {
  const notes = [], mails = [];
  let credits = 0;
  const svc = createRatingMilestones({
    addNotification: async (...a) => { notes.push(a); },
    getUserProfile: async () => ({ email: "ada@example.com", firstName: "Ada", username: "ada" }),
    sendMilestoneEmail: async (m) => { mails.push(m); },
    creditPerfectTen: async () => { credits += 1; return { credited: true, coins: 25 }; },
    log: quiet,
  });
  await svc.handle({ uid: "A", unlocked: [{ key: "perfect10", rating: 10 }] });
  assert.equal(credits, 1);
  assert.match(notes[0][2], /25 coins/);
  assert.equal(mails[0].coins, 25);
  assert.match(milestoneMessage("diamond", 9.5), /Diamond profile badge/);
});

test("delivery failures never throw and guests are ignored", async () => {
  const svc = createRatingMilestones({
    addNotification: async () => { throw new Error("down"); },
    getUserProfile: async () => { throw new Error("down"); },
    sendMilestoneEmail: async () => { throw new Error("smtp"); },
    log: quiet,
  });
  await svc.handle({ uid: "A", unlocked: [{ key: "bronze", rating: 5.5 }] });
  assert.deepEqual(await svc.handle({ uid: "guest_1", unlocked: [{ key: "bronze", rating: 5.5 }] }), { delivered: 0 });
});

test("milestone email names the tier, rating, badge and Diamond profile badge", () => {
  const mail = ratingMilestoneEmailContent({ origin: "https://example.com", name: "Ada <b>", username: "ada", tier: "diamond", rating: 9.5 });
  assert.match(mail.subject, /Diamond/);
  assert.match(mail.html, /9\.50/);
  assert.match(mail.html, /https:\/\/example\.com\/rating-badge\/diamond\.png/);
  assert.match(mail.html, /Diamond profile badge/);
  assert.doesNotMatch(mail.html, /Ada <b>/);
  const perfect = ratingMilestoneEmailContent({ origin: "https://example.com", name: "Ada", tier: "perfect10", rating: 10, coins: 25 });
  assert.match(perfect.html, /25 free coins/);
});
