# ES TEAMS bot hosting: deployment and operations

## Architecture

| Piece | Where it runs | Role |
|---|---|---|
| Main website (`server.js`) | existing **Heroku** app | UI, accounts, plans, ALTCHA, emails. Talks to the bot service over HTTPS with `INTERNAL_API_KEY`. |
| **bot-service** (this folder) | Existing bot-service host | Orchestrates bots: plans/limits, expiry, Firebase source store, Heroku Platform API. |
| Orchestration data | **Render PostgreSQL** (`DATABASE_URL`, Internal Database URL) | Servers, source-version metadata, expiry clocks, notification records, audit trail. |
| WhatsApp sessions | **MongoDB Atlas** (`BOT_SESSION_MONGODB_URI`) | One session per WhatsApp number. Survives restarts and redeploys. |
| Bot instances | One **Heroku app** each, created via the Heroku Platform API | Run the bot from the admin-uploaded ZIP. |
| Uploaded ZIP + extracted source | **Firebase Storage** under `FIREBASE_STORAGE_PREFIX` | Survives restarts and redeploys without a Render disk. PostgreSQL stores version metadata; Firebase Storage stores the ZIP and extracted source. |

There is **no GitHub download** any more. Deployments are built from the ZIP an administrator uploaded and **activated**. With no active version, server creation is refused (generic message to users, exact cause in the service log).

## Environment variables

**bot-service**

| Variable | Required | Notes |
|---|---|---|
| `INTERNAL_API_KEY` | yes | Shared secret. **Same value** as on the website. Generate with `openssl rand -hex 32`. |
| `DATABASE_URL` | yes | Render PostgreSQL **Internal Database URL** (same region). Set `DATABASE_SSL=false` if you use the internal URL and see TLS errors. |
| `BOT_SESSION_MONGODB_URI` | yes | Atlas connection string for a database user limited to the sessions database. |
| `HEROKU_API_KEY` | yes* | Heroku API token (`heroku authorizations:create`) used to create/manage bot apps. *Or the OAuth pair `HEROKU_OAUTH_CLIENT_SECRET` + `HEROKU_OAUTH_REFRESH_TOKEN`. |
| `HEROKU_TEAM` | no | Create bot apps in this team. |
| `FIREBASE_STORAGE_BUCKET` | yes | Existing Firebase Storage bucket used for uploaded ZIPs and extracted source. |
| `FIREBASE_SERVICE_ACCOUNT_KEY` | yes* | Firebase service-account JSON, unless the hosting environment supplies Application Default Credentials. |
| `FIREBASE_STORAGE_PREFIX` | no | Object prefix for source versions. Default `es-teams-bot-source`. |
| `GOOGLE_CLOUD_PROJECT` | recommended | Firebase/Google Cloud project ID when using the service-account configuration. |
| `SITE_BASE_URL` | yes | Public URL of the website. Used to ask it to send expiry e-mails. |
| `SETTINGS_ENCRYPTION_KEY` | recommended | Encrypts the stored developer API key. Falls back to `INTERNAL_API_KEY`. |
| `BOT_BRIDGE_SECRET`, `BOT_PUBLIC_BASE`, `BOT_HEROKU_STACK`, `BOT_DYNO_SIZE`, `HEROKU_REGION` | no | Unchanged from before. |
| `BOT_MAX_ACTIVE` | no | Global cap on running servers. Default **100** (was 5). Plan limits are enforced per user. |
| `BOT_SOURCE_MAX_MB` / `BOT_SOURCE_MAX_UNPACKED_MB` | no | ZIP upload limit (default 60) / unpacked limit (default 300). |
| `BOT_EXPIRED_RETENTION_DAYS` | no | Days an expired free server is kept stopped before automatic deletion. Default **7**. `0` = never auto-delete. |
| `BOT_EXPIRY_SWEEP_MS` | no | Expiry/reminder sweep interval. Default 60000. |

Removed: `BOT_REPO`, `BOT_REPO_BRANCH`, `GITHUB_TOKEN`, `BOT_AUTO_UPDATE`, `BOT_UPDATE_CHECK_INTERVAL_MS`, `BOT_MAX_PER_USER`.

**Website**: `INTERNAL_API_KEY` (same value), `BOT_SERVICE_URL`, `SITE_URL`, plus the existing Gmail/ALTCHA settings. Nothing else is new.

## Deploy the bot-service

1. Keep using the existing PostgreSQL and bot-service host; no Render Persistent Disk is required.
2. Add `FIREBASE_STORAGE_BUCKET`, `FIREBASE_SERVICE_ACCOUNT_KEY`, and `GOOGLE_CLOUD_PROJECT` to the bot-service environment, using the existing Firebase project. Keep `FIREBASE_STORAGE_PREFIX` at its default unless a separate prefix is desired.
3. Redeploy the bot-service so it selects `FirebaseSourceStore`. Tables are created automatically on first start; existing deployment rows are kept.
4. On the website add `BOT_SERVICE_URL` and the same `INTERNAL_API_KEY`, then deploy the website.
5. Open **Admin → Bot Source**: *Firebase Storage ready* must be green. Upload the bot ZIP and tick **Activate after upload** (the first upload is activated automatically).

A single instance is assumed (a disk can only attach to one). The expiry sweeper is safe against restarts: all state is in PostgreSQL.

## Bot source ZIP

Admin → **Bot Source (ZIP)**.

