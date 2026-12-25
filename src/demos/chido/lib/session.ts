import { sharesGloss } from './gloss.ts';
import { inSameGroup, isAddressWord } from './never-together.ts';
import { type Rng, shuffle } from './rng.ts';
import { answerKey } from './text.ts';
import type { DemoItem, PoolEntry } from './types.ts';

export const SESSION_WORDS = 4;
export const OPTION_COUNT = 4;

export type ExerciseType = 'flashcard' | 'multipleChoice' | 'listeningMatch' | 'speakCompare' | 'fillBlank';

export const PHASE_ORDER: readonly ExerciseType[] = [
  'flashcard',
  'multipleChoice',
  'listeningMatch',
  'speakCompare',
  'fillBlank',
];

export const PHASE_LABEL: Record<ExerciseType, string> = {
  flashcard: 'Cards',
  multipleChoice: 'Pick',
  listeningMatch: 'Listen',
  speakCompare: 'Speak',
  fillBlank: 'Fill',
};

type ChoiceType = Exclude<ExerciseType, 'flashcard' | 'speakCompare'>;
export type ChoiceExercise = { type: ChoiceType; item: DemoItem; answer: string; options: string[] };
export type Exercise =
  | { type: 'flashcard'; item: DemoItem }
  | { type: 'speakCompare'; item: DemoItem; answer: string }
  | ChoiceExercise;

function uniqueByKey<T>(list: readonly T[], keyOf: (x: T) => string): T[] {
  const seen = new Set<string>();
  return list.filter((x) => {
    const key = keyOf(x);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function pickDistractors(
  correct: string,
  pool: readonly string[],
  count: number,
  rng: Rng,
  compatible: (candidate: string, chosen: readonly string[]) => boolean = () => true,
): string[] {
  const correctKey = answerKey(correct);
  const candidates = shuffle(uniqueByKey(pool, answerKey).filter((p) => answerKey(p) !== correctKey), rng);
  const chosen: string[] = [];
  for (const candidate of candidates) {
    if (chosen.length >= count) break;
    if (compatible(candidate, chosen)) chosen.push(candidate);
  }
  return chosen;
}

export function pickSessionItems(
  items: readonly DemoItem[],
  count: number,
  rng: Rng,
  seen: ReadonlySet<string> = new Set(),
): DemoItem[] {
  const shuffled = shuffle(items, rng);
  const ordered = [...shuffled.filter((i) => !seen.has(i.id)), ...shuffled.filter((i) => seen.has(i.id))];
  const usedIds = new Set<string>();
  const usedKeys = new Set<string>();
  const picked: DemoItem[] = [];
  for (const item of ordered) {
    if (picked.length >= count) break;
    const key = answerKey(item.es);
    if (usedIds.has(item.id) || usedKeys.has(key)) continue;
    usedIds.add(item.id);
    usedKeys.add(key);
    picked.push(item);
  }
  return picked;
}

function safeEntries(item: DemoItem, entries: readonly PoolEntry[], isFill: boolean): PoolEntry[] {
  return entries.filter(
    (p) => !sharesGloss(p.en, item.en) && !inSameGroup(p.es, item.es, isFill) && !(isFill && isAddressWord(p.es)),
  );
}

function choiceExercise(
  type: ChoiceType,
  item: DemoItem,
  primary: readonly PoolEntry[],
  fallback: readonly PoolEntry[],
  rng: Rng,
): ChoiceExercise {
  const isFill = type === 'fillBlank';
  const answer = isFill ? item.es : item.en;
  const textOf = (p: PoolEntry): string => (isFill ? p.es : p.en);
  const safePrimary = safeEntries(item, primary, isFill);
  const safeFallback = safeEntries(item, fallback, isFill);
  const entryByKey = new Map<string, PoolEntry>();
  for (const p of [...safePrimary, ...safeFallback]) if (!entryByKey.has(answerKey(textOf(p)))) entryByKey.set(answerKey(textOf(p)), p);
  const entryOf = (text: string): PoolEntry | undefined => entryByKey.get(answerKey(text));
  const taken: string[] = [];
  const takeFrom = (entries: readonly PoolEntry[]): void => {
    const free = entries.map(textOf).filter((t) => !taken.some((k) => answerKey(k) === answerKey(t)));
    const compatible = (candidate: string, chosen: readonly string[]): boolean => {
      const entry = entryOf(candidate);
      return entry !== undefined && [...taken, ...chosen].every((c) => {
        const other = entryOf(c);
        return other !== undefined && !inSameGroup(entry.es, other.es, isFill);
      });
    };
    taken.push(...pickDistractors(answer, free, OPTION_COUNT - 1 - taken.length, rng, compatible));
  };
  takeFrom(safePrimary);
  if (taken.length < OPTION_COUNT - 1) takeFrom(safeFallback);
  if (taken.length < OPTION_COUNT - 1) {
    throw new Error(
      `Not enough distinct options for "${item.es}" (${type}): need ${OPTION_COUNT}, have ${taken.length + 1}. Add entries to the pool.`,
    );
  }
  return { type, item, answer, options: shuffle([...taken, answer], rng) };
}

export function buildSession(
  items: readonly DemoItem[],
  pool: readonly PoolEntry[],
  rng: Rng,
  fallback: readonly PoolEntry[] = [],
): Exercise[] {
  const phase = (type: ExerciseType): Exercise[] => {
    const eligible = type === 'fillBlank' ? items.filter((i) => i.blank !== null) : items;
    return shuffle(eligible, rng).map((item) => {
      if (type === 'flashcard') return { type, item };
      if (type === 'speakCompare') return { type, item, answer: item.es };
      return choiceExercise(type, item, pool, fallback, rng);
    });
  };
  return PHASE_ORDER.flatMap(phase);
}
