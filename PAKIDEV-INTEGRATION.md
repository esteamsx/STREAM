# PakiDev integration (YouTube MP3 / MP4 and selected Developer APIs)

Provider: https://api.pakidev.com (base `https://api.pakidev.com/v1`, header `x-api-key`, responses `{ ok, data }`).

## Environment variables
| Variable | Required | Purpose |
|---|---|---|
| `PAKIDEV_API_KEY` | yes | Provider key. Backend only. Never logged, never in a URL, never in a response. |
| `PAKIDEV_YT_PATHS` | no | Comma list of PakiDev endpoint names to try for YouTube, in order. Default `youtube`. |
| `PAKIDEV_API_BASE_URL` | no | Override the base URL (tests). |

Without `PAKIDEV_API_KEY` the downloaders skip PakiDev and use the direct ytdl-core resolver, and callers see a clean error if that fails too.

## What changed
- `services/pakidev-api.js` (new): the only code that talks to PakiDev. Safe error messages, 5 min cache, duplicate-request merging, circuit breaker (5 failures -> 30 s pause), public-address check on every returned media link.
- `services/media-extract.js` (new): the provider-neutral link/title/duration helpers, moved out of `emmy-api.js` (which re-exports them, so TikTok/Instagram/Facebook are untouched).
- `services/youtube-downloader.js`: Emmy and OmegaTech removed. Same exports and return shapes. Order: PakiDev, then direct ytdl-core.
- `services/omegatech-api.js`: deleted.
- `services/song.js`: title search now uses the existing `yt-search` package only.
- `views/developers-api.js`, `views/developers-api-emmy.js`: documentation text no longer mentions Emmy/OmegaTech.
- `services/auth.js`: API-key lookup cached 60 s (cleared on revoke), invalid keys cached 30 s, `lastUsedAt` written at most every 10 min.
- `routes/dev-api.js`: any `sk_live_...` pattern is redacted from error bodies as a safety net.
- `app.json`: documents `PAKIDEV_API_KEY`.
- `routes/dev-api-emmy.js`: the existing Developer API Pinterest endpoint now calls PakiDev `/v1/pinterest`; the default Developer API live-score listing uses the existing PakiDev football adapter. Both keep their existing public route and response shape.

Unchanged: all `/api/v1/dev/*` URLs, response shapes, key auth, plans, promo handling, usage counting, `/api/v1/dev/dl/:token`.

## Verify on your server (required before relying on it)
    PAKIDEV_API_KEY=sk_live_... node scripts/pakidev-live-check.mjs
    node --test test/pakidev-api.test.js

## Developer API migration checks
- Pinterest: `GET /v1/pinterest?url=...` returned a photo for a public sample pin; the returned `pinimg.com` JPEG URL responded as an image. The site route validates Pinterest hosts and checks the upstream media URL before signing it.
- Football live scores: `GET /v1/football?type=fixtures` returned 523 fixtures across 128 leagues. The existing adapter normalizes these into the Developer API's `{ matches }` response. Emmy remains for `edition`-filtered calls because the PakiDev `league` filter has not been verified as equivalent.
- Spotify: `GET /v1/spotify?url=...` returned a matched track but no full downloadable formats; it exposed only a preview. The Developer API Spotify route therefore stays on Emmy.
- No new environment variables were added; these routes use the existing backend-only `PAKIDEV_API_KEY`.

## Emmy integrations retained
Within the Developer API, Spotify (full-track download), SoundCloud, web/image/YouTube/TikTok/Pinterest/GitHub search, YouTube channel analysis, 10-day forecast, exam past questions, compatible Edge TTS, and YouTube summarization remain on Emmy because the documented PakiDev endpoints were absent, insufficiently equivalent, or returned no full Spotify download. See `EMMY-API-INTEGRATION.md` for the per-route audit.

Outside Developer API scope, the existing TikTok, Instagram, and Facebook site integrations remain unchanged.
