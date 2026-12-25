import { useEffect, useRef } from 'preact/hooks';
import { formatDue, splitQueue } from '../lib/queue.ts';
import type { SavedCard, SavedState } from '../lib/storage.ts';
import { Solid } from './app/app-icons.tsx';
import { ScreenHeader } from './app/ScreenHeader.tsx';
import { focusQuietly } from './focus.ts';
import styles from './review.css?inline';

interface Props {
  saved: SavedState;
  now: Date;
  hasProgress: boolean;
  canSave: boolean;
  isBusy: boolean;
  shouldFocus: boolean;
  onReview: () => void;
  onReset: () => void;
}

function SealIcon() {
  return (
    <Solid>
      <path
        class="soft"
        d="m12 1.8 2.5 1.8 3.1-.1 1 2.9 2.5 1.8-.9 3 .9 3-2.5 1.8-1 2.9-3.1-.1-2.5 1.8-2.5-1.8-3.1.1-1-2.9-2.5-1.8.9-3-.9-3 2.5-1.8 1-2.9 3.1.1z"
      />
      <path d="m8 11.5 2.9 2.9L16.2 9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
    </Solid>
  );
}

function QueueRow({ saved, now }: { saved: SavedCard; now: Date }) {
  return (
    <li>
      <span lang="es-MX">{saved.item.es}</span>
      {saved.bonus && (
        <span class="tag" data-bonus-note>
          Bonus word
        </span>
      )}
      <span class="due">{formatDue(saved.card.dueAt, now)}</span>
    </li>
  );
}

export function ReviewQueue({ saved, now, hasProgress, canSave, isBusy, shouldFocus, onReview, onReset }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (shouldFocus) focusQuietly(heading.current);
  }, []);
  const { due, later } = splitQueue(saved, now);
  const isEmpty = due.length + later.length === 0;
  const reset = () => {
    onReset();
    focusQuietly(heading.current);
  };

  return (
    <div class="queue" data-queue>
      <style>{styles}</style>
      <ScreenHeader title="Review" heading={heading} />
      {due.length > 0 ? (
        <div class="card queue-start">
          <span class="queue-count number" aria-hidden="true">
            {due.length}
          </span>
          <div>
            <h2 class="card-title">Due now</h2>
            <p class="small">{due.length === 1 ? '1 word to review' : `${due.length} words to review`}</p>
          </div>
          <button type="button" class="primary" disabled={isBusy} onClick={onReview}>
            Review due words
          </button>
        </div>
      ) : (
        <div class="queue-empty">
          <SealIcon />
          <h2>{isEmpty ? 'Nothing to review yet' : 'You’re all caught up'}</h2>
          <p class="small">
            {isEmpty
              ? 'Words you miss wait here, so you see them again.'
              : `The next word is due ${formatDue(later[0].card.dueAt, now)}.`}
          </p>
        </div>
      )}
      {due.length > 0 && (
        <ul class="queue-list" data-queue-due>
          {due.map((card) => (
            <QueueRow key={card.item.id} saved={card} now={now} />
          ))}
        </ul>
      )}
      {later.length > 0 && (
        <>
          <h2 class="queue-title">Later</h2>
          <ul class="queue-list" data-queue-later>
            {later.map((card) => (
              <QueueRow key={card.item.id} saved={card} now={now} />
            ))}
          </ul>
        </>
      )}
      {!canSave && (
        <p class="small" data-storage-notice>
          This browser won’t let me save your words, so the queue lasts only until you leave.
        </p>
      )}
      {(!isEmpty || hasProgress) && (
        <button type="button" class="quiet" disabled={isBusy} onClick={reset}>
          Reset demo
        </button>
      )}
    </div>
  );
}
