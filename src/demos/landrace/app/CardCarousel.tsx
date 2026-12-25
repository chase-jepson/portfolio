import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { CARD } from './PhoneCard';
import { PhoneNote } from './PhoneNote';
import { prefersReducedMotion, stepTop } from './visitor';

const REST_MS = 100;

const BUTTON = 'min-h-12 shrink-0 cursor-pointer rounded-[var(--radius-input)] border text-base font-semibold';
const ACTIVE = 'border-mint bg-mint text-bg-base';
const QUIET = 'border-border-strong text-text-primary';
const OFF = 'cursor-default border-border-active text-text-secondary';

export function CardCarousel({ cards }: { cards: [id: string, content: ReactNode][] }): ReactElement {
  const scroller = useRef<HTMLUListElement>(null);
  const restTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [current, setCurrent] = useState(0);
  const last = cards.length - 1;

  useEffect(() => () => clearTimeout(restTimer.current), []);

  useEffect(() => {
    const main = scroller.current?.closest('main');
    const top = main ? stepTop(main) : 0;
    if (window.scrollY > top) window.scrollTo({ top, behavior: prefersReducedMotion() ? 'instant' : 'smooth' });
  }, [current]);

  const offsetOf = (index: number) => {
    const items = (scroller.current?.children ?? []) as ArrayLike<HTMLElement>;
    return (items[index]?.offsetLeft ?? 0) - (items[0]?.offsetLeft ?? 0);
  };

  function onScroll(): void {
    clearTimeout(restTimer.current);
    restTimer.current = setTimeout(() => {
      setCurrent(Math.round((scroller.current?.scrollLeft ?? 0) / offsetOf(1)));
    }, REST_MS);
  }

  function goTo(index: number): void {
    if (index < 0 || index > last) return;
    clearTimeout(restTimer.current);
    setCurrent(index);
    scroller.current?.scrollTo({ left: offsetOf(index), behavior: prefersReducedMotion() ? 'instant' : 'smooth' });
  }

  return (
    <section aria-label="Report summary" className="flex flex-1 flex-col">
      <ul
        ref={scroller}
        role="list"
        aria-label="Summary cards"
        tabIndex={0}
        onScroll={onScroll}
        data-testid="card-scroller"
        className="relative flex flex-1 snap-x snap-mandatory gap-2.5 overflow-x-auto overflow-y-hidden overscroll-x-contain px-5 py-2 -outline-offset-2 min-[20rem]:py-3 [scrollbar-width:none]"
      >
        {cards.map(([id, content]) => (
          <li key={id} data-testid="summary-card" className={`${CARD} summary-card w-full shrink-0 snap-center snap-always`}>
            {content}
          </li>
        ))}
      </ul>
      <div className="sticky bottom-0 bg-bg-base">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-1 pb-2">
          <button
            type="button"
            aria-label="Previous card"
            aria-disabled={current === 0}
            onClick={() => goTo(current - 1)}
            data-testid="previous-card"
            className={`${BUTTON} w-12 ${current === 0 ? OFF : QUIET}`}
          >
            <span aria-hidden="true">←</span>
          </button>
          <div className="flex flex-col items-center gap-1.5">
            <div aria-hidden="true" className="flex gap-1 min-[20rem]:gap-1.5">
              {cards.map(([id], index) => (
                <span
                  key={id}
                  className={`h-2 rounded-[var(--radius-pill)] ${index === current ? 'w-4 bg-mint' : 'w-2 bg-text-secondary/50'}`}
                />
              ))}
            </div>
            <p role="status" className="text-[13px] leading-4 text-text-secondary tabular-nums" data-testid="card-position">
              Card {current + 1} of {cards.length}
            </p>
          </div>
          <button
            type="button"
            aria-disabled={current === last}
            onClick={() => goTo(current + 1)}
            data-testid="next-card"
            className={`${BUTTON} px-4 min-[20rem]:px-5 ${current === last ? OFF : ACTIVE}`}
          >
            Next<span className="sr-only"> card</span> <span aria-hidden="true">→</span>
          </button>
        </div>
        <PhoneNote />
      </div>
    </section>
  );
}
