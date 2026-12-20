import crypto from "crypto";

function intIn(raw, fallback, min, max) {
  if (raw == null || String(raw).trim() === "") return fallback;
  const value = Number(raw);
  return Number.isSafeInteger(value) && value >= min && value <= max ? value : fallback;
}

function flag(raw, fallback) {
  if (raw == null || String(raw).trim() === "") return fallback;
  return !/^(0|false|no|off)$/i.test(String(raw).trim());
}

const REPO_RE = /^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/;
const BRANCH_RE = /^[A-Za-z0-9_./-]{1,100}$/;
const APP_PREFIX_RE = /^[a-z][a-z0-9-]{1,14}$/;

// Variables an operator may set on the bot service that bots have always inherited.
// Under the old host these were inherited implicitly through process.env; on Heroku
// they are forwarded explicitly so no unrelated secret (Heroku token, DB URL...) leaks.
export const DEFAULT_PASSTHROUGH_ENV = [
  "WHATSAPP_CHANNEL_JID", "UPDATE_REPO", "UPDATE_BRANCH", "ES_TEAMS_API_BASE_URL",
  "SET_PROFILE_NAME", "AUTO_FOLLOW_CHANNELS", "MARK_ONLINE",
];
const FORBIDDEN_PASSTHROUGH = /^(HEROKU_|DATABASE_URL$|INTERNAL_API_KEY$|FIREBASE_|PORT$|BOT_|GITHUB_TOKEN$|PHONE_NUMBER$|MONGODB_URI$|SESSION_)/i;

export function loadConfig(env = process.env) {
  const repo = (env.BOT_REPO || "esteamsx/ES_TEAMS-V1").trim();
  const branch = (env.BOT_REPO_BRANCH || "main").trim();
  if (!REPO_RE.test(repo)) throw new Error("BOT_REPO must look like owner/name.");
  if (!BRANCH_RE.test(branch) || branch.includes("..")) throw new Error("BOT_REPO_BRANCH is not a valid branch name.");
  const appPrefix = (env.BOT_APP_PREFIX || "esbot").trim().toLowerCase();
  if (!APP_PREFIX_RE.test(appPrefix)) throw new Error("BOT_APP_PREFIX must be 2-15 chars: lowercase letters, digits, dashes, starting with a letter.");

  const extraKeys = String(env.BOT_EXTRA_ENV_KEYS || "").split(",").map((k) => k.trim()).filter((k) => /^[A-Z][A-Z0-9_]{1,63}$/.test(k));
  const passthrough = [...new Set([...DEFAULT_PASSTHROUGH_ENV, ...extraKeys])].filter((k) => !FORBIDDEN_PASSTHROUGH.test(k));

  return {
    internalApiKey: env.INTERNAL_API_KEY || "",
    databaseUrl: env.DATABASE_URL || "",
    databaseSsl: flag(env.DATABASE_SSL, /\.(amazonaws|herokuapp)\.com|^postgres(ql)?:\/\/[^@]+@ec2-/.test(env.DATABASE_URL || "")),
    settingsSecret: env.SETTINGS_ENCRYPTION_KEY || env.INTERNAL_API_KEY || "",
    bridgeSecret: env.BOT_BRIDGE_SECRET || env.INTERNAL_API_KEY || "",

    heroku: {
      apiBase: (env.HEROKU_API_BASE || "https://api.heroku.com").replace(/\/+$/, ""),
      oauthBase: (env.HEROKU_OAUTH_BASE || "https://id.heroku.com").replace(/\/+$/, ""),
      apiKey: (env.HEROKU_API_KEY || "").trim(),
      refreshToken: (env.HEROKU_OAUTH_REFRESH_TOKEN || "").trim(),
      clientSecret: (env.HEROKU_OAUTH_CLIENT_SECRET || "").trim(),
      team: (env.HEROKU_TEAM || "").trim(),
      region: (env.HEROKU_REGION || "us").trim(),
      stack: (env.BOT_HEROKU_STACK || "container").trim(),
      dynoSize: (env.BOT_DYNO_SIZE || "basic").trim(),
      requestTimeoutMs: intIn(env.HEROKU_REQUEST_TIMEOUT_MS, 20000, 2000, 120000),
      maxRetries: intIn(env.HEROKU_MAX_RETRIES, 3, 0, 6),
    },

    github: {
      repo, branch,
      apiBase: (env.BOT_GITHUB_API_BASE || "https://api.github.com").replace(/\/+$/, ""),
      codeloadBase: (env.BOT_GITHUB_CODELOAD_BASE || "https://codeload.github.com").replace(/\/+$/, ""),
      token: (env.GITHUB_TOKEN || "").trim(),
      maxArchiveBytes: intIn(env.BOT_MAX_ARCHIVE_MB, 60, 1, 300) * 1024 * 1024,
      timeoutMs: intIn(env.BOT_GITHUB_TIMEOUT_MS, 60000, 5000, 300000),
    },

    appPrefix,
    publicBase: (env.BOT_PUBLIC_BASE || "https://esteamstv.devs.surf").replace(/\/+$/, ""),
    maxActiveBots: intIn(env.BOT_MAX_ACTIVE, 5, 1, 500),
    maxPerUser: intIn(env.BOT_MAX_PER_USER, 1, 1, 50),
    deploysPerHour: intIn(env.BOT_DEPLOYS_PER_HOUR, 20, 1, 1000),
    autoUpdate: flag(env.BOT_AUTO_UPDATE, true),
    updateCheckIntervalMs: intIn(env.BOT_UPDATE_CHECK_INTERVAL_MS, 30 * 60 * 1000, 60 * 1000, 24 * 3600 * 1000),
    commandBridge: flag(env.BOT_COMMAND_BRIDGE, true),
    buildTimeoutMs: intIn(env.BOT_BUILD_TIMEOUT_MS, 25 * 60 * 1000, 60 * 1000, 2 * 3600 * 1000),
    startTimeoutMs: intIn(env.BOT_START_TIMEOUT_MS, 10 * 60 * 1000, 60 * 1000, 3600 * 1000),
    maxAutoRepairs: intIn(env.BOT_MAX_AUTO_REPAIRS, 5, 0, 20),
    maxStepAttempts: intIn(env.BOT_MAX_STEP_ATTEMPTS, 5, 1, 20),

    session: {
      mongoUri: (env.BOT_SESSION_MONGODB_URI || "").trim(),
      allowEphemeral: flag(env.BOT_ALLOW_EPHEMERAL_SESSIONS, false),
    },
    passthrough,
    passthroughValues: Object.fromEntries(passthrough.filter((k) => String(env[k] || "").trim()).map((k) => [k, String(env[k]).trim()])),
  };
}

export function bridgeTokenFor(config, appName) {
  return crypto.createHmac("sha256", String(config.bridgeSecret || "")).update(`esteams-bridge:${appName}`).digest("hex");
}
