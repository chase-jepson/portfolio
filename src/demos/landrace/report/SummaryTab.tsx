import type { ReactElement } from 'react';
import { DemoMethodology } from './DemoMethodology';
import { CohortDistribution } from './components/CohortDistribution';
import { ExecutiveBriefing } from './components/ExecutiveBriefing';
import { HeadlineInsights } from './components/HeadlineInsights';
import { NearestRivalView } from './components/NearestRivalView';
import { RetentionFramingCallout } from './components/RetentionFramingCallout';
import { YourMoats } from './components/YourMoats';
import { byDistance, competitorsOf, dimensionGaps, signed, thinNoteOf, type DimensionGap } from './lib/derive';
import { computeProjection } from './lib/projection';
import {
  formatScore, splitImprovementsByTier, type DimensionKey, type ImprovementEntry, type ReportPayload,
} from './lib/report';

const PANEL = 'rounded-[var(--radius-card)] border border-border bg-bg-elevated p-6';
const CLOSEST_COUNT = 3;

export interface SummaryTabProps {
  report: ReportPayload;
  storeCount: number;
  onOpenActionPlan: () => void;
}

export function SummaryTab({ report, storeCount, onOpenActionPlan }: SummaryTabProps): ReactElement {
  const { action } = splitImprovementsByTier(report.improvements);
  const top = action[0] ?? report.improvements[0];
  const { totalLift } = computeProjection(report.overall_score, action);
  return (
    <div className="flex flex-col gap-6">
      <ExecutiveBriefing
        homeScore={report.overall_score}
        cohortMedian={report.cohort_median ?? 0}
        rank={report.rank ?? storeCount}
        storeCount={storeCount}
        dimensions={report.dimensions}
        improvements={report.improvements}
      />
      <HeadlineInsights insights={report.headline_insights ?? []} />
      <CohortDistribution homeScore={report.overall_score} leaderboard={report.leaderboard} />
      <YourMoats home={report.home_summary} leaderboard={report.leaderboard} />
      <NearestRivalView
        home={report.home_summary}
        homeName={report.home_store.name}
        homeScore={report.overall_score}
        leaderboard={report.leaderboard}
      />
      <WhatWeFound report={report} top={top} />
      <CohortOverview report={report} />
      <WinLoseDimensions gaps={dimensionGaps(report.dimensions)} thinNote={thinNoteOf(report.dimensions)} />
      {action.length > 0 ? (
        <ActionPlanCallout top={top} count={action.length} totalLift={totalLift} onOpen={onOpenActionPlan} />
      ) : null}
      <RetentionFramingCallout actionCount={report.improvements.length} />
      <DemoMethodology
        cohortSize={report.cohort_size ?? 0}
        skuCount={report.home_summary?.product_count ?? 0}
        comparedSkuCount={evidenceCount(report, 'menu_prices', 'compared_sku_count')}
        contentSkuCount={evidenceCount(report, 'menu_freshness', 'content_sku_count')}
      />
    </div>
  );
}

const evidenceCount = (report: ReportPayload, key: DimensionKey, name: string): number =>
  Number(report.dimensions.find((d) => d.key === key)?.evidence[name] ?? 0);

function WhatWeFound({ report, top }: { report: ReportPayload; top: ImprovementEntry | undefined }): ReactElement {
  const closest = byDistance(competitorsOf(report.leaderboard)).slice(0, CLOSEST_COUNT);
  return (
    <section className={PANEL}>
      <h2 className="text-base leading-6 font-semibold text-text-primary">What we found</h2>
      <ul className="mt-3 flex flex-col gap-2 text-sm leading-6 text-text-primary">
        <li>
          Your menu carries <strong>{report.home_summary?.product_count ?? 0}</strong> SKUs. The nearby median is{' '}
          <strong>{report.cohort_summary?.median_product_count ?? 0}</strong>.
        </li>
        {top ? (
          <li>
            Largest opportunity: <strong>{top.title}</strong> ({top.impact_label} projected).
          </li>
        ) : null}
        <li>
          Your {closest.length} closest competitors:
          <ul className="mt-1 flex flex-col gap-1 border-l border-border-active pl-3 text-text-secondary">
            {closest.map((row) => (
              <li key={row.dispensary_id}>
                <span className="text-text-primary">{row.name}</span>, {(row.miles ?? 0).toFixed(1)} miles, score{' '}
                {formatScore(row.overall_score ?? 0)}, {row.product_count ?? 0} SKUs
              </li>
            ))}
          </ul>
        </li>
      </ul>
    </section>
  );
}

