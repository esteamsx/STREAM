import crypto from "crypto";
import path from "path";
import { fileURLToPath } from "url";
import { loadConfig, bridgeTokenFor } from "./config.js";
import { HerokuClient, HerokuError } from "./heroku-api.js";
import { prepareSource, resolveLatestSha, PreparedSourceCache, SourceError } from "./github-source.js";
import { BotStore, ACTIVE_STATUSES, publicBot } from "./bot-store.js";
import { deriveBotState, makeRedactor, toDisplayLines, summarizeBuildFailure } from "./log-status.js";
import { clearSession } from "./session-store.js";

const SERVICE_DIR = path.dirname(fileURLToPath(import.meta.url));
const COMMAND_BRIDGE_SOURCE = path.join(SERVICE_DIR, "command-bridge.cjs");
const COMMAND_TIMEOUT_MS = 12000;
const DEPLOY_API_KEY_SETTING = "esTeamsApiKey";
const SHA_CACHE_MS = 60 * 1000;
const LOG_CACHE_MS = 8 * 1000;

const userError = (message, status = 400) => Object.assign(new Error(message), { status });
const generic503 = () => userError("Deployments are temporarily unavailable. Please try again shortly.", 503);

function isValidPhoneNumber(raw) {
  const digits = (raw || "").toString().replace(/[^0-9]/g, "");
  return digits.length >= 7 && digits.length <= 15 ? digits : null;
}

export class BotOrchestrator {
  constructor({ config, store, heroku, prepare = prepareSource, latestSha = resolveLatestSha, clearSessionFn = clearSession, fetchImpl = globalThis.fetch, now = Date.now, log = console, bridgeSourcePath = COMMAND_BRIDGE_SOURCE } = {}) {
    this.config = config;
    this.store = store;
    this.heroku = heroku;
    this.prepare = prepare;
    this.latestShaFn = latestSha;
    this.clearSessionFn = clearSessionFn;
    this.fetch = fetchImpl;
    this.now = now;
    this.log = log;
    this.bridgeSourcePath = bridgeSourcePath;
    this.sourceCache = new PreparedSourceCache();
    this.locks = new Map();
    this.inFlight = new Set();
    this.deployTimes = [];
    this.shaCache = { value: null, at: 0, error: null };
    this.logCache = new Map();
    this.timers = [];
    this.ticking = false;
  }

  // ------------------------------------------------------------------ lifecycle
  start() {
    this.timers.push(setInterval(() => this.tick().catch((err) => this.log.error("Reconciler tick failed:", err.message)), 3000));
    if (this.config.autoUpdate) {
      setTimeout(() => this.checkForUpdates().catch(() => {}), 60 * 1000).unref?.();
      this.timers.push(setInterval(() => this.checkForUpdates().catch((err) => this.log.error("Bot update check failed:", err.message)), this.config.updateCheckIntervalMs));
    }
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

  async buildConfigVars(bot) {
    const key = await this.deployApiKey();
    const vars = { PHONE_NUMBER: bot.phoneNumber, SELF_URL: bot.appUrl, ...this.config.passthroughValues };
    if (this.config.session.mongoUri) vars.MONGODB_URI = this.config.session.mongoUri;
    if (this.config.commandBridge) vars.ESTEAMS_BRIDGE_TOKEN = bridgeTokenFor(this.config, bot.appName);
    if (key) vars.ES_TEAMS_API_KEY = key;
    return vars;
  }

  sessionStorageReady() { return !!this.config.session.mongoUri || this.config.session.allowEphemeral; }

  async getLatestSha({ fresh = false } = {}) {
    const age = this.now() - this.shaCache.at;
    if (!fresh && this.shaCache.value && age < SHA_CACHE_MS) return this.shaCache.value;
    try {
      const sha = await this.latestShaFn(this.config, this.fetch);
      this.shaCache = { value: sha, at: this.now(), error: null };
      return sha;
    } catch (err) {
      this.shaCache = { ...this.shaCache, at: this.now(), error: err.message };
      throw err;
    }
  }

  // ------------------------------------------------------------------ public operations
  async deployBot(uid, { label, phoneNumber } = {}, isAdmin = false) {
    const cleanLabel = (label || "My Bot").toString().trim().slice(0, 60) || "My Bot";
    const cleanNumber = isValidPhoneNumber(phoneNumber);
    if (!cleanNumber) throw userError("Enter a valid phone number, digits only (with country code, no + or spaces).");
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(String(uid || ""))) throw userError("Invalid account.", 400);

    if (!this.heroku.usable) { this.log.error("Deploy refused: Heroku credentials are not usable."); throw generic503(); }
    if (!this.sessionStorageReady()) { this.log.error("Deploy refused: BOT_SESSION_MONGODB_URI is not set, so WhatsApp sessions could not be persisted."); throw generic503(); }

    const cutoff = this.now() - 3600 * 1000;
    this.deployTimes = this.deployTimes.filter((t) => t > cutoff);
    if (this.deployTimes.length >= this.config.deploysPerHour) throw userError("Too many deployments were started recently. Please try again later.", 429);

    const id = crypto.randomBytes(12).toString("base64url");
    try {
      await this.store.createDeployment({ id, uid, label: cleanLabel, phoneNumber: cleanNumber, isAdmin, maxPerUser: this.config.maxPerUser, maxActive: this.config.maxActiveBots });
    } catch (err) {
      if (err.code) throw userError(err.message, 400);
      this.log.error("Could not record deployment:", err.message);
      throw userError("Could not start the deployment. Please try again.", 500);
    }
    this.deployTimes.push(this.now());
    this.kick();
    return { id };
  }

