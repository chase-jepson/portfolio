import type { DimensionKey } from '../report/lib/report';

export const DEMO_DIMENSIONS = [
  'menu_details',
  'descriptions_and_photos',
  'menu_prices',
  'menu_breadth',
  'menu_freshness',
] as const satisfies readonly DimensionKey[];
export type DemoDimension = (typeof DEMO_DIMENSIONS)[number];

export const DEMO_WEIGHT = 0.2;
export const DESCRIPTION_MIN_CHARS = 40;
export const STALE_CONTENT_DAYS = 183;
export const STALE_CONTENT_TEXT = '6 months';
export const FRESHNESS_NOTE = "Edit dates are invented. The live product can't see them.";
export const PRICE_POINTS_PER_PERCENT = 4;
export const COHORT_SIZE = 10;
export const REPORT_NOW = '2026-12-02T09:00:00.000Z';
