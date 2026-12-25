import { describe, expect, test } from 'vitest';
import { EMPTY_STATE, parseSavedState } from '../../src/demos/chido/lib/storage.ts';

const now = new Date('2026-12-20T12:00:00Z');
const daysFromNow = (days: number) => new Date(now.getTime() + days * 86_400_000).toISOString();

type Json = Record<string, unknown>;
const item = (id: string): Json => ({
  id, es: 'hola', en: 'hello', blank: 'Dice ___.', answer: 'hola', note: 'A note.', phonetic: 'OH-lah', register: 'casual',
});
const card = (id: string): Json => ({
  cardId: id, stability: 0.4, difficulty: 7, state: 2, scheduleStatus: 'review', dueAt: daysFromNow(-1),
  lastReviewAt: daysFromNow(-2), reps: 1, lapses: 0, scheduledDays: 1, learningStep: 0,
});
const entry = (id: string, over: { item?: unknown; card?: unknown; saved?: Json } = {}): Json => ({
  item: over.item === undefined ? item(id) : over.item,
  topic: 'survival-basics',
  card: over.card === undefined ? card(id) : over.card,
  ...over.saved,
});
const load = (data: unknown) => parseSavedState(JSON.stringify(data), now);
const loadWith = (bad: unknown) => load({ version: 1, cards: { good: entry('good'), bad } });

test('the save that every case starts from is valid', () => {
  const { state, dropped } = loadWith(entry('bad'));
  expect(dropped).toBe(0);
  expect(Object.keys(state.cards)).toEqual(['good', 'bad']);
  expect(state.cards.bad.item).toEqual(item('bad'));
});

describe('a bad entry goes and the good one stays', () => {
  const withItem = (over: Json) => entry('bad', { item: { ...item('bad'), ...over } });
  const withCard = (over: Json) => entry('bad', { card: { ...card('bad'), ...over } });
  test.each<[string, unknown]>([
    ['the entry is null', null],
    ['the item is null', entry('bad', { item: null })],
    ['the item is another one than its key says', withItem({ id: 'other' })],
    ['es is missing', withItem({ es: undefined })],
    ['en is missing', withItem({ en: undefined })],
    ['blank is a number', withItem({ blank: 5 })],
    ['answer is a number', withItem({ answer: 5 })],
    ['a blank has no answer', withItem({ answer: null })],
    ['an answer has no blank', withItem({ blank: null })],
    ['the topic is a number', entry('bad', { saved: { topic: 5 } })],
    ['bonus is "yes"', entry('bad', { saved: { bonus: 'yes' } })],
    ['bonus is false', entry('bad', { saved: { bonus: false } })],
    ['the card is null', entry('bad', { card: null })],
    ['the card id is a number', withCard({ cardId: 5 })],
    ['the due date is garbage', withCard({ dueAt: 'garbage' })],
    ['the due date is missing', withCard({ dueAt: undefined })],
    ['the due date is a number', withCard({ dueAt: now.getTime() })],
    ['the due date is in 1999', withCard({ dueAt: '1999-01-01T00:00:00.000Z' })],
    ['the due date is in the year 9999', withCard({ dueAt: '9999-01-01T00:00:00.000Z' })],
    ['the last review is garbage', withCard({ lastReviewAt: 'garbage' })],
    ['the last review is missing', withCard({ lastReviewAt: undefined })],
    ['the last review was in 1999', withCard({ lastReviewAt: '1999-01-01T00:00:00.000Z' })],
    ['the last review is two days from now', withCard({ lastReviewAt: daysFromNow(2) })],
    ['stability is 0', withCard({ stability: 0 })],
    ['stability is 0.001', withCard({ stability: 0.001 })],
    ['stability is 1e300', withCard({ stability: 1e300 })],
    ['stability is text', withCard({ stability: '0.4' })],
    ['difficulty is 0', withCard({ difficulty: 0 })],
    ['difficulty is 11', withCard({ difficulty: 11 })],
    ['reps is negative', withCard({ reps: -5 })],
    ['reps is a fraction', withCard({ reps: 1.5 })],
    ['reps is 1e300', withCard({ reps: 1e300 })],
    ['lapses is negative', withCard({ lapses: -1 })],
    ['scheduledDays is a fraction', withCard({ scheduledDays: 1.5 })],
    ['learningStep is 1000', withCard({ learningStep: 1000 })],
    ['the state does not match its status', withCard({ state: 0 })],
    ['the state is text', withCard({ state: '2' })],
    ['the status is unknown', withCard({ scheduleStatus: 'done' })],
    ['the status is in a list', withCard({ scheduleStatus: ['review'] })],
    ['the status names a built-in method', withCard({ scheduleStatus: 'toString' })],
  ])('%s', (_name, bad) => {
    const { state, dropped } = loadWith(bad);
    expect(Object.keys(state.cards)).toEqual(['good']);
    expect(dropped).toBe(1);
  });
});

describe('small gaps are filled, not dropped', () => {
  test.each([
    ['note', 5, null],
    ['phonetic', 5, null],
    ['register', 'vulgar', 'both'],
  ])('a bad %s', (field, value, expected) => {
    const { state, dropped } = loadWith(entry('bad', { item: { ...item('bad'), [field]: value } }));
    expect(dropped).toBe(0);
    expect(state.cards.bad.item).toEqual({ ...item('bad'), [field]: expected });
  });
  test('a card that was never reviewed has no last review', () => {
    const fresh = { ...card('bad'), state: 0, scheduleStatus: 'new', lastReviewAt: null };
    expect(loadWith(entry('bad', { card: fresh })).state.cards.bad.card.lastReviewAt).toBeNull();
  });
});

describe('a save that cannot be read is an empty queue', () => {
  const cards = { good: entry('good') };
  test.each<[string, string | null]>([
    ['nothing saved', null],
    ['text cut short', JSON.stringify({ version: 1, cards }).slice(0, -1)],
    ['null', 'null'],
    ['an old version', JSON.stringify({ version: 0, cards })],
    ['no version', JSON.stringify({ cards })],
    ['cards missing', JSON.stringify({ version: 1 })],
    ['cards as text', JSON.stringify({ version: 1, cards: 'abc' })],
    ['cards as a list', JSON.stringify({ version: 1, cards: [entry('0')] })],
  ])('%s', (_name, raw) => {
    expect(parseSavedState(raw, now)).toEqual({ state: EMPTY_STATE, dropped: 0 });
  });
});
