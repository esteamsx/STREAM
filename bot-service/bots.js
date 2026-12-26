import crypto from "crypto";
import path from "path";
import { fileURLToPath } from "url";
import { loadConfig, bridgeTokenFor, ownerTokenFor, ramMbFor } from "./config.js";
import { HerokuClient, HerokuError } from "./heroku-api.js";
import { SourceStoreError } from "./source-store.js";
import { GitHubSourceStore } from "./github-source-store.js";
import { BotStore, ACTIVE_STATUSES, publicBot, sessionKeyFor } from "./bot-store.js";
import { deriveBotState, makeRedactor, toDisplayLines, toUserLines, userSafeError, scrubForUser, summarizeBuildFailure } from "./log-status.js";
import { clearSession } from "./session-store.js";
import { normalizePlan, serverLimitFor, planHasExpiry, freeExpiryFrom, expiryFrom, expiryInfo, rolloverDecision, sweepAction, PLAN_LABELS, DAY_MS } from "./plans.js";

const SERVICE_DIR = path.dirname(fileURLToPath(import.meta.url));
const COMMAND_BRIDGE_SOURCE = path.join(SERVICE_DIR, "command-bridge.cjs");
const COMMAND_TIMEOUT_MS = 12000;
const DEPLOY_API_KEY_SETTING = "esTeamsApiKey";
const PREPARED_TTL_MS = 10 * 60 * 1000;
const ATTEST_MAX_AGE_MS = 2 * 60 * 1000;
const USER_CONFIG_KEYS = Object.freeze({ MARK_ONLINE: "boolean", AUTO_FOLLOW_CHANNELS: "boolean", SET_PROFILE_NAME: "string" });
const LOG_CACHE_MS = 8 * 1000;

const userError = (message, status = 400) => Object.assign(new Error(message), { status });
const generic503 = () => userError("Deployments are temporarily unavailable. Please try again shortly.", 503);

function isValidPhoneNumber(raw) {
  const digits = (raw || "").toString().replace(/[^0-9]/g, "");
  return digits.length >= 7 && digits.length <= 15 ? digits : null;
}

export class BotOrchestrator {
  constructor({ config, store, heroku, sourceStore, notifier = null, clearSessionFn = clearSession, fetchImpl = globalThis.fetch, now = Date.now, log = console, bridgeSourcePath = COMMAND_BRIDGE_SOURCE } = {}) {
    this.config = config;
    this.store = store;
    this.heroku = heroku;
    this.sourceStore = sourceStore;
    this.notifier = notifier;
    this.clearSessionFn = clearSessionFn;
    this.fetch = fetchImpl;
    this.now = now;
    this.log = log;
    this.bridgeSourcePath = bridgeSourcePath;
    this.prepared = new Map();
    this.locks = new Map();
    this.inFlight = new Set();
    this.deployTimes = [];
    this.logCache = new Map();
    this.timers = [];
    this.ticking = false;
  }

  // ------------------------------------------------------------------ lifecycle
  start() {
    this.timers.push(setInterval(() => this.tick().catch((err) => this.log.error("Reconciler tick failed:", err.message)), 3000));
    // Expiry reminders, expiry enforcement and cleanup run from persisted state, so a restart never loses a deadline.
    this.timers.push(setInterval(() => this.sweepExpiry().catch((err) => this.log.error("Expiry sweep failed:", err.message)), this.config.sweepIntervalMs));
    setTimeout(() => this.sweepExpiry().catch(() => {}), 15 * 1000).unref?.();
    for (const t of this.timers) t.unref?.();
  }
  stop() { this.timers.forEach(clearInterval); this.timers = []; }
  kick() { setImmediate(() => this.tick().catch((err) => this.log.error("Reconciler kick failed:", err.message))); }

  commandBridgeAvailable() { return this.config.commandBridge; }

  // ------------------------------------------------------------------ helpers
  withLock(id, fn) {
    const prev = this.locks.get(id) || Promise.resolve();
    const run = prev.then(fn, fn);
    const tail = run.then(() => {}, () => {});
    this.locks.set(id, tail);
    tail.finally(() => { if (this.locks.get(id) === tail) this.locks.delete(id); });
    return run;
  }

  async deployApiKey() {
    return String((await this.store.getSetting(DEPLOY_API_KEY_SETTING).catch(() => null)) || "").trim();
  }

  async secretsFor(bot) {
    return [this.config.session.mongoUri, this.heroku.token, await this.deployApiKey(), bot?.appName ? bridgeTokenFor(this.config, bot.appName) : "", this.config.internalApiKey].filter(Boolean);
  }

  async redactorFor(bot) { return makeRedactor(await this.secretsFor(bot)); }

  dynoSizeFor(bot) { return Number(bot?.durationDays) >= 90 ? this.config.heroku.dynoSize90 : this.config.heroku.dynoSize; }

  /** The memory each kind of server is really given, so the website never advertises something else. */
  serverResources() { return { standardRamMb: ramMbFor(this.config.heroku.dynoSize), ninetyDayRamMb: ramMbFor(this.config.heroku.dynoSize90) }; }

  async buildConfigVars(bot) {
    const key = await this.deployApiKey();
    const vars = { PHONE_NUMBER: bot.phoneNumber, SELF_URL: bot.appUrl, ...this.config.passthroughValues, ...(bot.userConfig || {}) };
    if (this.config.session.mongoUri) vars.MONGODB_URI = this.config.session.mongoUri;
    // Each server has its own WhatsApp session. Older servers have no session_id and keep using their phone number as the key.
    if (bot.sessionId) vars.SESSION_ID = bot.sessionId;
    if (this.config.commandBridge) vars.ESTEAMS_BRIDGE_TOKEN = bridgeTokenFor(this.config, bot.appName);
    if (key) vars.ES_TEAMS_API_KEY = key;
    // Lets this one server call back into the website as its own owner only -- never as anyone else's account.
    vars.OWNER_UID = bot.uid;
    vars.OWNER_TOKEN = ownerTokenFor(this.config, bot.uid);
    // Keep Node inside the dyno's memory: without a limit it can grow into swap and stop answering.
    vars.NODE_OPTIONS = `--max-old-space-size=${Math.floor(ramMbFor(this.dynoSizeFor(bot)) * 0.7)}`;
    return vars;
  }

  sessionStorageReady() { return !!this.config.session.mongoUri || this.config.session.allowEphemeral; }

  // ------------------------------------------------------------------ public operations
  retentionMs() { return this.config.expiredRetentionMs; }
  #sweepOptions() { return { retentionMs: this.retentionMs(), paidExpiryFrom: this.config.paidExpiryFrom }; }

