import { useEffect, useState } from 'preact/hooks';
import type { Rating } from '../../lib/twisters.ts';
import { CloseIcon, DoneIcon, RetryIcon } from '../app/app-icons.tsx';

const RATINGS = [
  { id: 'nailed', label: 'Nailed it', icon: DoneIcon },
  { id: 'getting-there', label: 'Getting there', icon: RetryIcon },
  { id: 'try-again', label: 'Try again', icon: CloseIcon },
] as const;
const SHOW_CHOICE_MS = 800;

export function RatingButtons({ onRate }: { onRate(rating: Rating): void }) {
  const [chosen, setChosen] = useState<Rating | null>(null);
  useEffect(() => {
    if (chosen === null) return;
    const timer = setTimeout(() => onRate(chosen), SHOW_CHOICE_MS);
    return () => clearTimeout(timer);
  }, [chosen]);

  return (
    <div class="tt-ratings" role="group" aria-label="How did it go?">
      {RATINGS.map(({ id, label, icon: RatingIcon }) => (
        <button
          key={id}
          type="button"
          data-rating={id}
          aria-pressed={chosen === id}
          aria-disabled={chosen !== null}
          onClick={() => setChosen((current) => current ?? id)}
        >
          {chosen === id && <RatingIcon />}
          {label}
        </button>
      ))}
    </div>
  );
}
