# Emmy API integration

Provider docs: https://apis.emmyhenztech.name.ng/docs (endpoint list: /api/list).
Contract: `GET /api/<name>?param=value` returns `{ status, creator, took, result }`; errors carry `error` and a real HTTP status; premium endpoints take an `X-Api-Key` header.

## Configuration (environment variables, all optional)
| Variable | Purpose |
|---|---|
| `EMMY_API_KEY` | Sent as the `X-Api-Key` header when set. Not needed for the free endpoints used here. |
| `EMMY_API_BASE_URL` | Override the base URL (default `https://apis.emmyhenztech.name.ng`). |

No key or secret is stored in the code.

## Existing integrations (same routes, same response shapes)
| Feature | Emmy providers, in order | Last-resort fallback (your existing code) |
|---|---|---|
| MP3 / MP4 (YouTube) | **Moved to PakiDev, see PAKIDEV-INTEGRATION.md** | direct ytdl-core |
| TikTok download | savetik, vibetik-tiktokdl, tiktokdl-rapidapi, aio-rapidapi | tikwm |
| TikTok profile | tiktok-inspector | tikwm |
| Instagram download | snapsave, igexport, aio-rapidapi | page scrape |
| Facebook download | fbdown | page scrape |

## Developer API provider audit
The Developer API keeps all existing `/api/v1/dev/*` paths, API-key auth, plan limits, promo handling, response shapes, and the signed `/api/v1/dev/dl/:token` proxy. Its 16 listings remain on the same dashboard and documentation cards.

| Developer API | Provider status | Verification / reason |
|---|---|---|
| `ytdl` | PakiDev (existing) | Already uses the PakiDev YouTube integration. |
| `pinterest` | Migrated to PakiDev `/v1/pinterest` | Live request returned a Pinterest photo; its `pinimg.com` JPEG URL was reachable. The existing signed-download response is preserved. |
| `livescore` | PakiDev by default; Emmy retained for `edition` requests | PakiDev's live/fixture endpoint returned 523 fixtures across 128 leagues and the existing `{ matches }` response is preserved. Its `league` filter was not verified as equivalent to Emmy's `edition` filter, so edition-specific requests still use Emmy. |
| `spotify` | Retained on Emmy | PakiDev `/v1/spotify` returned no downloadable formats (`formats: []`) for the tested track and only a preview, so it is not equivalent to the full-track MP3 route. |
| `soundcloud` | Retained on Emmy | No equivalent SoundCloud downloader was documented in PakiDev's current endpoint catalog. |
| `websearch`, `imagesearch`, `ytsearch`, `tiktoksearch`, `pinterestsearch`, `githubsearch`, `ytchannel` | Retained on Emmy | No matching search/channel-analysis endpoints were documented in PakiDev's current endpoint catalog. |
| `forecast` | Retained on Emmy | PakiDev documents a five-day city forecast; this route promises a 10-day forecast. |
| `pastquestions` | Retained on Emmy | No JAMB/WAEC/NECO question-bank equivalent was documented. |
| `tts` | Retained on Emmy | PakiDev's documented TTS is POST/WAV with a different voice contract; no compatible response path was verified. |
| `ytsummary` | Retained on Emmy | PakiDev's YouTube transcript endpoint is not a video summarizer. |

Outside this Developer API scope, the TikTok, Instagram, and Facebook site integrations remain unchanged on their existing Emmy/fallback paths.

## Verify on your server
    node --test                         # unit/integration tests (mock Emmy server)
    node scripts/emmy-live-check.mjs    # calls every provider live and reports what works
