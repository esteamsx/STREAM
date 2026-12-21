# ES TEAMS bot hosting: deployment and operations

## Architecture

| Piece | Where it runs | Role |
|---|---|---|
| Main website (`server.js`) | Existing website host | Admin UI, accounts, plans, ALTCHA, and e-mails. Calls the bot service over HTTPS with `INTERNAL_API_KEY`. |
| `bot-service` | Existing bot-service host | Orchestrates bot apps, validates and snapshots the configured GitHub source, and calls the Heroku Platform API. |
| Orchestration data | Existing PostgreSQL database (`DATABASE_URL`) | Bot records, immutable source-version metadata, encrypted source-repository setting, expiry, and audit data. |
| WhatsApp sessions | MongoDB Atlas (`BOT_SESSION_MONGODB_URI`) | One session per WhatsApp number; survives restarts and redeploys. |
| Bot instances | One Heroku app per bot, created through the Heroku Platform API | Builds the source snapshot from the configured GitHub repository. |
| Bot source | Configured GitHub repository | The selected default-branch commit is pinned when an administrator saves the repository. The bot service downloads that exact commit's archive for each build. |

The source deployment feature does not upload ZIP files or use Firebase Storage. It does not change the existing Heroku integration or introduce a new hosting service.

## Environment variables

**Bot service**

| Variable | Required | Notes |
|---|---|---|
| `INTERNAL_API_KEY` | yes | Shared secret; use the same value on the website and bot service. Generate with `openssl rand -hex 32`. |
| `DATABASE_URL` | yes | Existing PostgreSQL connection used for bot and source metadata. |
| `BOT_SESSION_MONGODB_URI` | yes | MongoDB Atlas connection string for durable WhatsApp sessions. |
| `HEROKU_API_KEY` | yes* | Heroku API token used to create and manage bot apps. *Alternatively configure `HEROKU_OAUTH_CLIENT_SECRET` and `HEROKU_OAUTH_REFRESH_TOKEN`.* |
| `HEROKU_TEAM` | no | Create bot apps in this Heroku team. |
| `BOT_GITHUB_TOKEN` | no | Optional GitHub token. Public repositories work without it. For a private repository, configure a token with repository metadata and contents read access. Never put this token in the website or in the repository URL. |
| `BOT_GITHUB_TIMEOUT_MS` | no | Per-request GitHub timeout, default 20,000 ms; accepted range 2,000–25,000 ms. |
| `BOT_GITHUB_MAX_ARCHIVE_MB` | no | Maximum downloaded GitHub source archive; default 60 MB, allowed 1–250 MB. |
| `BOT_SOURCE_MAX_UNPACKED_MB` | no | Maximum expanded source size; default 300 MB. |
| `BOT_HEROKU_STACK` | no | Existing Heroku stack setting; default `container`. Container builds need `heroku.yml` and `Dockerfile`. |
| `SITE_BASE_URL` | yes | Public website URL, used for expiry e-mails. |
| `SETTINGS_ENCRYPTION_KEY` | recommended | Encrypts stored bot settings, including the saved repository configuration; falls back to `INTERNAL_API_KEY`. |
| `BOT_BRIDGE_SECRET`, `BOT_PUBLIC_BASE`, `BOT_DYNO_SIZE`, `HEROKU_REGION` | no | Existing bot bridge and Heroku settings. |
| `BOT_MAX_ACTIVE` | no | Global cap on running servers. Default 100. |
| `BOT_EXPIRED_RETENTION_DAYS` | no | Days an expired free server stays stopped before automatic deletion. Default 7; `0` disables auto-delete. |
| `BOT_EXPIRY_SWEEP_MS` | no | Expiry/reminder sweep interval. Default 60,000 ms. |

**Website**: `BOT_SERVICE_URL` and the same `INTERNAL_API_KEY`, plus the website's existing authentication, mail, and ALTCHA configuration. No new website credential is required for public GitHub repositories.

## Configure the repository

1. Redeploy the existing bot service and website with the changes. Keep the existing PostgreSQL, MongoDB, and Heroku credentials and connections in place. The source metadata and encrypted setting use the existing PostgreSQL schema.
2. For public source, no GitHub token is required. For private source, set `BOT_GITHUB_TOKEN` on the bot service with read-only access to that repository, then restart/redeploy the service.
3. Sign in as an administrator and open **Admin → Bot Source**. Enter a canonical repository URL such as `https://github.com/esteamsx/STREAM`, then save.
4. Saving is permitted only after the bot service confirms repository access and resolves the default branch to a commit. The canonical URL, branch, and commit SHA are recorded in PostgreSQL in the same transaction as activating the source version.
5. If validation fails, the setting is not changed. The admin panel displays the service's explanation, including invalid URL, inaccessible/private repository, GitHub authorization/rate-limit, and network/timeout errors.

