import { useEffect, useId, useRef } from 'preact/hooks';
import { Card } from './Card';
import { Ring, ringLabel, type RingState } from './Ring';
import type { Result } from './score';

const CLOSE_MS = 250;

export type CardState = 'closed' | 'open' | 'pinned';

interface BadgeProps {
  result: Result;
  ring: RingState;
  sizesCounted: number;
  card: CardState;
  onCard: (card: CardState) => void;
}

export function Badge({ result, ring, sizesCounted, card, onCard }: BadgeProps) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const later = (next: CardState, wait: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => onCard(next), wait);
  };
  const hover = {
    onPointerEnter: (event: PointerEvent) => event.pointerType === 'mouse' && card !== 'pinned' && later('open', 0),
    onPointerLeave: (event: PointerEvent) => event.pointerType === 'mouse' && card !== 'pinned' && later('closed', CLOSE_MS),
  };
  function close() {
    clearTimeout(timer.current);
    onCard('closed');
    button.current?.focus({ preventScroll: true });
  }

  return (
    <div
      class="chs-badge"
      {...hover}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || card === 'closed') return;
        event.stopPropagation();
        close();
      }}
    >
      <button
        ref={button}
        type="button"
        class="chs-badge__ring"
        aria-label={`${ringLabel(ring)}. ${card === 'pinned' ? 'Unpin' : 'Pin'} the details`}
        aria-expanded={card !== 'closed'}
        aria-controls={card !== 'closed' ? id : undefined}
        onClick={() => {
          clearTimeout(timer.current);
          onCard(card === 'pinned' ? 'closed' : 'pinned');
        }}
      >
        <Ring state={ring} size="drawer" isLabelled={false} />
      </button>
      {card !== 'closed' && <Card id={id} result={result} ring={ring} sizesCounted={sizesCounted} isPinned={card === 'pinned'} onClose={close} />}
    </div>
  );
}
