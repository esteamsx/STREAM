import crypto from "crypto";
import pg from "pg";

pg.types.setTypeParser(20, (v) => Number(v)); // bigint -> number (epoch milliseconds)

export const ACTIVE_STATUSES = ["downloading", "extracting", "installing", "starting", "pairing", "connected", "reconnecting"];
export const TERMINAL_PHASES = ["failed", "stopped", "empty"];
/** next_check_at for a slot with nothing to do: far in the future so the reconciler never leases it. */
export const NEVER_MS = 8.64e15;
export const sessionKeyFor = (bot) => bot.sessionId || bot.phoneNumber || null;
export const serverName = (bot) => (bot.serverNo ? `Server ${bot.serverNo}` : bot.label || "Server");

const SCHEMA = `
-- One migrator at a time (several service instances can start together); the lock is released when this statement batch commits.
SELECT pg_advisory_xact_lock(hashtext('esbot-schema'));
CREATE TABLE IF NOT EXISTS bot_deployments (
  id               text PRIMARY KEY,
  uid              text NOT NULL,
  label            text NOT NULL,
  phone_number     text NOT NULL,
  status           text NOT NULL,
  phase            text NOT NULL,
  app_name         text,
  app_url          text,
  app_id           text,
  source_sha       text,
  source_built_at  bigint,
  build_id         text,
  release_id       text,
  pairing_code     text,
  pairing_code_at  bigint,
  connected_at     bigint,
  last_error       text,
  stopped_by_user  boolean NOT NULL DEFAULT false,
  attempts         integer NOT NULL DEFAULT 0,
  repair_count     integer NOT NULL DEFAULT 0,
  auto_restart_disabled boolean NOT NULL DEFAULT false,
  phase_started_at bigint NOT NULL,
  next_check_at    bigint NOT NULL,
  created_at       bigint NOT NULL,
  updated_at       bigint NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS bot_deployments_phone_uq ON bot_deployments (phone_number);
CREATE UNIQUE INDEX IF NOT EXISTS bot_deployments_app_uq ON bot_deployments (app_name) WHERE app_name IS NOT NULL;
CREATE INDEX IF NOT EXISTS bot_deployments_uid_idx ON bot_deployments (uid);
CREATE INDEX IF NOT EXISTS bot_deployments_due_idx ON bot_deployments (next_check_at) WHERE phase NOT IN ('failed','stopped');
ALTER TABLE bot_deployments ADD COLUMN IF NOT EXISTS plan_tier text NOT NULL DEFAULT 'premium';
ALTER TABLE bot_deployments ADD COLUMN IF NOT EXISTS plan_synced_at bigint;
ALTER TABLE bot_deployments ADD COLUMN IF NOT EXISTS activated_at bigint;
ALTER TABLE bot_deployments ADD COLUMN IF NOT EXISTS expires_at bigint;
ALTER TABLE bot_deployments ADD COLUMN IF NOT EXISTS expired_at bigint;
ALTER TABLE bot_deployments ADD COLUMN IF NOT EXISTS rollover_count integer NOT NULL DEFAULT 0;
ALTER TABLE bot_deployments ADD COLUMN IF NOT EXISTS last_rollover_at bigint;
ALTER TABLE bot_deployments ADD COLUMN IF NOT EXISTS source_version_id text;
ALTER TABLE bot_deployments ADD COLUMN IF NOT EXISTS source_version_no integer;
ALTER TABLE bot_deployments ADD COLUMN IF NOT EXISTS user_config jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE bot_deployments ADD COLUMN IF NOT EXISTS duration_days integer;
CREATE INDEX IF NOT EXISTS bot_deployments_expiry_idx ON bot_deployments (expires_at) WHERE expires_at IS NOT NULL;
-- Server slots: a purchased server exists before it is deployed, so it has no phone number yet. Names are system-assigned ("Server N").
ALTER TABLE bot_deployments ALTER COLUMN phone_number DROP NOT NULL;
ALTER TABLE bot_deployments ADD COLUMN IF NOT EXISTS server_no integer;
ALTER TABLE bot_deployments ADD COLUMN IF NOT EXISTS session_id text;
UPDATE bot_deployments d SET server_no = r.n, label = 'Server ' || r.n
  FROM (SELECT id, ROW_NUMBER() OVER (PARTITION BY uid ORDER BY created_at, id)::int AS n FROM bot_deployments WHERE server_no IS NULL) r
 WHERE d.id = r.id AND d.server_no IS NULL AND NOT EXISTS (SELECT 1 FROM bot_deployments x WHERE x.uid = d.uid AND x.server_no IS NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS bot_deployments_uid_serverno_uq ON bot_deployments (uid, server_no) WHERE server_no IS NOT NULL;
CREATE TABLE IF NOT EXISTS bot_source_versions (
  id             text PRIMARY KEY,
  version_no     integer GENERATED ALWAYS AS IDENTITY,
  original_name  text NOT NULL,
  size_bytes     bigint NOT NULL,
  sha256         text NOT NULL,
  file_count     integer NOT NULL,
  unpacked_bytes bigint NOT NULL,
  package_name   text,
  uploaded_by    text NOT NULL,
  uploaded_at    bigint NOT NULL,
  is_active      boolean NOT NULL DEFAULT false,
  activated_at   bigint,
  activated_by   text,
  modified_at    bigint
);
CREATE UNIQUE INDEX IF NOT EXISTS bot_source_one_active ON bot_source_versions ((true)) WHERE is_active;
CREATE TABLE IF NOT EXISTS bot_audit (
  id          bigserial PRIMARY KEY,
  at          bigint NOT NULL,
  actor       text NOT NULL,
  actor_role  text NOT NULL,
  action      text NOT NULL,
  target_type text NOT NULL,
  target_id   text,
  owner_uid   text,
  detail      jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS bot_audit_target_idx ON bot_audit (target_type, target_id, at DESC);
CREATE INDEX IF NOT EXISTS bot_audit_owner_idx ON bot_audit (owner_uid, at DESC);
CREATE TABLE IF NOT EXISTS bot_notifications (
  server_id  text NOT NULL,
  kind       text NOT NULL,
  cycle      bigint NOT NULL,
  status     text NOT NULL,
  attempts   integer NOT NULL DEFAULT 0,
  created_at bigint NOT NULL,
  updated_at bigint NOT NULL,
  sent_at    bigint,
  last_error text,
  PRIMARY KEY (server_id, kind, cycle)
);
CREATE TABLE IF NOT EXISTS bot_used_nonces (
  nonce   text PRIMARY KEY,
  used_at bigint NOT NULL
);
CREATE TABLE IF NOT EXISTS bot_settings (
  key        text PRIMARY KEY,
  value      text NOT NULL,
  updated_at bigint NOT NULL,
  updated_by text
);
`;

