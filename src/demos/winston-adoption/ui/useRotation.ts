import { useEffect, useState } from 'preact/hooks';
import { isPaused, withReason, type PauseReason } from '../logic/pause';
import { nextIndex } from '../logic/rotation';

export interface Rotation {
  index: number;
  reasons: PauseReason[];
  isPaused: boolean;
  go: (index: number) => void;
  setReason: (reason: PauseReason, isOn: boolean) => void;
}

export function useRotation(count: number, secondsAt: (index: number) => number, resetKey: unknown): Rotation {
  const [index, setIndex] = useState(0);
  const [run, setRun] = useState(0);
  const [reasons, setReasons] = useState<PauseReason[]>([]);
  const paused = isPaused(reasons);
  const restart = () => setRun((value) => value + 1);

  useEffect(() => {
    setIndex(0);
    restart();
  }, [resetKey]);

  useEffect(() => {
    if (!paused) restart();
  }, [paused]);

  useEffect(() => {
    if (paused || count < 2) return;
    const timer = setTimeout(() => {
      setIndex((value) => nextIndex(value, count));
      restart();
    }, secondsAt(index) * 1000);
    return () => clearTimeout(timer);
  }, [index, run, paused, count]);

  return {
    index,
    reasons,
    isPaused: paused,
    go: (next) => {
      setIndex(next);
      restart();
    },
    setReason: (reason, isOn) => setReasons((current) => {
      const next = withReason(current, reason, isOn);
      return next.length === current.length && next.every((each) => current.includes(each)) ? current : next;
    }),
  };
}
