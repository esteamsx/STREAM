import crypto from "crypto";
import pg from "pg";

pg.types.setTypeParser(20, (v) => Number(v)); // bigint -> number (epoch milliseconds)

export const ACTIVE_STATUSES = ["downloading", "extracting", "installing", "starting", "pairing", "connected", "reconnecting"];
export const TERMINAL_PHASES = ["failed", "stopped"];

const SCHEMA = `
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
  };
}

/** What the website's own UI is allowed to see. Heroku identifiers are included only for admins. */
export function publicBot(bot, { admin = false } = {}) {
  const base = {
    id: bot.id, label: bot.label, phoneNumber: bot.phoneNumber, status: bot.status,
    pairingCode: bot.pairingCode ?? null, pairingCodeAt: bot.pairingCodeAt ?? null, connectedAt: bot.connectedAt ?? null,
    lastError: bot.lastError ?? null, stoppedByUser: !!bot.stoppedByUser, createdAt: bot.createdAt, updatedAt: bot.updatedAt,
  };
  if (admin) Object.assign(base, { uid: bot.uid, appName: bot.appName, appUrl: bot.appUrl, phase: bot.phase, sourceSha: bot.sourceSha, attempts: bot.attempts });
  return base;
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

  /** Enforces the per-user and global caps and the one-bot-per-number rule atomically. */
  async createDeployment({ id, uid, label, phoneNumber, isAdmin, maxPerUser, maxActive }) {
    const client = await this.pool.connect();
    const now = Date.now();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(hashtext('esbot-capacity'))");
      if (!isAdmin) {
        const mine = await client.query("SELECT count(*)::int AS n FROM bot_deployments WHERE uid = $1", [uid]);
        if (mine.rows[0].n >= maxPerUser) throw Object.assign(new Error(`You can only deploy ${maxPerUser} instance${maxPerUser === 1 ? "" : "s"}.`), { code: "user_cap" });
      }
      const active = await client.query("SELECT count(*)::int AS n FROM bot_deployments WHERE status = ANY($1)", [ACTIVE_STATUSES]);
      if (active.rows[0].n >= maxActive) throw Object.assign(new Error(`Deployment limit reached (${maxActive}/${maxActive}). Try again once a slot frees up.`), { code: "global_cap" });
      const dup = await client.query("SELECT 1 FROM bot_deployments WHERE phone_number = $1", [phoneNumber]);
      if (dup.rowCount) throw Object.assign(new Error("That number already has a deployment. Delete it first to deploy again."), { code: "duplicate" });
      const { rows } = await client.query(
        `INSERT INTO bot_deployments (id, uid, label, phone_number, status, phase, phase_started_at, next_check_at, created_at, updated_at)
         VALUES ($1,$2,$3,$4,'downloading','prepare',$5,$5,$5,$5) RETURNING *`,
        [id, uid, label, phoneNumber, now],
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
                      WHERE next_check_at <= $1 AND phase NOT IN ('failed','stopped')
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
