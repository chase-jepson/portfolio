import type { ReactElement } from 'react';
import { ActionPlan, ImprovementList } from './components/ActionPlan';
import { ImprovementCard } from './components/ImprovementCard';
import { splitImprovementsByTier, type ImprovementEntry, type ReportPayload } from './lib/report';

export function ImprovementsTab({ report }: { report: ReportPayload }): ReactElement {
  const { action, hygiene } = splitImprovementsByTier(report.improvements);
  return (
    <div className="flex flex-col gap-6" data-testid="improvements-list">
      {report.improvements.length === 0 ? (
        <p className="text-sm text-text-secondary">No dimension is below the nearby median.</p>
      ) : (
        <>
          <ActionPlan
            improvements={action}
            hasHygieneItems={hygiene.length > 0}
            homeScore={report.overall_score}
            leaderboard={report.leaderboard}
            currentRank={report.rank ?? 0}
          />
          <BackgroundHygieneSection items={hygiene} />
          <section className="flex flex-col gap-3" aria-labelledby="detail-title">
            <h2 id="detail-title" className="text-base font-semibold leading-6 text-text-primary">
              Full detail
            </h2>
            <div className="flex flex-col gap-4">
              {report.improvements.map((entry) => (
                <ImprovementCard key={entry.id ?? entry.title} entry={entry} />
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function BackgroundHygieneSection({ items }: { items: ImprovementEntry[] }): ReactElement | null {
  if (items.length === 0) return null;
  return (
    <section className="flex flex-col gap-3" data-testid="background-hygiene" aria-labelledby="hygiene-title">
      <header className="flex flex-col gap-1">
        <h2 id="hygiene-title" className="text-base font-semibold leading-6 text-text-primary">
          Background hygiene
        </h2>
        <p className="text-xs leading-5 text-text-secondary">
          Small items, each worth less than 1 score point. Do them once the action plan is moving.
        </p>
      </header>
      <div className="rounded-[var(--radius-card)] border border-border bg-bg-elevated p-4">
        <ImprovementList items={items} pillTone="border border-border text-text-secondary" />
      </div>
    </section>
  );
}
