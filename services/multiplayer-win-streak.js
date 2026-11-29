export const MULTIPLAYER_WIN_STREAK_MILESTONE = 3;
export const MULTIPLAYER_WIN_STREAK_RATING_MIN = 8.5;

export function nextMultiplayerWinStreak(previous, outcome) {
  const count = Math.max(0, Math.floor(Number(previous) || 0));
  return outcome === "win" ? count + 1 : 0;
}

export function multiplayerWinStreakCoins(streak, rating, isAdmin = false) {
  const wins = Math.max(0, Math.floor(Number(streak) || 0));
  const currentRating = Number(rating);
  if (wins < MULTIPLAYER_WIN_STREAK_MILESTONE || wins % MULTIPLAYER_WIN_STREAK_MILESTONE !== 0
      || !Number.isFinite(currentRating) || currentRating <= MULTIPLAYER_WIN_STREAK_RATING_MIN) return 0;
  return isAdmin ? 10 : 1;
}
