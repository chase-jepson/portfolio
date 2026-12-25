import { addFinishedRun } from '../lib/progress.ts';
import { scorePercent, type SessionState } from '../lib/session-state.ts';
import type { AppStore } from './app/useAppStore.ts';
import { ErrorView } from './lesson/ErrorView.tsx';
import './lesson/result.css';
import { ResultView } from './lesson/ResultView.tsx';
import './lesson/session.css';
import { SessionView } from './lesson/SessionView.tsx';
import type { Run } from './run.ts';
import type { Runs } from './useRuns.ts';

interface Props {
  store: AppStore;
  runs: Runs;
  homeLabel: string;
  onReplay?: () => void;
}

export function RunScreen({ store, runs, homeLabel, onReplay }: Props) {
  const { view, busy } = runs;
  const isBusy = busy !== null;
  const complete = (run: Run, final: SessionState) => {
    const { mode, items } = run;
    const finished = { mode, items, missed: final.missed, percent: scorePercent(final) };
    store.updateProfile((profile) => addFinishedRun(profile, finished));
    void runs.finish(run, final);
  };
  if (view.kind === 'session') {
    return (
      <SessionView
        run={view.run}
        isFinishing={runs.isFinishing}
        speech={store.speech}
        homeLabel={homeLabel}
        onMiss={(missed) => void runs.keepMissed(view.run, missed)}
        onComplete={(final) => complete(view.run, final)}
        onQuit={runs.goHome}
      />
    );
  }
  if (view.kind === 'result') {
    return (
      <ResultView
        run={view.run}
        final={view.final}
        bonus={view.bonus}
        isBusy={isBusy}
        homeLabel={homeLabel}
        onReplay={onReplay}
        onHome={runs.goHome}
        onReview={() => store.openTab('review')}
      />
    );
  }
  if (view.kind === 'error') {
    return <ErrorView message={view.message} isBusy={isBusy} homeLabel={homeLabel} onRetry={view.retry} onHome={runs.goHome} />;
  }
  return null;
}
