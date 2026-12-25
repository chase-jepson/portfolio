import { STALE_CONTENT_TEXT } from './constants';

export const EVIDENCE_LABELS: Record<string, string> = {
  thc_filled_pct: 'Potency (THC) filled in',
  weight_filled_pct: 'Size or weight filled in',
  strain_type_filled_pct: 'Strain type filled in (where it applies)',
  subcategory_filled_pct: 'Subcategory filled in',
  price_filled_pct: 'Price filled in',
  description_coverage_pct: 'Descriptions of 40+ characters',
  image_coverage_pct: 'SKUs with an image',
  compared_sku_count: 'SKUs compared, same type and size',
  left_out_sku_count: 'SKUs left out: no price, type, size, or match',
  price_distance_pct: 'Average distance from the nearby price, up or down',
  category_count: 'Categories carried',
  brand_count: 'Brands carried',
  content_sku_count: 'SKUs with a description or photo',
  stale_content_pct: `Unchanged for ${STALE_CONTENT_TEXT} or more`,
};

export const PERCENT_KEYS: ReadonlySet<string> = new Set(
  Object.keys(EVIDENCE_LABELS).filter((key) => key.endsWith('_pct')),
);

export function formatEvidence(key: string, value: number): string {
  const text = Number.isInteger(value) ? String(value) : value.toFixed(1);
  return PERCENT_KEYS.has(key) ? `${text}%` : text;
}