  /** Adds the derived (never stored) expiry/plan view and removes internal detail from user-facing text. */
  decorate(bot, { admin = false } = {}) {
    const info = expiryInfo(bot, this.now(), { retentionMs: this.retentionMs() });
    const extra = { planLabel: PLAN_LABELS[normalizePlan(bot.planTier)] || "Free", expiry: info, mode: this.#mode(bot, info) };
    const pub = publicBot(bot, { admin, extra });
    if (!admin && pub.lastError) pub.lastError = userSafeError(pub.lastError, [bot.appName]);
    return pub;
  }

  /** Lifecycle for the dashboard, kept apart from the subscription/expiry state. */
  #mode(bot, info) {
    if (info.state === "expired") return "expired";
    return bot.status;
  }

  async deployBot(uid, { phoneNumber } = {}, { plan = "free", isAdmin = false, durationDays = null } = {}) {
    const cleanNumber = isValidPhoneNumber(phoneNumber);
    if (!cleanNumber) throw userError("Enter a valid phone number, digits only (with country code, no + or spaces).");
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(String(uid || ""))) throw userError("Invalid account.", 400);
    const effectivePlan = isAdmin ? "admin" : normalizePlan(plan);

    if (!this.heroku.usable) { this.log.error("Deploy refused: Heroku credentials are not usable."); throw generic503(); }
    if (!this.sessionStorageReady()) { this.log.error("Deploy refused: BOT_SESSION_MONGODB_URI is not set, so WhatsApp sessions could not be persisted."); throw generic503(); }
    const active = await this.#latestSource();
    if (!active || !this.sourceStore.storageStatus().ready) {
      this.log.error("Deploy refused: no validated GitHub bot repository is configured.");
      throw userError("Server creation is temporarily unavailable while hosting is being set up. Please try again later.", 503);
    }

    const cutoff = this.now() - 3600 * 1000;
    this.deployTimes = this.deployTimes.filter((t) => t > cutoff);
    if (this.deployTimes.length >= this.config.deploysPerHour) throw userError("Too many servers were started recently. Please try again later.", 429);