const COLUMNS = {
  uid: "uid", label: "label", phoneNumber: "phone_number", status: "status", phase: "phase",
  appName: "app_name", appUrl: "app_url", appId: "app_id", sourceSha: "source_sha", sourceBuiltAt: "source_built_at",
  buildId: "build_id", releaseId: "release_id", pairingCode: "pairing_code", pairingCodeAt: "pairing_code_at",
  connectedAt: "connected_at", lastError: "last_error", stoppedByUser: "stopped_by_user", attempts: "attempts",
  repairCount: "repair_count", autoRestartDisabled: "auto_restart_disabled", phaseStartedAt: "phase_started_at",
  nextCheckAt: "next_check_at", updatedAt: "updated_at",
  serverNo: "server_no", sessionId: "session_id", planTier: "plan_tier", planSyncedAt: "plan_synced_at", activatedAt: "activated_at", expiresAt: "expires_at", expiredAt: "expired_at",
  rolloverCount: "rollover_count", lastRolloverAt: "last_rollover_at", durationDays: "duration_days", sourceVersionId: "source_version_id", sourceVersionNo: "source_version_no", userConfig: "user_config",
};

export function rowToBot(row) {
  if (!row) return null;
  return {
    id: row.id, uid: row.uid, label: row.label, phoneNumber: row.phone_number, status: row.status, phase: row.phase,
    appName: row.app_name, appUrl: row.app_url, appId: row.app_id, sourceSha: row.source_sha, sourceBuiltAt: row.source_built_at,
    buildId: row.build_id, releaseId: row.release_id, pairingCode: row.pairing_code, pairingCodeAt: row.pairing_code_at,
    connectedAt: row.connected_at, lastError: row.last_error, stoppedByUser: row.stopped_by_user, attempts: row.attempts,
    repairCount: row.repair_count, autoRestartDisabled: row.auto_restart_disabled, phaseStartedAt: row.phase_started_at,
    nextCheckAt: row.next_check_at, createdAt: row.created_at, updatedAt: row.updated_at,
    planTier: row.plan_tier, planSyncedAt: row.plan_synced_at, activatedAt: row.activated_at, expiresAt: row.expires_at, expiredAt: row.expired_at,
  serverNo: row.server_no == null ? null : Number(row.server_no), sessionId: row.session_id || null, rolloverCount: row.rollover_count, lastRolloverAt: row.last_rollover_at, durationDays: row.duration_days == null ? null : Number(row.duration_days), sourceVersionId: row.source_version_id, sourceVersionNo: row.source_version_no, userConfig: row.user_config || {},
  };
}

