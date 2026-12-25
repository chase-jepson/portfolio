import { useEffect, useState } from 'preact/hooks';
import { charactersAt } from '../logic/typing';

const LESS_MOTION = '(prefers-reduced-motion: reduce)';

export function useTyping(text: string, startAt = 0): number {
  const [shown, setShown] = useState(startAt);
  useEffect(() => {
    if (matchMedia(LESS_MOTION).matches || startAt >= text.length) {
      setShown(text.length);
      return;
    }
    setShown(startAt);
    const started = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const count = charactersAt(now - started, text.length);
      setShown(count);
      if (count < text.length) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [text, startAt]);
  return shown;
}
