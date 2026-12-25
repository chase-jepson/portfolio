import { useEffect, useRef, useState } from 'preact/hooks';
import { flowFor, stageOf } from './lesson';
import type { Exercise, Option } from './types';
import type { Status } from './Worksheet.tsx';

const START_MS = 350;
const STAGE_MS = 260;
const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function useRun(exercise: Exercise, alreadyRan: Option | null = null) {
  const [status, setStatus] = useState<Status>(alreadyRan ? 'done' : 'idle');
  const [shown, setShown] = useState<{ now: Option | null; before: Option | null }>({ now: alreadyRan, before: null });
  const [stage, setStage] = useState(Infinity);
  const timers = useRef<number[]>([]);

  const stop = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => stop, []);

  const reset = () => {
    stop();
    setStatus('idle');
    setStage(Infinity);
    setShown({ now: null, before: null });
  };

  const run = (option: Option | null, onDone: () => void) => {
    stop();
    if (!option) {
      setStatus('error');
      return;
    }
    const last = Math.max(...stageOf(exercise.steps));
    const finish = () => {
      setStage(Infinity);
      setStatus('done');
      onDone();
    };
    setShown(({ now }) => ({ now: option, before: now }));
    if (isStill()) {
      finish();
      return;
    }
    setStatus('running');
    setStage(0);
    const later = (action: () => void, ms: number) => timers.current.push(window.setTimeout(action, ms));
    for (let next = 1; next <= last; next += 1) later(() => setStage(next), START_MS + STAGE_MS * (next - 1));
    later(finish, START_MS + STAGE_MS * last);
  };

  const stages = stageOf(exercise.steps);
  const [now, before] = [flowFor(exercise, shown.now), flowFor(exercise, shown.before)];
  const steps = now.map((step, index) => (stages[index]! <= stage ? step : before[index]!));
  const target = flowFor(exercise, null);
  const changed = new Set(steps.flatMap((step, index) => (step.rows !== target[index]!.rows || step.off ? [index] : [])));
  const arriving = new Set(status === 'running' ? stages.flatMap((at, index) => (at === stage && at > 0 ? [index] : [])) : []);

  const wait = () => {
    stop();
    setStage(Infinity);
    setStatus('idle');
  };

  return { status, steps, changed, arriving, ran: shown.now, run, reset, wait };
}
