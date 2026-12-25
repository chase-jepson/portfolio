import type { Slide } from '../data/slides';
import { secondsFor } from '../logic/rotation';

interface NotesProps {
  rotation: readonly Slide[];
  left: readonly Slide[];
  index: number;
  status: string;
  sellsOnline: boolean;
  isHeld?: boolean;
  onHold?: (isHeld: boolean) => void;
}

export function Notes({ rotation, left, index, status, sellsOnline, isHeld = false, onHold }: NotesProps) {
  return (
    <section class="wa-notes" aria-label="Notes about the banner">
      <div class="wa-notes__words">
        <p><b>The top of the Treez home page, rebuilt.</b> The store and examples are invented.</p>
        <p data-why>
          {sellsOnline
            ? 'This store qualifies for the search slide.'
            : 'Green Wednesday is the big cannabis shopping day before Thanksgiving. Flip the switch for an online store in the chosen group.'}
        </p>
        <div class="wa-notes__clock">
          {onHold && (
            <button type="button" aria-label={isHeld ? 'Play the banner' : 'Pause the banner'} onClick={() => onHold(!isHeld)}>{isHeld ? 'Play' : 'Pause'}</button>
          )}
          <p class="wa-notes__status" data-status aria-live="polite">{status}</p>
        </div>
      </div>
      <div class="wa-notes__list">
        <h3>This store’s slides</h3>
        <ol data-rotation>
          {rotation.map((slide, at) => (
            <li key={slide.id} aria-current={at === index || undefined}>
              <span>{slide.name}</span>
              <span class="wa-notes__time">{secondsFor(rotation, at)} s</span>
            </li>
          ))}
        </ol>
        <p class="wa-notes__gone" data-gone>Not for this store: {left.map(({ name }) => name).join(', ')}.</p>
        <p class="wa-notes__gone" data-november>
          On November 18, I took the win-back slide out because the feature behind it wasn’t open to everyone yet.
        </p>
      </div>
    </section>
  );
}
