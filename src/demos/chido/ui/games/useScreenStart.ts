import type { RefObject } from 'preact';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { focusQuietly, scrollTabToTop } from '../focus.ts';

export function useScreenStart(shouldFocus = true): RefObject<HTMLHeadingElement | null> {
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => scrollTabToTop(heading.current), []);
  useEffect(() => {
    if (shouldFocus) focusQuietly(heading.current);
  }, []);
  return heading;
}
