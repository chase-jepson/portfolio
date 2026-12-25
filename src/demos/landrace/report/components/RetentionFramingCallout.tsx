import type { ReactElement } from 'react';

const MIN_ACTIONS = 3;

export function RetentionFramingCallout({ actionCount }: { actionCount: number }): ReactElement | null {
  if (actionCount < MIN_ACTIONS) return null;
  return (
    <section
      className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-mint-soft bg-bg-elevated p-4"
      data-testid="retention-framing-callout"
      aria-labelledby="why-title"
    >
      <h2 id="why-title" className="text-xs leading-5 uppercase tracking-wide text-text-secondary">
        Why this matters
      </h2>
      <p className="text-sm leading-6 text-text-primary">
        Many shoppers read a menu before they visit. A complete, current menu helps them find what they want, and
        gives them a reason to come back.
      </p>
    </section>
  );
}
