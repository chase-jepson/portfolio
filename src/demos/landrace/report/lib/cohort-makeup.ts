import type { LeaderboardRow } from './report';

export interface CohortStateBreakdownEntry {
  state: string;
  count: number;
}

export interface CohortMakeup {
  breakdown: CohortStateBreakdownEntry[];
  maxMiles: number;
  isMixed: boolean;
}

export function computeCohortMakeup(
  rows: ReadonlyArray<LeaderboardRow>,
  homeState?: string,
): CohortMakeup {
  if (rows.length === 0) {
    return { breakdown: [], maxMiles: 0, isMixed: false };
  }

  const counts = new Map<string, number>();
  let maxMiles = 0;
  for (const row of rows) {
    const state = (row.state ?? '').trim();
    if (state.length > 0) {
      counts.set(state, (counts.get(state) ?? 0) + 1);
    }
    if (typeof row.miles === 'number' && row.miles > maxMiles) {
      maxMiles = row.miles;
    }
  }

  const entries: CohortStateBreakdownEntry[] = Array.from(
    counts.entries(),
    ([state, count]) => ({ state, count }),
  );

  const homeStateNormalized = (homeState ?? '').trim().toUpperCase();
  const sorted = [...entries].sort((a, b) => {
    const aIsHome = a.state.toUpperCase() === homeStateNormalized;
    const bIsHome = b.state.toUpperCase() === homeStateNormalized;
    if (aIsHome && !bIsHome) return -1;
    if (bIsHome && !aIsHome) return 1;
    return b.count - a.count;
  });

  return {
    breakdown: sorted,
    maxMiles,
    isMixed: sorted.length > 1,
  };
}

export function formatCohortMakeup(makeup: CohortMakeup): string | null {
  if (makeup.breakdown.length === 0) return null;
  const joined = makeup.breakdown.map((b) => `${b.count} in ${b.state}`).join(' + ');
  const miles = Math.max(1, Math.ceil(makeup.maxMiles));
  return `Nearby stores: ${joined}, within ${miles} ${miles === 1 ? 'mile' : 'miles'}.`;
}