/**
 * What the website's own UI is allowed to see. Heroku identifiers, internal ids and the raw plan record are
 * included only for admins. `extra` carries values derived by the orchestrator (expiry info, plan label).
 */
export function publicBot(bot, { admin = false, extra = {} } = {}) {
  const base = {
    id: bot.id, label: serverName(bot), name: serverName(bot), serverNo: bot.serverNo ?? null, assigned: !!bot.phoneNumber, phoneNumber: bot.phoneNumber || null, status: bot.status,
    pairingCode: bot.pairingCode ?? null, pairingCodeAt: bot.pairingCodeAt ?? null, connectedAt: bot.connectedAt ?? null,
    lastError: bot.lastError ?? null, stoppedByUser: !!bot.stoppedByUser, createdAt: bot.createdAt, updatedAt: bot.updatedAt,
    plan: bot.planTier, durationDays: bot.durationDays ?? null, expiresAt: bot.expiresAt ?? null, rolloverCount: bot.rolloverCount || 0,
    sourceVersion: bot.sourceVersionNo ?? null, ...extra,
  };
  if (admin) Object.assign(base, { uid: bot.uid, appName: bot.appName, appUrl: bot.appUrl, phase: bot.phase, sourceSha: bot.sourceSha, attempts: bot.attempts, sourceVersionId: bot.sourceVersionId });
  return base;
}

export function rowToSource(row) {
  if (!row) return null;
  return {
    id: row.id, versionNo: row.version_no, originalName: row.original_name, sizeBytes: Number(row.size_bytes), sha256: row.sha256,
    fileCount: row.file_count, unpackedBytes: Number(row.unpacked_bytes), packageName: row.package_name, uploadedBy: row.uploaded_by,
    uploadedAt: Number(row.uploaded_at), isActive: !!row.is_active, activatedAt: row.activated_at == null ? null : Number(row.activated_at),
    activatedBy: row.activated_by, modifiedAt: row.modified_at == null ? null : Number(row.modified_at),
  };
}

