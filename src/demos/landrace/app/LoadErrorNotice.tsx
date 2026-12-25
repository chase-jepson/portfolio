import type { ReactElement } from 'react';
import { DemoButton } from './ScanLayout';
import { LOAD_ERROR } from './copy';

export function LoadErrorNotice({
  message = LOAD_ERROR,
  onRetry,
}: {
  message?: string;
  onRetry: () => void;
}): ReactElement {
  return (
    <div
      role="alert"
      data-testid="load-error"
      className="mt-6 flex flex-col items-start gap-4 rounded-[var(--radius-card)] border border-warning/40 bg-warning/5 p-6"
    >
      <div>
        <p className="text-base leading-6 font-semibold text-text-primary">The scan could not start</p>
        <p className="mt-1 text-sm leading-6 text-text-secondary">{message}</p>
      </div>
      <DemoButton onClick={onRetry} testId="try-again" isPrimary>
        Try again
      </DemoButton>
    </div>
  );
}
