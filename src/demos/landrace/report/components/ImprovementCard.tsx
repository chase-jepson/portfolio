import { useState, type ReactElement } from 'react';
import { DIMENSION_LABELS, type DimensionKey, type ImprovementEntry } from '../lib/report';

type Severity = NonNullable<ImprovementEntry['severity']>;

const SEVERITY: Record<Severity, { label: string; tone: string }> = {
  high: { label: 'High impact', tone: 'border-mint bg-mint text-bg-base' },
  medium: { label: 'Medium impact', tone: 'border-mint-glow bg-mint-soft text-mint' },
  low: { label: 'Low impact', tone: 'border-border bg-bg-elevated text-text-secondary' },
};

export function ImprovementCard({ entry }: { entry: ImprovementEntry }): ReactElement {
  const affected = entry.csv_predicted_count ?? 0;
  const raised = [entry.dimension, ...(entry.also_dimensions ?? [])].filter(Boolean) as DimensionKey[];
  const severity = entry.severity ? SEVERITY[entry.severity] : null;
  const facts = [
    { label: 'Moves', value: entry.moves_kpi, tone: 'text-mint' },
    { label: 'Protects', value: entry.protects_kpi, tone: 'text-text-secondary' },
    { label: 'Proof number', value: entry.proof_number, tone: 'text-text-secondary' },
  ].filter((fact) => fact.value);
  return (
    <article
      className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-6"
      data-testid="improvement-card"
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-lg leading-7 font-semibold text-text-primary">{entry.title}</h3>
        {severity ? (
          <span
            className={`shrink-0 rounded-[var(--radius-pill)] border px-2 py-0.5 text-xs leading-5 font-medium ${severity.tone}`}
          >
            {severity.label}
          </span>
        ) : null}
      </header>
      {facts.length > 0 ? (
        <dl
          className="flex flex-col gap-1 rounded-[var(--radius-input)] border border-border bg-bg-base px-3 py-2 text-xs leading-5"
          data-testid="kpi-triad"
        >
          {facts.map((fact) => (
            <div key={fact.label} className="flex flex-wrap items-baseline gap-x-3">
              <dt className={`font-medium ${fact.tone}`}>{fact.label}:</dt>
              <dd className="text-text-primary">{fact.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {entry.observation ? <p className="text-sm leading-6 text-text-primary">{entry.observation}</p> : null}
      {entry.action ? (
        <p className="text-sm leading-6 text-text-secondary">
          <span className="font-medium text-text-primary">Recommended action: </span>
          {entry.action}
        </p>
      ) : null}
      <footer className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-xs leading-5 text-text-secondary">
        {raised.length > 0 ? <span>{raised.map((key) => DIMENSION_LABELS[key]).join(', ')}</span> : null}
        {entry.impact_label ? <span className="text-mint">{entry.impact_label} overall</span> : null}
        {affected > 0 ? <DemoDownloadNote count={affected} /> : null}
      </footer>
    </article>
  );
}

export const downloadNote = (count: number): string =>
  `A CSV of the ${count === 1 ? 'affected SKU' : `${count} affected SKUs`} would download here. Downloads are off in this demo.`;

function DemoDownloadNote({ count }: { count: number }): ReactElement {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        className="min-h-7 cursor-pointer rounded-[var(--radius-input)] border border-border-strong px-2 text-xs leading-4 text-text-secondary hover:text-text-primary max-sm:min-h-11 sm:ml-auto"
        data-testid="improvement-csv-button"
      >
        {count === 1 ? 'Download the affected SKU (CSV)' : 'Download affected SKUs (CSV)'}
      </button>
      <span role="status" className="w-full empty:-mt-2">
        {isOpen ? downloadNote(count) : ''}
      </span>
    </>
  );
}
