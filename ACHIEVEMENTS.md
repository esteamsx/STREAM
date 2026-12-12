# Achievements, Badges and XP: implementation notes

## How it works
- **Engine:** `services/achievements.js`. Every event is verified server side, applied to the player's progress counters, evaluated against the cached achievement definitions, and rewarded inside ONE Firestore transaction (progress, unlocks, XP, coins, unlock counters). Replayed events are rejected using a per-player list of recent event ids.
- **Event sources (no listeners, no polling, no scanning):**
  - Game results: `playerStats.recordResult` (chess, Whot, Ludo, Snakes & Ladders, Tic-Tac-Toe and any other game that already uses it). Only completed, rated, verified results count. Aborted, friendly, duplicate, pair-limited and guest-opponent games are already dropped by that function, so they never reach the engine.
  - Login: `createDeviceSession` (the single place every successful login passes through). One event per Nigerian calendar day (Africa/Lagos, UTC+1).
  - Follow: `followUser`. Likes: post like/unlike. Referrals: `applyReferral`, after the existing referral rules have accepted the referral.
- **Coins:** `creditAchievementCoinsTx` in `services/auth.js` credits the existing wallet through the signed coin ledger (`achievement_reward`), in the same transaction as the unlock.
- **Notifications:** stored in the existing notification centre (`achievement`, `level_up`), plus a popup with animation, optional sound (follows the existing `cx_sound` preference) and a link to `/achievements`. The popup is delivered on the existing unread-notification poll, so it costs no extra Firestore reads.

## Firestore (Spark compatible)
| Path | Purpose |
|---|---|
| `achievementStates/{uid}` | one document per player: XP, level, unlocked map, progress counters, featured badge, weekly and monthly XP, recent event ids |
| `achievements/{id}` | admin created or edited definitions (built-in defaults live in code and are overridden by a document with the same id) |
| `achievementMeta/counts` | unlock count per achievement |
| `achievementMeta/migration` | resumable migration cursor |
| `achievementAudit/{id}` | every admin award, revoke, edit, archive, artwork change (admin, reason, time, user, achievement) |
| `achievementBadges/{id}` | custom badge artwork (256 px PNG, base64) |

`firestore.indexes.json` gains two composite indexes (weekly and monthly XP leaderboard). Deploy them with `firebase deploy --only firestore:indexes`. Until built, the weekly and monthly boards return an error that contains a console link to create them.

`firestore.rules` is a deny-all file. The site only uses Firestore through the Admin SDK (browsers use Firebase Auth only), so no client can ever write XP or badges. Only deploy it if you do not already manage rules; the Admin SDK ignores rules either way.

## Admin dashboard
New "Achievement Management" card: create, edit, enable/disable, archive (never removes earned badges), reorder, upload artwork, XP and coin rewards, requirement type and target, unlock counts, user search, manual award and revoke (reason required and audited), audit log, and the migration runner.

## Historical migration
Players are seeded lazily on their first achievement event, and administrators can run a resumable batch migration (25 accounts per batch) from the dashboard. Only reliable existing records are used: completed-game counters per game, account age, follow count, qualified referrals. Players with more than 3 historical unlocks receive one summary notification instead of a flood.

## Known limitations (documented, not hidden)
- Win streaks, login streaks and genuine-like counts were never recorded, so they start counting from deployment.
- Historical game counters include unrated results the existing stats already counted; they exclude aborted and friendly games.
- Chess games against the bot are not counted (they are not multiplayer results).
- Likes: only likes from accounts older than 24 hours on posts count, a like and its removal cancel out, and comment likes are not counted. Coordinated rings of real aged accounts cannot be fully ruled out by code.
- If the fair-play team later reverses a result, badges already earned from it are not removed automatically; an admin can revoke them (audited).
- XP leaderboards show up to 100 entries per board (cached 60 s) instead of cursor pagination.
- The unlock popup is queued in server memory for 15 minutes; the stored notification is permanent, so nothing is lost on a restart.
- Revoking an achievement removes its XP but does not claw back coins.
