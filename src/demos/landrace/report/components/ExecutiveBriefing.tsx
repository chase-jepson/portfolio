import type { ReactElement, ReactNode } from 'react';
import { dimensionGaps, signed } from '../lib/derive';
import { formatScore, type DimensionResult, type ImprovementEntry } from '../lib/report';

export interface ExecutiveBriefingProps {
  homeScore: number;
  cohortMedian: number;
  rank: number;
  storeCount: number;
  dimensions: DimensionResult[];
  improvements: ImprovementEntry[];
}

type Tone = 'positive' | 'warn' | 'neutral';

const TONE_CLASSES: Record<Tone, string> = {
  positive: 'text-mint',
  warn: 'text-warning',
  neutral: 'text-text-secondary',
};

export function ExecutiveBriefing({
  homeScore,
  cohortMedian,
  rank,
  storeCount,
  dimensions,
  improvements,
}: ExecutiveBriefingProps): ReactElement {
  const delta = homeScore - cohortMedian;
  const weakest = dimensionGaps(dimensions).at(-1);
  const top = improvements[0];
  return (
    <section
      className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-mint-glow bg-mint-soft p-6"
      data-testid="executive-briefing"
      aria-labelledby="briefing-title"
    >
      <h2 id="briefing-title" className="text-base leading-6 font-semibold text-text-primary">
        Executive briefing
      </h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <BriefingCard label="Position">
          <BigStat>
            #{rank} of {storeCount}
          </BigStat>
          <SubStat>Score {formatScore(homeScore)}</SubStat>
          <FootStat tone={delta > 0 ? 'positive' : delta < 0 ? 'warn' : 'neutral'}>
            {signed(delta)} vs nearby median
          </FootStat>
        </BriefingCard>
        {weakest && weakest.delta < 0 ? (
          <BriefingCard label="Biggest gap">
            <BigStat>{weakest.label}</BigStat>
            <SubStat>Score {formatScore(weakest.score)}</SubStat>
            <FootStat tone="warn">{signed(weakest.delta)} vs nearby median</FootStat>
          </BriefingCard>
        ) : null}
        {top ? (
          <BriefingCard label="Top recommendation">
            <BigStat>{top.title}</BigStat>
            <FootStat tone="positive">{top.impact_label} projected</FootStat>
          </BriefingCard>
        ) : null}
      </div>
    </section>
  );
}

function BriefingCard({ label, children }: { label: string; children: ReactNode }): ReactElement {
  return (
    <div className="flex flex-col gap-1.5 rounded-[var(--radius-card)] border border-mint-glow/50 bg-bg-base/70 p-4">
      <span className="text-[11px] font-semibold leading-4 uppercase tracking-wide text-text-secondary">
        {label}
      </span>
      {children}
    </div>
  );
}

function BigStat({ children }: { children: ReactNode }): ReactElement {
  return <span className="text-lg leading-6 font-semibold text-text-primary">{children}</span>;
}

function SubStat({ children }: { children: ReactNode }): ReactElement {
  return <span className="text-sm leading-5 text-text-primary tabular-nums">{children}</span>;
}

function FootStat({ tone, children }: { tone: Tone; children: ReactNode }): ReactElement {
  return <span className={`text-xs leading-5 tabular-nums ${TONE_CLASSES[tone]}`}>{children}</span>;
}
