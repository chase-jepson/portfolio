import { useLayoutEffect } from 'preact/hooks';
import { isOver, step, type Run, type Step } from './logic/run';
import type { Store } from './logic/types';
import { MS_PER_REQUEST, QUEUE_MS, VERIFY_MS } from './pace';

const waitFor = (run: Run, requests: number) => {
  if (run.stores.some(({ status }) => status === 'Verifying')) return VERIFY_MS;
  return requests === 0 ? QUEUE_MS : requests * MS_PER_REQUEST;
};

interface ImporterOptions {
  run?: Run;
  stores: Store[];
  isPaused: boolean;
  onStep: (next: Step) => void;
}

export function useImporter({ run, stores, isPaused, onStep }: ImporterOptions) {
  useLayoutEffect(() => {
    if (!run || isPaused || isOver(run)) return;
    const next = step(run, stores)!;
    const timer = setTimeout(() => onStep(next), waitFor(run, next.requests));
    return () => clearTimeout(timer);
  }, [run, stores, isPaused]);
}
