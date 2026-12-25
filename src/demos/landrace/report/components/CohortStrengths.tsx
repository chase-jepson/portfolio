import type { ReactElement } from 'react';
import { DIMENSION_LABELS, formatScore, type DimensionKey, type DimensionResult } from '../lib/report';

const MIN_LEAD = 5;
const LARGE_LEAD = 30;
const MEDIUM_LEAD = 15;

function accent(gap: number): string {
  if (gap >= LARGE_LEAD) return 'border-warning/50 bg-warning/5';
  if (gap >= MEDIUM_LEAD) return 'border-warning/30 bg-bg-elevated';
  return 'border-border bg-bg-elevated';
}

export function CohortStrengths({ dimensions }: { dimensions: DimensionResult[] }): ReactElement | null {
  const cards = dimensions
    .filter((d) => !d.thin_note)
    .flatMap((d) => {
      const home = d.home_score ?? 0;
      const gap = (d.top_performer?.score ?? 0) - home;
      return d.top_performer && gap >= MIN_LEAD ? [{ key: String(d.key), home, gap, best: d.top_performer }] : [];
    })
    .sort((a, b) => b.gap - a.gap);
  if (cards.length === 0) return null;
  return (
    <section className="flex flex-col gap-3" data-testid="cohort-strengths" aria-labelledby="strengths-title">
      <header className="flex flex-col gap-1">
        <h2 id="strengths-title" className="text-base font-semibold leading-6 text-text-primary">
          Where competitors lead
        </h2>
        <p className="text-xs leading-5 text-text-secondary">
          The best nearby store on each dimension where you trail it by {MIN_LEAD} points or more. Open their menus
          and see what they do differently.
        </p>
      </header>
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {cards.map((c) => (
          <li key={c.key} className={`flex flex-col gap-2 rounded-[var(--radius-card)] border p-4 ${accent(c.gap)}`}>
            <div className="text-xs leading-5 text-text-secondary uppercase tracking-wide">
              Best at {DIMENSION_LABELS[c.key as DimensionKey]}
            </div>
            <div className="text-sm font-medium leading-6 text-text-primary">{c.best.name}</div>
            <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 text-xs leading-5 text-text-secondary tabular-nums">
              <span>
                Their score: <span className="text-mint">{formatScore(c.best.score)}</span>
              </span>
              <span>Yours: {formatScore(c.home)}</span>
              <span className="ml-auto rounded-[var(--radius-pill)] bg-bg-base px-2 py-0.5">
                Gap {c.gap.toFixed(1)}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
