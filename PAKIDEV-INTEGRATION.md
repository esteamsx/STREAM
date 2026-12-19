# PakiDev integration (YouTube, Developer API, and Live TV)

Provider reference: https://api.pakidev.com/endpoints. API base: `https://api.pakidev.com/v1`; requests use the backend-only `x-api-key` header and return an `{ ok, data }` envelope.

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `PAKIDEV_API_KEY` | yes | Provider key; backend only and never returned to clients. |
| `PAKIDEV_YT_PATHS` | no | Ordered list of PakiDev endpoint names for YouTube. Defaults to `youtube`. |
| `PAKIDEV_API_BASE_URL` | no | Optional base URL override for tests. |

No new environment variables were added for this Developer API migration.

## Verified Live TV migration

The official PakiDev endpoint catalog documents `GET /v1/iptv` with the backend-only `x-api-key` header. The adapter uses `mode=categories` for the existing category menu and `mode=channels` with category/search filters for channel grids. It normalizes channel IDs, names, countries, HTTPS logos, and the provider's ordered `streams[].url` list without exposing the provider key to the browser.

The existing Live TV page, route names, HLS player, signed site tokens, playlist rewriting, channel search, category browsing, and playback error states were preserved. The HLS proxy now resolves PakiDev streams and tries alternate URLs returned for a channel when the first source is unavailable. `cinexora-live-tv.js` remains in the repository untouched for non-Live-TV compatibility, but it is no longer imported by the Live TV routes.

Focused live verification with the supplied backend credential retrieved 30 categories, 448 channels in the News category, and valid names/logos/countries. Sports, News, and Pakistan samples returned HLS URLs; multiple independent URLs returned HTTP 200 HLS playlists with `#EXTM3U`/`#EXT-X` content, including a follow-up media response. Stream availability is provider-controlled and can change, so the player continues to handle alternate URLs and playback errors.

## Verified Developer API changes

All public `/api/v1/dev/*` paths, authentication, plan limits, promotional handling, usage tracking, response contracts, and the signed `/api/v1/dev/dl/:token` proxy remain in place. No dashboard layout or frontend design was changed.

| Existing Developer API route | PakiDev provider | Live verification and compatibility handling |
|---|---|---|
| `ytdl` | Existing `/v1/youtube` integration | Existing YouTube download adapter remains unchanged. |
| `pinterest` | `/v1/pinterest` | HTTP 200 with a public photo result and `i.pinimg.com` image URL. The route validates and signs its download as before. |
| `livescore` (no edition) | `/v1/football` | Existing adapter normalizes live, fixture, and result data to `{ matches }`; a prior live check returned 523 fixtures across 128 leagues. `live=1` returned zero games while none were in play at test time. |
| `livescore` (`edition=epl` / Premier League aliases) | `/v1/football?league=epl` | `league=epl&type=fixtures` returned five EPL fixtures. Only the tested EPL edition and its Premier League aliases use the PakiDev adapter; other edition values and provider failures retain the existing Emmy path pending verification. |
| `tiktok` | `/v1/tiktok` | HTTP 200, `ok:true`, video result with one direct media format. The route adapts the PakiDev result to the existing JSON fields and signed-download URL; existing resolver remains as a fallback. |
| `tiktokstalk` | `/v1/ttinfo` | HTTP 200 with public TikTok profile fields; normalized to the existing profile response. Existing resolver remains as a fallback. |
| `instagram` | `/v1/instagram` | HTTP 200 with video URL and MP4 formats (1280p and 1920p) for the public sample. Existing JSON contract and signed-download flow remain; previous resolver is the fallback. |
| `facebook` | `/v1/facebook` | HTTP 200 with video URL and 720p/1080p MP4 formats. Formats are ranked into the existing HD/SD download fields; previous resolver is the fallback. |

PakiDev-first adapters are implemented only in the Developer API routes. Shared existing services are not globally reconfigured, so unrelated consumers keep their previous provider behavior.

## Tested candidates retained on Emmy

- Spotify: `/v1/spotify` succeeded for the tested track but returned `formats: []` with preview-only fields, so the full-track MP3 feature remains on Emmy.
- SoundCloud: no equivalent download endpoint is listed in the current PakiDev catalog.
- Web, image, YouTube, TikTok, Pinterest, and GitHub search: PakiDev's download, profile, transcript, and trending features are not equivalent keyword-search replacements.
- YouTube channel analysis: `/v1/ytinfo` returns profile metrics but not the recent-video analysis requested by the existing endpoint.
- Ten-day forecast: `/v1/weather` returned five forecast entries plus current conditions, not ten days.
- Past questions: no JAMB/WAEC/NECO question-bank equivalent was documented.
- Text to speech: `/v1/tts` returned HTTP 502 in the live check and uses a different POST/WAV/voice-ID contract; keep Emmy until a compatible endpoint succeeds.
- YouTube summarization: `/v1/yttranscript` returned transcript text and segments, not a summary.

## Full Emmy Developer API inventory

The repository currently wires 27 distinct Emmy upstream endpoint names into this Developer API surface. Emmy's public provider catalog reported 198 total upstream endpoints, which should not be confused with endpoints implemented in this application. See [EMMY-API-INTEGRATION.md](EMMY-API-INTEGRATION.md) for the route-by-route audit and exact identifier groups.

## Testing

Live PakiDev checks were run against documented candidate endpoints using the existing backend key; no key was written to this repository. `node --check` and `git diff --check` are run before push. The full site suite is not run, per user instruction.
