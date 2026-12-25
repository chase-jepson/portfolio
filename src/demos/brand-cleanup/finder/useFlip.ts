import type { RefObject } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';

const MOVE = { duration: 420, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' };

interface Spot {
  left: number;
  top: number;
}

export function useFlip(box: RefObject<HTMLElement | null>, layout: unknown) {
  const spots = useRef<ReadonlyMap<string, Spot>>(new Map());
  useLayoutEffect(() => {
    const frame = box.current!;
    const origin = frame.getBoundingClientRect();
    const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const items = [...frame.querySelectorAll<HTMLElement>('[data-flip]')].map((element) => {
      const { left, top } = element.getBoundingClientRect();
      return { element, id: element.dataset.flip!, spot: { left: left - origin.left, top: top - origin.top + frame.scrollTop } };
    });
    items.forEach(({ element, id, spot }) => {
      const old = spots.current.get(id);
      if (!old || isStill || (old.left === spot.left && old.top === spot.top)) return;
      element.animate([{ transform: `translate(${old.left - spot.left}px, ${old.top - spot.top}px)` }, { transform: 'none' }], MOVE);
    });
    spots.current = new Map(items.map(({ id, spot }) => [id, spot]));
  }, [layout]);
}
