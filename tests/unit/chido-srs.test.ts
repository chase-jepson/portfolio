import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import {
  applySessionResult,
  createReviewScheduler,
  enrollAfterLesson,
  gradeReview,
  type ReviewScheduler,
} from '../../src/demos/chido/lib/srs.ts';
import {
  EMPTY_STATE,
  MAX_SAVED_CARDS,
  STORAGE_KEY,
  type SavedCard,
  parseSavedState,
  readState,
  safeStorage,
  saveState,
  type SavedState,
} from '../../src/demos/chido/lib/storage.ts';
import { REVIEW_SESSION_CAP, formatDue, splitQueue } from '../../src/demos/chido/lib/queue.ts';
import type { DemoItem } from '../../src/demos/chido/lib/types.ts';
import { memoryStorage } from './helpers/memory-storage.ts';

const now = new Date('2026-12-20T12:00:00Z');
const DAY = 86_400_000;

function item(id: string, es = id, over: Partial<DemoItem> = {}): DemoItem {
  return { id, es, en: `${es} (en)`, blank: `Dice ___.`, answer: es, note: null, phonetic: null, register: 'casual', ...over };
}
const lesson = [item('id1'), item('id2'), item('id3'), item('id4')];
const topicItems = [...lesson, item('id5'), item('id6')];

let s: ReviewScheduler;
beforeAll(async () => {
  s = await createReviewScheduler();
});

describe('enrollAfterLesson', () => {
  test('a correct new card is a Review card due in 3 days', () => {
    const card = enrollAfterLesson(s, undefined, 'a', false, now);
    expect(card.state).toBe(2);
    expect(card.dueAt.toISOString()).toBe('2026-12-23T12:00:00.000Z');
    expect(card.reps).toBe(1);
  });
  test('a missed new card is due now with Again stability', () => {
    const card = enrollAfterLesson(s, undefined, 'a', true, now);
    expect(card.dueAt.getTime()).toBe(now.getTime());
    expect(card.stability).toBeCloseTo(0.40255, 4);
  });
  test('a missed existing card is due now', () => {
    const existing = enrollAfterLesson(s, undefined, 'a', false, now);
    const card = enrollAfterLesson(s, existing, 'a', true, new Date(now.getTime() + DAY));
    expect(card.dueAt.getTime()).toBe(now.getTime() + DAY);
  });
  test('a correct existing card is unchanged', () => {
    const existing = enrollAfterLesson(s, undefined, 'a', false, now);
    expect(enrollAfterLesson(s, existing, 'a', false, new Date(now.getTime() + DAY))).toEqual(existing);
  });
});

describe('gradeReview', () => {
  test('Good on a review card pushes it out', () => {
    const good = enrollAfterLesson(s, undefined, 'a', false, now);
    const next = gradeReview(s, good, false, new Date('2026-12-24T12:00:00Z'));
    expect(next.reps).toBe(2);
    expect(next.dueAt.getTime()).toBeGreaterThan(new Date('2026-12-30T00:00:00Z').getTime());
  });
  test('Again counts a lapse and is due in a day', () => {
    const good = enrollAfterLesson(s, undefined, 'a', false, now);
    const next = gradeReview(s, good, true, new Date('2026-12-20T12:05:00Z'));
    expect(next.lapses).toBe(1);
    expect(next.dueAt.toISOString()).toBe('2026-12-21T12:05:00.000Z');
  });
});