    const id = crypto.randomBytes(12).toString("base64url");
    try {
      await this.store.createDeployment({ id, uid, phoneNumber: cleanNumber, plan: effectivePlan, limit: serverLimitFor(effectivePlan), maxActive: this.config.maxActiveBots, sourceVersion: active, durationDays: effectivePlan === "premium" ? durationDays : null });
    } catch (err) {
      if (err.code) throw userError(err.message, err.code === "global_cap" ? 503 : 400);
      this.log.error("Could not record deployment:", err.message);
      throw userError("Could not start the server. Please try again.", 500);
    }
    this.deployTimes.push(this.now());
    await this.store.audit({ actor: uid, actorRole: isAdmin ? "admin" : "user", action: "server.create", targetType: "server", targetId: id, ownerUid: uid, detail: { plan: effectivePlan, sourceVersion: active.versionNo } }).catch(() => {});
    this.kick();
    return { id };
  }

  /** The saved repository at its newest commit. Only new deployments and redeploys move it; running builds stay pinned. */
  async #latestSource() {
    if (typeof this.sourceStore.refresh !== "function") return this.sourceStore.getActiveSourceVersion();
    try { return await this.sourceStore.refresh(); } catch (err) {
      this.log.error("Could not fetch the latest bot source from GitHub:", err.message);
      throw userError("Could not fetch the latest bot files right now. Please try again in a minute.", 503);
    }
  }

  #deployPrechecks() {
    if (!this.heroku.usable) { this.log.error("Deploy refused: Heroku credentials are not usable."); throw generic503(); }
    if (!this.sessionStorageReady()) { this.log.error("Deploy refused: BOT_SESSION_MONGODB_URI is not set, so WhatsApp sessions could not be persisted."); throw generic503(); }
  }

  /** Buys a server slot. No number, no name from the user, nothing is built yet. */
  async createServerSlot(uid, { plan = "free", isAdmin = false, durationDays = null } = {}) {
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(String(uid || ""))) throw userError("Invalid account.", 400);
    const effectivePlan = isAdmin ? "admin" : normalizePlan(plan);
    const id = crypto.randomBytes(12).toString("base64url");
    let slot;
    try {
      slot = await this.store.createSlot({ id, uid, plan: effectivePlan, limit: serverLimitFor(effectivePlan), durationDays: effectivePlan === "premium" ? durationDays : null });
    } catch (err) {
      if (err.code) throw userError(err.message, 400);
      this.log.error("Could not create server slot:", err.message);
      throw userError("Could not add the server. Please try again.", 500);
    }
    await this.store.audit({ actor: uid, actorRole: isAdmin ? "admin" : "user", action: "server.slot_create", targetType: "server", targetId: id, ownerUid: uid, detail: { plan: effectivePlan, serverNo: slot.serverNo } }).catch(() => {});
    return { id, serverNo: slot.serverNo, name: `Server ${slot.serverNo}` };
  }

  /** Deploys a WhatsApp bot onto one owned, empty slot with the given number. */
  async deployToServer(uid, id, { phoneNumber } = {}, { isAdmin = false } = {}) {
    const cleanNumber = isValidPhoneNumber(phoneNumber);
    if (!cleanNumber) throw userError("Enter a valid phone number, digits only (with country code, no + or spaces).");
    const bot = await this.getOwned(uid, id);
    this.#assertUsable(bot);
    if (bot.phase !== "empty" || bot.phoneNumber) throw userError("This server already has a bot on it. Use Re-pair, or unlink it to use another number.");
    this.#deployPrechecks();
    const active = await this.#latestSource();
    if (!active || !this.sourceStore.storageStatus().ready) {
      this.log.error("Deploy refused: no validated GitHub bot repository is configured.");
      throw userError("Deployment is temporarily unavailable while hosting is being set up. Please try again later.", 503);
    }
    const cutoff = this.now() - 3600 * 1000;
    this.deployTimes = this.deployTimes.filter((t) => t > cutoff);
    if (this.deployTimes.length >= this.config.deploysPerHour) throw userError("Too many servers were started recently. Please try again later.", 429);
    let assigned;
    try {
      assigned = await this.withLock(id, () => this.store.assignNumber(id, uid, { phoneNumber: cleanNumber, maxActive: this.config.maxActiveBots, sourceVersion: active }));
    } catch (err) {
      if (err.code) throw userError(err.message, err.code === "global_cap" ? 503 : err.code === "not_found" ? 404 : 400);
      this.log.error("Could not start deployment:", err.message);
      throw userError("Could not start the deployment. Please try again.", 500);
    }
    this.deployTimes.push(this.now());
    await this.#audit(assigned, uid, isAdmin ? "admin" : "user", "server.deploy", { sourceVersion: active.versionNo });
    this.kick();
    return { id, name: `Server ${assigned.serverNo}` };
  }

  /**
   * Re-pair: clears THIS server's saved WhatsApp session on purpose and restarts it so it shows a fresh pairing code.
   * Limited to 3 per server per hour; WhatsApp flags numbers that are linked over and over.
   */
  async repairBot(uid, id) {
    const bot = await this.getOwned(uid, id);
    return this.withLock(id, async () => {
      const cur = await this.store.get(id);
      this.#assertUsable(cur);
      if (!cur.phoneNumber || cur.phase === "empty") throw userError("Choose a WhatsApp number in Deployment first.");
      const since = this.now() - 3600 * 1000;
      const recent = (await this.store.listAudit({ targetId: id, actions: ["server.repair"], limit: 10 })).filter((a) => a.at >= since).length;
      if (recent >= 3) throw userError("This server was re-paired 3 times in the last hour. Wait a while before linking again to protect your number.", 429);
      try { await this.clearSessionFn(this.config.session.mongoUri, sessionKeyFor(cur)); }
      catch (err) { this.log.error(`Could not clear stored session for ${id}:`, err.message); throw userError("Could not clear the saved session. Please try again.", 500); }
      await this.#restart(id, uid, "user", { action: "server.repair", force: false });
      return { ok: true };
    });
  }

  /** Unlinks the number from a server (session cleared, app stopped) so the slot can be used with another number. */
  async unlinkBot(uid, id) {
    const bot = await this.getOwned(uid, id);
    return this.withLock(id, async () => {
      const cur = await this.store.get(id);
      if (!cur.phoneNumber || cur.phase === "empty") throw userError("This server has no number linked.");
      await this.#scaleDown(cur);
      try { await this.clearSessionFn(this.config.session.mongoUri, sessionKeyFor(cur)); }
      catch (err) { this.log.error(`Could not clear stored session for ${id}:`, err.message); throw userError("Could not clear the saved session. Please try again.", 500); }
      this.#clearLogCache(id);
      await this.store.update(id, { phoneNumber: null, status: "unassigned", phase: "empty", pairingCode: null, pairingCodeAt: null, connectedAt: null, lastError: null, stoppedByUser: false, repairCount: 0, autoRestartDisabled: false, attempts: 0, nextCheckAt: 8.64e15, phaseStartedAt: this.now() });
      await this.#audit(cur, uid, "user", "server.unlink");
      return { ok: true };
    });
  }

  async getOwned(uid, id) {
    const bot = await this.store.get(id);
    // Same answer for "not yours" and "does not exist": ids cannot be probed.
    if (!bot || bot.uid !== uid) throw userError("Server not found.", 404);
    return bot;
  }
  async getAny(id) {
    const bot = await this.store.get(id);
    if (!bot) throw userError("Server not found.", 404);
    return bot;
  }

  async listBotsForUser(uid, plan = null) {
    if (plan) await this.syncPlanForUid(uid, plan, { actor: "system" });
    return this.#byServerNo(await this.store.listForUid(uid)).map((b) => this.decorate(b));
  }
  /** Server 1, Server 2, ... in number order (rows without a number, if any, go last). */
  #byServerNo(rows) { return [...rows].sort((a, b) => (a.serverNo ?? 1e9) - (b.serverNo ?? 1e9) || a.createdAt - b.createdAt); }
  async adminListBotsForUser(uid) { return this.#byServerNo(await this.store.listForUid(uid)).map((b) => this.decorate(b, { admin: true })); }
  async adminListDeployingUsers() { return this.store.adminUserSummary(); }
  countActiveBots() { return this.store.countActive(); }
  countBotsForUser(uid) { return this.store.countForUid(uid); }

  async capInfo(uid, plan, isAdmin = false) {
    const effective = isAdmin ? "admin" : normalizePlan(plan);
    const [active, mine] = await Promise.all([this.store.countActive(), this.store.countForUid(uid)]);
    return { active, max: this.config.maxActiveBots, mine, maxMine: serverLimitFor(effective), plan: effective, planLabel: PLAN_LABELS[effective], isAdmin: !!isAdmin };
  }

  async getBotStatus(uid, id, plan = null) {
    if (plan) await this.syncPlanForUid(uid, plan, { actor: "system" });
    const bot = await this.getOwned(uid, id);
    return { ...this.decorate(bot), logs: await this.logsFor(bot) };
  }

  async logsFor(bot, { admin = false } = {}) {
    if (!bot.appName || !this.heroku.usable) return bot.lastError ? [{ t: "err", l: admin ? bot.lastError : userSafeError(bot.lastError) }] : [];
    const key = `${bot.id}:${admin ? "a" : "u"}`;
    const cached = this.logCache.get(key);
    if (cached && this.now() - cached.at < LOG_CACHE_MS) return cached.lines;
    try {
      const raw = await this.heroku.fetchLogLines(bot.appName, 400);
      const redact = await this.redactorFor(bot);
      const lines = admin ? toDisplayLines(raw, redact) : toUserLines(raw, { redact, literals: [bot.appName] });
      this.logCache.set(key, { at: this.now(), lines });
      return lines;
    } catch {
      return cached ? cached.lines : [];
    }
  }
  async adminLogs(id) { const bot = await this.getAny(id); return { logs: await this.logsFor(bot, { admin: true }) }; }

  #clearLogCache(id) { this.logCache.delete(`${id}:u`); this.logCache.delete(`${id}:a`); }

  async #audit(bot, actor, role, action, detail = {}) {
    try { await this.store.audit({ actor, actorRole: role, action, targetType: "server", targetId: bot.id, ownerUid: bot.uid, detail }); }
    catch (err) { this.log.error("Audit write failed:", err.message); }
  }

  #assertUsable(bot) {
    if (bot.expiredAt && planHasExpiry(bot)) throw userError("This server has expired. Create a new claim to provision it again.", 403);
  }

  stopBot(uid, id) { return this.getOwned(uid, id).then((b) => this.withLock(id, () => this.#stop(b.id, uid, "user"))); }
  startBot(uid, id) { return this.getOwned(uid, id).then((b) => this.withLock(id, () => this.#start(b.id, uid, "user"))); }
  restartBot(uid, id) { return this.getOwned(uid, id).then((b) => this.withLock(id, () => this.#restart(b.id, uid, "user"))); }
  redeployBot(uid, id) { return this.getOwned(uid, id).then((b) => this.withLock(id, () => this.#redeploy(b.id, uid, "user"))); }
  deleteBot(uid, id) { return this.getOwned(uid, id).then((b) => this.withLock(id, () => this.#delete(b.id, uid, "user"))); }
  adminStopBot(id, adminId = "admin") { return this.getAny(id).then((b) => this.withLock(id, () => this.#stop(b.id, adminId, "admin"))); }
  adminRestartBot(id, adminId = "admin") { return this.getAny(id).then((b) => this.withLock(id, () => this.#restart(b.id, adminId, "admin", { force: true }))); }
  adminDeleteBot(id, adminId = "admin") { return this.getAny(id).then((b) => this.withLock(id, () => this.#delete(b.id, adminId, "admin"))); }

  /** Only the allow-listed settings can ever be set; values are validated and applied to the Heroku app on the next restart. */
  async updateUserConfig(uid, id, input) {
    const bot = await this.getOwned(uid, id);
    const next = { ...(bot.userConfig || {}) };
    for (const [key, type] of Object.entries(USER_CONFIG_KEYS)) {
      if (!(key in (input || {}))) continue;
      const v = input[key];
      if (v === null || v === "") { delete next[key]; continue; }
      if (type === "boolean") { if (typeof v !== "boolean") throw userError(`${key} must be on or off.`); next[key] = v ? "true" : "false"; }
      else {
        const s = String(v).replace(/[\u0000-\u001f\u007f]/g, "").trim();
        if (!s || s.length > 40) throw userError("Profile name must be 1-40 characters.");
        next[key] = s;
      }
    }
    await this.store.update(bot.id, { userConfig: next });
    await this.#audit(bot, uid, "user", "server.settings", { keys: Object.keys(input || {}).filter((k) => k in USER_CONFIG_KEYS) });
    return { ok: true, config: this.#publicConfig(next), appliesOnRestart: true };
  }
  #publicConfig(cfg) {
    const out = {};
    for (const [k, t] of Object.entries(USER_CONFIG_KEYS)) if (cfg && cfg[k] != null) out[k] = t === "boolean" ? cfg[k] === "true" : cfg[k];
    return out;
  }
  async getUserConfig(uid, id) { const bot = await this.getOwned(uid, id); return { config: this.#publicConfig(bot.userConfig) }; }

  async getActivity(uid, id) {
    const bot = await this.getOwned(uid, id);
    const rows = await this.store.listAudit({ targetType: "server", targetId: bot.id, limit: 60 });
    return { events: rows.map((r) => ({ at: r.at, title: activityTitle(r.action, r.detail, r.actorRole) })).filter((e) => e.title) };
  }

  async #heroku(fn) {
    try { return await fn(); }
    catch (err) {
      if (err instanceof HerokuError) {
        if (err.code === "auth_expired" || err.code === "auth_missing") throw generic503();
        if (err.code === "rate_limited" || err.code === "unavailable") throw userError("The hosting provider is busy right now. Please try again in a moment.", 503);
      }
      throw err;
    }
  }

  async #scaleDown(bot) {
    if (bot.appName && bot.releaseId && bot.phase !== "failed") {
      await this.#heroku(() => this.heroku.updateFormation(bot.appName, "web", { quantity: 0 }).catch((err) => { if (!(err instanceof HerokuError && err.code === "not_found")) throw err; }));
    }
  }

  async #stop(id, actor, role) {
    const bot = await this.store.get(id);
    if (!bot) throw userError("Server not found.", 404);
    if (bot.phase === "empty") throw userError("Nothing is deployed on this server yet.");
    await this.#scaleDown(bot);
    await this.store.update(id, { status: "stopped", phase: "stopped", stoppedByUser: true, pairingCode: null, pairingCodeAt: null, nextCheckAt: this.now() + 3600 * 1000 });
    this.#clearLogCache(id);
    await this.#audit(bot, actor, role, "server.stop");
    return { ok: true };
  }

  async #start(id, actor, role) {
    const bot = await this.store.get(id);
    if (!bot) throw userError("Server not found.", 404);
    if (ACTIVE_STATUSES.includes(bot.status) && bot.phase !== "stopped") throw userError("This server is already running.");
    return this.#restart(id, actor, role, { action: "server.start" });
  }

  async #restart(id, actor, role, { action = "server.restart", force = false } = {}) {
    const bot = await this.store.get(id);
    if (!bot) throw userError("Server not found.", 404);
    if (!force) this.#assertUsable(bot);
    if (bot.phase === "empty" || !bot.phoneNumber) throw userError("Choose a WhatsApp number in Deployment first.");
    if (!this.heroku.usable) throw generic503();
    const now = this.now();
    const fresh = { stoppedByUser: false, lastError: null, pairingCode: null, pairingCodeAt: null, repairCount: 0, autoRestartDisabled: false, attempts: 0, phaseStartedAt: now, nextCheckAt: now };
    this.#clearLogCache(id);

    // A restart never rebuilds from a newer source: that is an explicit "redeploy". It only builds if nothing was ever released.
    if (!bot.appName || !bot.releaseId) {
      await this.store.update(id, { ...fresh, status: "downloading", phase: "prepare" });
    } else {
      await this.#heroku(async () => {
        await this.heroku.setConfigVars(bot.appName, await this.buildConfigVars(bot)); // applies a changed deploy API key / settings
        const running = await this.heroku.listDynos(bot.appName).catch(() => []);
        await this.heroku.updateFormation(bot.appName, "web", { quantity: 1, size: this.dynoSizeFor(bot) });
        if (Array.isArray(running) && running.some((d) => d.type === "web")) await this.heroku.restartDynos(bot.appName);
      });
      await this.store.update(id, { ...fresh, status: "starting", phase: "running", nextCheckAt: now + 8000 });
    }
    await this.#audit(bot, actor, role, action);
    this.kick();
    return { ok: true };
  }

  /** Explicit rebuild from the CURRENTLY ACTIVE source version. Never happens automatically. */
  async #redeploy(id, actor, role) {
    const bot = await this.store.get(id);
    if (!bot) throw userError("Server not found.", 404);
    this.#assertUsable(bot);
    if (bot.phase === "empty" || !bot.phoneNumber) throw userError("Choose a WhatsApp number in Deployment first.");
    if (!this.heroku.usable) throw generic503();
    const active = await this.#latestSource();
    if (!active) throw userError("There is no bot source available to redeploy right now. Please try again later.", 503);
    const now = this.now();
    this.#clearLogCache(id);
    await this.store.update(id, { status: "downloading", phase: "prepare", stoppedByUser: false, lastError: null, pairingCode: null, pairingCodeAt: null, repairCount: 0, autoRestartDisabled: false, attempts: 0, sourceVersionId: active.id, sourceVersionNo: active.versionNo, phaseStartedAt: now, nextCheckAt: now });
    await this.#audit(bot, actor, role, "server.redeploy", { sourceVersion: active.versionNo });
    this.kick();
    return { ok: true };
  }

  async #delete(id, actor, role) {
    const bot = await this.store.get(id);
    if (!bot) throw userError("Server not found.", 404);
    if (bot.appName) await this.#heroku(() => this.heroku.deleteApp(bot.appName));
    try { const key = sessionKeyFor(bot); if (key) await this.clearSessionFn(this.config.session.mongoUri, key); }
    catch (err) { this.log.error(`Could not clear stored session for ${id}:`, err.message); }
    await this.store.delete(id);
    this.#clearLogCache(id);
    await this.#audit(bot, actor, role, "server.delete");
    return { ok: true };
  }

  // ------------------------------------------------------------------ plans
  /** Re-reads the owner's plan as observed by the site. Upgrading removes the clock; falling back to Free starts one. */
  async syncPlanForUid(uid, plan, { actor = "system" } = {}) {
    const effective = normalizePlan(plan);
    const bots = await this.store.listForUid(uid);
    let changed = 0;
    for (const bot of bots) {
      if (Number(bot.durationDays) > 0) continue;
      if (bot.planTier === effective) { continue; }
      await this.store.withBotLock(bot.id, async (client, locked) => {
        if (locked.planTier === effective) return;
        const patch = { planTier: effective, planSyncedAt: this.now() };
        if (planHasExpiry(effective) && !locked.expiresAt && locked.activatedAt) patch.expiresAt = freeExpiryFrom(this.now());
        if (!planHasExpiry(effective)) { patch.expiresAt = null; patch.expiredAt = null; }
        await this.store.updateInTx(client, locked.id, patch);
        await this.store.audit({ actor, actorRole: "system", action: "server.plan_changed", targetType: "server", targetId: locked.id, ownerUid: uid, detail: { from: locked.planTier, to: effective } }, client);
        changed++;
      });
    }
    return { changed };
  }

  async syncPlans(map) {
    let changed = 0;
    for (const [uid, plan] of Object.entries(map || {}).slice(0, 1000)) {
      if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) continue;
      changed += (await this.syncPlanForUid(uid, plan, { actor: "plan-sync" })).changed;
    }
    return { changed };
  }

  // ------------------------------------------------------------------ rollover
  verifyAttestation({ uid, id, nonce, issuedAt, sig }) {
    const age = Math.abs(this.now() - Number(issuedAt));
    if (!/^[A-Za-z0-9_-]{16,64}$/.test(String(nonce || "")) || !Number.isFinite(age) || age > ATTEST_MAX_AGE_MS) return false;
    const expected = crypto.createHmac("sha256", String(this.config.internalApiKey)).update(`rollover|${uid}|${id}|${nonce}|${Number(issuedAt)}`).digest();
    let given;
    try { given = Buffer.from(String(sig || ""), "hex"); } catch { return false; }
    return given.length === expected.length && crypto.timingSafeEqual(given, expected);
  }

  /** Eligibility check for the site (before it asks the user to solve a challenge). */
  async rolloverStatus(uid, id) {
    const bot = await this.getOwned(uid, id);
    const d = rolloverDecision(bot, this.now(), { retentionMs: this.retentionMs() });
    return { eligible: d.ok, code: d.ok ? null : d.code, message: d.ok ? null : d.message };
  }

  async rolloverBot(uid, id, attestation) {
    await this.getOwned(uid, id);
    // The site has already verified ALTCHA; this signed, single-use attestation proves it to this service as well,
    // bound to this user, this server and this action, so the endpoint cannot be driven directly.
    if (!this.verifyAttestation({ uid, id, ...(attestation || {}) })) throw userError("Verification failed. Please try again.", 403);
    if (!(await this.store.consumeNonce(String(attestation.nonce)))) throw userError("That verification was already used. Please try again.", 403);

    const now = this.now();
    const result = await this.store.withBotLock(id, async (client, bot) => {
      if (bot.uid !== uid) throw userError("Server not found.", 404);
      const d = rolloverDecision(bot, now, { retentionMs: this.retentionMs() });
      if (!d.ok) throw userError(d.message, 409);
      await this.store.updateInTx(client, id, { expiresAt: d.newExpiresAt, expiredAt: null, rolloverCount: (bot.rolloverCount || 0) + 1, lastRolloverAt: now });
      await this.store.audit({ actor: uid, actorRole: "user", action: d.reactivation ? "server.reactivate" : "server.rollover", targetType: "server", targetId: id, ownerUid: uid, detail: { newExpiresAt: d.newExpiresAt } }, client);
      return { expiresAt: d.newExpiresAt, reactivation: d.reactivation };
    });
    if (!result) throw userError("Server not found.", 404);
    if (result.reactivation) { try { await this.withLock(id, () => this.#restart(id, uid, "user", { action: "server.start" })); } catch (err) { this.log.warn(`Reactivated ${id} but could not restart it yet: ${err.message}`); } }
    return { ok: true, expiresAt: result.expiresAt, reactivated: result.reactivation };
  }

  // ------------------------------------------------------------------ expiry sweep + notifications
  async sweepExpiry() {
    if (this.sweeping) return { skipped: true };
    this.sweeping = true;
    const summary = { reminded: 0, expired: 0, deleted: 0 };
    try {
      const now = this.now();
      for (const bot of await this.store.listExpiring(300)) {
        const action = sweepAction(bot, now, this.#sweepOptions());
        try {
          if (action === "remind") summary.reminded += (await this.#notify(bot, "expiry_reminder")) ? 1 : 0;
          else if (action === "expire") summary.expired += (await this.#expire(bot.id)) ? 1 : 0;
          else if (action === "delete") summary.deleted += (await this.withLock(bot.id, () => this.#autoDelete(bot.id))) ? 1 : 0;
          if (action === "expire" && !(Number(bot.durationDays) > 0)) await this.#notify(await this.store.get(bot.id), "expired");
        } catch (err) { this.log.error(`Expiry handling failed for ${bot.id}:`, err.message); }
      }
    } finally { this.sweeping = false; }
    return summary;
  }

  /** Enforcement, not cosmetics: the Heroku dyno is scaled to zero and the state is persisted. The WhatsApp session is kept for the retention period. */
  async #expire(id) {
    return this.withLock(id, async () => {
      const done = await this.store.withBotLock(id, async (client, bot) => {
        if (sweepAction(bot, this.now(), this.#sweepOptions()) !== "expire") return null;
        await this.store.updateInTx(client, id, { expiredAt: this.now(), status: "stopped", phase: "stopped", pairingCode: null, pairingCodeAt: null, nextCheckAt: this.now() + 3600 * 1000 });
        await this.store.audit({ actor: "system", actorRole: "system", action: "server.expired", targetType: "server", targetId: id, ownerUid: bot.uid, detail: { expiresAt: bot.expiresAt } }, client);
        return bot;
      });
      if (!done) return false;
      try { await this.#scaleDown(done); } catch (err) { this.log.error(`Could not stop expired server ${id}:`, err.message); throw err; }
      this.#clearLogCache(id);
      return true;
    });
  }

  async #autoDelete(id) {
    const bot = await this.store.get(id);
    if (!bot || sweepAction(bot, this.now(), this.#sweepOptions()) !== "delete") return false;
    await this.#delete(id, "system", "system");
    return true;
  }

  async #notify(bot, kind) {
    if (!bot || !this.notifier) return false;
    const cycle = Number(bot.expiresAt);
    if (!(await this.store.claimNotification(bot.id, kind, cycle))) return false;
    try {
      const deleteAt = this.retentionMs() > 0 ? cycle + this.retentionMs() : null;
      const res = await this.notifier({ uid: bot.uid, kind, serverId: bot.id, serverName: bot.label, expiresAt: cycle, deleteAt });
      await this.store.finishNotification(bot.id, kind, cycle, true);
      return res !== false;
    } catch (err) {
      await this.store.finishNotification(bot.id, kind, cycle, false, err.message);
      this.log.warn(`Could not send ${kind} email for ${bot.id}: ${err.message}`);
      return false;
    }
  }

  // ------------------------------------------------------------------ reconciler
  async tick() {
    if (this.ticking) return;
    this.ticking = true;
    try {
      if (!this.heroku.usable) return;
      const due = await this.store.claimDue(this.now(), 4, 90 * 1000);
      await Promise.all(due.map((bot) => this.withLock(bot.id, () => this.#runBot(bot.id))));
    } finally {
      this.ticking = false;
    }
  }

  async #runBot(id) {
    if (this.inFlight.has(id)) return;
    this.inFlight.add(id);
    try {
      for (let hops = 0; hops < 8; hops++) {
        const bot = await this.store.get(id);
        if (!bot || ["failed", "stopped", "empty"].includes(bot.phase) || bot.stoppedByUser) return;
        if (bot.nextCheckAt > this.now() + 1500 && hops > 0) return;
        let outcome;
        try {
          outcome = await this.#advance(bot);
        } catch (err) {
          await this.#handleError(bot, err);
          return;
        }
        if (!outcome || !outcome.again) return;
      }
    } finally {
      this.inFlight.delete(id);
    }
  }

  #later(ms) { return this.now() + ms; }

  async #fail(bot, message) {
    const redact = await this.redactorFor(bot);
    await this.store.update(bot.id, { status: "crashed", phase: "failed", lastError: redact(String(message)).slice(0, 400), nextCheckAt: this.now() + 3600 * 1000 });
    this.log.warn(`Deployment ${bot.id} failed: ${redact(String(message)).slice(0, 200)}`);
    await this.#audit(bot, "system", "system", "server.failed");
  }

  async #handleError(bot, err) {
    if (err instanceof HerokuError && (err.code === "auth_expired" || err.code === "auth_missing")) {
      await this.store.update(bot.id, { lastError: "Deployment paused: the hosting authorization needs attention. It resumes automatically once fixed.", nextCheckAt: this.#later(5 * 60 * 1000) });
      this.log.error(`Heroku authorization problem while handling ${bot.id}; paused.`);
      return;
    }
    const transient = err instanceof HerokuError && err.retryable;
    if (transient) {
      const attempts = bot.attempts + 1;
      if (attempts >= this.config.maxStepAttempts) return this.#fail(bot, `${err.message} (gave up after ${attempts} attempts)`);
      const wait = Math.max(err.retryAfterMs || 0, Math.min(5 * 60 * 1000, 5000 * 2 ** attempts));
      await this.store.update(bot.id, { attempts, nextCheckAt: this.#later(wait) });
      return;
    }
    if (err instanceof HerokuError || err instanceof SourceStoreError) return this.#fail(bot, err.message);
    this.log.error(`Unexpected error for ${bot.id}:`, err && err.stack ? err.stack : err);
    return this.#fail(bot, "Unexpected deployment error.");
  }

  async #advance(bot) {
    const now = this.now();
    switch (bot.phase) {
      case "prepare": return this.#stepPrepare(bot);
      case "create_app": return this.#stepCreateApp(bot);
      case "config": return this.#stepConfig(bot);
      case "upload": return this.#stepUpload(bot);
      case "building": return this.#stepBuilding(bot, now);
      case "releasing": return this.#stepReleasing(bot, now);
      case "scaling": return this.#stepScaling(bot);
      case "running": return this.#stepRunning(bot, now);
      default: return null;
    }
  }

  /** Builds the Heroku source bundle from the GitHub commit recorded for this server. */
  async #prepareBundle(bot) {
    const key = `${bot.sourceVersionId || "active"}:${bot.sourceSha || ""}`;
    const hit = this.prepared.get(key);
    if (hit && this.now() - hit.at < PREPARED_TTL_MS) return hit.value;
    const value = await this.sourceStore.prepareBundle({ bridgeSourcePath: this.bridgeSourcePath, versionId: bot.sourceVersionId || null });
    this.prepared.set(`${value.versionId}:${value.sha}`, { at: this.now(), value });
    while (this.prepared.size > 2) this.prepared.delete(this.prepared.keys().next().value);
    return value;
  }

  async #stepPrepare(bot) {
    await this.store.update(bot.id, { status: "downloading" });
    const prepared = await this.sourceStore.prepareBundle({ bridgeSourcePath: this.bridgeSourcePath, versionId: bot.sourceVersionId || null });
    this.prepared.set(`${prepared.versionId}:${prepared.sha}`, { at: this.now(), value: prepared });
    await this.store.update(bot.id, { status: "extracting", sourceSha: prepared.sha, sourceVersionId: prepared.versionId, sourceVersionNo: prepared.versionNo, phase: bot.appName && bot.appId ? "config" : "create_app", attempts: 0, phaseStartedAt: this.now(), nextCheckAt: this.now() });
    return { again: true };
  }

  newAppName() { return `${this.config.appPrefix}-${crypto.randomBytes(5).toString("hex")}`; }

  async #stepCreateApp(bot) {
    const name = bot.appName || this.newAppName();
    if (!bot.appName) await this.store.update(bot.id, { appName: name });
    let app;
    try {
      app = await this.heroku.createApp(name);
    } catch (err) {
      if (err instanceof HerokuError && err.code === "name_taken") {
        if (bot.attempts > 0) app = await this.heroku.getApp(name); // an earlier attempt may have created it before the response was lost
        else { await this.store.update(bot.id, { appName: this.newAppName() }); return { again: true }; }
      } else if (err instanceof HerokuError && err.code === "invalid") {
        throw new HerokuError(`Heroku could not create the application: ${err.message}`, { code: "bad_request", status: err.status });
      } else throw err;
    }
    const appUrl = String(app.web_url || `https://${name}.herokuapp.com/`).replace(/\/+$/, "");
    await this.store.update(bot.id, { appId: app.id || name, appUrl, phase: "config", attempts: 0, phaseStartedAt: this.now(), nextCheckAt: this.now() });
    return { again: true };
  }

  async #stepConfig(bot) {
    if (!this.sessionStorageReady()) throw new HerokuError("Session storage is not configured.", { code: "bad_request" });
    await this.heroku.setConfigVars(bot.appName, await this.buildConfigVars(bot));
    await this.store.update(bot.id, { phase: "upload", attempts: 0, phaseStartedAt: this.now(), nextCheckAt: this.now() });
    return { again: true };
  }

  async #stepUpload(bot) {
    const prepared = await this.#prepareBundle({ ...bot, sourceSha: bot.sourceSha });
    const source = await this.heroku.createSource();
    const blob = source && source.source_blob;
    if (!blob || !blob.put_url || !blob.get_url) throw new HerokuError("Heroku did not return an upload location.", { code: "unavailable" });
    await this.heroku.uploadSource(blob.put_url, prepared.tarball);
    const build = await this.heroku.createBuild(bot.appName, { url: blob.get_url, version: prepared.sha });
    if (!build || !build.id) throw new HerokuError("Heroku did not start a build.", { code: "unavailable" });
    await this.store.update(bot.id, { status: "installing", phase: "building", buildId: build.id, sourceSha: prepared.sha, sourceBuiltAt: this.now(), attempts: 0, phaseStartedAt: this.now(), nextCheckAt: this.#later(10000) });
    return null;
  }

  async #stepBuilding(bot, now) {
    const build = await this.heroku.getBuild(bot.appName, bot.buildId);
    if (build.status === "succeeded") {
      await this.store.update(bot.id, { status: "starting", phase: "releasing", releaseId: build.release && build.release.id ? build.release.id : null, attempts: 0, phaseStartedAt: now, nextCheckAt: now });
      return { again: true };
    }
    if (build.status === "failed") {
      let detail = "";
      try { detail = summarizeBuildFailure((await this.heroku.getBuildResult(bot.appName, bot.buildId))?.lines, await this.redactorFor(bot)); } catch { /* best effort */ }
      await this.#fail(bot, `The build failed. ${detail}`.trim());
      return null;
    }
    if (now - bot.phaseStartedAt > this.config.buildTimeoutMs) {
      await this.#fail(bot, "The build did not finish in time.");
      return null;
    }
    const waited = now - bot.phaseStartedAt;
    await this.store.update(bot.id, { nextCheckAt: now + (waited < 60000 ? 10000 : waited < 300000 ? 15000 : 30000) });
    return null;
  }

  async #stepReleasing(bot, now) {
    let releaseId = bot.releaseId;
    if (!releaseId) {
      const build = await this.heroku.getBuild(bot.appName, bot.buildId);
      releaseId = build.release && build.release.id;
      if (releaseId) await this.store.update(bot.id, { releaseId });
    }
    if (releaseId) {
      const release = await this.heroku.getRelease(bot.appName, releaseId);
      if (release.status === "succeeded") {
        await this.store.update(bot.id, { phase: "scaling", attempts: 0, phaseStartedAt: now, nextCheckAt: now });
        return { again: true };
      }
      if (release.status === "failed") { await this.#fail(bot, "The release failed on Heroku."); return null; }
    }
    if (now - bot.phaseStartedAt > 5 * 60 * 1000) { await this.#fail(bot, "The release did not complete in time."); return null; }
    await this.store.update(bot.id, { nextCheckAt: now + 5000 });
    return null;
  }

  async #stepScaling(bot) {
    try {
      await this.heroku.updateFormation(bot.appName, "web", { quantity: 1, size: this.dynoSizeFor(bot) });
    } catch (err) {
      if (err instanceof HerokuError && err.code === "not_found" && this.now() - bot.phaseStartedAt < 60000) {
        await this.store.update(bot.id, { nextCheckAt: this.#later(4000) }); // the web formation appears a moment after the first release
        return null;
      }
      throw err;
    }
    // Heroku has confirmed build, release and scale-up: only now does a free server's five-day clock start (once).
    const patch = { status: "starting", phase: "running", attempts: 0, phaseStartedAt: this.now(), nextCheckAt: this.#later(8000) };
    if (!bot.activatedAt) {
      patch.activatedAt = this.now();
      if (planHasExpiry(bot) && !bot.expiresAt) patch.expiresAt = expiryFrom(bot, this.now());
      await this.#audit(bot, "system", "system", "server.activated", { sourceVersion: bot.sourceVersionNo });
    }
    await this.store.update(bot.id, patch);
    return null;
  }

  async #stepRunning(bot, now) {
    const [dynos, rawLogs] = await Promise.all([
      this.heroku.listDynos(bot.appName),
      this.heroku.fetchLogLines(bot.appName, 500),
    ]);
    const web = (Array.isArray(dynos) ? dynos : []).filter((d) => d.type === "web");
    const redact = await this.redactorFor(bot);
    this.logCache.set(bot.id, { at: now, lines: toDisplayLines(rawLogs, redact) });

    const derived = deriveBotState(rawLogs, bot, { since: bot.phaseStartedAt - 5000 });
    let { status } = derived;
    let patch = { pairingCode: derived.pairingCode, pairingCodeAt: derived.pairingCodeAt, connectedAt: derived.connectedAt, lastError: derived.lastError, autoRestartDisabled: derived.autoRestartDisabled };

    if (!web.length) {
      if (now - bot.phaseStartedAt > 90 * 1000) { status = "crashed"; patch.lastError = "The application has no running process."; }
      else status = bot.status;
    } else if (web.some((d) => d.state === "crashed") && !["needs_repair", "disconnected"].includes(status)) {
      status = "crashed";
      patch.lastError = patch.lastError || "The bot process crashed; Heroku is restarting it.";
    }
    if (!status || (status === "starting" && web.length && now - bot.phaseStartedAt > this.config.startTimeoutMs)) {
      status = "crashed";
      patch.lastError = "The bot did not reach pairing or a WhatsApp connection in time. Restart it to try again.";
    }

    if (status === "connected") { patch.repairCount = 0; patch.lastError = null; }

    // Repeated invalid-session signals: restart the dyno (up to a limit) so the bot asks for a fresh pairing code.
    if (status === "needs_repair" && !derived.autoRestartDisabled) {
      if (bot.repairCount < this.config.maxAutoRepairs) {
        await this.heroku.restartDynos(bot.appName);
        await this.store.update(bot.id, { status: "starting", repairCount: bot.repairCount + 1, pairingCode: null, pairingCodeAt: null, lastError: null, phaseStartedAt: now, nextCheckAt: now + 15000 });
        return null;
      }
      patch.lastError = `Needed repair ${bot.repairCount} times in a row, stopped auto-restarting. Restart manually once it's fixed.`;
    }

    // Bans / WhatsApp refusals / repeated disconnects: stop the dyno so it does not keep re-attempting to link.
    if (status === "disconnected" || (status === "needs_repair" && (derived.autoRestartDisabled || bot.repairCount >= this.config.maxAutoRepairs))) {
      await this.heroku.updateFormation(bot.appName, "web", { quantity: 0 }).catch(() => {});
      await this.store.update(bot.id, { ...patch, status, phase: "stopped", nextCheckAt: now + 3600 * 1000 });
      return null;
    }

    const interval = status === "connected" ? 5 * 60 * 1000 : status === "pairing" ? 30 * 1000 : status === "crashed" ? 60 * 1000 : (now - bot.phaseStartedAt < 120000 ? 10 * 1000 : 30 * 1000);
    await this.store.update(bot.id, { ...patch, status, attempts: 0, nextCheckAt: now + (this.heroku.rateLimitLow() ? Math.max(interval, 60000) : interval) });
    return null;
  }

  // ------------------------------------------------------------------ bridge commands (replaces the old stdin pipe)
  /**
   * Called once per webhook-debounced push. Skips a bot already notified of this exact commit (a GitHub retry, or
   * several quick pushes inside one debounce window, must not re-send the same prompt to someone who hasn't
   * acted on it yet). Kept in memory: the worst case of a bot-service restart is one extra notification, not a
   * missed one.
   */
  async notifyActiveBotsOfUpdate(commitSha) {
    this.lastNotifiedSha ||= new Map();
    const bots = (await this.store.listAll()).filter((b) => ACTIVE_STATUSES.includes(b.status));
    const results = await Promise.allSettled(bots.map(async (bot) => {
      if (this.lastNotifiedSha.get(bot.id) === commitSha) return;
      await this.#bridge(bot, { cmd: "notify_update", botId: bot.id, version: commitSha.slice(0, 7) });
      this.lastNotifiedSha.set(bot.id, commitSha);
    }));
    const notified = results.filter((r) => r.status === "fulfilled").length;
    const failed = results.length - notified;
    return { total: bots.length, notified, failed };
  }

  async #bridge(bot, payload) {
    if (!bot.appUrl || !bot.appName) throw userError("That bot is not running right now.", 502);
    const id = crypto.randomBytes(9).toString("base64url");
    let resp;
    try {
      resp = await this.fetch(`${bot.appUrl}/__esteams/cmd`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-esteams-bridge-token": bridgeTokenFor(this.config, bot.appName) },
        body: JSON.stringify({ esteams: "cmd", id, ...payload }),
        signal: AbortSignal.timeout(COMMAND_TIMEOUT_MS + 4000),
      });
    } catch {
      throw userError("The bot did not answer in time.", 502);
    }
    const contentType = String(resp.headers?.get?.("content-type") || resp.headers?.["content-type"] || "").toLowerCase();
    const text = await resp.text().catch(() => "");
    let data = null;
    if (contentType.includes("application/json") && text) {
      try { data = JSON.parse(text); } catch { data = null; }
    }
    if (resp.status === 404) throw userError("The bot did not answer in time. Restart it so it picks up the command bridge.", 502);
    if (!resp.ok || !data || typeof data !== "object") {
      const detail = text.replace(/\s+/g, " ").trim().slice(0, 160);
      this.log.warn(`Command bridge returned HTTP ${resp.status} content-type=${contentType || "unknown"}${detail ? ` body=${detail}` : ""}`);
      throw userError("Could not reach that bot process.", 502);
    }
    return data;
  }

  async checkWhatsAppNumber(number) {
    const digits = String(number || "").replace(/\D/g, "");
    if (!digits || digits.length < 7 || digits.length > 15) throw userError("Provide a valid phone number with country code, digits only.", 400);
    const candidates = (await this.store.listConnected(10)).filter((b) => b.appUrl);
    if (!candidates.length) throw userError("No connected bot is available on this server right now to perform the check.", 503);
    let lastErr = null;
    for (const bot of candidates) {
      try {
        const result = await this.#bridge(bot, { cmd: "wacheck", number: digits });
        if (!result.ok) throw userError(result.error || "Could not check that number.", 502);
        return { exists: !!result.exists, jid: result.jid || null };
      } catch (err) { lastErr = err; }
    }
    throw lastErr || userError("Could not check that number.", 502);
  }

  async sendBotChannelReact(uid, id, { link, emoji, mode }) {
    const bot = await this.getOwned(uid, id);
    if (bot.status !== "connected") throw userError("That bot is not connected to WhatsApp right now.");
    const cleanLink = String(link || "").trim();
    if (!cleanLink || cleanLink.length > 300) throw userError("That channel link is not valid.");
    const relay = mode === "relay";
    const payload = relay ? { cmd: "chreactRelay", link: cleanLink, to: bot.phoneNumber } : { cmd: "chreact", link: cleanLink, emoji: emoji || null };
    const result = await this.#bridge(bot, payload);
    if (!result.ok) throw userError(result.error || "The bot could not react to that post.");
    return { ok: true, mode: relay ? "relay" : "native", emoji: result.emoji || null };
  }

  // ------------------------------------------------------------------ admin / settings
  async deployApiKeyConfigured() { return !!(await this.deployApiKey()); }
  async setDeployApiKey(apiKey, updatedBy) {
    await this.store.setSetting(DEPLOY_API_KEY_SETTING, apiKey, updatedBy || null);
    return { configured: true };
  }
  async serviceBots() {
    return (await this.store.listConnected(50)).map((b) => ({ id: b.id, uid: b.uid, createdAt: b.createdAt }));
  }
  async storageInfo() {
    return { usedMB: 0, activeDeployments: await this.store.countActive(), host: "heroku", source: this.sourceStore.storageStatus() };
  }
  herokuStatus() {
    return {
      configured: this.heroku.configured, authState: this.heroku.authState, team: this.config.heroku.team || null,
      stack: this.config.heroku.stack, dynoSize: this.config.heroku.dynoSize, dynoSize90: this.config.heroku.dynoSize90, rateLimitRemaining: this.heroku.rateLimitRemaining,
      sessionStorage: this.config.session.mongoUri ? "mongodb" : this.config.session.allowEphemeral ? "ephemeral" : "missing",
      sourceStorage: this.sourceStore.storageStatus(), commandBridge: this.config.commandBridge,
    };
  }
}

const ACTIVITY_TITLES = {
  "server.create": "Server created",
  "server.activated": "Server went live",
  "server.start": "Server started",
  "server.stop": "Server stopped",
  "server.restart": "Server restarted",
  "server.redeploy": "Server redeployed with the latest bot version",
  "server.rollover": "Free server rolled over for 5 more days",
  "server.reactivate": "Expired server reactivated for 5 days",
  "server.expired": "Free server expired and was stopped",
  "server.failed": "Deployment failed",
  "server.settings": "Settings updated",
  "server.rename": "Server renamed",
  "server.plan_changed": "Your plan changed",
};
export function activityTitle(action, detail = {}, role = "user") {
  const base = ACTIVITY_TITLES[action];
  if (!base) return null;
  return role === "admin" && action !== "server.create" ? `${base} (by an administrator)` : base;
}

/** Asks the main site (which owns the mailer and the users' addresses) to send an expiry email. */
export function createSiteNotifier(config, fetchImpl = globalThis.fetch) {
  return async (payload) => {
    if (!config.site.baseUrl) return false; // nothing configured: skip without recording a send
    const resp = await fetchImpl(`${config.site.baseUrl}/api/internal/bot-notify`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-internal-key": config.internalApiKey },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    });
    if (resp.status >= 500 || resp.status === 429) throw new Error(`Site returned HTTP ${resp.status}`);
    if (!resp.ok) return false; // 4xx: the site decided not to send (no such user, no address); do not retry forever
    const data = await resp.json().catch(() => ({}));
    return data.sent !== false;
  };
}

export function createOrchestrator(env = process.env) {
  const config = loadConfig(env);
  const store = BotStore.create(config);
  const sourceStore = new GitHubSourceStore({ store, config });
  return new BotOrchestrator({ config, store, heroku: new HerokuClient(config), sourceStore, notifier: createSiteNotifier(config) });
}