  async getOwned(uid, id) {
    const bot = await this.store.get(id);
    if (!bot || bot.uid !== uid) throw userError("Deployment not found.", 404);
    return bot;
  }
  async getAny(id) {
    const bot = await this.store.get(id);
    if (!bot) throw userError("Deployment not found.", 404);
    return bot;
  }

  async listBotsForUser(uid) { return (await this.store.listForUid(uid)).map((b) => publicBot(b)); }
  async adminListBotsForUser(uid) { return (await this.store.listForUid(uid)).map((b) => publicBot(b, { admin: true })); }
  async adminListDeployingUsers() { return this.store.adminUserSummary(); }
  countActiveBots() { return this.store.countActive(); }
  countBotsForUser(uid) { return this.store.countForUid(uid); }

  async getBotStatus(uid, id) {
    const bot = await this.getOwned(uid, id);
    return { ...publicBot(bot), logs: await this.logsFor(bot) };
  }

  async logsFor(bot) {
    if (!bot.appName || !this.heroku.usable) return bot.lastError ? [{ t: "err", l: bot.lastError }] : [];
    const cached = this.logCache.get(bot.id);
    if (cached && this.now() - cached.at < LOG_CACHE_MS) return cached.lines;
    try {
      const raw = await this.heroku.fetchLogLines(bot.appName, 400);
      const lines = toDisplayLines(raw, await this.redactorFor(bot));
      this.logCache.set(bot.id, { at: this.now(), lines });
      return lines;
    } catch {
      return cached ? cached.lines : [];
    }
  }

