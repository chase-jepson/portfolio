import { DEMO_DIMENSIONS } from './constants';
import { contextOf, displayScore, type RankedStore, type ScoredStore } from './cohort';
import { competitorMedian } from './dimension-results';
import { median } from './metrics';
import { matchedSkus, thinPriceNote } from './pricing-gap';
import { count, plain, round1 } from './numbers';
import { rankSentence } from '../report/lib/derive';
import { DIMENSION_LABELS, type HeadlineInsight } from '../report/lib/report';

export function buildInsights(
  home: ScoredStore,
  cohort: readonly ScoredStore[],
  ranked: readonly RankedStore[],
): HeadlineInsight[] {
  const mine = ranked.find((r) => r.entry.store.id === home.store.id) as RankedStore;
  const isTied = ranked.filter((r) => r.rank === mine.rank).length > 1;
  const nearbyOverall = displayScore(median(cohort.map((s) => s.overall)) ?? 0);
  const compared = matchedSkus(home.metrics, contextOf(cohort)).length;
  const thinNote = thinPriceNote(compared, home.metrics.productCount);
  const deltas = DEMO_DIMENSIONS.filter((key) => key !== 'menu_prices' || !thinNote).map((key) => {
    const nearby = competitorMedian(cohort, key);
    return { key, score: home.dims[key], nearby, delta: round1(home.dims[key] - nearby) };
  });
  const best = deltas.reduce((a, b) => (b.delta > a.delta ? b : a));
  const worst = deltas.reduce((a, b) => (b.delta < a.delta ? b : a));
  const compare = (d: (typeof deltas)[number]) =>
    `You score ${plain(d.score)} against a nearby median of ${plain(d.nearby)}, ` +
    `${d.delta === 0 ? 'the same' : `${plain(Math.abs(d.delta))} points ${d.delta > 0 ? 'ahead' : 'behind'}`}.` +
    (d.key === 'menu_prices' ? ` This rests on ${compared} of your ${count(home.metrics.productCount, 'SKU')}.` : '');
  return [
    {
      kind: 'rank',
      tone: 'neutral',
      headline: `${rankSentence(mine.rank, ranked.length, isTied)} stores`,
      detail: `Your overall score is ${displayScore(home.overall)}. The nearby median is ${nearbyOverall}.`,
    },
    {
      kind: 'best_dimension',
      tone: best.delta > 0 ? 'positive' : 'neutral',
      headline: `${best.delta > 0 ? 'Your strongest area' : 'Your smallest gap'}: ${DIMENSION_LABELS[best.key]}`,
      detail: thinNote ? `${compare(best)} ${thinNote}` : compare(best),
    },
    {
      kind: 'worst_dimension',
      tone: worst.delta < 0 ? 'negative' : 'neutral',
      headline: `${worst.delta < 0 ? 'Your biggest gap' : 'Your lowest area, still ahead'}: ${DIMENSION_LABELS[worst.key]}`,
      detail: compare(worst),
    },
  ];
}
