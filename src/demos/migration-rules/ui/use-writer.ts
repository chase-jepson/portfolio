import { useEffect, useRef } from 'preact/hooks';
import { writeFrames } from '../logic/frames';
import type { Draft } from '../logic/state';
import type { RuleBody } from '../logic/types';

const KEY_MS = 95;

export function useWriter(onDraft: (draft: Draft) => void) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const stop = () => clearTimeout(timer.current);
  useEffect(() => stop, []);

  function write(from: Draft, target: RuleBody) {
    stop();
    const frames = writeFrames(from, target);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return onDraft(frames.at(-1)!);
    const next = (index: number) => {
      onDraft(frames[index]!);
      if (index + 1 < frames.length) timer.current = setTimeout(() => next(index + 1), KEY_MS);
    };
    next(0);
  }

  return { write, stop };
}