  stopBot(uid, id) { return this.getOwned(uid, id).then((b) => this.withLock(id, () => this.#stop(b.id))); }
  restartBot(uid, id) { return this.getOwned(uid, id).then((b) => this.withLock(id, () => this.#restart(b.id))); }
  deleteBot(uid, id) { return this.getOwned(uid, id).then((b) => this.withLock(id, () => this.#delete(b.id))); }
  adminStopBot(id) { return this.getAny(id).then((b) => this.withLock(id, () => this.#stop(b.id))); }
  adminRestartBot(id) { return this.getAny(id).then((b) => this.withLock(id, () => this.#restart(b.id))); }
  adminDeleteBot(id) { return this.getAny(id).then((b) => this.withLock(id, () => this.#delete(b.id))); }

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

  async #stop(id) {
    const bot = await this.store.get(id);
    if (!bot) throw userError("Deployment not found.", 404);
    if (bot.appName && bot.releaseId && bot.phase !== "failed") {
      await this.#heroku(() => this.heroku.updateFormation(bot.appName, "web", { quantity: 0 }).catch((err) => { if (!(err instanceof HerokuError && err.code === "not_found")) throw err; }));
    }
    await this.store.update(id, { status: "stopped", phase: "stopped", stoppedByUser: true, pairingCode: null, pairingCodeAt: null, nextCheckAt: this.now() + 3600 * 1000 });
    this.logCache.delete(id);
    return { ok: true };
  }

  async #restart(id) {
    const bot = await this.store.get(id);
    if (!bot) throw userError("Deployment not found.", 404);
    if (!this.heroku.usable) throw generic503();
    const now = this.now();
    const fresh = { stoppedByUser: false, lastError: null, pairingCode: null, pairingCodeAt: null, repairCount: 0, autoRestartDisabled: false, attempts: 0, phaseStartedAt: now, nextCheckAt: now };
    this.logCache.delete(id);

    // A restart picks up a new bot commit, like the old "refetch the template on restart" behaviour.
    let outdated = false;
    if (bot.releaseId && bot.sourceSha) {
      try { const latest = await this.getLatestSha(); outdated = !!latest && latest !== bot.sourceSha; } catch { /* keep current build */ }
    }

    if (!bot.appName || !bot.releaseId || outdated) {
      await this.store.update(id, { ...fresh, status: "downloading", phase: "prepare" });
    } else {
      await this.#heroku(async () => {
        await this.heroku.setConfigVars(bot.appName, await this.buildConfigVars(bot)); // applies a changed deploy API key
        const running = await this.heroku.listDynos(bot.appName).catch(() => []);
        await this.heroku.updateFormation(bot.appName, "web", { quantity: 1, size: this.config.heroku.dynoSize });
        if (Array.isArray(running) && running.some((d) => d.type === "web")) await this.heroku.restartDynos(bot.appName);
      });
      await this.store.update(id, { ...fresh, status: "starting", phase: "running", nextCheckAt: now + 8000 });
    }
    this.kick();
    return { ok: true };
  }

  async #delete(id) {
    const bot = await this.store.get(id);
    if (!bot) throw userError("Deployment not found.", 404);
    if (bot.appName) await this.#heroku(() => this.heroku.deleteApp(bot.appName));
    try { await this.clearSessionFn(this.config.session.mongoUri, bot.phoneNumber); }
    catch (err) { this.log.error(`Could not clear stored session for ${id}:`, err.message); }
    await this.store.delete(id);
    this.logCache.delete(id);
    return { ok: true };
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
        if (!bot || ["failed", "stopped"].includes(bot.phase) || bot.stoppedByUser) return;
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
  }

  async #handleError(bot, err) {
    if (err instanceof HerokuError && (err.code === "auth_expired" || err.code === "auth_missing")) {
      await this.store.update(bot.id, { lastError: "Deployment paused: the hosting authorization needs attention. It resumes automatically once fixed.", nextCheckAt: this.#later(5 * 60 * 1000) });
      this.log.error(`Heroku authorization problem while handling ${bot.id}; paused.`);
      return;
    }
    const transient = (err instanceof HerokuError && err.retryable) || (err instanceof SourceError && err.retryable);
    if (transient) {
      const attempts = bot.attempts + 1;
      if (attempts >= this.config.maxStepAttempts) return this.#fail(bot, `${err.message} (gave up after ${attempts} attempts)`);
      const wait = Math.max(err.retryAfterMs || 0, Math.min(5 * 60 * 1000, 5000 * 2 ** attempts));
      await this.store.update(bot.id, { attempts, nextCheckAt: this.#later(wait) });
      return;
    }
    if (err instanceof HerokuError || err instanceof SourceError) return this.#fail(bot, err.message);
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

  async #stepPrepare(bot) {
    await this.store.update(bot.id, { status: "downloading" });
    const prepared = await this.prepare(this.config, { bridgeSourcePath: this.bridgeSourcePath, fetchImpl: this.fetch, knownSha: null });
    this.sourceCache.set(prepared.sha || this.config.github.branch, prepared);
    await this.store.update(bot.id, { status: "extracting", sourceSha: prepared.sha || null, phase: bot.appName && bot.appId ? "config" : "create_app", attempts: 0, phaseStartedAt: this.now(), nextCheckAt: this.now() });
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
    let prepared = this.sourceCache.get(bot.sourceSha || this.config.github.branch);
    if (!prepared) {
      prepared = await this.prepare(this.config, { bridgeSourcePath: this.bridgeSourcePath, fetchImpl: this.fetch, knownSha: bot.sourceSha || null });
      this.sourceCache.set(prepared.sha || this.config.github.branch, prepared);
    }
    const source = await this.heroku.createSource();
    const blob = source && source.source_blob;
    if (!blob || !blob.put_url || !blob.get_url) throw new HerokuError("Heroku did not return an upload location.", { code: "unavailable" });
    await this.heroku.uploadSource(blob.put_url, prepared.tarball);
    const build = await this.heroku.createBuild(bot.appName, { url: blob.get_url, version: prepared.sha || this.config.github.branch });
    if (!build || !build.id) throw new HerokuError("Heroku did not start a build.", { code: "unavailable" });
    await this.store.update(bot.id, { status: "installing", phase: "building", buildId: build.id, sourceSha: prepared.sha || bot.sourceSha, sourceBuiltAt: this.now(), attempts: 0, phaseStartedAt: this.now(), nextCheckAt: this.#later(10000) });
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
      await this.heroku.updateFormation(bot.appName, "web", { quantity: 1, size: this.config.heroku.dynoSize });
    } catch (err) {
      if (err instanceof HerokuError && err.code === "not_found" && this.now() - bot.phaseStartedAt < 60000) {
        await this.store.update(bot.id, { nextCheckAt: this.#later(4000) }); // the web formation appears a moment after the first release
        return null;
      }
      throw err;
    }
    await this.store.update(bot.id, { status: "starting", phase: "running", attempts: 0, phaseStartedAt: this.now(), nextCheckAt: this.#later(8000) });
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
    if (status === "disconnected" || (status === "needs_repair" && bot.repairCount >= this.config.maxAutoRepairs)) {
      await this.heroku.updateFormation(bot.appName, "web", { quantity: 0 }).catch(() => {});
      await this.store.update(bot.id, { ...patch, status, phase: "stopped", nextCheckAt: now + 3600 * 1000 });
      return null;
    }

    const interval = status === "connected" ? 5 * 60 * 1000 : status === "pairing" ? 30 * 1000 : status === "crashed" ? 60 * 1000 : (now - bot.phaseStartedAt < 120000 ? 10 * 1000 : 30 * 1000);
    await this.store.update(bot.id, { ...patch, status, attempts: 0, nextCheckAt: now + (this.heroku.rateLimitLow() ? Math.max(interval, 60000) : interval) });
    return null;
  }

  // ------------------------------------------------------------------ updates
  async checkForUpdates() {
    try {
      const bots = (await this.store.listActive()).filter((b) => b.phase === "running" && b.sourceSha);
      if (!bots.length) return { checked: false, reason: "No deployments are running, deploy a bot first." };
      const latest = await this.getLatestSha({ fresh: true });
      const outdated = bots.filter((b) => b.sourceSha !== latest);
      if (!outdated.length) return { checked: true, updated: false, currentSha: bots[0].sourceSha, latestSha: latest };
      let i = 0;
      for (const bot of outdated) {
        // Staggered so several rebuilds never hit Heroku at once.
        await this.withLock(bot.id, () => this.store.update(bot.id, { status: "downloading", phase: "prepare", attempts: 0, phaseStartedAt: this.now(), nextCheckAt: this.now() + i * 90 * 1000 }));
        i++;
      }
      this.log.log(`New commit on the bot repository (${latest.slice(0, 7)}); rebuilding ${outdated.length} deployment(s).`);
      this.kick();
      return { checked: true, updated: true, previousSha: outdated[0].sourceSha, currentSha: latest, restarted: outdated.length };
    } catch (err) {
      this.log.error("Bot update check failed:", err.message);
      return { checked: false, reason: err.message };
    }
  }

  async getTemplateStatus() {
    const bots = (await this.store.listAll()).filter((b) => b.sourceSha);
    let latestSha = null, latestShaError = null;
    try { latestSha = await this.getLatestSha({ fresh: true }); } catch (err) { latestShaError = err.message; }
    const newest = [...bots].sort((a, b) => (b.sourceBuiltAt || 0) - (a.sourceBuiltAt || 0))[0] || null;
    const live = bots.filter((b) => ACTIVE_STATUSES.includes(b.status));
    return {
      exists: !!newest,
      builtAt: newest ? newest.sourceBuiltAt : null,
      currentSha: newest ? newest.sourceSha : null,
      latestSha, latestShaError,
      upToDate: !!newest && !!latestSha && (live.length ? live : [newest]).every((b) => b.sourceSha === latestSha),
    };
  }

  // ------------------------------------------------------------------ bridge commands (replaces the old stdin pipe)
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
    if (resp.status === 404) throw userError("The bot did not answer in time. Restart it so it picks up the command bridge.", 502);
    const data = await resp.json().catch(() => null);
    if (!resp.ok || !data) throw userError("Could not reach that bot process.", 502);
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
    return { usedMB: 0, activeDeployments: await this.store.countActive(), host: "heroku" };
  }
  herokuStatus() {
    return {
      configured: this.heroku.configured, authState: this.heroku.authState, team: this.config.heroku.team || null,
      stack: this.config.heroku.stack, dynoSize: this.config.heroku.dynoSize, rateLimitRemaining: this.heroku.rateLimitRemaining,
      sessionStorage: this.config.session.mongoUri ? "mongodb" : this.config.session.allowEphemeral ? "ephemeral" : "missing",
      repo: this.config.github.repo, branch: this.config.github.branch, commandBridge: this.config.commandBridge,
    };
  }
}

export function createOrchestrator(env = process.env) {
  const config = loadConfig(env);
  return new BotOrchestrator({ config, store: BotStore.create(config), heroku: new HerokuClient(config) });
}
