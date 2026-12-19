# Emmy Henz API integration audit

Provider documentation: https://apis.emmyhenztech.name.ng/docs (endpoint catalog: https://apis.emmyhenztech.name.ng/api/list). The public catalog reported 198 upstream endpoints at the time of the audit; that is the provider's catalog size, not the number integrated into this repository.

The agreed migration scope is the Developer API (`/api/v1/dev/*`). The repository has 16 dedicated Developer API listings in `routes/dev-api-emmy.js` and four additional shared-service routes in `routes/dev-api.js`: `facebook`, `instagram`, `tiktok`, and `tiktokstalk`. A repository-wide code scan found 27 distinct Emmy upstream endpoint names connected to these Developer API features; several are conditional or retained as fallback providers. This reconciles the apparent discrepancy: 198 endpoints exist in Emmy's upstream catalog, but this application did not wire all of them into its Developer API.

## Emmy upstream identifiers found in Developer API code

The dedicated Developer API module references 19 distinct Emmy endpoint identifiers: `spotidown`, `soundcloud-download`, `google-search`, `bing-search`, `bing-images`, `y2mate-search`, `getdl-search`, `pinterest-search`, `github-search`, `ytstalk`, `livescore`, `accuweather`, `pastq-exams`, `pastq-explain`, `pastq-questions`, `pastq-subjects`, `pastq-years`, `edgetts`, and `gitmind-ytsummerizer`.

The four shared Developer API routes additionally reach eight unique Emmy identifiers through their existing resolver fallbacks: `savetik`, `vibetik-tiktokdl`, `tiktokdl-rapidapi`, `aio-rapidapi`, `tiktok-inspector`, `snapsave`, `igexport`, and `fbdown`. `aio-rapidapi` is counted once although both TikTok and Instagram helpers reference it. The total is therefore 27 distinct upstream identifiers, not 29+ local routes.

## Developer API provider audit

| Developer API feature | Current provider behavior | Verification and decision |
|---|---|---|
| `ytdl` | PakiDev (already migrated) | Existing YouTube adapter retained. |
| `pinterest` | PakiDev `/v1/pinterest` | Live request returned a photo and an `i.pinimg.com` image URL. Existing signed-download response is preserved. |
| `livescore` | PakiDev by default and for `epl`/Premier League aliases; Emmy for other editions or PakiDev failure | PakiDev's unfiltered adapter previously returned 523 fixtures across 128 leagues. `GET /v1/football?league=epl&type=fixtures` returned five EPL fixtures, so only the tested EPL edition aliases map into the existing `{ matches }` response. The raw `live=1` call returned zero live matches at test time, a valid empty live result. All other edition values remain on Emmy until their PakiDev league filters are verified. |
| `tiktok` download | PakiDev `/v1/tiktok` first; existing resolver fallback remains | Live request returned `ok:true`, video media type, and a direct URL in `formats[0].url`. Existing response fields and signed-download proxy are preserved. |
| `tiktokstalk` | PakiDev `/v1/ttinfo` first; existing resolver fallback remains | Live request returned username/name, follower, following, likes, videos, verification, bio, and avatar fields; mapped to the existing profile response. |
| `instagram` download | PakiDev `/v1/instagram` first; existing resolver fallback remains | Live request returned `ok:true`, a video URL, and MP4 formats at 1280p and 1920p. Existing response fields and signed-download proxy are preserved. |
| `facebook` download | PakiDev `/v1/facebook` first; existing resolver fallback remains | Live request returned `ok:true`, direct video media, and 720p/1080p MP4 formats; existing HD/SD response fields are preserved. |
| `spotify` | Emmy retained | PakiDev `/v1/spotify` returned `formats: []` and preview fields only for the tested track; it did not provide the full downloadable MP3 this route promises. |
| `soundcloud` | Emmy retained | No equivalent SoundCloud downloader was documented in PakiDev's endpoint catalog. |
| `websearch`, `imagesearch`, `ytsearch`, `tiktoksearch`, `pinterestsearch`, `githubsearch` | Emmy retained | PakiDev's documented downloader/profile/trending endpoints do not provide the same keyword-search results. |
| `ytchannel` | Emmy retained | PakiDev `/v1/ytinfo` returned channel profile metrics but no recent-video list for the route's requested video analysis; not sufficiently equivalent. |
| `forecast` | Emmy retained | PakiDev `/v1/weather?city=Karachi` returned current conditions and five forecast entries; this route promises ten days. |
| `pastquestions` | Emmy retained | No JAMB/WAEC/NECO question-bank equivalent was documented. |
| `tts` | Emmy retained | PakiDev's documented TTS call returned HTTP 502 in the live test. Its POST/WAV and voice-ID contract also differs from the existing branded MP3 URL response. |
| `ytsummary` | Emmy retained | PakiDev `/v1/yttranscript` returned transcript text and segments, not a video summary. |

## Shared services and scope boundary

The shared TikTok, Instagram, and Facebook service modules still contain their established Emmy and non-Emmy fallback logic. The four Developer API routes now attempt the verified PakiDev downloader/profile endpoint first and preserve the previous resolver as a fallback if PakiDev fails or returns unusable data. These changes are limited to the Developer API route behavior; no frontend, dashboard design, API key/authentication, rate-limit, usage-tracking, or unrelated site integration was changed.

Other Emmy-related strings outside the `/api/v1/dev/*` scope remain untouched, including the provider configuration in `services/channel-service.js` and the legacy provider constant in `services/cinexora-live-tv.js`, as required by the user's Developer-API-only scope.

## Configuration and verification

No new environment variable was added. PakiDev uses the existing backend-only `PAKIDEV_API_KEY`; no secret value is stored in this repository. Live checks covered each documented PakiDev candidate that could plausibly correspond to an Emmy-backed Developer API feature. Syntax checks and whitespace validation are run before commit; the full site suite is intentionally not run per user instruction.
