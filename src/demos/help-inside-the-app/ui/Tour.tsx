import type { RefObject } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import '../../kit/css/walk.css';
import { DrawingX } from '../../kit/drawings';
import { placeTip, type Box, type Spot } from '../logic/place';
import type { Action } from '../logic/story';
import { TOUR } from '../logic/tour';
import { Bold } from './Bold';
import { Layer } from './Layer';
import { scrollIntoBox } from './scroll';

const HALO = 5;
const TEXT_ID = 'hd-tip-text';
const FOCUSABLE = 'button:not(:disabled), input:not(:disabled)';

export const StartCard = ({ tell, isFirstView }: { tell: (action: Action) => void; isFirstView: boolean }) => (
  <Layer class="k-walk hd-start" label="Start the guide" hasCross={false} takesFocus={!isFirstView} onClose={() => tell({ type: 'close' })}>
    <p><Bold text={TOUR[0]!.text} /></p>
    <div class="k-walk__buttons">
      <button type="button" class="k-overlay-btn" onClick={() => tell({ type: 'proceed' })}>Proceed</button>
      <button type="button" class="k-overlay-btn k-overlay-btn--outline" onClick={() => tell({ type: 'close' })}>Cancel</button>
    </div>
  </Layer>
);

interface Shot {
  hole: Box;
  spot: Spot;
}

const holeIn = ({ left, top, width, height }: Box) => {
  const [right, bottom] = [left + width, top + height];
  const corners = [[left, top], [left, bottom], [right, bottom], [right, top], [left, top]].map(([x, y]) => `${x}px ${y}px`);
  return `polygon(evenodd, 0 0, 0 100%, 100% 100%, 100% 0, 0 0, ${corners.join(', ')})`;
};

function measure(app: HTMLElement, target: HTMLElement, tip: HTMLElement, step: number): Shot {
  const frame = app.getBoundingClientRect();
  const view = { width: frame.width, height: frame.height };
  const boxOf = (element: HTMLElement): Box => {
    const { left, top, width, height } = element.getBoundingClientRect();
    return { left: left - frame.left, top: top - frame.top, width, height };
  };
  const { sides, point } = TOUR[step]!;
  const bright = boxOf(target);
  const hole = { left: bright.left - HALO, top: bright.top - HALO, width: bright.width + 2 * HALO, height: bright.height + 2 * HALO };
  const aim = point ? boxOf(target.querySelector<HTMLElement>(`[data-tour="${point}"]`)!) : bright;
  return { hole, spot: placeTip(bright, { width: tip.offsetWidth, height: tip.offsetHeight }, view, sides, aim) };
}

function keepTabInside(event: KeyboardEvent, parts: HTMLElement[]) {
  const stops = parts.flatMap((part) => [part, ...part.querySelectorAll<HTMLElement>(FOCUSABLE)]).filter((element) => element.matches(FOCUSABLE) && element.checkVisibility());
  const at = stops.indexOf(document.activeElement as HTMLElement);
  event.preventDefault();
  stops[(at + (event.shiftKey ? -1 : 1) + stops.length) % stops.length]?.focus();
}

interface TourCardProps {
  app: RefObject<HTMLElement | null>;
  step: number;
  onClose: () => void;
}

export function TourCard({ app, step, onClose }: TourCardProps) {
  const tip = useRef<HTMLDivElement>(null);
  const [shot, setShot] = useState<Shot | null>(null);
  const { target: name, text } = TOUR[step]!;
  const findTarget = () => app.current!.querySelector<HTMLElement>(`[data-tour="${name}"]`)!;

  useLayoutEffect(() => {
    const target = findTarget();
    scrollIntoBox(target, name === 'details' ? 'start' : 'nearest');
    const place = () => setShot(measure(app.current!, target, tip.current!, step));
    place();
    const sizes = new ResizeObserver(place);
    [target, app.current!, tip.current!].forEach((element) => sizes.observe(element));
    addEventListener('scroll', place, true);
    return () => {
      sizes.disconnect();
      removeEventListener('scroll', place, true);
    };
  }, [step]);

  useEffect(() => {
    const target = findTarget();
    const first = target.matches(FOCUSABLE) ? target : target.querySelector<HTMLElement>(FOCUSABLE) ?? tip.current!;
    first.setAttribute('aria-describedby', TEXT_ID);
    const isTyping = document.activeElement instanceof HTMLInputElement && document.activeElement.type === 'text';
    const isTouch = matchMedia('(pointer: coarse)').matches;
    if (!isTyping) (isTouch && first instanceof HTMLInputElement ? tip.current! : first).focus({ preventScroll: true });

    const onKey = (event: KeyboardEvent) => {
      const isInList = event.target instanceof Element && event.target.closest('[popover]');
      if (isInList) return;
      if (event.key === 'Escape') onClose();
      if (event.key === 'Tab') keepTabInside(event, [target, tip.current!]);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      first.removeAttribute('aria-describedby');
      document.removeEventListener('keydown', onKey);
    };
  }, [step]);

  const { hole, spot } = shot ?? {};
  return (
    <>
      <div class="hd-shade k-dim" style={{ clipPath: hole && holeIn(hole) }} />
      <div
        ref={tip}
        class={`k-tip hd-tip hd-tip--${spot?.side ?? 'left'}`}
        style={spot && { left: `${spot.left}px`, top: `${spot.top}px`, '--arrow': `${spot.arrow}px` }}
        role="group"
        aria-label={`Guide, step ${step + 1} of ${TOUR.length}`}
        tabIndex={-1}
      >
        <button type="button" class="k-x" aria-label="Close the guide" onClick={onClose}><DrawingX /></button>
        <p id={TEXT_ID}><Bold text={text} /></p>
      </div>
    </>
  );
}
