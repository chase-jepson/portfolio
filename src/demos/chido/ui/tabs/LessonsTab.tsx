import { useEffect, useRef, useState } from 'preact/hooks';
import { countLearned } from '../../lib/progress.ts';
import { fallback, loadTopic, topics } from '../../lib/topics.ts';
import type { DemoItem } from '../../lib/types.ts';
import { TopicGrid } from '../lesson/TopicGrid.tsx';
import { prepareLesson } from '../run.ts';
import { RunScreen } from '../RunScreen.tsx';
import type { TabProps } from '../app/tabs.ts';
import { useRuns } from '../useRuns.ts';

function useLearnedCounts(learned: readonly string[], retryKey: unknown): Readonly<Record<string, number>> {
  const [words, setWords] = useState<Readonly<Record<string, readonly DemoItem[]>>>({});
  const hasLearned = learned.length > 0;
  useEffect(() => {
    if (!hasLearned) return;
    for (const { slug } of topics) {
      loadTopic(slug).then(
        (items) => setWords((known) => (slug in known ? known : { ...known, [slug]: items })),
        () => {},
      );
    }
  }, [hasLearned, retryKey]);
  return Object.fromEntries(Object.entries(words).map(([slug, items]) => [slug, countLearned(items, learned)]));
}

export function LessonsTab({ store }: TabProps) {
  const { queue, profile } = store;
  const runs = useRuns(queue);
  const { view } = runs;
  const learned = useLearnedCounts(profile.wordsLearned, view.kind);
  const played = useRef<ReadonlySet<string>>(new Set());

  useEffect(() => {
    if (view.kind === 'session') played.current = new Set([...played.current, ...view.run.items.map(({ id }) => id)]);
  }, [view]);
  useEffect(() => {
    played.current = new Set();
  }, [queue.clearCount]);

  const preload = (slug: string) => void loadTopic(slug).catch(() => {});
  const startLesson = (slug: string) => {
    const topic = topics.find((t) => t.slug === slug);
    if (topic === undefined) return;
    const seen = new Set([...played.current, ...profile.wordsLearned]);
    void runs.start(slug, 'lesson', () => prepareLesson(topic, { played: seen, saved: queue.current() }, fallback));
  };

  if (view.kind === 'home') {
    return (
      <TopicGrid
        topics={topics}
        learned={learned}
        busyTopic={runs.busy}
        shouldFocus={runs.hasMoved}
        onIntent={preload}
        onPick={startLesson}
      />
    );
  }
  return (
    <RunScreen
      store={store}
      runs={runs}
      homeLabel="Back to Lessons"
      onReplay={view.kind === 'result' ? () => startLesson(view.run.topic) : undefined}
    />
  );
}
