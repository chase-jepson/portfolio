import type { ReactElement, ReactNode } from 'react';
import { ArrowLeftIcon, ArrowRightIcon } from './icons';

export function Eyebrow({ children }: { children: ReactNode }): ReactElement {
  return <p className="text-xs leading-4 font-medium tracking-[0.18em] text-mint uppercase">{children}</p>;
}

const GLOW = 'pointer-events-none absolute rounded-full blur-3xl max-sm:hidden';

export function Glow(): ReactElement {
  return (
    <div aria-hidden="true">
      <div className={`${GLOW} -top-32 -right-32 size-80 bg-mint/15`} />
      <div className={`${GLOW} -bottom-20 -left-20 size-64 bg-mint/5`} />
    </div>
  );
}

export function PrimaryButton({
  children,
  onClick,
  testId,
}: {
  children: ReactNode;
  onClick: () => void;
  testId?: string;
}): ReactElement {
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={testId}
      className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[var(--radius-pill)] bg-mint px-5 py-2 text-sm leading-5 font-medium text-bg-base shadow-[var(--shadow-button)] hover:bg-mint/90"
    >
      {children}
      <ArrowRightIcon />
    </button>
  );
}

export function BackButton({ children, onClick }: { children: string; onClick: () => void }): ReactElement {
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid="back"
      className="-ml-1 inline-flex min-h-11 cursor-pointer items-center gap-1.5 px-1 text-left text-sm leading-5 text-mint hover:underline"
    >
      <ArrowLeftIcon />
      {children}
    </button>
  );
}

export function StepActions({ children }: { children: ReactNode }): ReactElement {
  return (
    <div className="sticky bottom-0 mt-4 flex flex-wrap items-center justify-end gap-3 border-t border-border bg-bg-base py-2.5">
      {children}
    </div>
  );
}
