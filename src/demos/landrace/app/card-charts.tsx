import type { ReactElement } from 'react';
import { formatScore, type LeaderboardRow } from '../report/lib/report';

export interface CompareRow {
  label: string;
  value: number;
  text: string;
  isYou?: boolean;
}

export function CompareBars({ rows }: { rows: CompareRow[] }): ReactElement {
  return (
    <dl className="flex flex-col gap-3 text-[15px] leading-6">
      {rows.map((row) => (
        <div key={row.label} className="grid grid-cols-[1fr_auto] items-baseline gap-x-3">
          <dt className="text-text-secondary">{row.label}</dt>{' '}
          <dd className="card-number font-semibold text-text-primary tabular-nums">{row.text}</dd>{' '}
          <dd aria-hidden="true" className="card-bar col-span-2 mt-1 h-2.5 rounded-[var(--radius-pill)] bg-surface-1">
            <div
              className={`h-full rounded-[var(--radius-pill)] ${row.isYou ? 'bg-mint' : 'bg-text-secondary'}`}
              style={{ width: `${row.value}%` }}
            />
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function RankChart({ rows }: { rows: LeaderboardRow[] }): ReactElement {
  const scores = rows.map((row) => ({ id: row.dispensary_id, isYou: !!row.is_home, score: row.overall_score ?? 0 }));
  const spoken = scores.map(({ score, isYou }) => `${formatScore(score)}${isYou ? ' (you)' : ''}`).join(', ');
  return (
    <div role="img" aria-label={`Overall scores, best first: ${spoken}`} className="flex min-h-34 flex-1 flex-col">
      <div className="flex flex-1 items-end gap-1">
        {scores.map(({ id, isYou, score }, index) => (
          <div key={id} className="flex h-full flex-1 flex-col justify-end text-center text-xs leading-4">
            {isYou || index === 0 || index === scores.length - 1 ? (
              <span className={`tabular-nums ${isYou ? 'font-semibold text-text-primary' : 'text-text-secondary'}`}>
                {formatScore(score)}
              </span>
            ) : null}
            <div
              className={`rounded-t-[4px] ${isYou ? 'bg-mint' : 'bg-text-secondary/50'}`}
              style={{ height: `calc((100% - 1rem) * ${score / 100})` }}
            />
          </div>
        ))}
      </div>
      <div className="flex gap-1 border-t border-border-strong pt-1 text-xs leading-4">
        {scores.map(({ id, isYou }) => (
          <span key={id} className="flex flex-1 justify-center font-semibold whitespace-nowrap text-text-primary">
            {isYou ? 'You' : ''}
          </span>
        ))}
      </div>
    </div>
  );
}
