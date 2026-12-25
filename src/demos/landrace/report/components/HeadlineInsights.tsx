import type { ReactElement } from 'react';
import type { HeadlineInsight } from '../lib/report';

const TONE_CLASSES: Record<HeadlineInsight['tone'], string> = {
  positive: 'border-mint/40 bg-mint-soft',
  negative: 'border-border bg-bg-elevated border-l-[3px] border-l-warning/60',
  neutral: 'border-border bg-bg-elevated',
};

export function HeadlineInsights({ insights }: { insights: HeadlineInsight[] }): ReactElement | null {
  if (insights.length === 0) return null;
  return (
    <section className="flex flex-col gap-3" data-testid="headline-insights" aria-labelledby="insights-title">
      <h2 id="insights-title" className="text-sm font-semibold text-text-primary">
        At a glance
      </h2>
      <ul className="flex flex-col gap-2">
        {insights.map((insight) => (
          <li
            key={insight.kind}
            className={`rounded-[var(--radius-card)] border px-4 py-3 ${TONE_CLASSES[insight.tone]}`}
          >
            <div className="text-sm font-semibold leading-6 text-text-primary">{insight.headline}</div>
            <div className="mt-1 text-sm leading-6 text-text-secondary">{insight.detail}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}
