import type { CSSProperties, ReactElement } from 'react';
import { signed } from '../lib/derive';
import { formatScore } from '../lib/report';

export interface ScoreGaugeProps {
  score: number;
  cohortMedian?: number;
  topPerformerScore?: number;
  size?: 'display' | 'card';
}

const clamp = (value: number) => Math.min(100, Math.max(0, value));

const HALF_WIDTH_PX = { median: 32, best: 44 } as const;
const PX_PER_REM = 16;

const ONE_LINE_LAYOUTS = [
  { width: 576, row: 'h-8 @xl:h-4', bestLabel: 'top-4 @xl:top-0' },
  { width: 896, row: 'h-8 @4xl:h-4', bestLabel: 'top-4 @4xl:top-0' },
] as const;
const STACKED = { row: 'h-8', bestLabel: 'top-4' } as const;

function labelStyle(position: number, half: number): CSSProperties {
  const edge = `${half / PX_PER_REM}rem`;
  return { left: `clamp(${edge}, ${position}%, calc(100% - ${edge}))`, transform: 'translateX(-50%)' };
}

function labelLayout(median: number | null, best: number | null) {
  if (median === null || best === null) return { row: 'h-4', bestLabel: 'top-0' };
  const center = (position: number, half: number, width: number) =>
    Math.min(Math.max(half, (position / 100) * width), width - half);
  const fits = ({ width }: { width: number }) =>
    Math.abs(center(median, HALF_WIDTH_PX.median, width) - center(best, HALF_WIDTH_PX.best, width)) >=
    HALF_WIDTH_PX.median + HALF_WIDTH_PX.best;
  return ONE_LINE_LAYOUTS.find(fits) ?? STACKED;
}

export function ScoreGauge({
  score,
  cohortMedian,
  topPerformerScore,
  size = 'card',
}: ScoreGaugeProps): ReactElement {
  const fill = clamp(score);
  const median = cohortMedian === undefined ? null : clamp(cohortMedian);
  const best = topPerformerScore === undefined ? null : clamp(topPerformerScore);
  const delta = median === null ? null : fill - median;
  const neutralWidth = median === null ? fill : Math.min(fill, median);
  const mintWidth = median === null ? 0 : Math.max(0, fill - median);
  const labels = labelLayout(median, best);
  const numberClass =
    size === 'display'
      ? 'text-4xl leading-tight font-semibold tracking-tight text-text-primary'
      : 'text-xl leading-7 font-semibold text-text-primary';
  const labelClass = `absolute leading-4 whitespace-nowrap tabular-nums ${size === 'display' ? 'text-[11px]' : 'text-xs'}`;
  const description = [
    `Score ${formatScore(score)} out of 100`,
    ...(median === null ? [] : [`nearby median ${formatScore(median)}`]),
    ...(best === null ? [] : [`best nearby store ${formatScore(best)}`]),
  ].join(', ');

  return (
    <div className="@container flex flex-col gap-2" role="img" aria-label={description}>
      <div className="flex items-baseline gap-3">
        <span className={numberClass}>{formatScore(score)}</span>
        {delta !== null ? (
          <span
            className={`text-sm leading-6 font-medium ${delta > 0 ? 'text-mint' : 'text-text-secondary'}`}
          >
            {delta === 0 ? 'Same as the nearby median' : `${signed(delta)} vs nearby median`}
          </span>
        ) : null}
      </div>
      <div
        className="relative h-2 w-full rounded-[var(--radius-pill)] bg-surface-1"
        data-testid="score-gauge-track"
      >
        <div
          className="absolute inset-y-0 left-0 rounded-l-[var(--radius-pill)] bg-text-secondary/40"
          style={{ width: `${neutralWidth}%` }}
          data-testid="score-gauge-fill-neutral"
        />
        {mintWidth > 0 ? (
          <div
            className="absolute inset-y-0 bg-mint"
            style={{ left: `${median}%`, width: `${mintWidth}%` }}
            data-testid="score-gauge-fill"
          />
        ) : null}
        {median !== null ? (
          <div
            className="absolute -top-1 h-4 w-px bg-text-secondary"
            style={{ left: `${median}%` }}
            data-testid="score-gauge-median"
          />
        ) : null}
        {best !== null ? (
          <div
            className="absolute -top-1 h-4 w-0.5 bg-mint"
            style={{ left: `${best}%` }}
            data-testid="score-gauge-top"
          />
        ) : null}
      </div>
      {median !== null || best !== null ? (
        <div className={`relative ${labels.row}`}>
          {median !== null ? (
            <span
              className={`${labelClass} top-0 text-text-secondary`}
              style={labelStyle(median, HALF_WIDTH_PX.median)}
              data-testid="score-gauge-label-median"
            >
              median {formatScore(median)}
            </span>
          ) : null}
          {best !== null ? (
            <span
              className={`${labelClass} text-mint ${labels.bestLabel}`}
              style={labelStyle(best, HALF_WIDTH_PX.best)}
              data-testid="score-gauge-label-best"
            >
              best nearby {formatScore(best)}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