function CohortOverview({ report }: { report: ReportPayload }): ReactElement {
  const competitors = byDistance(competitorsOf(report.leaderboard));
  const total = competitors.reduce((sum, row) => sum + (row.product_count ?? 0), 0);
  const nearest = competitors[0]?.miles ?? 0;
  const farthest = competitors.at(-1)?.miles ?? 0;
  return (
    <section className={PANEL}>
      <h2 className="text-base leading-6 font-semibold text-text-primary">Who we compared you against</h2>
      <p className="mt-2 text-sm leading-6 text-text-secondary">
        We scored your {competitors.length} nearest dispensaries on the same details shoppers see. Together their
        menus carry <strong className="text-text-primary">{total}</strong> SKUs. The median menu has{' '}
        <strong className="text-text-primary">{report.cohort_summary?.median_product_count ?? 0}</strong>.
      </p>
      <p className="mt-1 text-sm leading-6 text-text-secondary">
        They are{' '}
        <strong className="text-text-primary">
          {nearest.toFixed(1)} to {farthest.toFixed(1)} miles
        </strong>{' '}
        from your store.
      </p>
    </section>
  );
}

function WinLoseDimensions({ gaps, thinNote }: { gaps: DimensionGap[]; thinNote?: string }): ReactElement {
  return (
    <section className="grid grid-cols-1 gap-4 md:grid-cols-2" aria-label="Where you win and lose">
      <GapPanel
        title="Where you win"
        note="Points ahead of the nearby median"
        gaps={gaps.filter((g) => g.delta > 0)}
        tone="text-mint"
        emptyText={thinNote ? undefined : 'No dimension is ahead of the nearby median yet.'}
        thinNote={thinNote}
      />
      <GapPanel
        title="Where you lose"
        note="Points behind the nearby median"
        gaps={[...gaps].reverse().filter((g) => g.delta < 0)}
        tone="text-warning"
        emptyText="No dimension is behind the nearby median."
      />
    </section>
  );
}

function GapPanel({
  title,
  note,
  gaps,
  tone,
  emptyText,
  thinNote,
}: {
  title: string;
  note: string;
  gaps: DimensionGap[];
  tone: string;
  emptyText?: string;
  thinNote?: string;
}): ReactElement {
  return (
    <div className={PANEL}>
      <h2 className="text-sm font-semibold text-text-primary">{title}</h2>
      <p className="text-xs leading-5 text-text-secondary">{note}</p>
      <ul className="mt-3 flex flex-col gap-2 text-sm leading-6">
        {gaps.length === 0 && emptyText ? <li className="text-text-secondary">{emptyText}</li> : null}
        {gaps.map((gap) => (
          <li key={gap.key} className="flex items-center justify-between gap-4 text-text-primary">
            <span>{gap.label}</span>
            <span className={`tabular-nums ${tone}`}>{signed(gap.delta)}</span>
          </li>
        ))}
        {thinNote ? <li className="text-text-secondary">{thinNote}</li> : null}
      </ul>
    </div>
  );
}

function ActionPlanCallout({
  top,
  count,
  totalLift,
  onOpen,
}: {
  top: ImprovementEntry | undefined;
  count: number;
  totalLift: number;
  onOpen: () => void;
}): ReactElement {
  return (
    <section
      className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-mint-glow bg-mint-soft p-6"
      data-testid="action-plan-callout"
    >
      <header className="flex flex-col gap-1">
        <span className="text-xs leading-5 uppercase tracking-wide text-mint">Action plan</span>
        <h2 className="text-base leading-6 font-semibold text-text-primary">
          Do this first: {top?.title} ({top?.impact_label})
        </h2>
      </header>
      <p className="text-sm leading-6 text-text-primary">
        {count === 1 ? 'Your plan has 1 action. It adds' : `Your plan has ${count} actions. Together they add`} an
        estimated{' '}
        <strong>+{totalLift.toFixed(1)} score points</strong> to your overall score.
      </p>
      <button
        type="button"
        onClick={onOpen}
        className="inline-flex w-fit cursor-pointer items-center rounded-[var(--radius-input)] border border-mint-glow bg-bg-base px-4 py-2 text-sm font-medium text-mint hover:shadow-[var(--shadow-button)] max-sm:min-h-11"
      >
        See all recommended improvements
      </button>
    </section>
  );
}
