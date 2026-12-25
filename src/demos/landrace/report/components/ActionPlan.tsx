import type { ReactElement } from 'react';
import { competitorsOf } from '../lib/derive';
import { computeProjection, projectedRank } from '../lib/projection';
import { splitImprovementsByBucket, type ImprovementEntry, type LeaderboardRow } from '../lib/report';

export interface ActionPlanProps {
  improvements: ImprovementEntry[];
  hasHygieneItems: boolean;
  homeScore: number;
  leaderboard: LeaderboardRow[];
  currentRank: number;
}

const SCENARIOS = [
  { label: 'Nearby stores stay as they are', share: 0 },
  { label: 'Nearby stores gain half as much as you', share: 0.5 },
  { label: 'Nearby stores gain as much as you', share: 1 },
] as const;

export function ActionPlan({
  improvements,
  hasHygieneItems,
  homeScore,
  leaderboard,
  currentRank,
}: ActionPlanProps): ReactElement | null {
  if (improvements.length === 0) return null;
  const lanes = splitImprovementsByBucket(improvements);
  const projection = computeProjection(homeScore, improvements);
  const competitorScores = competitorsOf(leaderboard).map((row) => row.overall_score ?? 0);
  return (
    <section className="flex flex-col gap-4" data-testid="action-plan" aria-labelledby="plan-title">
      <header className="flex flex-col gap-1">
        <h2 id="plan-title" className="text-base font-semibold leading-6 text-text-primary">
          Action plan
        </h2>
        <p className="text-xs leading-5 text-text-secondary">
          Sorted by lift. A lift is what an action adds, and it stops at the nearby median. No gain counts twice.
          Start with Now, then Next, then Later.
        </p>
      </header>

      <div
        className="flex flex-wrap items-center gap-4 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-4"
        data-testid="score-projection"
      >
        <ProjectionStat label="Today" value={projection.currentScoreRounded} tone="text-text-primary" />
        <span className="text-text-secondary" aria-hidden="true">
          →
        </span>
        <ProjectionStat label="After plan" value={projection.projectedScoreRounded} tone="text-mint" />
        <p className="max-w-md text-xs leading-5 text-text-secondary sm:ml-auto">
          {improvements.length === 1
            ? 'The 1 action in this plan adds'
            : `The ${improvements.length} actions in this plan add`}{' '}
          an estimated{' '}
          <strong className="text-text-primary tabular-nums">+{projection.totalLift.toFixed(1)} score points</strong>{' '}
          to your overall score.
          {hasHygieneItems ? ' The small items under Background hygiene are not counted.' : null}
        </p>
      </div>

      <div
        className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-mint-glow bg-mint-soft px-4 py-3 text-sm leading-6 text-text-primary"
        data-testid="rank-projection"
      >
        <h3 className="text-xs uppercase tracking-wide text-text-secondary">
          Projected rank after the plan (today: #{currentRank})
        </h3>
        <dl className="flex flex-col gap-1 tabular-nums" data-testid="rank-projection-scenarios">
          {SCENARIOS.map(({ label, share }) => (
            <div key={label} className="flex flex-wrap gap-x-2">
              <dt className="text-text-secondary">{label}:</dt>
              <dd className={`font-bold ${share === 0 ? 'text-mint' : ''}`}>
                #{projectedRank(homeScore, competitorScores, projection.totalLift * (1 - share))}
              </dd>
            </div>
          ))}
        </dl>
        <p className="text-xs leading-5 text-text-secondary">
          These are estimates, not promises. Plan for the middle one.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Lane label="Now" tone="text-mint" items={lanes.now} emptyText="Nothing urgent." />
        <Lane label="Next" tone="text-text-primary" items={lanes.next} emptyText="Nothing in this lane." />
        <Lane
          label="Later"
          tone="text-text-secondary"
          items={lanes.later}
          emptyText={hasHygieneItems ? 'See the small items under Background hygiene.' : 'Nothing in this lane.'}
        />
      </div>
    </section>
  );
}

function ProjectionStat({ label, value, tone }: { label: string; value: number; tone: string }): ReactElement {
  return (
    <div className="flex flex-col">
      <span className="text-xs leading-5 text-text-secondary uppercase tracking-wide">{label}</span>
      <span className={`text-2xl leading-7 font-semibold tabular-nums ${tone}`}>{value}</span>
    </div>
  );
}

function Lane({
  label,
  tone,
  items,
  emptyText,
}: {
  label: string;
  tone: string;
  items: ImprovementEntry[];
  emptyText: string;
}): ReactElement {
  return (
    <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-4">
      <div className="flex items-center justify-between">
        <h3 className={`text-xs font-semibold uppercase tracking-wide ${tone}`}>{label}</h3>
        <span className="text-xs leading-5 text-text-secondary tabular-nums">
          {items.length} {items.length === 1 ? 'item' : 'items'}
        </span>
      </div>
      {items.length === 0 ? (
        <p className="text-xs leading-5 text-text-secondary">{emptyText}</p>
      ) : (
        <ImprovementList items={items} pillTone="bg-mint-soft text-mint" />
      )}
    </div>
  );
}

export function ImprovementList({
  items,
  pillTone,
}: {
  items: ImprovementEntry[];
  pillTone: string;
}): ReactElement {
  return (
    <ol className="flex flex-col gap-3">
      {items.map((entry) => (
        <li
          key={entry.id ?? entry.title}
          className="flex flex-col gap-1 border-t border-border pt-3 first:border-t-0 first:pt-0"
        >
          <span className="text-sm font-medium leading-6 text-text-primary">{entry.title}</span>
          <span
            className={`self-start rounded-[var(--radius-pill)] px-2 py-0.5 text-xs leading-5 tabular-nums ${pillTone}`}
          >
            {entry.impact_label}
          </span>
          <p className="text-xs leading-5 text-text-secondary">{entry.action}</p>
        </li>
      ))}
    </ol>
  );
}
