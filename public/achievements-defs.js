// Achievement catalogue, requirement metrics and level maths. Pure (no DOM or
// Node APIs) so the server engine, the admin dashboard and the pages agree.

export const RARITY_ORDER = Object.freeze(["bronze", "silver", "gold", "platinum", "diamond"]);
export const RARITY_LABELS = Object.freeze({ bronze: "Bronze", silver: "Silver", gold: "Gold", platinum: "Platinum", diamond: "Diamond" });
// Default rewards. Both can be overridden per achievement from the admin dashboard.
export const DEFAULT_XP = Object.freeze({ bronze: 25, silver: 50, gold: 100, platinum: 200, diamond: 500 });
export const COIN_LIMITS = Object.freeze({ bronze: [0, 5], silver: [5, 10], gold: [10, 20], platinum: [20, 35], diamond: [50, 100] });

export const CATEGORIES = Object.freeze({
  chess: "Chess",
  gaming: "Gaming",
  loyalty: "Loyalty",
  community: "Community",
  referral: "Referral",
});

// Every requirement is { metric, target }. The engine keeps one counter per
// metric and an achievement unlocks when counter >= target.
export const METRICS = Object.freeze({
  chessPlayed: "Chess games completed",
  chessWins: "Chess games won",
  chessBestStreak: "Consecutive chess wins",
  gamesPlayed: "Games completed (all games)",
  gamesWins: "Games won (all games)",
  gamesBestStreak: "Consecutive wins (all games)",
  gameKinds: "Different games played",
  multiplayerPlayed: "Multiplayer games completed",
  loginCount: "Successful logins",
  loginBestStreak: "Daily login streak (days)",
  accountAgeDays: "Account age (days)",
  following: "Users followed",
  likesReceived: "Genuine likes received",
  referrals: "Qualified referrals",
});

export const MAX_UNLOCK_TARGET = 1_000_000;

