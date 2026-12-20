# Bot deployment service (Heroku)

This service deploys each user's WhatsApp bot as its **own Heroku app** through the official Heroku Platform API.
Firebase is not used anywhere in it. It replaces the old runner that executed bots as child processes on one host.

## How a deployment works

1. The site calls `POST /api/bots/deploy` (verified accounts, existing rate limits) which forwards to this service.
2. The service records the request in **Postgres** (one row; caps and the one-bot-per-number rule are enforced in a transaction).
3. It resolves the latest commit of `BOT_REPO`/`BOT_REPO_BRANCH`, downloads that exact commit from GitHub, drops files Heroku does not need
   (`.github`, `test`, `scripts`, `README`, `.env*`, local session folders), checks `package.json`, `Dockerfile` and `heroku.yml` are present,
   installs the command bridge, and repacks it as a tarball. GitHub failures are retried with backoff; an unknown repo or a broken archive fails the deployment.
4. It creates a Heroku app (`esbot-<random>`, container stack, owned by `HEROKU_TEAM` if set), sets the Config Vars, uploads the tarball via `POST /sources`,
   starts a build, waits for the build and release, then scales `web` to 1.
5. A background reconciler (not the browser) polls Heroku with growing intervals (10 s while building, 30 s while pairing, 5 min once connected), honours
   `Retry-After`/rate-limit headers, and derives `downloading → extracting → installing → starting → pairing → connected` from Heroku build/release/dyno state
   and the bot's log lines. The site just reads the stored status, so user polling costs no Heroku calls.
6. A failed build/release is `crashed`/`failed` and is never reported as deployed.

Stop = scale to 0. Restart = re-apply Config Vars, then restart (or rebuild if the bot repo has a newer commit). Delete = delete the Heroku app and the stored session.
Logs are read live from Heroku (last ~400 lines, secrets redacted) and are not stored.

## Config Vars set on every bot app

`PHONE_NUMBER`, `SELF_URL` (the app's own URL, so the bot's keep-alive ping hits itself), `MONGODB_URI` (session storage), `ESTEAMS_BRIDGE_TOKEN`,
`ES_TEAMS_API_KEY` (the admin-set deploy key), plus any of `WHATSAPP_CHANNEL_JID, UPDATE_REPO, UPDATE_BRANCH, ES_TEAMS_API_BASE_URL, SET_PROFILE_NAME,
AUTO_FOLLOW_CHANNELS, MARK_ONLINE` (and anything listed in `BOT_EXTRA_ENV_KEYS`) that are set on this service. Infrastructure secrets are never forwarded.

## WhatsApp sessions

Heroku's disk is wiped on every restart/deploy, so sessions are **not** kept on disk. The bot already supports MongoDB sessions: every bot app gets
`MONGODB_URI=$BOT_SESSION_MONGODB_URI` and stores its credentials under `sessionId = <phone number>` in the `authstates` collection. Deployments are refused
(HTTP 503) if `BOT_SESSION_MONGODB_URI` is missing, unless `BOT_ALLOW_EPHEMERAL_SESSIONS=true` (not recommended).

Existing sessions backed up in Firestore can be copied once with `scripts/migrate-sessions-from-firestore.js` (dry run by default; see the header of the file).

## Environment variables of this service

| Variable | Required | Purpose |
| --- | --- | --- |
| `INTERNAL_API_KEY` | yes | Shared secret with the main site (same value on both). |
| `DATABASE_URL` | yes | Postgres (Heroku Postgres add-on sets it). |
| `HEROKU_API_KEY` | yes | Long-lived token of the account that owns bot apps: `heroku authorizations:create -d es-teams-bots`. Never sent to browsers or logged. |
| `BOT_SESSION_MONGODB_URI` | yes | MongoDB for WhatsApp sessions. |
| `HEROKU_OAUTH_REFRESH_TOKEN` + `HEROKU_OAUTH_CLIENT_SECRET` | no | Use an OAuth client instead of a static token; access tokens are refreshed automatically. |
| `HEROKU_TEAM`, `HEROKU_REGION` | no | Team that owns the apps; region (default `us`). |
| `BOT_REPO`, `BOT_REPO_BRANCH` | no | Default `esteamsx/ES_TEAMS-V1`, `main`. |
| `BOT_DYNO_SIZE` | no | Default `basic` (always on). `eco` sleeps without web traffic and shares 1,000 hours across the account. |
| `BOT_MAX_ACTIVE`, `BOT_MAX_PER_USER`, `BOT_DEPLOYS_PER_HOUR` | no | Defaults 5, 1, 20. |
| `BOT_AUTO_UPDATE`, `BOT_UPDATE_CHECK_INTERVAL_MS` | no | Rebuild running bots when the repo gets a new commit (default on, every 30 min, staggered). |
| `BOT_COMMAND_BRIDGE` | no | `false` to deploy the bot's own startup untouched (disables channel reactions / number check). |
| `GITHUB_TOKEN` | no | Only to raise GitHub API rate limits. |
| `SETTINGS_ENCRYPTION_KEY`, `BOT_BRIDGE_SECRET` | no | Default to `INTERNAL_API_KEY`. |
| `BOT_APP_PREFIX`, `BOT_MAX_AUTO_REPAIRS`, `BOT_BUILD_TIMEOUT_MS`, `BOT_START_TIMEOUT_MS`, `BOT_MAX_ARCHIVE_MB` | no | Tuning. |

The main site needs only `BOT_SERVICE_URL` and `INTERNAL_API_KEY`, as before. `FIREBASE_SERVICE_ACCOUNT_KEY` is no longer used by this service.

## Heroku setup

```sh
heroku create es-teams-bot-service
heroku addons:create heroku-postgresql:essential-0
heroku config:set INTERNAL_API_KEY=... HEROKU_API_KEY=... BOT_SESSION_MONGODB_URI=...
git subtree push --prefix bot-service heroku main   # or deploy bot-service/ however the existing service is deployed
```
Health check: `GET /internal/health`. Admin status: site route `GET /api/admin/bots/heroku-status`.
