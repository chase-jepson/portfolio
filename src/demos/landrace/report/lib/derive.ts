import { CATEGORIES } from '../../fixture/types';
import { categoryPlural } from '../../score/category-names';
import { median } from '../../score/metrics';
import { round1 } from '../../score/numbers';
import { canJudgePrices } from '../../score/pricing-gap';
import { DIMENSION_LABELS, rankLabel } from './report';
import type { CategoryStats, DimensionKey, DimensionResult, LeaderboardRow } from './report';

export const competitorsOf = (rows: readonly LeaderboardRow[]): LeaderboardRow[] =>
  rows.filter((row) => !row.is_home);

export const byDistance = (rows: readonly LeaderboardRow[]): LeaderboardRow[] =>
  [...rows].sort((a, b) => (a.miles ?? Infinity) - (b.miles ?? Infinity));

export function standingOf(rows: readonly LeaderboardRow[], rank: number): { tied: number; below: number } {
  const ranks = competitorsOf(rows).map((row) => row.rank ?? 0);
  return { tied: ranks.filter((r) => r === rank).length, below: ranks.filter((r) => r > rank).length };
}

export const rankSentence = (rank: number, storeCount: number, isTied: boolean): string =>
  `${isTied ? 'You are tied for' : 'You rank'} ${rankLabel(rank)} of ${storeCount}`;

export const hasJudgedPrices = (row: LeaderboardRow): boolean =>
  canJudgePrices(
    Object.values(row.category_breakdown ?? {}).reduce((sum, stats) => sum + stats.price_sku_count, 0),
    row.product_count ?? 0,
  );

export interface DimensionGap {
  key: string;
  label: string;
  score: number;
  delta: number;
}

export const thinNoteOf = (dimensions: readonly DimensionResult[]): string | undefined =>
  dimensions.find((d) => d.thin_note)?.thin_note;

export function dimensionGaps(dimensions: readonly DimensionResult[]): DimensionGap[] {
  return dimensions
    .filter((d) => !d.thin_note)
    .map((d) => {
      const key = String(d.key ?? d.dimension);
      const score = d.home_score ?? d.score ?? 0;
      return {
        key,
        label: d.label ?? DIMENSION_LABELS[key as DimensionKey] ?? key,
        score,
        delta: round1(score - (d.cohort_median ?? score)),
      };
    })
    .sort((a, b) => b.delta - a.delta);
}

type Breakdown = Record<string, CategoryStats>;

export const categoriesOf = (...menus: readonly Breakdown[]): string[] =>
  CATEGORIES.filter((c) => menus.some((menu) => (menu[c]?.count ?? 0) > 0));

export const medianCategoryCount = (rows: readonly LeaderboardRow[], category: string): number =>
  median(rows.map((row) => row.category_breakdown?.[category]?.count ?? 0)) ?? 0;

export const signed = (value: number): string => `${value > 0 ? '+' : ''}${value.toFixed(1)}`;

export const signedCount = (value: number): string => `${value > 0 ? '+' : ''}${value}`;

export function categoryLabel(category: string): string {
  const name = categoryPlural(category);
  return name.charAt(0).toUpperCase() + name.slice(1);
}
