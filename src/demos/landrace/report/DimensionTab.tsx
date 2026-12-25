import type { ReactElement } from 'react';
import { CohortStrengths } from './components/CohortStrengths';
import { DimensionSection } from './components/DimensionSection';
import type { DimensionKey, ReportPayload } from './lib/report';

export interface DimensionTabProps {
  report: ReportPayload;
  dimensionKey: DimensionKey;
  onOpenActionPlan: () => void;
}

export function DimensionTab({ report, dimensionKey, onOpenActionPlan }: DimensionTabProps): ReactElement {
  const dimension = report.dimensions.find((d) => d.key === dimensionKey);
  return (
    <div className="flex flex-col gap-6">
      {dimension ? (
        <DimensionSection
          dimension={dimension}
          improvements={report.improvements}
          onOpenActionPlan={onOpenActionPlan}
        />
      ) : null}
      <CohortStrengths dimensions={report.dimensions} />
    </div>
  );
}
