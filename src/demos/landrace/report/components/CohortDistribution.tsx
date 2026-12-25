import type { ReactElement } from 'react';
import { competitorsOf } from '../lib/derive';
import type { LeaderboardRow } from '../lib/report';

export interface CohortDistributionProps {
  homeScore: number;
  leaderboard: LeaderboardRow[];
}

const AXIS_PADDING = 5;
const TICK_LABEL = 'absolute top-0 -translate-x-1/2 text-[11px] leading-4 whitespace-nowrap text-text-secondary tabular-nums';

function quantile(sorted: readonly number[], q: number): number {
  const position = (sorted.length - 1) * q;
  const low = sorted[Math.floor(position)] ?? 0;
  const high = sorted[Math.ceil(position)] ?? low;
  return low + (position - Math.floor(position)) * (high - low);
}

export function CohortDistribution({
  homeScore,
  leaderboard,
}: CohortDistributionProps): ReactElement | null {
  const scores = competitorsOf(leaderboard)
    .flatMap((row) => (row.overall_score === undefined ? [] : [row.overall_score]))
    .sort((a, b) => a - b);
  if (scores.length === 0) return null;

  const [min, q1, median, q3, max] = [0, 0.25, 0.5, 0.75, 1].map((q) => quantile(scores, q)) as [
    number, number, number, number, number,
  ];
  const axisMin = Math.max(0, Math.min(min, homeScore) - AXIS_PADDING);
  const axisMax = Math.min(100, Math.max(max, homeScore) + AXIS_PADDING);
  const at = (score: number) => `${((score - axisMin) / (axisMax - axisMin)) * 100}%`;
  const span = (from: number, to: number) => ({
    left: at(from),
    width: `${((to - from) / (axisMax - axisMin)) * 100}%`,
  });
  const shown = Math.round;
  const isLow = homeScore < q1;

  return (
    <section
      className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-6"
      data-testid="cohort-distribution"
    >
      <header className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="text-base leading-6 font-semibold text-text-primary">
          Where you sit in the market
        </h2>
        <span className="text-xs leading-5 text-text-secondary">{scores.length} nearby stores scored</span>
      </header>
      <div
        className="relative mx-auto h-[5.5rem] w-full max-w-2xl"
        role="img"
        aria-label={`Your score is ${shown(homeScore)}. The ${scores.length} nearby stores score from ${shown(min)} to ${shown(max)}, with a median of ${shown(median)}. The middle half scores ${shown(q1)} to ${shown(q3)}.`}
      >
        <span className={TICK_LABEL} style={{ left: at(min) }}>
          {shown(min)}
        </span>
        <span className={TICK_LABEL} style={{ left: at(median) }}>
          median {shown(median)}
        </span>
        <span className={TICK_LABEL} style={{ left: at(max) }}>
          {shown(max)}
        </span>
        <div className="absolute top-8 h-px bg-text-secondary" style={span(min, max)} />
        <div className="absolute top-6 h-4 w-px bg-text-secondary" style={{ left: at(min) }} />
        <div className="absolute top-6 h-4 w-px bg-text-secondary" style={{ left: at(max) }} />
        <div
          className="absolute top-5 h-6 border border-text-secondary bg-bg-base"
          style={span(q1, q3)}
        />
        <div className="absolute top-5 h-6 w-0.5 -translate-x-1/2 bg-text-primary" style={{ left: at(median) }} />
        <div
          className={`absolute top-12 flex -translate-x-1/2 flex-col items-center ${isLow ? 'text-warning' : 'text-mint'}`}
          style={{ left: at(homeScore) }}
          data-testid="cohort-home-marker"
        >
          <span className="h-2 w-0.5 bg-current" />
          <span className="size-2.5 rounded-[var(--radius-pill)] bg-current" />
          <span className="text-xs leading-5 font-semibold whitespace-nowrap tabular-nums">
            You: {shown(homeScore)}
          </span>
        </div>
      </div>
      <p className="text-xs leading-5 text-text-secondary">
        The box shows the middle half of the nearby scores ({shown(q1)} to {shown(q3)}). The line inside it is
        the median. The ends mark the lowest and highest scores.
      </p>
    </section>
  );
}