describe('applySessionResult', () => {
  test('lesson: a missed word is enrolled with its topic, due now', () => {
    const next = applySessionResult(EMPTY_STATE, 'lesson', lesson, 'food-and-drink', new Set(['id2']), topicItems, s, now);
    expect(Object.keys(next.cards)).toEqual(['id2']);
    expect(next.cards.id2?.topic).toBe('food-and-drink');
    expect(next.cards.id2?.card.dueAt.getTime()).toBe(now.getTime());
    expect(next.cards.id2?.bonus).toBeUndefined();
  });
  test('lesson: every miss is enrolled even with a passing score', () => {
    const next = applySessionResult(EMPTY_STATE, 'lesson', lesson, 't', new Set(['id1', 'id4']), topicItems, s, now);
    expect(Object.keys(next.cards).sort()).toEqual(['id1', 'id4']);
  });
  test('lesson: a perfect score enrolls exactly one bonus word that was not in the lesson', () => {
    const next = applySessionResult(EMPTY_STATE, 'lesson', lesson, 't', new Set(), topicItems, s, now);
    expect(Object.keys(next.cards)).toEqual(['id5']);
    expect(next.cards.id5?.bonus).toBe(true);
    expect(next.cards.id5?.card.dueAt.getTime()).toBe(now.getTime());
  });
  test('lesson: the bonus word skips words that are already queued', () => {
    const first = applySessionResult(EMPTY_STATE, 'lesson', lesson, 't', new Set(), topicItems, s, now);
    const second = applySessionResult(first, 'lesson', lesson, 't', new Set(), topicItems, s, now);
    expect(Object.keys(second.cards).sort()).toEqual(['id5', 'id6']);
  });
  test('lesson: with the whole topic used up, the bonus is the lesson last item', () => {
    const next = applySessionResult(EMPTY_STATE, 'lesson', lesson, 't', new Set(), lesson, s, now);
    expect(Object.keys(next.cards)).toEqual(['id4']);
    expect(next.cards.id4?.bonus).toBe(true);
  });
  test('review: a perfect review adds no bonus word', () => {
    const queued = applySessionResult(EMPTY_STATE, 'lesson', lesson, 't', new Set(['id2']), topicItems, s, now);
    const later = new Date(now.getTime() + 2 * DAY);
    const next = applySessionResult(queued, 'review', [item('id2')], 't', new Set(), topicItems, s, later);
    expect(Object.keys(next.cards)).toEqual(['id2']);
    expect(next.cards.id2?.card.reps).toBe(2);
  });
  test('review: a missed word is graded Again and a bonus flag clears after review', () => {
    const queued = applySessionResult(EMPTY_STATE, 'lesson', lesson, 't', new Set(), topicItems, s, now);
    const next = applySessionResult(queued, 'review', [item('id5')], 't', new Set(['id5']), topicItems, s, now);
    expect(next.cards.id5?.card.lapses).toBe(1);
    expect(next.cards.id5?.bonus).toBeUndefined();
  });
  test('does not change the state it was given', () => {
    const before = JSON.stringify(EMPTY_STATE);
    applySessionResult(EMPTY_STATE, 'lesson', lesson, 't', new Set(['id1']), topicItems, s, now);
    expect(JSON.stringify(EMPTY_STATE)).toBe(before);
  });
});

describe('save and load', () => {
  function stateWith(): SavedState {
    const withSlang = applySessionResult(EMPTY_STATE, 'lesson', [item('id1', 'chido', { blank: null, answer: null })], 'cdmx-slang', new Set(['id1']), [], s, now);
    return applySessionResult(withSlang, 'lesson', lesson, 'food-and-drink', new Set(), topicItems, s, now);
  }
  test('round trip revives dates, keeps null blank and the bonus flag', () => {
    const mem = memoryStorage();
    const state = stateWith();
    expect(saveState(mem, state)).toBe(true);
    const { state: loaded, dropped } = parseSavedState(mem.getItem(STORAGE_KEY));
    expect(dropped).toBe(0);
    expect(Object.keys(loaded.cards).sort()).toEqual(['id1', 'id5']);
    for (const saved of Object.values(loaded.cards)) {
      expect(saved.card.dueAt).toBeInstanceOf(Date);
      expect(saved.card.dueAt.getTime()).toBe(now.getTime());
      expect(saved.card.lastReviewAt).toBeInstanceOf(Date);
      expect(() => gradeReview(s, saved.card, false, new Date(now.getTime() + DAY))).not.toThrow();
    }
    expect(loaded.cards.id1?.item.blank).toBeNull();
    expect(loaded.cards.id1?.item.answer).toBeNull();
    expect(loaded.cards.id5?.bonus).toBe(true);
    expect(loaded.cards.id1?.bonus).toBeUndefined();
  });

  test('an older saved item without optional fields still loads', () => {
    const state = JSON.parse(JSON.stringify(stateWith()));
    delete state.cards.id5.item.note;
    delete state.cards.id5.item.phonetic;
    delete state.cards.id5.item.register;
    const { state: loaded, dropped } = parseSavedState(JSON.stringify(state));
    expect(dropped).toBe(0);
    expect(loaded.cards.id5?.item.note).toBeNull();
  });
});

