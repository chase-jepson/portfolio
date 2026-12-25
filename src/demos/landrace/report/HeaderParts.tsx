import type { ReactElement } from 'react';
import { count } from '../score/numbers';
import { dimensionGaps, rankSentence, signed, standingOf, thinNoteOf } from './lib/derive';
import { formatScore, rankLabel, splitImprovementsByTier, type ReportPayload } from './lib/report';

export function Verdict({ report, storeCount }: { report: ReportPayload; storeCount: number }): ReactElement {
  const rank = report.rank ?? storeCount;
  const isTied = standingOf(report.leaderboard, rank).tied > 0;
  const gaps = dimensionGaps(report.dimensions);
  const best = gaps[0];
  const worst = gaps.at(-1);
  const thinNote = thinNoteOf(report.dimensions);
  const next = splitImprovementsByTier(report.improvements).action[0] ?? report.improvements[0];
  return (
    <div
      className="rounded-[var(--radius-card)] border border-mint bg-mint-glow p-4"
      data-testid="verdict-card"
    >
      <p className="text-sm leading-6 text-text-primary">
        <strong className="text-mint">{rankSentence(rank, storeCount, isTied)}.</strong>{' '}
        {best && best.delta > 0 ? (
          <>
            Your strongest area is <strong>{best.label.toLowerCase()}</strong>.{' '}
          </>
        ) : null}
        {thinNote ? `${thinNote} ` : null}
        {worst && worst.delta < 0 ? (
          <>
            Your biggest gap is <strong>{worst.label.toLowerCase()}</strong>.{' '}
          </>
        ) : null}
        {next ? `Recommended next: ${next.title} (${next.impact_label}).` : null}
      </p>
    </div>
  );
}

function standingText({ tied, below }: { tied: number; below: number }): string {
  if (tied > 0) return `tied with ${count(tied, 'store')}, ${below === 0 ? 'none' : below} below you`;
  if (below === 0) return 'no store ranks below you';
  return `${count(below, 'store ranks', 'stores rank')} below you`;
}

export function KeyStats({ report, storeCount }: { report: ReportPayload; storeCount: number }): ReactElement {
  const rank = report.rank ?? storeCount;
  const delta = report.overall_score - (report.cohort_median ?? report.overall_score);
  const stats = [
    {
      label: 'Market rank',
      value: `${rankLabel(rank)} of ${storeCount}`,
      sub: standingText(standingOf(report.leaderboard, rank)),
    },
    {
      label: 'Overall score',
      value: formatScore(report.overall_score),
      sub: `${signed(delta)} vs nearby median`,
    },
    {
      label: 'Your menu',
      value: `${report.home_summary?.product_count ?? 0} SKUs`,
      sub: `nearby median ${report.cohort_summary?.median_product_count ?? 0}`,
    },
    {
      label: 'Your brands',
      value: String(report.dimensions.find((d) => d.key === 'menu_breadth')?.evidence.brand_count ?? 0),
      sub: `nearby median ${report.cohort_summary?.median_brand_count ?? 0}`,
    },
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 md:grid-cols-4" data-testid="key-stats">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="rounded-[var(--radius-card)] border border-border bg-bg-elevated p-4"
        >
          <dt className="text-xs leading-5 text-text-secondary">{stat.label}</dt>
          <dd>
            <span className="block text-xl leading-7 font-semibold text-text-primary tabular-nums">
              {stat.value}
            </span>
            <span className="block text-xs leading-5 text-text-secondary">{stat.sub}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

const SMALL_MENU_SHARE = 0.75;

export function stageCaveatReasons(report: ReportPayload, storeCount: number): string[] {
  const menuSize = report.home_summary?.product_count ?? 0;
  const nearbySize = report.cohort_summary?.median_product_count ?? 0;
  return [
    ...((report.rank ?? 0) > (storeCount * 2) / 3 ? ['Your store ranks in the bottom third of this group.'] : []),
    ...(menuSize < nearbySize * SMALL_MENU_SHARE
      ? [`Your menu has ${menuSize} SKUs, and the nearby median is ${nearbySize}.`]
      : []),
  ];
}

export function StageAwareCaveat({ reasons }: { reasons: string[] }): ReactElement | null {
  if (reasons.length === 0) return null;
  return (
    <aside
      className="rounded-[var(--radius-card)] border border-warning/30 bg-warning/5 px-4 py-3 text-xs leading-5 text-text-secondary"
      data-testid="stage-aware-caveat"
    >
      <p>
        <strong className="text-text-primary">Start with the basics.</strong> {reasons.join(' ')} Treat the
        projected rank as a guide. Work through the Now items before you chase a higher rank.
      </p>
    </aside>
  );
}