* **Upload**: validated before anything is written: ZIP signature, size, entry count, unpacked size, per-file size, compression-ratio (zip-bomb) check, no absolute paths, `..`, backslashes, drive letters, control characters, symlinks/devices, encrypted entries, duplicate (case-insensitive) names. A single wrapper folder (`repo-main/`) is stripped. `package.json` must exist and parse; with the container stack `heroku.yml` and `Dockerfile` are required, otherwise a `Procfile` or `npm start`. `.env*`, `.git`, `node_modules` are never stored.
* **Versions**: each upload is a numbered version (uploader, time, size, SHA-256, file count). **Activate** switches which version *new* deployments use. Activating or uploading never rebuilds existing servers.
* **File manager** (active version): browse, go up, delete one item, select all / delete selected, **Delete all** (type `DELETE ALL`). It uses a temporary workspace while reading and safely writes the result back to Firebase Storage; it cannot leave the version folder (no traversal, symlinks refused). **Restore files** re-extracts the untouched original ZIP. Every destructive action is written to the audit log (shown under the manager).
* Users' servers are rebuilt from the active version only when the owner presses **Redeploy**.

## Plans, expiry and rollover

| Plan | Servers | Expiry |
|---|---|---|
| Free | 1 | 5-day cycle |
| Premium (active verification) | 5 | never |
| Business Premium | 15 | never |
| Administrator | unlimited | never |

* Limits are enforced in PostgreSQL under an advisory lock (concurrent requests cannot exceed them). **Every server a user still has counts** (running, stopped, failed or expired); deleting a server frees its slot. The plan is read from the signed-in account on the server, never from the browser.
* A free server's clock starts when Heroku has built, released and scaled it up for the first time (`expires_at = activation + 5 days`, UTC epoch). Refreshing never changes it.
* **Rollover** opens at ≤ 3 days remaining and sets expiry to *now + 5 days* (no stacking). It needs an ALTCHA solution bound to this user, this server and `rollover`, valid 5 minutes, single use (existing ALTCHA verifier). The site then sends the service a signed, single-use, 2-minute attestation, and the service re-checks ownership and eligibility under a row lock.
* **Expiry** is enforced by the service: the dyno is scaled to 0 and the server shows *Expired*; the WhatsApp session is kept. Start/Restart/Redeploy are refused. Within `BOT_EXPIRED_RETENTION_DAYS` the owner can **Reactivate** (same ALTCHA flow, 5 days from then, server restarts). After that the server and its stored session are deleted automatically.
* **Plan changes**: the site reports every owner's plan to the service every 6 hours and whenever they open the page. Upgrading removes the clock; falling back to Free starts a fresh 5-day clock.
* **E-mails** (sent by the website's existing mailer; the service never sees addresses): reminder 24 h before expiry, notice at expiry. Recorded per (server, kind, cycle) in `bot_notifications`; a failure is retried (max 4 attempts, 15 min apart); restarts cannot duplicate or lose them. Premium users never get them.

## Logs and privacy

Users see only bot output and friendly progress lines. Heroku platform/audit events, router lines, e-mail addresses, IPs, Heroku app names, UUIDs, tokens and connection strings are removed on the server. Admins get the full log (secrets still redacted) from the **Logs** button on a user's server. Console polling is served from an 8-second cache, so many open tabs do not multiply Heroku calls.

## Verify a deployment on Heroku

1. Create a server from the site (free account is fine). Watch Overview move Preparing → Deploying → Starting → Awaiting pairing.
2. In Heroku, an app named `esbot-xxxxxxxxxx` exists under your account/team with one `web` dyno `up`.
3. Enter the pairing code in WhatsApp → Linked Devices. Status becomes *Running*.
4. Restart from Power: it reconnects **without** a new pairing code (session came from MongoDB).
5. Console shows readable lines and no e-mails/IPs.

## Existing data and migration

* PostgreSQL migrations are additive. Existing `bot_deployments` rows get `plan_tier='premium'` (exempt) until the plan sync classifies them (≤ 6 h or the owner's next visit); a Free owner then gets a 5-day clock starting then.
* Servers that already exist keep running on the code they were built from. Upload and activate a ZIP **before** users create new servers.
* Sessions still only in Firestore: `node scripts/migrate-sessions-from-firestore.js` (dry run, writes nothing) then `--apply`. It does not delete Firestore backups.

## Backup, rollback, recovery

* **Source**: Firebase Storage contains each version and its `original.zip`; use the existing Firebase backup/export process if needed. Re-upload any ZIP to recover; **Restore files** undoes file-manager deletions.
* **Rollback of a bad bot version**: *Activate* the previous version, then press *Redeploy* on affected servers.
* **PostgreSQL**: enable Render's backups; to roll back the service, redeploy the previous commit (schema changes are additive and backwards compatible).
* **Missing Firebase configuration or objects**: the service reports *Storage problem* and refuses uploads/new servers; running bots are unaffected. Restore the Firebase Storage variables/objects and re-upload the ZIP if needed.

## Tests

```
cd bot-service && npm test      # 47 run without a database; 22 integration tests need TEST_DATABASE_URL (a real Postgres)
node --test test/bot-hosting-routes.test.js test/bot-deploy-heroku.test.js   # website side (repo root)
```
Not covered by automation (needs real credentials): Render startup, Render Postgres, MongoDB Atlas persistence across redeploys, real Heroku builds, the command bridge on a live bot, real e-mail delivery, and the ALTCHA widget in a browser. Verify these manually with the steps above.

Note: the `tar` package is still listed in `package.json` only to keep `package-lock.json` in sync; the code no longer uses it (run `npm uninstall tar` locally to drop it and commit the updated lock file).