describe('readState', () => {
  const inMemory = (): SavedState => applySessionResult(EMPTY_STATE, 'lesson', lesson, 't', new Set(['id1']), [], s, now);
  test('storage wins over memory, so words from another tab survive', () => {
    const mem = memoryStorage();
    saveState(mem, applySessionResult(EMPTY_STATE, 'lesson', lesson, 't', new Set(['id2']), [], s, now));
    expect(Object.keys(readState(mem, inMemory()).cards)).toEqual(['id2']);
  });
  test('a reset in another tab counts', () => {
    expect(readState(memoryStorage(), inMemory())).toEqual(EMPTY_STATE);
  });
  test('without storage, or when reading throws, memory is all there is', () => {
    const memory = inMemory();
    expect(readState(null, memory)).toBe(memory);
    const broken = { ...memoryStorage(), getItem: () => { throw new DOMException('x', 'SecurityError'); } };
    expect(readState(broken, memory)).toBe(memory);
  });
});

describe('the finished slang lesson is remembered', () => {
  test('taughtName survives a save, a later session, and the card cap', () => {
    const mem = memoryStorage();
    const cards = Array.from({ length: MAX_SAVED_CARDS + 1 }, (_, i) => savedCard(`c${i}`));
    saveState(mem, { ...stateOf(...cards), taughtName: true });
    const { state } = parseSavedState(mem.getItem(STORAGE_KEY), now);
    expect(state.taughtName).toBe(true);
    expect(applySessionResult(state, 'lesson', lesson, 't', new Set(['id1']), [], s, now).taughtName).toBe(true);
  });
  test.each([['false'], ['1'], ['"yes"'], ['null']])('a damaged value %s counts as not taught, and the cards stay', (value) => {
    const raw = `{"version":1,"taughtName":${value},"cards":${JSON.stringify(stateOf(savedCard('a')).cards)}}`;
    expect(parseSavedState(raw, now)).toEqual({ state: stateOf(savedCard('a')), dropped: 0 });
  });
});

describe('what a review result says about the wait is true', () => {
  test('a remembered word waits at least 3 days, a missed one at most a week, over a year of reviews', () => {
    const play = (card: SavedCard['card'], pattern: number, reviews: number): void => {
      let current = card;
      for (let i = 0; i < reviews; i += 1) {
        const at = current.dueAt;
        const days = (missed: boolean) => (gradeReview(s, current, missed, at).dueAt.getTime() - at.getTime()) / DAY;
        expect(days(false)).toBeGreaterThanOrEqual(3);
        expect(days(true)).toBeLessThanOrEqual(7);
        current = gradeReview(s, current, ((pattern >> i) & 1) === 1, at);
        if (current.dueAt.getTime() - now.getTime() > 365 * DAY) return;
      }
    };
    const REVIEWS = 6;
    for (let pattern = 0; pattern < 2 ** REVIEWS; pattern += 1) play(enrollAfterLesson(s, undefined, 'a', true, now), pattern, REVIEWS);
  });
});

describe('blocked storage', () => {
  test('safeStorage returns null when access throws', () => {
    expect(safeStorage(() => { throw new DOMException('x', 'SecurityError'); })).toBeNull();
  });
  test('safeStorage returns null when a write throws', () => {
    expect(safeStorage(() => memoryStorage({ throwOnSet: 'QuotaExceededError' }))).toBeNull();
  });
  test('safeStorage returns working storage and leaves no probe key', () => {
    const mem = memoryStorage();
    expect(safeStorage(() => mem)).toBe(mem);
    expect(mem.length).toBe(0);
  });
  test('saveState returns false for null and for a throwing store, and never throws', () => {
    expect(saveState(null, EMPTY_STATE)).toBe(false);
    expect(saveState(memoryStorage({ throwOnSet: 'QuotaExceededError' }), EMPTY_STATE)).toBe(false);
  });
});

