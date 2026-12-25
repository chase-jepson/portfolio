import { useEffect, useRef, useState } from 'preact/hooks';
import { loadScheduler } from '../lib/scheduler.ts';
import type { SessionState } from '../lib/session-state.ts';
import { getSaved, type SavedState } from '../lib/storage.ts';
import { withTimeout } from '../lib/timeout.ts';
import type { DemoItem } from '../lib/types.ts';
import { applyRun, type Run } from './run.ts';
import type { SavedQueue } from './useSavedQueue.ts';

export type RunView =
  | { kind: 'home' }
  | { kind: 'session'; run: Run }
  | { kind: 'result'; run: Run; final: SessionState; bonus: DemoItem | null }
  | { kind: 'error'; message: string; retry: () => void };

const FINISH = 'finish';
const loadError = (mode: Run['mode']) => `That ${mode} didn’t load.`;
const queueError = ({ mode }: Run) => `Your ${mode} is done, but the review queue didn’t load.`;

function findBonus(before: SavedState, after: SavedState): DemoItem | null {
  const added = Object.values(after.cards).find(
    (card) => card.bonus && getSaved(before, card.item.id)?.card !== card.card,
  );
  return added?.item ?? null;
}

export interface Runs {
  view: RunView;
  busy: string | null;
  isFinishing: boolean;
  hasMoved: boolean;
  start(name: string, mode: Run['mode'], prepare: () => Promise<Run>): Promise<void>;
  keepMissed(run: Run, missed: ReadonlySet<string>): Promise<void>;
  finish(run: Run, final: SessionState): Promise<void>;
  goHome(): void;
}

export function useRuns(queue: SavedQueue): Runs {
  const [view, setView] = useState<RunView>({ kind: 'home' });
  const [busy, setBusy] = useState<string | null>(null);
  const hasMoved = useRef(false);

  const show = (next: RunView) => {
    hasMoved.current = true;
    setBusy(null);
    setView(next);
  };
  const goHome = () => show({ kind: 'home' });

  useEffect(() => {
    if (queue.clearCount > 0 && view.kind !== 'home') goHome();
  }, [queue.clearCount]);

  const start: Runs['start'] = async (name, mode, prepare) => {
    setBusy(name);
    loadScheduler().catch(() => {});
    try {
      show({ kind: 'session', run: await withTimeout(prepare()) });
    } catch (error) {
      console.error('Chido demo: could not start a session.', error);
      show({ kind: 'error', message: loadError(mode), retry: () => void start(name, mode, prepare) });
    }
  };

  const keepMissed: Runs['keepMissed'] = async (run, missed) => {
    if (run.mode === 'review') return;
    const clearsAtMiss = queue.clears();
    try {
      const ready = await loadScheduler();
      if (queue.clears() !== clearsAtMiss) return;
      queue.update((current) => applyRun(current, run, missed, ready));
    } catch (error) {
      console.error('Chido demo: could not queue a missed word yet.', error);
    }
  };

  const finish: Runs['finish'] = async (run, final) => {
    const clearsAtFinish = queue.clears();
    setBusy(FINISH);
    try {
      const ready = await withTimeout(loadScheduler());
      if (queue.clears() !== clearsAtFinish) return;
      const { before, after } = queue.update((current) => {
        const next = applyRun(current, run, final.missed, ready);
        return run.teachesName ? { ...next, taughtName: true } : next;
      });
      show({ kind: 'result', run, final, bonus: run.mode === 'lesson' ? findBonus(before, after) : null });
    } catch (error) {
      if (queue.clears() !== clearsAtFinish) return;
      console.error('Chido demo: could not update the review queue.', error);
      show({ kind: 'error', message: queueError(run), retry: () => void finish(run, final) });
    }
  };

  return { view, busy, isFinishing: busy === FINISH, hasMoved: hasMoved.current, start, keepMissed, finish, goHome };
}
