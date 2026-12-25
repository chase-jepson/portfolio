import type { ReactElement } from 'react';
import { FRESHNESS_NOTE } from '../../score/constants';
import { EVIDENCE_LABELS, formatEvidence } from '../../score/evidence';
import { formatScore, type DimensionResult, type ImprovementEntry } from '../lib/report';
import { ImprovementCard } from './ImprovementCard';
import { ScoreGauge } from './ScoreGauge';

export interface DimensionSectionProps {
  dimension: DimensionResult;
  improvements: ImprovementEntry[];
  onOpenActionPlan: () => void;
}

export function DimensionSection({
  dimension,
  improvements,
  onOpenActionPlan,
}: DimensionSectionProps): ReactElement {
  const key = String(dimension.key ?? dimension.dimension);
  const { cohort_median: median, top_performer: best } = dimension;
  const matched = improvements.filter((entry) => [entry.dimension, ...(entry.also_dimensions ?? [])].includes(key));
  const isBehind = (dimension.home_score ?? 0) < (median ?? 0);
  return (
    <section
      className="flex flex-col gap-5 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-6"
      data-testid="dimension-section"
      data-dimension-key={key}
    >
      <header className="flex flex-col gap-1">
        <h2 id={`dim-${key}`} className="text-lg leading-7 font-semibold text-text-primary">
          {dimension.label}
        </h2>
        <p className="text-xs leading-5 text-text-secondary">
          {Math.round(dimension.weight * 100)}% of the overall score
        </p>
      </header>

      <div className="flex flex-col gap-3">
        <ScoreGauge
          score={dimension.home_score ?? 0}
          cohortMedian={dimension.thin_note ? undefined : median}
          topPerformerScore={best?.score}
          size="display"
        />
        <dl
          className="flex flex-col gap-1 text-xs leading-5 text-text-secondary"
          data-testid="dimension-section-scoreboard"
        >
          {median !== undefined ? (
            <div className="flex justify-between gap-4">
              <dt>Nearby median</dt>
              <dd className="tabular-nums">{formatScore(median)}</dd>
            </div>
          ) : null}
          {best ? (
            <div className="flex justify-between gap-4">
              <dt className="shrink-0">Best nearby store</dt>
              <dd className="text-right tabular-nums">
                {best.name}: {formatScore(best.score)}
              </dd>
            </div>
          ) : null}
        </dl>
      </div>

      <section className="flex flex-col gap-2" data-testid="dimension-section-evidence">
        <h3 className="text-sm leading-6 font-semibold text-text-primary">Inputs that drove the score</h3>
        <EvidenceList evidence={dimension.evidence} />
        {key === 'menu_freshness' ? <p className="text-xs leading-5 text-text-secondary">{FRESHNESS_NOTE}</p> : null}
      </section>

      <section className="flex flex-col gap-3" data-testid="dimension-section-improvements">
        <h3 className="text-sm leading-6 font-semibold text-text-primary">Recommended improvements</h3>
        {matched.length === 0 ? (
          <p className="text-sm leading-6 text-text-secondary">
            {dimension.thin_note ??
              (isBehind
                ? 'You are behind the nearby median here. Your action plan has no step for it yet.'
                : 'Nothing to fix here. You are at or above the nearby median on this dimension.')}
          </p>
        ) : (
          matched.map((entry) => <ImprovementCard key={entry.id ?? entry.title} entry={entry} />)
        )}
      </section>

      <button
        type="button"
        onClick={onOpenActionPlan}
        className="cursor-pointer self-start text-sm leading-6 font-medium text-mint hover:underline max-sm:min-h-11"
      >
        See the full action plan <span aria-hidden="true">→</span>
      </button>
    </section>
  );
}

function EvidenceList({ evidence }: { evidence: Record<string, unknown> }): ReactElement {
  return (
    <dl className="grid grid-cols-1 gap-x-8 gap-y-2 text-xs leading-5 sm:grid-cols-2">
      {Object.entries(evidence).map(([key, value]) => (
        <div key={key} className="flex justify-between gap-4 border-b border-border pb-2">
          <dt className="text-text-secondary">{EVIDENCE_LABELS[key] ?? humanize(key)}</dt>
          <dd className="font-medium text-text-primary tabular-nums">
            {typeof value === 'number' ? formatEvidence(key, value) : String(value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function humanize(key: string): string {
  const words = key.replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}