describe('queue', () => {
  test('formatDue', () => {
    expect(formatDue(new Date(now.getTime() + 3 * DAY), now)).toBe('in 3 days');
    expect(formatDue(new Date(now.getTime() + DAY), now)).toBe('tomorrow');
    expect(formatDue(new Date(now.getTime() - 3_600_000), now)).toBe('now');
  });
  test('splitQueue separates due from later and sorts by due date, then Spanish', () => {
    const queued = applySessionResult(EMPTY_STATE, 'lesson', [item('b', 'zeta'), item('a', 'alfa')], 't', new Set(['a', 'b']), [], s, now);
    const later = enrollAfterLesson(s, undefined, 'c', false, now);
    const state: SavedState = { ...queued, cards: { ...queued.cards, c: { item: item('c', 'cero'), topic: 't', card: later } } };
    const { due, later: rest } = splitQueue(state, now);
    expect(due.map((c) => c.item.id)).toEqual(['a', 'b']);
    expect(rest.map((c) => c.item.id)).toEqual(['c']);
  });
  test('the review cap is 4', () => {
    expect(REVIEW_SESSION_CAP).toBe(4);
  });
});

function savedCard(id: string, over: Partial<SavedCard['card']> = {}, es = id): SavedCard {
  const card = { ...enrollAfterLesson(s, undefined, id, false, now), ...over };
  return { item: item(id, es), topic: 't', card };
}
function stateOf(...cards: SavedCard[]): SavedState {
  return { version: 1, cards: Object.fromEntries(cards.map((c) => [c.item.id, c])) };
}
function loadWithBad(over: Record<string, unknown>) {
  const raw = JSON.parse(JSON.stringify(stateOf(savedCard('good'), savedCard('bad'))));
  Object.assign(raw.cards.bad.card, over);
  return parseSavedState(JSON.stringify(raw), now);
}

describe('a clock that moved backwards', () => {
  test('gradeReview does not throw and reviews at the last review time', () => {
    const card = savedCard('a').card;
    const back = new Date(now.getTime() - 3 * DAY);
    const next = gradeReview(s, card, false, back);
    expect(next.reps).toBe(2);
    expect(next.dueAt.getTime()).toBeGreaterThanOrEqual(now.getTime());
  });
  test('a review session with a backwards clock still saves its result', () => {
    const state = stateOf(savedCard('a'));
    const back = new Date(now.getTime() - 3 * DAY);
    const next = applySessionResult(state, 'review', [item('a')], 't', new Set(), [], s, back);
    expect(next.cards.a?.card.reps).toBe(2);
  });
});

describe('the ranges the loader accepts', () => {
  test('every card that loads can be graded, including the edges of each range', () => {
    const edges = [
      { stability: 0.01 }, { stability: 36_500 }, { difficulty: 1 }, { difficulty: 10 },
      { reps: 1_000_000 }, { lapses: 1_000_000 }, { scheduledDays: 36_500 }, { learningStep: 10 },
      { state: 1, scheduleStatus: 'learning' }, { state: 3, scheduleStatus: 'learning' },
      { lastReviewAt: new Date(now.getTime() + 0.5 * DAY).toISOString() },
    ];
    for (const over of edges) {
      const { state, dropped } = loadWithBad(over);
      expect(dropped, JSON.stringify(over)).toBe(0);
      const bad = state.cards.bad;
      expect(() => gradeReview(s, bad!.card, true, new Date(now.getTime() + DAY)), JSON.stringify(over)).not.toThrow();
    }
  });
});

describe('hostile keys and versions', () => {
  test.each([['__proto__'], ['constructor'], ['toString'], ['hasOwnProperty']])('%s works as a card id', (id) => {
    const good = savedCard(id);
    const raw = `{"version":1,"cards":{${JSON.stringify(id)}:${JSON.stringify(good)}}}`;
    const { state, dropped } = parseSavedState(raw, now);
    expect(dropped).toBe(0);
    expect(Object.keys(state.cards)).toEqual([id]);
    expect(Object.getPrototypeOf(state.cards)).toBe(Object.prototype);
    expect(({} as Record<string, unknown>).card).toBeUndefined();
    const queued = applySessionResult(EMPTY_STATE, 'lesson', [item(id)], 't', new Set([id]), [], s, now);
    expect(Object.keys(queued.cards)).toEqual([id]);
    const reviewed = applySessionResult(queued, 'review', [item(id)], 't', new Set(), [], s, new Date(now.getTime() + DAY));
    expect(reviewed.cards[id === '__proto__' ? '__proto__' : id]?.card.reps).toBe(2);
    expect(({} as Record<string, unknown>).card).toBeUndefined();
  });
  test('a name from Object.prototype is not mistaken for a queued word when picking the bonus', () => {
    const topic = [item('a'), item('constructor')];
    const next = applySessionResult(EMPTY_STATE, 'lesson', [item('a')], 't', new Set(), topic, s, now);
    expect(Object.keys(next.cards)).toEqual(['constructor']);
  });
  test.each([['2'], ['"1"'], ['1.5'], ['0']])('version %s gives the empty state even with valid cards', (version) => {
    const raw = `{"version":${version},"cards":${JSON.stringify(stateOf(savedCard('a')).cards)}}`;
    expect(parseSavedState(raw, now)).toEqual({ state: EMPTY_STATE, dropped: 0 });
  });
});

