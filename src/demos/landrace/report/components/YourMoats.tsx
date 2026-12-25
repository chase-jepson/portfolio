import type { ReactElement, ReactNode } from 'react';
import { categoryLabel, competitorsOf, medianCategoryCount, signedCount } from '../lib/derive';
import type { HomeSummary, LeaderboardRow } from '../lib/report';

export interface YourMoatsProps {
  home: HomeSummary | undefined;
  leaderboard: LeaderboardRow[];
}

const CATEGORY_LEAD = 1.5;

export function YourMoats({ home, leaderboard }: YourMoatsProps): ReactElement | null {
  const competitors = competitorsOf(leaderboard);
  const nearbyBrands = new Set(competitors.flatMap((r) => (r.top_brands ?? []).map((b) => b.brand.toLowerCase())));
  const ownBrands = (home?.top_brands ?? []).map((b) => b.brand).filter((b) => !nearbyBrands.has(b.toLowerCase()));
  const leadCategories = Object.entries(home?.category_breakdown ?? {})
    .map(([category, stats]) => ({ category, count: stats.count, nearby: medianCategoryCount(competitors, category) }))
    .filter(({ count, nearby }) => nearby > 0 && count >= nearby * CATEGORY_LEAD);
  const largestMenu = Math.max(0, ...competitors.map((r) => r.product_count ?? 0));
  const skuLead = (home?.product_count ?? 0) - largestMenu;

  if (skuLead <= 0 && ownBrands.length === 0 && leadCategories.length === 0) return null;
  return (
    <section className="flex flex-col gap-3" data-testid="your-moats" aria-labelledby="moats-title">
      <header className="flex flex-col gap-1">
        <h2 id="moats-title" className="text-base font-semibold leading-6 text-text-primary">
          Your competitive moats
        </h2>
        <p className="text-xs leading-5 text-text-secondary">
          What sets your menu apart today. Protect these while you work through the action plan.
        </p>
      </header>
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {skuLead > 0 ? (
          <Moat label="SKU lead" value={signedCount(skuLead)}>
            More SKUs than the largest nearby menu, which has {largestMenu}.
          </Moat>
        ) : null}
        {ownBrands.length > 0 ? (
          <Moat label="Brands that stand out" value={String(ownBrands.length)} names={ownBrands}>
            In your top 5 brands, and in no nearby store&apos;s top 5.
          </Moat>
        ) : null}
        {leadCategories.length > 0 ? (
          <Moat
            label="Category leadership"
            value={String(leadCategories.length)}
            names={leadCategories.map((c) => categoryLabel(c.category))}
          >
            You carry at least {CATEGORY_LEAD} times the nearby median SKU count.
          </Moat>
        ) : null}
      </ul>
    </section>
  );
}

function Moat({
  label,
  value,
  names = [],
  children,
}: {
  label: string;
  value: string;
  names?: string[];
  children: ReactNode;
}): ReactElement {
  return (
    <li className="flex flex-col gap-1 rounded-[var(--radius-card)] border border-mint/30 bg-mint-soft p-4">
      <span className="text-xs leading-5 text-mint uppercase tracking-wide">{label}</span>
      <span className="text-2xl leading-7 font-semibold tabular-nums text-text-primary">{value}</span>
      {names.length > 0 ? (
        <span className="text-sm leading-5 font-medium text-text-primary">{names.join(', ')}</span>
      ) : null}
      <span className="text-xs leading-5 text-text-secondary">{children}</span>
    </li>
  );
}
