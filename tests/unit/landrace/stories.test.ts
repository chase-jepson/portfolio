import { describe, expect, test } from 'vitest';
import { LANDRACE_SEED, generateMarket } from '../../../src/demos/landrace/fixture/generate';
import { DEMO_DIMENSIONS } from '../../../src/demos/landrace/score/constants';
import { rankStores, scoreMarket } from '../../../src/demos/landrace/score/cohort';
import { median } from '../../../src/demos/landrace/score/metrics';

const market = generateMarket(LANDRACE_SEED);

function story(id: string) {
  const { home, cohort } = scoreMarket(market, id);
  const ranked = rankStores([home, ...cohort]);
  const rank = (ranked.find((r) => r.entry.store.id === id) as { rank: number }).rank;
  const below = DEMO_DIMENSIONS.filter(
    (d) => home.dims[d] < (median(cohort.map((o) => o.dims[d])) as number),
  );
  return { rank, below };
}

const RANKS: Record<string, readonly [number, number]> = {
  'store-01': [2, 2],
  'store-04': [4, 5],
  'store-03': [6, 7],
  'store-05': [8, 10],
  'store-02': [11, 11],
};

describe('the five pickable stores tell different stories', () => {
  for (const [id, [lo, hi]] of Object.entries(RANKS)) {
    test(`${id} ranks ${lo}-${hi} of 11 and is below the neighbor median on 2+ dimensions`, () => {
      const { rank, below } = story(id);
      expect(rank).toBeGreaterThanOrEqual(lo);
      expect(rank).toBeLessThanOrEqual(hi);
      expect(below.length).toBeGreaterThanOrEqual(2);
    });
  }
});
