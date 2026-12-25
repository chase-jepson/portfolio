import type { ReactElement, ReactNode } from 'react';

const BUTTON =
  'min-h-9 shrink-0 cursor-pointer rounded-[var(--radius-input)] border px-3 text-sm font-medium max-sm:min-h-11';

export interface DemoButtonProps {
  children: string;
  onClick: () => void;
  testId: string;
  isPrimary?: boolean;
}

export function DemoButton({ children, onClick, testId, isPrimary = false }: DemoButtonProps): ReactElement {
  const tone = isPrimary
    ? 'border-mint bg-mint text-bg-base'
    : 'border-border-strong text-text-primary hover:border-mint hover:text-mint';
  return (
    <button type="button" onClick={onClick} data-testid={testId} className={`${BUTTON} ${tone}`}>
      {children}
    </button>
  );
}

export function ScanLayout({
  storeName,
  action,
  children,
}: {
  storeName: string;
  action?: ReactNode;
  children: ReactNode;
}): ReactElement {
  return (
    <section
      className="mx-auto min-h-[calc(100vh-4.5rem-var(--bar-in-scan))] max-w-6xl px-4 py-8 max-[55rem]:flex max-[55rem]:flex-col max-[55rem]:pb-0 sm:px-6"
      aria-label="Simulated scan"
      data-testid="scan"
    >
      <div className="sticky top-0 z-[var(--z-sticky)] flex items-start justify-between gap-4 bg-bg-base">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-xs uppercase tracking-wide text-text-secondary">Simulated scan</p>
          <h1 className="text-2xl leading-8 font-semibold text-text-primary" data-testid="scan-store">
            {storeName}
          </h1>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