Saving a repository pins a source snapshot. To use newer code, save the repository again; new deployments then use the newly validated commit. Existing bots continue running their current releases until the owner redeploys them. A redeploy uses the source version recorded for that bot, so its source does not silently move when the branch advances.

## Source and build behavior

* GitHub archives are downloaded over HTTPS using the saved full commit SHA rather than a moving branch name. Private repository credentials are sent only to GitHub by the bot service and are not passed through to Heroku apps.
* Archive size, unpacked size, archive paths, entry types, duplicate paths, and checksums are checked before build packaging. Unsafe entries and invalid ZIP data are rejected. The project must include a valid top-level `package.json`; container builds also require `heroku.yml` and `Dockerfile`, while buildpack builds require a `Procfile` or `npm start` script.
* The build workspace excludes `.env*`, `.git`, `.github`, `node_modules`, test/test-fixture directories, scripts, session data, README files, and editor metadata. The source is packed as a tarball for the existing Heroku build/release process.
* GitHub access, archive, validation, bundle, and Heroku errors are returned as deployment failures and recorded using the existing bot status/error handling. The source configuration endpoint is admin-only and protected by the website-to-service internal key.

## Plans, expiry, and rollover

| Plan | Servers | Expiry |
|---|---:|---|
| Free | 1 | 5-day cycle |
| Premium (active verification) | 5 | Never |
| Business Premium | 15 | Never |
| Administrator | Unlimited | Never |

* Limits are enforced in PostgreSQL under an advisory lock. Every server a user still has counts (running, stopped, failed, or expired); deleting a server frees its slot. The plan is resolved from the signed-in account on the website, never from the browser.
* A free server's clock starts after its first successful Heroku build/release/scale-up (`expires_at = activation + 5 days`, UTC epoch). Refreshing does not change it.
* Rollover opens at 3 days or less and sets expiry to now + 5 days, without stacking. It uses a single-use ALTCHA challenge bound to the user and server, then a signed service attestation and a database row lock.
* Expiry scales the dyno to zero and keeps the MongoDB session. Within the retention period the owner can reactivate it; after that, the server and its stored session are deleted.
* Plan sync runs every 6 hours and when the owner opens the deployment page. Expiry e-mails are sent by the website's existing mailer; addresses are never sent to the bot service.

## Logs and privacy

Users see bot output and friendly progress lines. Heroku platform/audit events, router lines, e-mail addresses, IPs, app names, UUIDs, tokens, and connection strings are removed server-side. Admins can view full logs (with secrets still redacted). Console polling uses the existing cache.

## Verify a deployment on Heroku

1. Confirm **Admin → Bot Source** shows the expected GitHub repository, branch, and commit.
2. Create a bot from the website and watch its status move through Preparing, Deploying, Starting, and Awaiting pairing.
3. Confirm the Heroku app is created and its `web` dyno is up.
4. Pair it in WhatsApp → Linked Devices. Restart the bot and confirm the MongoDB-backed session reconnects without another pairing code.
5. Redeploy after saving a newer repository snapshot and confirm the bot status reports a build error if GitHub or Heroku returns a failure.

## Existing data and rollback

* Existing bot deployments and sessions are not deleted or rebuilt by this change. Existing bots keep running their current release until they are explicitly redeployed.
* A saved GitHub source version is immutable metadata (repository URL, branch, commit SHA); the original ZIP/Firebase source objects are not used by the new flow. To roll back a bot, restore/save the previous repository state as a new validated snapshot, then redeploy the affected bot.
* PostgreSQL migrations remain additive. Keep the existing database backup policy and redeploy the previous application commit if an application rollback is needed.
* Sessions that exist only in Firestore remain unrelated to this deployment-source migration; the existing session migration script continues to apply if needed.

## Tests

Run the service tests and website route/architecture tests from the repository root:

```sh
cd bot-service && npm test
cd .. && node --test test/bot-hosting-routes.test.js test/bot-deploy-heroku.test.js
```

PostgreSQL integration coverage requires a disposable database configured with `TEST_DATABASE_URL`. Live GitHub private-repository access, MongoDB persistence across real Heroku redeploys, Heroku builds, and browser-level admin interactions require the corresponding real credentials/environment and should be verified after deployment.
