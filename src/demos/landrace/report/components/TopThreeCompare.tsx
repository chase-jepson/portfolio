import type { ReactElement } from 'react';
import { competitorsOf } from '../lib/derive';
import { formatScore, type LeaderboardRow } from '../lib/report';

const TOP_COUNT = 3;

export function TopThreeCompare({ leaderboard }: { leaderboard: LeaderboardRow[] }): ReactElement | null {
  const home = leaderboard.find((row) => row.is_home);
  const top = [...competitorsOf(leaderboard)]
    .sort((a, b) => (b.overall_score ?? 0) - (a.overall_score ?? 0))
    .slice(0, TOP_COUNT);
  if (top.length === 0) return null;
  return (
    <section className="flex flex-col gap-3" data-testid="top-three-compare" aria-labelledby="top-three-title">
      <header className="flex flex-col gap-1">
        <h2 id="top-three-title" className="text-base font-semibold leading-6 text-text-primary">
          You vs the top 3
        </h2>
        <p className="text-xs leading-5 text-text-secondary">
          The nearby stores with the highest scores, side by side with yours.
        </p>
      </header>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[...(home ? [home] : []), ...top].map((row) => (
          <StoreCard key={row.dispensary_id ?? row.name} row={row} />
        ))}
      </div>
    </section>
  );
}

function StoreCard({ row }: { row: LeaderboardRow }): ReactElement {
  const isHome = row.is_home === true;
  return (
    <article
      className={`flex flex-col gap-2 rounded-[var(--radius-card)] border p-4 ${
        isHome ? 'border-mint/40 bg-mint-soft' : 'border-border bg-bg-elevated'
      }`}
      aria-label={isHome ? `${row.name} (your store)` : row.name}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs leading-5 uppercase tracking-wide text-text-secondary">
          {isHome ? 'You' : 'Competitor'}
        </span>
        <span
          className={`text-xs leading-5 font-medium tabular-nums ${isHome ? 'text-mint' : 'text-text-primary'}`}
        >
          Score {formatScore(row.overall_score ?? 0)}
        </span>
      </div>
      <h3 className="text-sm font-semibold leading-6 text-text-primary">{row.name}</h3>
      <dl className="mt-auto flex flex-col gap-1 text-xs leading-5 text-text-secondary">
        <div className="flex justify-between gap-3">
          <dt>SKUs</dt>
          <dd className="text-text-primary tabular-nums">{row.product_count ?? 0}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="shrink-0">Top brand</dt>
          <dd className="text-right text-text-primary">{row.top_brands?.[0]?.brand ?? '-'}</dd>
        </div>
      </dl>
    </article>
  );
}
