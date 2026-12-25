import { answerKey } from '../lib/text.ts';
import type { DemoIndex, DemoItem, Register, ScenarioCategory, SourceCounts } from '../lib/types.ts';
import { buildFillBlank, leaksAnswer } from './fill-blank.ts';
import { LEFT_OUT_ANSWER_KEYS, containsExcludedTerm, exclusionReason } from './filter.ts';
import { assertRulesUsed, cleanEnglish, cleanExample, cleanNote, cleanPhonetic, cleanRegister } from './notes.ts';
import type { SourceLessons, SourceScenarios, SourceTopic, SourceVocab } from './source-types.ts';

export const DEMO_TOPICS: readonly string[] = [
  'cdmx-slang',
  'survival-basics',
  'food-and-drink',
  'getting-around',
  'social-and-nightlife',
];
const TOPIC_TITLES: Readonly<Record<string, string>> = {
  'cdmx-slang': 'CDMX Slang',
  'survival-basics': 'Survival Basics',
  'food-and-drink': 'Food & Drink',
  'getting-around': 'Getting Around',
  'social-and-nightlife': 'Social & Nightlife',
};
export const TOPIC_ITEM_CAP = 24;
export const TOPIC_MIN_ITEMS = 8;
export const FALLBACK_SIZE = 8;
export const FALLBACK_EXTRAS: readonly string[] = ['chela', 'lana'];

const nfc = (s: string): string => s.normalize('NFC');
const nfcOrNull = (s: string | null): string | null => (s === null ? null : nfc(s));

export function computeCounts(lessons: SourceLessons, scenarios: SourceScenarios): SourceCounts {
  const all = lessons.topics.flatMap((t) => t.lessons.flatMap((l) => l.vocabItems));
  const reasons = all.map(exclusionReason);
  return {
    vocabItems: all.length,
    lessons: lessons.topics.reduce((sum, t) => sum + t.lessons.length, 0),
    scenarios: scenarios.scenarios.length,
    registerFlagged: reasons.filter((r) => r === 'register').length,
    vulgarTagged: reasons.filter((r) => r === 'tag').length,
    excludedTotal: reasons.filter((r) => r !== null).length,
  };
}

function countScenarios({ scenarios }: SourceScenarios): ScenarioCategory[] {
  const names = [...new Set(scenarios.map(({ category }) => category))];
  return names.map((name) => ({ name, count: scenarios.filter(({ category }) => category === name).length }));
}

function toDemoItem(v: SourceVocab): DemoItem | null {
  const example = cleanExample(v.id, v.exampleSentence);
  const fill = buildFillBlank(v.spanishWord, example);
  if (example !== null && fill === null) return null;
  const usableFill = fill !== null && !leaksAnswer(fill) ? fill : null;
  const cleaned = cleanNote(v.id, v.usageNote);
  const note = containsExcludedTerm(cleaned) ? null : cleaned;
  return {
    id: v.id,
    es: nfc(v.spanishWord),
    en: nfc(cleanEnglish(v.id, v.englishTranslation)),
    blank: nfcOrNull(usableFill?.blank ?? null),
    answer: nfcOrNull(usableFill?.answer ?? null),
    note: nfcOrNull(note),
    phonetic: nfcOrNull(cleanPhonetic(v.id, v.phoneticPronunciation)),
    register: cleanRegister(v.id, v.register) as Register,
  };
}

function roundRobin<T>(groups: readonly (readonly T[])[]): T[] {
  const out: T[] = [];
  const longest = Math.max(0, ...groups.map((g) => g.length));
  for (let i = 0; i < longest; i += 1) {
    for (const g of groups) if (i < g.length) out.push(g[i]);
  }
  return out;
}

export function selectTopicItems(topic: SourceTopic): DemoItem[] {
  const perLesson = topic.lessons.map((lesson) =>
    lesson.vocabItems
      .filter((v) => exclusionReason(v) === null)
      .map(toDemoItem)
      .filter((item): item is DemoItem => item !== null),
  );
  const seenEs = new Set<string>();
  const seenEn = new Set<string>();
  const picked: DemoItem[] = [];
  for (const item of roundRobin(perLesson)) {
    if (picked.length >= TOPIC_ITEM_CAP) break;
    const es = answerKey(item.es);
    const en = answerKey(item.en);
    if (seenEs.has(es) || seenEn.has(en)) continue;
    seenEs.add(es);
    seenEn.add(en);
    picked.push(item);
  }
  return picked.filter((item) => !LEFT_OUT_ANSWER_KEYS.includes(answerKey(item.es)));
}

export function buildDemoContent(
  lessons: SourceLessons,
  scenarios: SourceScenarios,
  slugs: readonly string[] = DEMO_TOPICS,
): {
  index: DemoIndex;
  topics: Record<string, DemoItem[]>;
  counts: SourceCounts;
  scenarioCategories: ScenarioCategory[];
} {
  const topics: Record<string, DemoItem[]> = {};
  const summaries: DemoIndex['topics'] = [];
  for (const slug of slugs) {
    const source = lessons.topics.find((t) => t.categorySlug === slug);
    if (!source) throw new Error(`unknown topic ${slug}`);
    const items = selectTopicItems(source);
    if (items.length < TOPIC_MIN_ITEMS) {
      throw new Error(`topic ${slug}: only ${items.length} usable items (min ${TOPIC_MIN_ITEMS})`);
    }
    topics[slug] = items;
    summaries.push({ slug, title: TOPIC_TITLES[slug] ?? nfc(source.title), itemCount: items.length });
  }
  if (slugs === DEMO_TOPICS) assertRulesUsed(new Set(Object.values(topics).flatMap((items) => items.map((i) => i.id))));
  const first = topics[slugs[0]] ?? [];
  const base = first.slice(0, FALLBACK_SIZE);
  const extras = FALLBACK_EXTRAS.flatMap((es) => first.filter((i) => i.es === es && !base.includes(i)));
  const fallback = [...base, ...extras].map(({ es, en }) => ({ es, en }));
  return {
    index: { topics: summaries, fallback },
    topics,
    counts: computeCounts(lessons, scenarios),
    scenarioCategories: countScenarios(scenarios),
  };
}