// [id, name, description, category, rarity, icon, metric, target, coins]
const ROWS = [
  ["chess_first_move", "First Move", "Complete your first chess game.", "chess", "bronze", "pawn", "chessPlayed", 1, 0],
  ["chess_first_victory", "First Victory", "Win your first chess game.", "chess", "bronze", "laurel", "chessWins", 1, 2],
  ["chess_enthusiast", "Chess Enthusiast", "Play 25 chess games.", "chess", "silver", "knight", "chessPlayed", 25, 5],
  ["chess_veteran", "Chess Veteran", "Play 100 chess games.", "chess", "gold", "rook", "chessPlayed", 100, 10],
  ["chess_checkmate_specialist", "Checkmate Specialist", "Win 25 chess games.", "chess", "silver", "bishop", "chessWins", 25, 8],
  ["chess_master", "Chess Master", "Win 100 chess games.", "chess", "gold", "queen", "chessWins", 100, 15],
  ["chess_legend", "Chess Legend", "Win 500 chess games.", "chess", "diamond", "king", "chessWins", 500, 100],
  ["chess_winning_streak", "Winning Streak", "Win 5 consecutive games.", "chess", "silver", "flame", "chessBestStreak", 5, 6],
  ["chess_unstoppable", "Unstoppable", "Win 10 consecutive games.", "chess", "platinum", "bolt", "chessBestStreak", 10, 25],
  ["chess_dedication", "Chess Dedication", "Play 1,000 chess games.", "chess", "diamond", "hourglass", "chessPlayed", 1000, 75],

  ["gaming_first_blood", "First Blood", "Win your first game.", "gaming", "bronze", "droplet", "gamesWins", 1, 2],
  ["gaming_explorer", "Game Explorer", "Play 3 different games.", "gaming", "bronze", "compass", "gameKinds", 3, 3],
  ["gaming_all_round", "All-Round Gamer", "Play 5 different games.", "gaming", "silver", "dice", "gameKinds", 5, 8],
  ["gaming_competitive_spirit", "Competitive Spirit", "Complete 50 games.", "gaming", "silver", "swords", "gamesPlayed", 50, 7],
  ["gaming_veteran", "Gaming Veteran", "Complete 250 games.", "gaming", "gold", "shield", "gamesPlayed", 250, 15],
  ["gaming_legend", "Gaming Legend", "Complete 1,000 games.", "gaming", "diamond", "trophy", "gamesPlayed", 1000, 80],
  ["gaming_perfect_streak", "Perfect Streak", "Win 5 consecutive games.", "gaming", "gold", "target", "gamesBestStreak", 5, 12],
  ["gaming_multiplayer_pro", "Multiplayer Pro", "Complete 100 multiplayer games.", "gaming", "gold", "people", "multiplayerPlayed", 100, 12],

  ["loyalty_welcome_aboard", "Welcome Aboard", "Log in successfully for the first time.", "loyalty", "bronze", "door", "loginCount", 1, 0],
  ["loyalty_regular_visitor", "Regular Visitor", "Log in 7 days in a row.", "loyalty", "bronze", "calendar7", "loginBestStreak", 7, 4],
  ["loyalty_dedicated_member", "Dedicated Member", "Log in 30 days in a row.", "loyalty", "silver", "calendarCheck", "loginBestStreak", 30, 9],
  ["loyalty_loyal_member", "Loyal Member", "Log in 90 days in a row.", "loyalty", "gold", "heart", "loginBestStreak", 90, 18],
  ["loyalty_veteran", "ES TEAMS Veteran", "Keep your account for one year.", "loyalty", "platinum", "star", "accountAgeDays", 365, 30],

  ["community_social_starter", "Social Starter", "Follow your first user.", "community", "bronze", "userPlus", "following", 1, 0],
  ["community_network_builder", "Network Builder", "Follow 25 users.", "community", "silver", "network", "following", 25, 6],
  ["community_supporter", "Community Supporter", "Receive 25 genuine likes.", "community", "silver", "thumb", "likesReceived", 25, 7],
  ["community_popular_member", "Popular Member", "Receive 100 genuine likes.", "community", "gold", "spark", "likesReceived", 100, 15],
  ["community_influencer", "Influencer", "Receive 500 genuine likes.", "community", "platinum", "megaphone", "likesReceived", 500, 35],

  ["referral_first", "First Referral", "Get 1 successful referral.", "referral", "bronze", "link", "referrals", 1, 4],
  ["referral_connector", "Connector", "Get 5 successful referrals.", "referral", "silver", "nodes", "referrals", 5, 9],
  ["referral_network_builder", "Network Builder", "Get 10 successful referrals.", "referral", "gold", "globe", "referrals", 10, 18],
  ["referral_ambassador", "Ambassador", "Get 25 successful referrals.", "referral", "platinum", "banner", "referrals", 25, 30],
  ["referral_es_teams_ambassador", "ES TEAMS Ambassador", "Get 100 successful referrals.", "referral", "diamond", "crown", "referrals", 100, 100],
];

export const DEFAULT_ACHIEVEMENTS = Object.freeze(ROWS.map(([id, name, description, category, rarity, icon, metric, target, coinReward], index) => Object.freeze({
  id, name, description, category, rarity, icon,
  requirement: Object.freeze({ metric, target }),
  xpReward: DEFAULT_XP[rarity],
  coinReward,
  enabled: true,
  order: (index + 1) * 10,
  badgeUrl: "",
  builtin: true,
})));

// XP needed to reach a level: 0, 100, 250, 450, 700, 1000 ... Each level asks
// for 50 XP more than the previous step (100, 150, 200, 250, ...).
export const xpForLevel = (level) => {
  const n = Math.max(1, Math.floor(Number(level) || 1));
  return 25 * (n - 1) * (n + 2);
};

export function levelForXp(xp) {
  const total = Math.max(0, Math.floor(Number(xp) || 0));
  let level = 1;
  while (xpForLevel(level + 1) <= total && level < 10000) level++;
  return level;
}

export function levelProgress(xp) {
  const total = Math.max(0, Math.floor(Number(xp) || 0));
  const level = levelForXp(total);
  const floor = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return { level, totalXP: total, floorXP: floor, nextLevelXP: next, intoLevel: total - floor, needed: next - total, percent: Math.min(100, ((total - floor) / (next - floor)) * 100) };
}

export const progressValue = (progress, metric) => Math.max(0, Number(progress && progress[metric]) || 0);
export const isUnlockable = (progress, def) => def && def.requirement && progressValue(progress, def.requirement.metric) >= Number(def.requirement.target);
