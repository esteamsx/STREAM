import { requestPakidevExtra } from "./pakidev-extra-api.js";

const CACHE_TTL_MS = 30 * 1000;
let cache = { at: 0, data: null };
let inFlight = null;

function text(value, fallback = "") {
  const result = String(value == null ? "" : value).trim();
  return result || fallback;
}

function first(...values) {
  return values.find((value) => value !== undefined && value !== null && String(value).trim() !== "");
}

function imageValue(...values) {
  for (const value of values) {
    if (!value) continue;
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "object") {
      const nested = imageValue(value.url, value.src, value.href, value.logo, value.image, value.imageUrl, value.image_url);
      if (nested) return nested;
    }
  }
  return "";
}

function streamValue(...values) {
  for (const value of values) {
    if (!value) continue;
    if (typeof value === "string" && /^https?:\/\//i.test(value.trim())) return value.trim();
    if (Array.isArray(value)) {
      const nested = value.map((item) => streamValue(item)).find(Boolean);
      if (nested) return nested;
    }
    if (typeof value === "object") {
      const nested = streamValue(value.url, value.src, value.href, value.stream, value.streamUrl, value.stream_url, value.m3u8);
      if (nested) return nested;
    }
  }
  return "";
}

const STREAM_KEY_RE = /stream|hls|m3u8|playlist|broadcast/i;
const MEDIA_URL_RE = /^https?:\/\/[^\s"']+\.(?:m3u8|mpd|mp4)(?:[?#][^\s"']*)?$/i;
const NOT_STREAM_KEY_RE = /logo|image|img|icon|badge|flag|thumb|avatar|poster|photo/i;
// Fallback when the provider names its stream fields differently: collect media URLs from the raw match.
function scanStreamUrls(root) {
  const found = [];
  const seen = new Set();
  const walk = (value, key, depth) => {
    if (depth > 6 || found.length >= 8 || value == null) return;
    if (typeof value === "string") {
      const v = value.trim();
      if (!/^https?:\/\//i.test(v) || NOT_STREAM_KEY_RE.test(key)) return;
      if ((MEDIA_URL_RE.test(v) || STREAM_KEY_RE.test(key)) && !seen.has(v)) { seen.add(v); found.push(v); }
      return;
    }
    if (typeof value !== "object" || seen.has(value)) return;
    seen.add(value);
    for (const [k, child] of Object.entries(value)) walk(child, STREAM_KEY_RE.test(k) ? k : (key && STREAM_KEY_RE.test(key) ? key : k), depth + 1);
  };
  walk(root, "", 0);
  return found;
}

let lastMissingStreamLog = 0;
function logMissingStreams(rawMatches) {
  const missing = rawMatches.filter((raw, i) => {
    const m = normalizeMatch(raw, i);
    return m.status === "live" && !m.proxyStreamUrl && !m.streamUrl && !m.alternateStreams.length;
  });
  if (!missing.length || Date.now() - lastMissingStreamLog < 10 * 60 * 1000) return;
  lastMissingStreamLog = Date.now();
  console.warn(`[football] ${missing.length} live match(es) have no stream URL in the provider data. Field names on one of them: ${Object.keys(missing[0]).filter((k) => !k.startsWith("_")).join(", ")}`);
}

function numberOrNull(...values) {
  for (const value of values) {
    if (value === null || value === undefined || value === "") continue;
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function isoDate(value) {
  if (!value) return null;
  if (typeof value === "object") {
    const combined = value.date && value.time ? `${value.date}T${value.time}` : first(value.iso, value.datetime, value.startTime, value.start_time, value.kickoff, value.date, value.timestamp, value.time);
    return isoDate(combined);
  }
  const numeric = typeof value === "number" || (typeof value === "string" && /^\d+(?:\.\d+)?$/.test(value.trim()));
  const n = numeric ? Number(value) : NaN;
  if (!Number.isFinite(n)) {
    const raw = String(value).trim();
    const dayFirst = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:[ T](.+))?$/.exec(raw);
    if (dayFirst) {
      const [, day, month, year, time = "00:00"] = dayFirst;
      const parsed = new Date(`${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}T${time}`);
      if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
    }
  }
  const date = Number.isFinite(n) ? new Date(n < 100000000000 ? n * 1000 : n) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function normalizeStatus(match) {
  if (match._sourceType === "results") return "finished";
  if (match._sourceType === "fixtures") return "upcoming";
  const raw = text(first(match.status, match.state, match.liveStatus, match.fixture?.status?.short, match.fixture?.status?.long)).toLowerCase();
  if (match.live === true || /live|playing|ongoing|in[- ]?play|1h|2h|half|extra|penalty/.test(raw)) return "live";
  if (/finish|ended|completed|ft|aet|pen/.test(raw)) return "finished";
  return "upcoming";
}

function normalizeMatch(match, index) {
  const teams = match.teams || {};
  const home = match.home || teams.home || match.homeTeam || match.home_team || {};
  const away = match.away || teams.away || match.awayTeam || match.away_team || {};
  const score = match.score || match.scores || {};
  const fixture = match.fixture || {};
  const combinedDateTime = match.date && match.time && typeof match.date === "string" && !/[T ]\d{1,2}:\d{2}/.test(match.date) ? `${match.date}T${match.time}` : null;
  const start = first(
    match.startTime, match.start_time, match.kickoff, match.kickoffTime, combinedDateTime, match.date, match.time, match.start,
    match.timestamp, match.kickoff_timestamp, match.startTimestamp, fixture.date, fixture.timestamp, match.datetime
  );
  const scanned = scanStreamUrls(match);
  const explicitProxy = streamValue(match.proxyStreamUrl, match.proxy_stream_url, match.stream, fixture.streamUrl, fixture.stream_url);
  const explicitStream = streamValue(match.streamUrl, match.stream_url, match.m3u8, match.playUrl, match.play_url);
  const proxyStreamUrl = explicitProxy || scanned.find((u) => u !== explicitStream) || "";
  const streamUrl = explicitStream || scanned.find((u) => u !== proxyStreamUrl) || "";
  return {
    id: text(first(match.id, match.matchId, match.match_id, fixture.id), `pakidev-${index}`),
    league: text(first(match.league?.name, match.competition?.name, match.league, match.competition, match.tournament), "Football"),
    status: normalizeStatus(match),
    homeTeam: text(first(home.name, home.team?.name, match.home_name, match.homeTeamName, match.home), "Home"),
    awayTeam: text(first(away.name, away.team?.name, match.away_name, match.awayTeamName, match.away), "Away"),
    homeTeamLogo: imageValue(home.logo, home.image, home.icon, home.badge, home.team?.logo, home.team?.image, match.home_logo, match.homeLogo, match.home_image, match.homeImage),
    awayTeamLogo: imageValue(away.logo, away.image, away.icon, away.badge, away.team?.logo, away.team?.image, match.away_logo, match.awayLogo, match.away_image, match.awayImage),
    homeScore: numberOrNull(score.home, score.fulltime?.home, match.homeScore, match.home_score, match.goals?.home),
    awayScore: numberOrNull(score.away, score.fulltime?.away, match.awayScore, match.away_score, match.goals?.away),
    startTime: isoDate(start),
    matchRound: text(first(match.round, match.matchRound, fixture.round)),
    _sourceType: match._sourceType,
    proxyStreamUrl,
    streamUrl,
    alternateStreams: (Array.isArray(match.alternateStreams) ? match.alternateStreams : Array.isArray(match.streams) ? match.streams : [])
      .map((stream) => ({ title: text(first(stream?.title, stream?.name, stream?.label)), url: streamValue(stream) }))
      .filter((stream) => stream.url),
  };
}

function extractMatches(data) {
  const matches = [];
  const seen = new Set();
  const matchLike = (value) => value && typeof value === "object" && (
    value.home || value.away || value.homeTeam || value.awayTeam || value.home_team || value.away_team || value.teams || value.fixture
  );
  const walk = (value, leagueHint = "") => {
    if (Array.isArray(value)) return value.forEach((item) => walk(item, leagueHint));
    if (!value || typeof value !== "object") return;
    if (matchLike(value)) {
      const item = { ...value };
      if (!item.league && leagueHint) item.league = leagueHint;
      const key = JSON.stringify([item.id, item.matchId, item.home, item.away, item.home_team, item.away_team, item.date, item.time]);
      if (!seen.has(key)) { seen.add(key); matches.push(item); }
      return;
    }
    for (const [key, child] of Object.entries(value)) {
      const lower = key.toLowerCase();
      if (["matches", "fixtures", "results", "events", "games", "live", "upcoming", "ongoing", "finished", "past", "data", "leagues", "competitions"].includes(lower)) {
        walk(child, leagueHint);
      } else if (Array.isArray(child) && child.some(matchLike)) {
        walk(child, leagueHint || key);
      } else if (child && typeof child === "object" && (child.matches || child.fixtures || child.results || child.events)) {
        walk(child, leagueHint || key);
      }
    }
  };
  walk(data);
  return matches;
}

async function fetchFootballMatches(queries) {
  const responses = await Promise.allSettled(queries.map((params) => requestPakidevExtra("football", params, { timeoutMs: 12000 })));
  if (responses.every((response) => response.status !== "fulfilled")) {
    throw Object.assign(new Error("PakiDev football endpoints are unavailable."), { status: 503 });
  }
  const rawMatches = responses.flatMap((response, index) => response.status === "fulfilled"
    ? extractMatches(response.value?.data ?? response.value).map((match) => ({ ...match, _sourceType: index === 0 ? "live" : queries[index].type }))
    : []);
  const matches = rawMatches.map(normalizeMatch).filter((match) => match.homeTeam && match.awayTeam);
  logMissingStreams(rawMatches);
  const priority = { live: 3, fixtures: 2, results: 1 };
  const unique = [...matches.reduce((map, match) => {
    const key = match.id + "|" + match.homeTeam + "|" + match.awayTeam;
    const previous = map.get(key);
    if (!previous || priority[match._sourceType] > priority[previous._sourceType]) map.set(key, match);
    return map;
  }, new Map()).values()].map(({ _sourceType, ...match }) => match);
  return { matches: unique, updatedAt: new Date().toISOString() };
}

export async function getFootballMatches() {
  if (cache.data && Date.now() - cache.at < CACHE_TTL_MS) return cache.data;
  if (inFlight) return inFlight;
  const queries = [{ live: 1 }, { type: "fixtures" }, { type: "results" }];
  inFlight = fetchFootballMatches(queries)
    .then((data) => {
      cache = { at: Date.now(), data };
      return data;
    })
    .finally(() => { inFlight = null; });
  return inFlight;
}

export async function getFootballMatchesForLeague(league) {
  const normalizedLeague = String(league || "").trim().toLowerCase();
  if (!/^[a-z0-9-]{2,30}$/.test(normalizedLeague)) {
    throw Object.assign(new Error("Invalid football league."), { status: 400 });
  }
  return fetchFootballMatches([
    { live: 1, league: normalizedLeague },
    { type: "fixtures", league: normalizedLeague },
    { type: "results", league: normalizedLeague },
  ]);
}

export function __resetFootballCacheForTests() {
  cache = { at: 0, data: null };
  inFlight = null;
}
