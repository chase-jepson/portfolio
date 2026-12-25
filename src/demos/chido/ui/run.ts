import { pickLessonItems, teachesAppName } from '../lib/lesson.ts';
import { REVIEW_SESSION_CAP, splitQueue } from '../lib/queue.ts';
import { buildSession, type Exercise } from '../lib/session.ts';
import { applySessionResult, type ReviewScheduler } from '../lib/srs.ts';
import type { SavedCard, SavedState } from '../lib/storage.ts';
import { loadTopic } from '../lib/topics.ts';
import type { DemoItem, PoolEntry, TopicSummary } from '../lib/types.ts';

export interface Run {
  mode: 'lesson' | 'review';
  topic: string;
  title: string;
  items: readonly DemoItem[];
  topicItems: readonly DemoItem[];
  exercises: readonly Exercise[];
  cards: Readonly<Record<string, SavedCard>>;
  teachesName: boolean;
  kickerFor: (item: DemoItem) => string;
}

export async function prepareLesson(
  { slug, title }: TopicSummary,
  { played, saved }: { played: ReadonlySet<string>; saved: SavedState },
  fallback: readonly PoolEntry[],
): Promise<Run> {
  const topicItems = await loadTopic(slug);
  const seen = new Set([...played, ...Object.keys(saved.cards)]);
  const items = pickLessonItems(topicItems, seen, Math.random, !saved.taughtName);
  return {
    mode: 'lesson',
    topic: slug,
    title,
    items,
    topicItems,
    exercises: buildSession(items, topicItems, Math.random, fallback),
    cards: {},
    teachesName: !saved.taughtName && teachesAppName(items),
    kickerFor: () => 'Learn this one',
  };
}

export async function prepareReview(
  saved: SavedState,
  topics: readonly TopicSummary[],
  fallback: readonly PoolEntry[],
): Promise<Run> {
  const cards = splitQueue(saved, new Date()).due.slice(0, REVIEW_SESSION_CAP);
  const items = cards.map((card) => card.item);
  const known = topics.filter(({ slug }) => cards.some((card) => card.topic === slug));
  const topicWords = (await Promise.all(known.map(({ slug }) => loadTopic(slug)))).flat();
  const pool = [...Object.values(saved.cards).map((card) => card.item), ...topicWords];
  const bonusIds = new Set(cards.filter((card) => card.bonus).map((card) => card.item.id));
  return {
    mode: 'review',
    topic: '',
    title: 'Review',
    items,
    topicItems: [],
    exercises: buildSession(items, pool, Math.random, fallback),
    cards: Object.fromEntries(cards.map((card) => [card.item.id, card])),
    teachesName: false,
    kickerFor: ({ id }) => (bonusIds.has(id) ? 'Bonus word' : 'Remember this one?'),
  };
}

export function applyRun(
  current: SavedState,
  run: Run,
  missed: ReadonlySet<string>,
  scheduler: ReviewScheduler,
): SavedState {
  const known = { ...current, cards: { ...run.cards, ...current.cards } };
  return applySessionResult(known, run.mode, run.items, run.topic, missed, run.topicItems, scheduler, new Date());
}
