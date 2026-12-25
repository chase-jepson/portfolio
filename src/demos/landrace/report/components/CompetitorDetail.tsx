import type { ReactElement } from 'react';
import { categoryLabel, categoriesOf, signedCount } from '../lib/derive';
import type { CategoryStats, HomeSummary, LeaderboardRow } from '../lib/report';

const HEAD = 'pb-1 pr-2 font-normal';
const NUMBER_CELL = 'py-1 pr-2 text-right tabular-nums';
const SECTION_TITLE = 'text-xs font-semibold leading-5 text-text-secondary uppercase tracking-wide';

const THIN_SKU_COUNT = 5;

function priceGap(stats: CategoryStats | undefined): string {
  if (!stats || stats.price_gap_pct === null) return '-';
  const { price_gap_pct: gap, price_sku_count: skus } = stats;
  return `${signedCount(gap)}%${skus < THIN_SKU_COUNT ? ` (${skus}\u00a0${skus === 1 ? 'SKU' : 'SKUs'})` : ''}`;
}

export interface CompetitorDetailProps {
  row: LeaderboardRow;
  homeSummary?: HomeSummary;
}

export function CompetitorDetail({ row, homeSummary }: CompetitorDetailProps): ReactElement {
  const theirs = row.category_breakdown ?? {};
  const yours = homeSummary?.category_breakdown ?? {};
  const yourTopBrands = new Set((homeSummary?.top_brands ?? []).map((b) => b.brand.toLowerCase()));
  const topBrands = row.top_brands ?? [];
  const newToYou = topBrands.filter((b) => !yourTopBrands.has(b.brand.toLowerCase()));
  const shownBrands = newToYou.length > 0 ? newToYou : topBrands;

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      <div>
        <h4 className={SECTION_TITLE}>Category mix</h4>
        <table className="mt-2 w-full text-xs leading-5">
          <thead>
            <tr className="align-bottom text-text-secondary">
              <th scope="col" className={`${HEAD} text-left`}>
                Category
              </th>
              <th scope="col" className={`${HEAD} text-right`}>
                Their SKUs
              </th>
              <th scope="col" className={`${HEAD} text-right`}>
                Your SKUs
              </th>
              <th scope="col" className={`${HEAD} text-right`}>
                Their prices vs nearby
              </th>
              <th scope="col" className={`${HEAD} text-right`}>
                Your prices vs nearby
              </th>
            </tr>
          </thead>
          <tbody>
            {categoriesOf(theirs, yours).map((category) => {
              const theirCount = theirs[category]?.count ?? 0;
              const yourCount = yours[category]?.count ?? 0;
              return (
                <tr key={category} className="border-t border-border">
                  <th scope="row" className="py-1 pr-2 text-left font-normal text-text-primary">
                    {categoryLabel(category)}
                  </th>
                  <td className={NUMBER_CELL}>{theirCount}</td>
                  <td className={`${NUMBER_CELL} ${yourCount >= theirCount ? 'text-mint' : 'text-text-primary'}`}>
                    {yourCount}
                  </td>
                  <td className={`${NUMBER_CELL} text-text-secondary`}>
                    {priceGap(theirs[category])}
                  </td>
                  <td className={NUMBER_CELL}>{priceGap(yours[category])}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-2 text-xs leading-5 text-text-secondary">
          Prices vs nearby: the median gap to the nearby price for the same type and package size. A gap that rests on
          fewer than {THIN_SKU_COUNT} SKUs says so.
        </p>
      </div>
      <div>
        <h4 className={SECTION_TITLE}>
          {newToYou.length > 0 ? 'Their top brands that are not in your top 5' : 'Their top brands'}
        </h4>
        <ul className="mt-2 flex flex-wrap gap-1">
          {shownBrands.map((b) => (
            <li
              key={b.brand}
              className={`flex items-center gap-1 rounded-[var(--radius-pill)] border px-2 py-0.5 text-xs leading-5 ${
                newToYou.length > 0
                  ? 'border-mint/40 bg-mint-soft text-mint'
                  : 'border-border bg-bg-elevated text-text-secondary'
              }`}
            >
              <span>{b.brand}</span>
              <span className="tabular-nums">
                {b.count} {b.count === 1 ? 'SKU' : 'SKUs'}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