describe('one bad card never costs the session', () => {
  afterEach(() => vi.restoreAllMocks());

  test('review: a card that cannot be graded is dropped, the rest is kept, one console error', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const state = stateOf(savedCard('good'), savedCard('bad', { stability: 0 }), savedCard('also-good'));
    const later = new Date(now.getTime() + DAY);
    const next = applySessionResult(state, 'review', [item('bad'), item('good'), item('also-good')], 't', new Set(), [], s, later);
    expect(Object.keys(next.cards).sort()).toEqual(['also-good', 'good']);
    expect(next.cards.good?.card.reps).toBe(2);
    expect(next.cards['also-good']?.card.reps).toBe(2);
    expect(error).toHaveBeenCalledTimes(1);
  });
  test('lesson: an invalid clock drops the card instead of throwing', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const next = applySessionResult(EMPTY_STATE, 'lesson', lesson, 't', new Set(['id1']), topicItems, s, new Date(NaN));
    expect(next.cards).toEqual({});
    expect(error).toHaveBeenCalledTimes(1);
  });
});

describe('formatDue in the visitor time zone', () => {
  const originalTz = process.env.TZ;
  beforeAll(() => {
    process.env.TZ = 'America/Mexico_City';
  });
  afterAll(() => {
    if (originalTz === undefined) delete process.env.TZ;
    else process.env.TZ = originalTz;
  });
  const at = (day: number, h: number, m = 0) => new Date(2026, 11, day, h, m);

  test('due tonight at 23:00 reads "today"', () => {
    expect(formatDue(at(20, 23), at(20, 22))).toBe('today');
  });
  test('due at 02:00 tomorrow, four hours later, reads "tomorrow"', () => {
    expect(formatDue(at(21, 2), at(20, 22))).toBe('tomorrow');
  });
  test('due 23 hours later on the next calendar day reads "tomorrow"; 25 hours reads "tomorrow" too', () => {
    expect(formatDue(at(21, 21), at(20, 22))).toBe('tomorrow');
    expect(formatDue(at(22, 2), at(21, 1))).toBe('tomorrow');
  });
  test('three calendar days later reads "in 3 days"', () => {
    expect(formatDue(at(23, 0, 5), at(20, 23, 55))).toBe('in 3 days');
  });
  test('past reads "now"; an invalid date gives an empty string', () => {
    expect(formatDue(at(20, 21), at(20, 22))).toBe('now');
    expect(formatDue(new Date(NaN), at(20, 22))).toBe('');
    expect(formatDue(at(20, 23), new Date(NaN))).toBe('');
  });
});

describe('saving keeps at most 200 cards', () => {
  test('the cards due furthest away are dropped', () => {
    const cards = Array.from({ length: MAX_SAVED_CARDS + 5 }, (_, i) =>
      savedCard(`c${i}`, { dueAt: new Date(now.getTime() + i * DAY) }),
    );
    const mem = memoryStorage();
    expect(saveState(mem, stateOf(...cards))).toBe(true);
    const { state } = parseSavedState(mem.getItem(STORAGE_KEY), now);
    expect(Object.keys(state.cards)).toHaveLength(MAX_SAVED_CARDS);
    expect(state.cards.c0).toBeDefined();
    expect(state.cards[`c${MAX_SAVED_CARDS - 1}`]).toBeDefined();
    expect(state.cards[`c${MAX_SAVED_CARDS}`]).toBeUndefined();
    expect(state.cards[`c${MAX_SAVED_CARDS + 4}`]).toBeUndefined();
  });
});
