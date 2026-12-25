import type { ReactElement } from 'react';
import { byDistance, categoriesOf, categoryLabel, competitorsOf, signed, signedCount } from '../lib/derive';
import { formatScore, type HomeSummary, type LeaderboardRow } from '../lib/report';

export interface NearestRivalViewProps {
  home: HomeSummary | undefined;
  homeName: string;
  homeScore: number;
  leaderboard: LeaderboardRow[];
}

const HEAD = 'bg-bg-elevated py-2 font-medium';

export function NearestRivalView({
  home,
  homeName,
  homeScore,
  leaderboard,
}: NearestRivalViewProps): ReactElement | null {
  const rival = byDistance(competitorsOf(leaderboard))[0];
  if (!rival) return null;

  const homeCount = home?.product_count ?? 0;
  const rivalCount = rival.product_count ?? 0;
  const homeMenu = home?.category_breakdown ?? {};
  const rivalMenu = rival.category_breakdown ?? {};
  const countOf = (menu: typeof homeMenu, category: string) => menu[category]?.count ?? 0;
  const scoreDelta = homeScore - (rival.overall_score ?? 0);
  const miles = (rival.miles ?? 0).toFixed(1);

  return (
    <section
      className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-6"
      data-testid="nearest-rival-view"
    >
      <header className="flex flex-col gap-1">
        <h2 className="text-base leading-6 font-semibold text-text-primary">You vs your closest competitor</h2>
        <p className="text-xs leading-5 text-text-secondary">
          {rival.name} is {miles} miles away. The closest store is often the one shoppers compare you with.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <DispensaryCard
          tone="home"
          tag="You"
          name={homeName}
          rows={[
            { label: 'Score', value: formatScore(homeScore), delta: `${signed(scoreDelta)} vs them`, isAhead: scoreDelta > 0 },
            { label: 'SKUs', value: String(homeCount), delta: `${signedCount(homeCount - rivalCount)} vs them`, isAhead: homeCount > rivalCount },
            { label: 'Top brand', value: home?.top_brands?.[0]?.brand ?? '-' },
          ]}
        />
        <DispensaryCard
          tone="rival"
          tag="Rival"
          name={rival.name}
          subtitle={`${miles} miles away`}
          rows={[
            { label: 'Score', value: formatScore(rival.overall_score ?? 0) },
            { label: 'SKUs', value: String(rivalCount) },
            { label: 'Top brand', value: rival.top_brands?.[0]?.brand ?? '-' },
          ]}
        />
      </div>

      <div className="isolate overflow-x-clip">
        <table className="w-full border-collapse text-sm" data-testid="rival-cat-table">
          <caption className="sr-only">SKUs by category, your store and {rival.name}</caption>
          <thead className="sticky top-[var(--report-tabbar-height)] z-1 bg-bg-elevated">
            <tr className="border-b border-border text-left align-bottom text-xs uppercase text-text-secondary sm:tracking-wide">
              <th scope="col" className={`${HEAD} pr-2 sm:pr-4`}>
                Category
              </th>
              <th scope="col" className={`${HEAD} px-2 sm:px-3`}>
                Your SKUs
              </th>
              <th scope="col" className={`${HEAD} px-2 wrap-anywhere sm:px-3`}>
                {rival.name}
              </th>
              <th scope="col" className={`${HEAD} pl-2 sm:pl-3`}>
                Gap
              </th>
            </tr>
          </thead>
          <tbody>
            {categoriesOf(homeMenu, rivalMenu).map((category) => {
              const gap = countOf(homeMenu, category) - countOf(rivalMenu, category);
              return (
                <tr key={category} className="border-b border-border/50">
                  <th scope="row" className="py-2 pr-2 text-left sm:pr-4 font-normal text-text-primary">
                    {categoryLabel(category)}
                  </th>
                  <td className="px-2 py-2 sm:px-3 tabular-nums text-text-primary">{countOf(homeMenu, category)}</td>
                  <td className="px-2 py-2 sm:px-3 tabular-nums text-text-secondary">{countOf(rivalMenu, category)}</td>
                  <td className={`py-2 pl-2 tabular-nums sm:pl-3 ${gap > 0 ? 'text-mint' : 'text-text-secondary'}`}>
                    {signedCount(gap)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

interface CardRow {
  label: string;
  value: string;
  delta?: string;
  isAhead?: boolean;
}

function DispensaryCard({
  tone,
  tag,
  name,
  subtitle,
  rows,
}: {
  tone: 'home' | 'rival';
  tag: string;
  name: string;
  subtitle?: string;
  rows: CardRow[];
}): ReactElement {
  const tagTone =
    tone === 'home' ? 'bg-mint-soft text-mint' : 'border border-border bg-bg-base text-text-secondary';
  return (
    <div
      className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-bg-base p-4"
      data-testid={`dispensary-card-${tone}`}
    >
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center rounded-[var(--radius-pill)] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${tagTone}`}
          >
            {tag}
          </span>
          {subtitle ? (
            <span className="text-xs leading-5 tabular-nums text-text-secondary">{subtitle}</span>
          ) : null}
        </div>
        <h3 className="text-sm leading-5 font-semibold text-text-primary">{name}</h3>
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
        {rows.map((row) => (
          <div key={row.label} className="flex min-w-0 flex-col gap-0.5 last:col-span-2 sm:last:col-span-1">
            <dt className="text-[11px] uppercase tracking-wide text-text-secondary">{row.label}</dt>
            <dd className="font-semibold tabular-nums text-text-primary">
              {row.value}
              {row.delta ? (
                <span
                  className={`block text-[11px] font-normal ${row.isAhead ? 'text-mint' : 'text-text-secondary'}`}
                >
                  {row.delta}
                </span>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
