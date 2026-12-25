import { useLayoutEffect, useRef } from 'preact/hooks';
import { isDoubleClick } from '../double-click.ts';

export function useClickGuard(shown: unknown): (event: MouseEvent) => void {
  const shownAt = useRef(0);
  useLayoutEffect(() => {
    shownAt.current = performance.now();
  }, [shown]);
  return (event) => {
    if (!isDoubleClick(event, shownAt.current)) return;
    event.stopPropagation();
    event.preventDefault();
  };
}
