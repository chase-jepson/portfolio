import type { ReactElement, ReactNode } from 'react';

export const CARD =
  'flex flex-col rounded-[var(--radius-card)] border border-border-active bg-bg-elevated p-4 min-[20rem]:p-5';

export function Eyebrow({ children, tone = 'text-text-secondary' }: { children: string; tone?: string }): ReactElement {
  return <p className={`text-xs leading-5 font-medium uppercase tracking-wide ${tone}`}>{children}</p>;
}

export function StoreTitle({ children }: { children: string }): ReactElement {
  return (
    <h1 tabIndex={-1} className="text-xl leading-7 font-semibold text-balance text-text-primary">
      {children}
    </h1>
  );
}

export function CardTitle({ children }: { children: string }): ReactElement {
  return <h2 className="text-xl leading-7 font-semibold text-balance text-text-primary">{children}</h2>;
}

export function CardText({ children }: { children: ReactNode }): ReactElement {
  return <p className="text-[15px] leading-[1.375rem] text-pretty text-text-secondary">{children}</p>;
}
