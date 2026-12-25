import type { SrsCard } from './srs.ts';
import type { DemoItem, Register } from './types.ts';

export const STORAGE_KEY = 'chido-demo:v1';
const PROBE_KEY = 'chido-demo:probe';

export interface SavedCard {
  item: DemoItem;
  topic: string;
  card: SrsCard;
  bonus?: true;
}
export interface SavedState {
  version: 1;
  cards: Readonly<Record<string, SavedCard>>;
  taughtName?: true;
}
export const EMPTY_STATE: SavedState = { version: 1, cards: {} };

export function safeStorage(get: () => Storage = () => window.localStorage): Storage | null {
  try {
    const storage = get();
    storage.setItem(PROBE_KEY, '1');
    storage.removeItem(PROBE_KEY);
    return storage;
  } catch {
    return null;
  }
}

export function saveState(storage: Storage | null, state: SavedState): boolean {
  if (storage === null) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(capCards(state)));
    return true;
  } catch {
    return false;
  }
}

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isStrOrNull = (v: unknown): v is string | null => v === null || typeof v === 'string';
const isNumberIn = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && v >= min && v <= max;
const isCountUpTo = (v: unknown, max: number): v is number => isNumberIn(v, 0, max) && Number.isInteger(v);
const REGISTERS: readonly Register[] = ['casual', 'formal', 'both'];

const MIN_STABILITY = 0.01;
const MAX_STABILITY = 36_500;
const MIN_DIFFICULTY = 1;
const MAX_DIFFICULTY = 10;
const MAX_COUNT = 1_000_000;
const MAX_SCHEDULED_DAYS = 36_500;
const MAX_LEARNING_STEP = 10;
const MS_PER_DAY = 86_400_000;
const EARLIEST_DATE = new Date('2020-01-01T00:00:00Z').getTime();
const CLOCK_SKEW_MS = MS_PER_DAY;
export const MAX_SAVED_CARDS = 200;

const STATES_BY_STATUS: ReadonlyMap<unknown, readonly unknown[]> = new Map([
  ['new', [0]],
  ['learning', [1, 3]],
  ['review', [2]],
]);

export function getSaved(state: SavedState, id: string): SavedCard | undefined {
  return Object.hasOwn(state.cards, id) ? state.cards[id] : undefined;
}

export function capCards(state: SavedState): SavedState {
  const entries = Object.entries(state.cards);
  if (entries.length <= MAX_SAVED_CARDS) return state;
  const soonest = entries
    .sort(([, a], [, b]) => a.card.dueAt.getTime() - b.card.dueAt.getTime())
    .slice(0, MAX_SAVED_CARDS);
  return { ...state, cards: Object.fromEntries(soonest) };
}

function reviveDate(v: unknown): Date | null {
  return isStr(v) ? new Date(v) : null;
}

function isDateIn(d: Date, min: number, max: number): boolean {
  return d.getTime() >= min && d.getTime() <= max;
}

function parseSrsCard(value: unknown, now: Date): SrsCard | null {
  if (!isRec(value)) return null;
  const dueAt = reviveDate(value.dueAt);
  const lastReviewAt = reviveDate(value.lastReviewAt);
  if (dueAt === null || (value.lastReviewAt !== null && lastReviewAt === null)) return null;
  const latestDue = now.getTime() + (MAX_SCHEDULED_DAYS + 1) * MS_PER_DAY;
  if (!isDateIn(dueAt, EARLIEST_DATE, latestDue)) return null;
  if (lastReviewAt !== null && !isDateIn(lastReviewAt, EARLIEST_DATE, now.getTime() + CLOCK_SKEW_MS)) return null;
  const { stability, difficulty, reps, lapses, scheduledDays, learningStep, state, scheduleStatus, cardId } = value;
  if (!isNumberIn(stability, MIN_STABILITY, MAX_STABILITY)) return null;
  if (!isNumberIn(difficulty, MIN_DIFFICULTY, MAX_DIFFICULTY)) return null;
  if (!isCountUpTo(reps, MAX_COUNT) || !isCountUpTo(lapses, MAX_COUNT)) return null;
  if (!isCountUpTo(scheduledDays, MAX_SCHEDULED_DAYS) || !isCountUpTo(learningStep, MAX_LEARNING_STEP)) return null;
  if (!isStr(cardId) || !STATES_BY_STATUS.get(scheduleStatus)?.includes(state)) return null;
  return {
    stability: stability as number,
    difficulty: difficulty as number,
    state: state as SrsCard['state'],
    scheduleStatus: scheduleStatus as SrsCard['scheduleStatus'],
    dueAt,
    lastReviewAt,
    cardId,
    reps: reps as number,
    lapses: lapses as number,
    scheduledDays: scheduledDays as number,
    learningStep: learningStep as number,
  };
}

function parseItem(id: string, value: unknown): DemoItem | null {
  if (!isRec(value) || value.id !== id) return null;
  const { es, en, blank, answer, note, phonetic, register } = value;
  if (!isStr(es) || !isStr(en)) return null;
  if (!isStrOrNull(blank) || !isStrOrNull(answer) || (blank === null) !== (answer === null)) return null;
  return {
    id,
    es,
    en,
    blank,
    answer,
    note: isStr(note) ? note : null,
    phonetic: isStr(phonetic) ? phonetic : null,
    register: REGISTERS.find((r) => r === register) ?? 'both',
  };
}

function parseSavedCard(key: string, value: unknown, now: Date): SavedCard | null {
  if (!isRec(value)) return null;
  const item = parseItem(key, value.item);
  const card = parseSrsCard(value.card, now);
  if (item === null || card === null || !isStr(value.topic)) return null;
  if (value.bonus !== undefined && value.bonus !== true) return null;
  return value.bonus === true ? { item, topic: value.topic, card, bonus: true } : { item, topic: value.topic, card };
}

export function parseSavedState(raw: string | null, now: Date = new Date()): { state: SavedState; dropped: number } {
  const empty = { state: EMPTY_STATE, dropped: 0 };
  let data: unknown;
  try {
    data = JSON.parse(raw ?? 'null');
  } catch {
    return empty;
  }
  if (!isRec(data) || data.version !== 1 || !isRec(data.cards)) return empty;
  const kept: [string, SavedCard][] = [];
  let dropped = 0;
  for (const [key, value] of Object.entries(data.cards)) {
    const saved = parseSavedCard(key, value, now);
    if (saved === null) dropped += 1;
    else kept.push([key, saved]);
  }
  const cards = Object.fromEntries(kept);
  return { state: data.taughtName === true ? { version: 1, cards, taughtName: true } : { version: 1, cards }, dropped };
}

export function readState(storage: Storage | null, inMemory: SavedState): SavedState {
  if (storage === null) return inMemory;
  let raw: string | null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return inMemory;
  }
  return parseSavedState(raw).state;
}