function settingsKey(secret) {
  return crypto.createHash("sha256").update(`esteams-bot-settings:${secret}`).digest();
}
export function encryptSetting(secret, plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", settingsKey(secret), iv);
  const ct = Buffer.concat([cipher.update(String(plain), "utf8"), cipher.final()]);
  return `v1:${iv.toString("base64")}:${cipher.getAuthTag().toString("base64")}:${ct.toString("base64")}`;
}
export function decryptSetting(secret, stored) {
  const [v, iv, tag, ct] = String(stored).split(":");
  if (v !== "v1" || !iv || !tag || !ct) return null;
  try {
    const decipher = crypto.createDecipheriv("aes-256-gcm", settingsKey(secret), Buffer.from(iv, "base64"));
    decipher.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(ct, "base64")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export class BotStore {
  constructor({ pool, settingsSecret }) {
    this.pool = pool;
    this.settingsSecret = settingsSecret;
  }

  static create(config) {
    if (!config.databaseUrl) throw new Error("DATABASE_URL is not set. Add a Postgres database (for example the Heroku Postgres add-on) to the bot service.");
    const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 8, idleTimeoutMillis: 30000, ssl: config.databaseSsl ? { rejectUnauthorized: false } : undefined });
    return new BotStore({ pool, settingsSecret: config.settingsSecret });
  }

  async init() { await this.pool.query(SCHEMA); }
  async close() { await this.pool.end(); }

  async get(id) {
    const { rows } = await this.pool.query("SELECT * FROM bot_deployments WHERE id = $1", [id]);
    return rowToBot(rows[0]);
  }
  async listForUid(uid) {
    const { rows } = await this.pool.query("SELECT * FROM bot_deployments WHERE uid = $1 ORDER BY created_at DESC", [uid]);
    return rows.map(rowToBot);
  }
  async listAll() {
    const { rows } = await this.pool.query("SELECT * FROM bot_deployments ORDER BY created_at DESC");
    return rows.map(rowToBot);
  }
  async countActive() {
    const { rows } = await this.pool.query("SELECT count(*)::int AS n FROM bot_deployments WHERE status = ANY($1)", [ACTIVE_STATUSES]);
    return rows[0].n;
  }
  async countForUid(uid) {
    const { rows } = await this.pool.query("SELECT count(*)::int AS n FROM bot_deployments WHERE uid = $1", [uid]);
    return rows[0].n;
  }
  async listConnected(limit = 25) {
    const { rows } = await this.pool.query("SELECT * FROM bot_deployments WHERE status = 'connected' ORDER BY created_at ASC LIMIT $1", [limit]);
    return rows.map(rowToBot);
  }
  async listActive() {
    const { rows } = await this.pool.query("SELECT * FROM bot_deployments WHERE status = ANY($1)", [ACTIVE_STATUSES]);
    return rows.map(rowToBot);
  }

  /**
   * Enforces the plan cap, the global cap and the one-bot-per-number rule atomically: one advisory lock serialises every
   * creation, so concurrent requests can never push an account past its plan. Every record the user still has counts
   * (running, stopped, failed or expired); deleting a server is what frees its slot.
   */
  async #nextServerNo(client, uid) {
    // Lowest free positive number for this user: Server 1, Server 2, ... A deleted number is reused, so names stay compact.
    const { rows } = await client.query("SELECT server_no FROM bot_deployments WHERE uid = $1 AND server_no IS NOT NULL ORDER BY server_no", [uid]);
    let n = 1;
    for (const r of rows) { if (r.server_no === n) n++; else if (r.server_no > n) break; }
    return n;
  }

  async #assertUserCap(client, uid, limit) {
    if (limit == null) return;
    const mine = await client.query("SELECT count(*)::int AS n FROM bot_deployments WHERE uid = $1", [uid]);
    if (mine.rows[0].n >= limit) throw Object.assign(new Error(`Your plan allows ${limit} server${limit === 1 ? "" : "s"} and you already have ${mine.rows[0].n}. Delete one or upgrade your plan to add more.`), { code: "user_cap" });
  }

  async #assertGlobalCap(client, maxActive) {
    const active = await client.query("SELECT count(*)::int AS n FROM bot_deployments WHERE status = ANY($1)", [ACTIVE_STATUSES]);
    if (active.rows[0].n >= maxActive) throw Object.assign(new Error("The hosting platform is at capacity right now. Please try again later."), { code: "global_cap" });
  }

  /**
   * Buys one server slot: no phone number, no Heroku app yet. The name ("Server N") and the session id are assigned here and
   * never come from the user. The plan cap is enforced under the same advisory lock as every other creation.
   */
  async createSlot({ id, uid, plan, limit, durationDays = null }) {
    const client = await this.pool.connect();
    const now = Date.now();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(hashtext('esbot-capacity'))");
      await this.#assertUserCap(client, uid, limit);
      const n = await this.#nextServerNo(client, uid);
      const { rows } = await client.query(
        `INSERT INTO bot_deployments (id, uid, label, phone_number, status, phase, phase_started_at, next_check_at, created_at, updated_at, plan_tier, plan_synced_at, duration_days, server_no, session_id)
         VALUES ($1,$2,$3,NULL,'unassigned','empty',$4,$5,$4,$4,$6,$4,$7,$8,$9) RETURNING *`,
        [id, uid, `Server ${n}`, now, NEVER_MS, plan, durationDays, n, `srv_${id}`],
      );
      await client.query("COMMIT");
      return rowToBot(rows[0]);
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  /** Attaches a WhatsApp number to an empty slot and queues its deployment. Exactly one deployment per slot. */
  async assignNumber(id, uid, { phoneNumber, maxActive, sourceVersion = null }) {
    const client = await this.pool.connect();
    const now = Date.now();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(hashtext('esbot-capacity'))");
      const cur = await client.query("SELECT * FROM bot_deployments WHERE id = $1 FOR UPDATE", [id]);
      const bot = rowToBot(cur.rows[0]);
      if (!bot || bot.uid !== uid) throw Object.assign(new Error("Server not found."), { code: "not_found" });
      if (bot.phase !== "empty" || bot.phoneNumber) throw Object.assign(new Error("This server already has a bot deployed on it."), { code: "occupied" });
      await this.#assertGlobalCap(client, maxActive);
      const dup = await client.query("SELECT 1 FROM bot_deployments WHERE phone_number = $1 AND id <> $2", [phoneNumber, id]);
      if (dup.rowCount) throw Object.assign(new Error("That number is already used by another server. Use a different number, or delete/unlink the other server first."), { code: "duplicate" });
      const { rows } = await client.query(
        `UPDATE bot_deployments SET phone_number = $2, status = 'downloading', phase = 'prepare', last_error = NULL, pairing_code = NULL, pairing_code_at = NULL,
                connected_at = NULL, stopped_by_user = false, attempts = 0, repair_count = 0, auto_restart_disabled = false,
                source_version_id = $3, source_version_no = $4, phase_started_at = $5, next_check_at = $5, updated_at = $5
          WHERE id = $1 RETURNING *`,
        [id, phoneNumber, sourceVersion ? sourceVersion.id : null, sourceVersion ? sourceVersion.versionNo : null, now],
      );
      await client.query("COMMIT");
      return rowToBot(rows[0]);
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      if (err && err.code === "23505") throw Object.assign(new Error("That number is already used by another server."), { code: "duplicate" });
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Enforces the plan cap, the global cap and the one-bot-per-number rule atomically (one advisory lock serialises every
   * creation). Used for the direct "create and deploy in one step" path. The name is always system-assigned.
   */
  async createDeployment({ id, uid, phoneNumber, plan, limit, maxActive, sourceVersion = null, durationDays = null }) {
    const client = await this.pool.connect();
    const now = Date.now();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(hashtext('esbot-capacity'))");
      await this.#assertUserCap(client, uid, limit);
      await this.#assertGlobalCap(client, maxActive);
      const dup = await client.query("SELECT 1 FROM bot_deployments WHERE phone_number = $1", [phoneNumber]);
      if (dup.rowCount) throw Object.assign(new Error("That number already has a server. Delete it first to create another."), { code: "duplicate" });
      const n = await this.#nextServerNo(client, uid);
      const { rows } = await client.query(
        `INSERT INTO bot_deployments (id, uid, label, phone_number, status, phase, phase_started_at, next_check_at, created_at, updated_at, plan_tier, plan_synced_at, source_version_id, source_version_no, duration_days, server_no, session_id)
         VALUES ($1,$2,$3,$4,'downloading','prepare',$5,$5,$5,$5,$6,$5,$7,$8,$9,$10,$11) RETURNING *`,
        [id, uid, `Server ${n}`, phoneNumber, now, plan, sourceVersion ? sourceVersion.id : null, sourceVersion ? sourceVersion.versionNo : null, durationDays, n, `srv_${id}`],
      );
      await client.query("COMMIT");
      return rowToBot(rows[0]);
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  async update(id, patch) {
    const sets = [], values = [id];
    for (const [key, value] of Object.entries({ updatedAt: Date.now(), ...patch })) {
      const col = COLUMNS[key];
      if (!col) throw new Error(`Unknown bot column: ${key}`);
      values.push(value);
      sets.push(`${col} = $${values.length}`);
    }
    const { rows } = await this.pool.query(`UPDATE bot_deployments SET ${sets.join(", ")} WHERE id = $1 RETURNING *`, values);
    return rowToBot(rows[0]);
  }

  async delete(id) {
    const { rowCount } = await this.pool.query("DELETE FROM bot_deployments WHERE id = $1", [id]);
    return rowCount > 0;
  }

  /** Leases bots whose next check is due so only one worker handles each at a time. */
  async claimDue(now, limit, leaseMs) {
    const { rows } = await this.pool.query(
      `UPDATE bot_deployments SET next_check_at = $2
        WHERE id IN (SELECT id FROM bot_deployments
                      WHERE next_check_at <= $1 AND phase NOT IN ('failed','stopped','empty')
                      ORDER BY next_check_at ASC LIMIT $3 FOR UPDATE SKIP LOCKED)
        RETURNING *`,
      [now, now + leaseMs, limit],
    );
    return rows.map(rowToBot);
  }

  async adminUserSummary() {
    const { rows } = await this.pool.query(
      `SELECT uid, count(*)::int AS count, count(*) FILTER (WHERE status = ANY($1))::int AS "activeCount"
         FROM bot_deployments GROUP BY uid ORDER BY "activeCount" DESC, count DESC`, [ACTIVE_STATUSES]);
    return rows;
  }

  /** Runs fn(client, bot) with the server row locked, so rollover/expiry/plan changes cannot interleave. */
  async withBotLock(id, fn) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const { rows } = await client.query("SELECT * FROM bot_deployments WHERE id = $1 FOR UPDATE", [id]);
      if (!rows[0]) { await client.query("ROLLBACK"); return null; }
      const result = await fn(client, rowToBot(rows[0]));
      await client.query("COMMIT");
      return result;
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  async updateInTx(client, id, patch) {
    const sets = [], values = [id];
    for (const [key, value] of Object.entries({ updatedAt: Date.now(), ...patch })) {
      const col = COLUMNS[key];
      if (!col) throw new Error(`Unknown bot column: ${key}`);
      values.push(value);
      sets.push(`${col} = $${values.length}`);
    }
    const { rows } = await client.query(`UPDATE bot_deployments SET ${sets.join(", ")} WHERE id = $1 RETURNING *`, values);
    return rowToBot(rows[0]);
  }

  /** Servers whose expiry clock needs attention (reminder window, expiry, or deletion after retention). */
  async listExpiring(limit = 200) {
    const { rows } = await this.pool.query("SELECT * FROM bot_deployments WHERE expires_at IS NOT NULL AND (plan_tier = 'free' OR (duration_days > 0 AND expired_at IS NULL)) ORDER BY expires_at ASC LIMIT $1", [limit]);
    return rows.map(rowToBot);
  }

  // ---- audit trail ---------------------------------------------------------------------------------------------
  async audit({ actor, actorRole = "user", action, targetType, targetId = null, ownerUid = null, detail = {} }, client = this.pool) {
    await client.query(
      "INSERT INTO bot_audit (at, actor, actor_role, action, target_type, target_id, owner_uid, detail) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)",
      [Date.now(), String(actor || "system"), actorRole, action, targetType, targetId, ownerUid, JSON.stringify(detail || {})],
    );
  }
  async listAudit({ targetType = null, targetId = null, ownerUid = null, limit = 50, actions = null } = {}) {
    const where = [], values = [];
    if (targetType) { values.push(targetType); where.push(`target_type = $${values.length}`); }
    if (targetId) { values.push(targetId); where.push(`target_id = $${values.length}`); }
    if (ownerUid) { values.push(ownerUid); where.push(`owner_uid = $${values.length}`); }
    if (actions) { values.push(actions); where.push(`action = ANY($${values.length})`); }
    values.push(Math.min(200, Math.max(1, limit)));
    const { rows } = await this.pool.query(`SELECT * FROM bot_audit ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY at DESC, id DESC LIMIT $${values.length}`, values);
    return rows.map((r) => ({ id: Number(r.id), at: Number(r.at), actor: r.actor, actorRole: r.actor_role, action: r.action, targetType: r.target_type, targetId: r.target_id, ownerUid: r.owner_uid, detail: r.detail }));
  }

  // ---- notification idempotency --------------------------------------------------------------------------------
  /** Returns true if THIS caller now owns the right to send (first time, or a failed/stale attempt that may be retried). */
  async claimNotification(serverId, kind, cycle, { maxAttempts = 4, retryAfterMs = 15 * 60 * 1000 } = {}) {
    const now = Date.now();
    const ins = await this.pool.query(
      `INSERT INTO bot_notifications (server_id, kind, cycle, status, attempts, created_at, updated_at) VALUES ($1,$2,$3,'sending',1,$4,$4)
       ON CONFLICT (server_id, kind, cycle) DO NOTHING`, [serverId, kind, cycle, now]);
    if (ins.rowCount) return true;
    const retry = await this.pool.query(
      `UPDATE bot_notifications SET status = 'sending', attempts = attempts + 1, updated_at = $4
        WHERE server_id = $1 AND kind = $2 AND cycle = $3 AND status IN ('failed','sending') AND attempts < $5 AND updated_at < $6`,
      [serverId, kind, cycle, now, maxAttempts, now - retryAfterMs]);
    return retry.rowCount > 0;
  }
  async finishNotification(serverId, kind, cycle, ok, error = null) {
    const now = Date.now();
    await this.pool.query(
      "UPDATE bot_notifications SET status = $4, updated_at = $5, sent_at = CASE WHEN $4 = 'sent' THEN $5 ELSE sent_at END, last_error = $6 WHERE server_id = $1 AND kind = $2 AND cycle = $3",
      [serverId, kind, cycle, ok ? "sent" : "failed", now, ok ? null : String(error || "").slice(0, 200)]);
  }

  // ---- single-use nonces (rollover attestations) ---------------------------------------------------------------
  async consumeNonce(nonce, maxAgeMs = 24 * 3600 * 1000) {
    const now = Date.now();
    await this.pool.query("DELETE FROM bot_used_nonces WHERE used_at < $1", [now - maxAgeMs]);
    const r = await this.pool.query("INSERT INTO bot_used_nonces (nonce, used_at) VALUES ($1,$2) ON CONFLICT DO NOTHING", [nonce, now]);
    return r.rowCount > 0;
  }

  // ---- source versions -----------------------------------------------------------------------------------------
  async insertSourceVersion(v) {
    const { rows } = await this.pool.query(
      `INSERT INTO bot_source_versions (id, original_name, size_bytes, sha256, file_count, unpacked_bytes, package_name, uploaded_by, uploaded_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [v.id, v.originalName, v.sizeBytes, v.sha256, v.fileCount, v.unpackedBytes, v.packageName || null, v.uploadedBy, v.uploadedAt]);
    return rowToSource(rows[0]);
  }
  async listSourceVersions() {
    const { rows } = await this.pool.query("SELECT * FROM bot_source_versions ORDER BY version_no DESC");
    return rows.map(rowToSource);
  }
  async getSourceVersion(id) {
    const { rows } = await this.pool.query("SELECT * FROM bot_source_versions WHERE id = $1", [id]);
    return rowToSource(rows[0]);
  }
  async getActiveSourceVersion() {
    const { rows } = await this.pool.query("SELECT * FROM bot_source_versions WHERE is_active LIMIT 1");
    return rowToSource(rows[0]);
  }
  async activateSourceVersion(id, adminId) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(hashtext('esbot-source-activate'))");
      const exists = await client.query("SELECT 1 FROM bot_source_versions WHERE id = $1", [id]);
      if (!exists.rowCount) throw Object.assign(new Error("That source version does not exist."), { status: 404 });
      await client.query("UPDATE bot_source_versions SET is_active = false WHERE is_active");
      const { rows } = await client.query("UPDATE bot_source_versions SET is_active = true, activated_at = $2, activated_by = $3 WHERE id = $1 RETURNING *", [id, Date.now(), adminId]);
      await client.query("COMMIT");
      return rowToSource(rows[0]);
    } catch (err) { await client.query("ROLLBACK").catch(() => {}); throw err; } finally { client.release(); }
  }
  async saveGitHubSourceVersion(v) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(hashtext('esbot-source-activate'))");
      await client.query("UPDATE bot_source_versions SET is_active = false WHERE is_active");
      const { rows } = await client.query(
        `INSERT INTO bot_source_versions (id, original_name, size_bytes, sha256, file_count, unpacked_bytes, package_name, uploaded_by, uploaded_at, is_active, activated_at, activated_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,true,$9,$8) RETURNING *`,
        [v.id, v.originalName, v.sizeBytes, v.sha256, v.fileCount, v.unpackedBytes, v.packageName, v.uploadedBy, v.uploadedAt]);
      await client.query(
        `INSERT INTO bot_settings (key, value, updated_at, updated_by) VALUES ($1,$2,$3,$4)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at, updated_by = EXCLUDED.updated_by`,
        ["bot_source_repository", encryptSetting(this.settingsSecret, v.settingValue), v.uploadedAt, v.uploadedBy]);
      await client.query("COMMIT");
      return rowToSource(rows[0]);
    } catch (err) { await client.query("ROLLBACK").catch(() => {}); throw err; } finally { client.release(); }
  }
  async updateSourceVersion(id, { fileCount, unpackedBytes, modifiedAt }) {
    const { rows } = await this.pool.query("UPDATE bot_source_versions SET file_count = $2, unpacked_bytes = $3, modified_at = $4 WHERE id = $1 RETURNING *", [id, fileCount, unpackedBytes, modifiedAt]);
    return rowToSource(rows[0]);
  }
  async deleteSourceVersion(id) {
    const { rowCount } = await this.pool.query("DELETE FROM bot_source_versions WHERE id = $1 AND NOT is_active", [id]);
    return rowCount > 0;
  }

  async getSetting(key) {
    const { rows } = await this.pool.query("SELECT value FROM bot_settings WHERE key = $1", [key]);
    return rows[0] ? decryptSetting(this.settingsSecret, rows[0].value) : null;
  }
  async setSetting(key, value, updatedBy = null) {
    await this.pool.query(
      `INSERT INTO bot_settings (key, value, updated_at, updated_by) VALUES ($1,$2,$3,$4)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at, updated_by = EXCLUDED.updated_by`,
      [key, encryptSetting(this.settingsSecret, value), Date.now(), updatedBy],
    );
  }
}
