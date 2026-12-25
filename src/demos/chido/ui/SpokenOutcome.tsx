import { useEffect, useRef } from 'preact/hooks';
import type { SpokenResult } from './SpeakChoice.tsx';
import { CloseIcon, DoneIcon, RetryIcon } from './app/app-icons.tsx';
import { focusQuietly } from './focus.ts';
import './speak.css';

interface Props {
  target: string;
  result: SpokenResult;
  passLabel?: string;
  failLabel?: string;
  onRetry(): void;
  onSkip?(): void;
}

export function SpokenOutcome({ target, result, passLabel = 'Got It!', failLabel, onRetry, onSkip }: Props) {
  const message = useRef<HTMLParagraphElement>(null);
  useEffect(() => focusQuietly(message.current), []);
  const { didPass, heard } = result;

  if (didPass) {
    return (
      <div class="spoken-outcome" data-spoken="pass">
        <span class="spoken-mark">
          <DoneIcon />
        </span>
        <p ref={message} tabIndex={-1}>
          <strong>{passLabel}</strong>
        </p>
      </div>
    );
  }
  return (
    <div class="spoken-outcome" data-spoken="fail">
      <span class="spoken-mark">
        <CloseIcon />
      </span>
      <p ref={message} tabIndex={-1}>
        {failLabel && <strong>{failLabel}</strong>}{' '}
        {heard === null ? (
          'No speech detected'
        ) : (
          <>
            <span>
              Heard: “<bdi lang="es-MX">{heard}</bdi>”
            </span>{' '}
            <span>
              Expected: “<bdi lang="es-MX">{target}</bdi>”
            </span>
          </>
        )}
      </p>
      <div class="spoken-actions">
        <button type="button" class="secondary" onClick={onRetry}>
          <RetryIcon /> Retry
        </button>
        {onSkip && (
          <button type="button" class="secondary" onClick={onSkip}>
            Skip
          </button>
        )}
      </div>
    </div>
  );
}
