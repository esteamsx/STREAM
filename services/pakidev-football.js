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

function numberOrNull(...values) {
  for (const value of values) {
    if (value === null || value === undefined || value === "") continue;
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function normalizeStatus(match) {
  const raw = text(first(match.status, match.state, match.fixture?.status?.short, match.fixture?.status?.long)).toLowerCase();
  if (match.live === true || /live|playing|1h|2h|half|extra|penalty/.test(raw)) return "live";
  if (/finish|ended|ft|aet|pen/.test(raw)) return "finished";
  return "upcoming";
}

function normalizeMatch(match, index) {
  const teams = match.teams || {};
  const home = match.home || teams.home || match.homeTeam || match.home_team || {};
  const away = match.away || teams.away || match.awayTeam || match.away_team || {};
  const score = match.score || match.scores || {};
  const fixture = match.fixture || {};
  const start = first(match.startTime, match.start_time, match.kickoff, match.date, fixture.date, match.datetime);
  const status = normalizeStatus(match);
  const id = text(first(match.id, match.matchId, match.match_id, fixture.id), `pakidev-${index}`);
  return {
    id,
    league: text(first(match.league?.name, match.competition?.name, match.league, match.competition, match.tournament), "Football"),
    status,
    homeTeam: text(first(home.name, home.team?.name, match.home_name, match.home), "Home"),
    awayTeam: text(first(away.name, away.team?.name, match.away_name, match.away), "Away"),
    homeTeamLogo: text(first(home.logo, home.image, home.team?.logo, match.home_logo)),
    awayTeamLogo: text(first(away.logo, away.image, away.team?.logo, match.away_logo)),
    homeScore: numberOrNull(score.home, score.fulltime?.home, match.homeScore, match.home_score, match.goals?.home),
    awayScore: numberOrNull(score.away, score.fulltime?.away, match.awayScore, match.away_score, match.goals?.away),
    startTime: start ? new Date(start).toISOString() : null,
    matchRound: text(first(match.round, match.matchRound, fixture.round)),
  };
}

function extractMatches(data) {
  if (Array.isArray(data)) return data;
  for (const key of ["matches", "fixtures", "results", "events", "games"]) {
    if (Array.isArray(data?.[key])) return data[key];
  }
  for (const key of ["live", "upcoming", "finished", "data"]) {
    if (Array.isArray(data?.[key])) return data[key];
  }
  return [];
}

export async function getFootballMatches() {
  if (cache.data && Date.now() - cache.at < CACHE_TTL_MS) return cache.data;
  if (inFlight) return inFlight;
  inFlight = requestPakidevExtra("football", { live: 1 }, { timeoutMs: 12000 })
    .then((result) => {
      const matches = extractMatches(result?.data ?? result).map(normalizeMatch).filter((m) => m.homeTeam && m.awayTeam);
      const data = { matches, provider: "pakidev", updatedAt: new Date().toISOString() };
      cache = { at: Date.now(), data };
      return data;
    })
    .finally(() => { inFlight = null; });
  return inFlight;
}

export function __resetFootballCacheForTests() {
  cache = { at: 0, data: null };
  inFlight = null;
}
