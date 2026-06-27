const TIER_BY_LEAGUE_ID = new Map<number, number>([
  [2, 1],
  [39, 1],
  [140, 1],
  [78, 1],
  [135, 1],
  [61, 1],
  [3, 2],
  [848, 2],
  [40, 2],
  [88, 2],
  [94, 2],
  [203, 2],
  [141, 2],
  [262, 2],
  [253, 2],
  [71, 2],
  [128, 2],
  [307, 2],
  [79, 2],
  [80, 2],
  [81, 2],
]);

const EXACT_TIER_NAMES = new Map<string, number>([
  ["uefa champions league", 1],
  ["champions league", 1],
  ["premier league", 1],
  ["la liga", 1],
  ["bundesliga", 1],
  ["serie a", 1],
  ["ligue 1", 1],
  ["uefa europa league", 2],
  ["europa league", 2],
  ["uefa conference league", 2],
  ["uefa europa conference league", 2],
  ["championship", 2],
  ["eredivisie", 2],
  ["primeira liga", 2],
  ["super lig", 2],
  ["süper lig", 2],
  ["saudi pro league", 2],
]);

const normalizeName = (name?: string | null) =>
  String(name || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

export function getFootballTier(leagueId?: string | number | null, leagueName?: string | null) {
  const numericId = Number(leagueId);
  if (Number.isFinite(numericId) && numericId > 0) {
    return TIER_BY_LEAGUE_ID.get(numericId) || 3;
  }

  const normalized = normalizeName(leagueName);
  return EXACT_TIER_NAMES.get(normalized) || 3;
}

export function getFootballPriorityScore(leagueId?: string | number | null, leagueName?: string | null) {
  const tier = getFootballTier(leagueId, leagueName);
  return tier === 1 ? 100 : tier === 2 ? 60 : 20;
}

export function normalizeFixtureRanking<T extends Record<string, any>>(fixture: T): T {
  const tier = getFootballTier(fixture.league_id, fixture.league_name);
  const baseScore = getFootballPriorityScore(fixture.league_id, fixture.league_name);
  const originalScore = Number(fixture.priority_score);
  const priorityScore = tier === 3
    ? baseScore
    : Math.max(Number.isFinite(originalScore) ? originalScore : 0, baseScore);

  return {
    ...fixture,
    tier,
    priority_score: priorityScore,
  };
}

export function sortFootballFixtures<T extends Record<string, any>>(fixtures: T[]) {
  return [...fixtures].map(normalizeFixtureRanking).sort((a, b) => {
    if ((a.tier ?? 3) !== (b.tier ?? 3)) return (a.tier ?? 3) - (b.tier ?? 3);
    if ((b.priority_score ?? 20) !== (a.priority_score ?? 20)) {
      return (b.priority_score ?? 20) - (a.priority_score ?? 20);
    }
    return new Date(a.starting_at).getTime() - new Date(b.starting_at).getTime();
  });
}
