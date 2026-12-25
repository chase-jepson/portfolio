import type { DefaultScheduler, DefaultSchedulerCard } from 'ts-fsrs';
import type { DemoItem } from './types.ts';
import { getSaved, type SavedCard, type SavedState } from './storage.ts';

export type SrsCard = DefaultSchedulerCard<'FSRS-5'>;
export type ReviewScheduler = DefaultScheduler<'FSRS-5'>;

const GRADE_AGAIN = 1;
const GRADE_GOOD = 3;

export async function createReviewScheduler(): Promise<ReviewScheduler> {
  const { DefaultScheduler: create } = await import('ts-fsrs');
  return create({ version: 'FSRS-5', enableShortTerm: false, enableFuzz: false });
}

function grade(s: ReviewScheduler, card: SrsCard, wasMissed: boolean, now: Date): SrsCard {
  return s.review({ card, grade: wasMissed ? GRADE_AGAIN : GRADE_GOOD, now }).card;
}

export function enrollAfterLesson(
  s: ReviewScheduler,
  existing: SrsCard | undefined,
  cardId: string,
  wasMissed: boolean,
  now: Date,
): SrsCard {
  if (existing !== undefined) return wasMissed ? { ...existing, dueAt: now } : existing;
  const reviewed = grade(s, s.newCard({ now, cardId }), wasMissed, now);
  return wasMissed ? { ...reviewed, dueAt: now } : reviewed;
}

export function gradeReview(s: ReviewScheduler, card: SrsCard, wasMissed: boolean, now: Date): SrsCard {
  const last = card.lastReviewAt?.getTime() ?? Number.NEGATIVE_INFINITY;
  const reviewAt = now.getTime() >= last ? now : card.lastReviewAt ?? now;
  return grade(s, card, wasMissed, reviewAt);
}

function withCard(state: SavedState, id: string, saved: SavedCard): SavedState {
  return { ...state, cards: { ...state.cards, [id]: saved } };
}

function withoutCard(state: SavedState, id: string): SavedState {
  const { [id]: _removed, ...cards } = state.cards;
  return { ...state, cards };
}

interface Step {
  state: SavedState;
  failedId?: string;
}

function guarded(state: SavedState, id: string, update: () => SavedState): Step {
  try {
    return { state: update() };
  } catch {
    return { state: withoutCard(state, id), failedId: id };
  }
}

function enrollMissed(s: ReviewScheduler, state: SavedState, item: DemoItem, topic: string, now: Date): Step {
  return guarded(state, item.id, () => {
    const card = enrollAfterLesson(s, getSaved(state, item.id)?.card, item.id, true, now);
    return withCard(state, item.id, { item, topic, card });
  });
}

function pickBonus(state: SavedState, items: readonly DemoItem[], topicItems: readonly DemoItem[]): DemoItem | undefined {
  const inLesson = new Set(items.map((i) => i.id));
  const fresh = topicItems.find((i) => !inLesson.has(i.id) && getSaved(state, i.id) === undefined);
  return fresh ?? items[items.length - 1];
}

function applyLesson(
  state: SavedState,
  items: readonly DemoItem[],
  topic: string,
  missed: ReadonlySet<string>,
  topicItems: readonly DemoItem[],
  s: ReviewScheduler,
  now: Date,
): Step[] {
  const missedItems = items.filter((i) => missed.has(i.id));
  if (missedItems.length > 0) return chain(state, missedItems, (acc, item) => enrollMissed(s, acc, item, topic, now));
  const bonus = pickBonus(state, items, topicItems);
  if (bonus === undefined) return [{ state }];
  return [
    guarded(state, bonus.id, () => {
      const card = enrollAfterLesson(s, getSaved(state, bonus.id)?.card, bonus.id, true, now);
      return withCard(state, bonus.id, { item: bonus, topic, card, bonus: true });
    }),
  ];
}

function applyReview(
  state: SavedState,
  items: readonly DemoItem[],
  missed: ReadonlySet<string>,
  s: ReviewScheduler,
  now: Date,
): Step[] {
  return chain(state, items, (acc, item) => {
    const saved = getSaved(acc, item.id);
    if (saved === undefined) return { state: acc };
    return guarded(acc, item.id, () =>
      withCard(acc, item.id, { item: saved.item, topic: saved.topic, card: gradeReview(s, saved.card, missed.has(item.id), now) }),
    );
  });
}

function chain<T>(start: SavedState, list: readonly T[], next: (state: SavedState, value: T) => Step): Step[] {
  return list.reduce<Step[]>((steps, value) => [...steps, next(steps[steps.length - 1]?.state ?? start, value)], []);
}

export function applySessionResult(
  state: SavedState,
  mode: 'lesson' | 'review',
  items: readonly DemoItem[],
  topic: string,
  missed: ReadonlySet<string>,
  topicItems: readonly DemoItem[],
  s: ReviewScheduler,
  now: Date,
): SavedState {
  const steps =
    mode === 'lesson'
      ? applyLesson(state, items, topic, missed, topicItems, s, now)
      : applyReview(state, items, missed, s, now);
  const failed = steps.flatMap((step) => (step.failedId === undefined ? [] : [step.failedId]));
  if (failed.length > 0) console.error(`Chido demo: dropped ${failed.length} card(s) that could not be scheduled.`, failed);
  return steps[steps.length - 1]?.state ?? state;
}
