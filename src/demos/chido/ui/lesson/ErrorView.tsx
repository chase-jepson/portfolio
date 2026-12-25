import { useEffect, useRef } from 'preact/hooks';
import { focusQuietly } from '../focus.ts';

interface Props {
  message: string;
  isBusy: boolean;
  homeLabel: string;
  onRetry: () => void;
  onHome: () => void;
}

export function ErrorView({ message, isBusy, homeLabel, onRetry, onHome }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => focusQuietly(heading.current), [onRetry]);
  return (
    <div class="error" data-error>
      <h1 ref={heading} tabIndex={-1}>
        {message}
      </h1>
      <p>Check your connection, then try again.</p>
      <div class="result-actions">
        <button type="button" class="primary" disabled={isBusy} onClick={onRetry}>
          {isBusy ? 'Loading…' : 'Try again'}
        </button>
        <button type="button" class="secondary" disabled={isBusy} onClick={onHome}>
          {homeLabel}
        </button>
      </div>
    </div>
  );
}
