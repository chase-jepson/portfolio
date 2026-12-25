import { useMemo } from 'preact/hooks';
import { fallback, topics } from '../../lib/topics.ts';
import { ReviewQueue } from '../ReviewQueue.tsx';
import { prepareReview } from '../run.ts';
import { RunScreen } from '../RunScreen.tsx';
import { useIsTabActive, type TabProps } from '../app/tabs.ts';
import { useRuns } from '../useRuns.ts';

export function ReviewTab({ store }: TabProps) {
  const { queue } = store;
  const runs = useRuns(queue);
  const isActive = useIsTabActive();
  const now = useMemo(() => new Date(), [isActive, runs.view, queue.saved]);

  if (runs.view.kind === 'home') {
    return (
      <ReviewQueue
        saved={queue.saved}
        now={now}
        hasProgress={store.profile.playedOn !== null}
        canSave={queue.canSave}
        isBusy={runs.busy !== null}
        shouldFocus={runs.hasMoved}
        onReview={() => void runs.start('review', 'review', () => prepareReview(queue.saved, topics, fallback))}
        onReset={store.resetProgress}
      />
    );
  }
  return <RunScreen store={store} runs={runs} homeLabel="Review queue" />;
}
