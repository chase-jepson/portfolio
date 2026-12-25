import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { parse } from 'yaml';
import { brokenRules, isPrivateDataMissing, privateRules } from './helpers/private-data';
import {
  DEMO_TOPICS,
  FALLBACK_EXTRAS,
  FALLBACK_SIZE,
  TOPIC_ITEM_CAP,
  TOPIC_MIN_ITEMS,
  buildDemoContent,
  computeCounts,
  selectTopicItems,
} from '../../src/demos/chido/content/build.ts';
import { buildFillBlank, leaksAnswer } from '../../src/demos/chido/content/fill-blank.ts';
import { containsExcludedTerm, exclusionReason } from '../../src/demos/chido/content/filter.ts';
import {
  NOTE_DROPS,
  NOTE_REPLACEMENTS,
  PHONETIC_REPLACEMENTS,
  REGISTER_REPLACEMENTS,
  assertRulesUsed,
  cleanExample,
  cleanNote,
  cleanPhonetic,
  cleanRegister,
} from '../../src/demos/chido/content/notes.ts';
import { parseLessons, parseScenarios, type SourceVocab } from '../../src/demos/chido/content/source-types.ts';
import type { DemoIndex, DemoItem, ScenarioCategory, SourceCounts } from '../../src/demos/chido/lib/types.ts';
import { answerKey } from '../../src/demos/chido/lib/text.ts';
import { APP_LESSONS } from '../../src/demos/chido/ui/AppStoreLink.tsx';

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
const fixtures = resolve(import.meta.dirname, '../fixtures/chido');
const fx = parseLessons(readJson(resolve(fixtures, 'lessons.min.json')));
const sc = parseScenarios(readJson(resolve(fixtures, 'scenarios.min.json')));

const dataDir = resolve(import.meta.dirname, '../../src/demos/chido/data');
const topicFiles = readdirSync(resolve(dataDir, 'topics')).filter((f) => f.endsWith('.json'));
const readTopic = (file: string): DemoItem[] => readJson(resolve(dataDir, 'topics', file)) as DemoItem[];
const committedIndex = readJson(resolve(dataDir, 'index.json')) as DemoIndex;
const committedCounts = readJson(resolve(dataDir, 'source-counts.json')) as SourceCounts;

describe('buildDemoContent (fixture)', () => {
  const built = buildDemoContent(fx, sc, ['fixture-topic']);
  const items = built.topics['fixture-topic'];

  test('keeps 10 of 14: drops 3 excluded and 1 duplicate', () => {
    expect(items).toHaveLength(10);
    const source = fx.topics[0].lessons.flatMap((l) => l.vocabItems);
    const kept = new Set(items.map((i) => i.id));
    for (const v of source.filter((s) => exclusionReason(s) !== null)) expect(kept.has(v.id)).toBe(false);
  });
  test('an item with no example keeps blank null', () => {
    expect(items.find((i) => i.es === 'Gracias')?.blank).toBeNull();
  });
  test('an item has an answer exactly when it has a blank, and they rebuild the example', () => {
    const source = new Map(fx.topics[0].lessons.flatMap((l) => l.vocabItems).map((v) => [v.id, v.exampleSentence]));
    for (const i of items) {
      expect(i.answer === null, i.id).toBe(i.blank === null);
      if (i.blank !== null) expect(i.blank.replace('___', i.answer!), i.id).toBe(source.get(i.id));
    }
  });
  test('every other item has exactly one blank', () => {
    for (const i of items.filter((x) => x.blank !== null)) expect(i.blank!.split('___')).toHaveLength(2);
  });
  test('no two items share an answer key', () => {
    expect(new Set(items.map((i) => answerKey(i.es))).size).toBe(items.length);
    expect(new Set(items.map((i) => answerKey(i.en))).size).toBe(items.length);
  });
  test('keeps a clean word whose note holds an excluded term, with note null', () => {
    const hola = items.find((i) => i.es === 'Hola');
    expect(hola).toBeDefined();
    expect(hola?.note).toBeNull();
    expect(items.find((i) => i.es === 'Por favor')?.note).toBe('Always polite.');
  });
  test('shapes the index from the first topic', () => {
    expect(built.index.topics).toEqual([{ slug: 'fixture-topic', title: 'Fixture Topic', itemCount: 10 }]);
    expect(built.index.fallback).toEqual(items.slice(0, FALLBACK_SIZE).map(({ es, en }) => ({ es, en })));
  });
  test('is deterministic', () => {
    expect(buildDemoContent(fx, sc, ['fixture-topic'])).toEqual(built);
  });
  test('counts the fixture', () => {
    expect(computeCounts(fx, sc)).toEqual({
      vocabItems: 17, lessons: 3, scenarios: 2, registerFlagged: 1, vulgarTagged: 1, excludedTotal: 3,
    });
  });
});

describe('words left out by hand', () => {
  const topicWith = (...words: string[]) => {
    const vocab = (es: string, n: number): SourceVocab => ({
      id: `id-${n}`,
      spanishWord: es,
      englishTranslation: `meaning ${n}`,
      exampleSentence: null,
      usageNote: null,
      categoryTags: [],
      register: 'casual',
      phoneticPronunciation: null,
    });
    const fillers = Array.from({ length: TOPIC_ITEM_CAP + 5 }, (_, n) => `palabra ${n}`);
    const vocabItems = [...words, ...fillers].map(vocab);
    return { id: 't', title: 'T', sortOrder: 1, categorySlug: 't', lessons: [{ id: 'l', title: 'L', sortOrder: 1, vocabItems }] };
  };
  test('a topic gets shorter, and no unread word takes the free place', () => {
    const full = selectTopicItems(topicWith('bueno')).map((i) => i.es);
    expect(full).toHaveLength(TOPIC_ITEM_CAP);
    expect(selectTopicItems(topicWith('naco')).map((i) => i.es)).toEqual(full.filter((es) => es !== 'bueno'));
  });
  test('they are in no topic, and the two topics that held them have 22 words', () => {
    const all = topicFiles.flatMap(readTopic).map((i) => answerKey(i.es));
    for (const es of ['naco', 'echar la hueva', 'Está de hueva', '¿Vas a ir a la peda?']) expect(all).not.toContain(answerKey(es));
    expect(Object.fromEntries(committedIndex.topics.map((t) => [t.slug, t.itemCount]))).toEqual({
      'cdmx-slang': 22, 'survival-basics': 24, 'food-and-drink': 24, 'getting-around': 24, 'social-and-nightlife': 22,
    });
  });
});

describe('fill-in answers', () => {
  test('returns the sentence and the text the blank replaced', () => {
    expect(buildFillBlank('Hola', 'Dije hola, amigo.')).toEqual({ blank: 'Dije ___, amigo.', answer: 'hola' });
  });
  test('returns null with no example or no match', () => {
    expect(buildFillBlank('Hola', null)).toBeNull();
    expect(buildFillBlank('Hola', 'Adiós.')).toBeNull();
  });
  test('flags an answer that the rest of the sentence repeats', () => {
    const fill = buildFillBlank('Con todo', '¿Los quiere con todo? — Con todo, por favor.')!;
    expect(leaksAnswer(fill)).toBe(true);
  });
  test('flags a long answer word that the rest repeats', () => {
    const fill = buildFillBlank('Rojos o verdes', '¿Rojos o verdes? — Verdes, siempre verdes.')!;
    expect(leaksAnswer(fill)).toBe(true);
  });
  test('does not flag a clean sentence or a short shared word', () => {
    expect(leaksAnswer(buildFillBlank('Hola', 'Hola, buenas tardes.')!)).toBe(false);
    expect(leaksAnswer(buildFillBlank('Traer algo', '¿Hay que traer algo? ¿Algo de comer?')!)).toBe(false);
  });
});

describe('buildDemoContent (errors)', () => {
  test('rejects a topic with too few items', () => {
    expect(() => buildDemoContent(fx, sc, ['tiny'])).toThrow(/topic tiny: only 3 usable items \(min 8\)/);
  });
  test('rejects an unknown topic', () => {
    expect(() => buildDemoContent(fx, sc, ['nope'])).toThrow(/unknown topic nope/);
  });
});

describe('committed topic files', () => {
  test('there is one file per demo topic', () => {
    expect(topicFiles.map((f) => f.replace(/\.json$/, '')).sort()).toEqual([...DEMO_TOPICS].sort());
  });
  describe.each(topicFiles)('%s', (file) => {
    const raw = readFileSync(resolve(dataDir, 'topics', file), 'utf8');
    const items = readTopic(file);
    test('stays within the size budget', () => {
      expect(gzipSync(raw, { level: 9 }).length).toBeLessThanOrEqual(6 * 1024);
      expect(raw.length).toBeLessThanOrEqual(16 * 1024);
    });
    test('holds 8 to 24 items with unique ids and answer keys', () => {
      expect(items.length).toBeGreaterThanOrEqual(TOPIC_MIN_ITEMS);
      expect(items.length).toBeLessThanOrEqual(TOPIC_ITEM_CAP);
      expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
      expect(new Set(items.map((i) => answerKey(i.es))).size).toBe(items.length);
      expect(new Set(items.map((i) => answerKey(i.en))).size).toBe(items.length);
    });
    test('has a valid register on every item', () => {
      for (const i of items) expect(['casual', 'formal', 'both']).toContain(i.register);
    });
    test('shows no excluded term', () => {
      for (const i of items) {
        for (const text of [i.es, i.en, i.blank, i.answer, i.note]) expect(containsExcludedTerm(text), `${i.id}: ${text}`).toBe(false);
      }
    });
  });
});

describe('cleanNote', () => {
  test('drops a listed id', () => {
    expect(cleanNote(NOTE_DROPS[0].id, 'Anything.')).toBeNull();
  });
  test('applies an exact replacement', () => {
    const r = NOTE_REPLACEMENTS[1];
    expect(cleanNote(r.id, `Say ${r.from} now.`)).toBe(`Say ${r.to} now.`);
  });
  test('throws when the source no longer holds the old text', () => {
    const r = NOTE_REPLACEMENTS[1];
    expect(() => cleanNote(r.id, 'A note that was fixed upstream.')).toThrow(/stale/);
  });
  test('strips an "Also covered in" sentence and keeps the rest', () => {
    expect(cleanNote('x', "Use it. '¿Cuánto?' Also covered in Shopping. Be kind.")).toBe("Use it. '¿Cuánto?' Be kind.");
  });
  test('returns null when nothing is left', () => {
    expect(cleanNote('x', 'Also covered in Asking Directions — included here for walking.')).toBeNull();
  });
  test('leaves other notes unchanged', () => {
    expect(cleanNote('x', "Keep  this.  'Neta?' = 'Really?'")).toBe("Keep  this.  'Neta?' = 'Really?'");
  });
});

describe('committed notes are safe for a public page', () => {
  const all = topicFiles.flatMap((f) => readTopic(f));
  const notes = all.flatMap((i) => (i.note === null ? [] : [{ id: i.id, note: i.note }]));
  test('no "Also covered in"', () => {
    for (const n of notes) expect(n.note, n.id).not.toMatch(/Also covered in/);
  });
  test.skipIf(isPrivateDataMissing)('no names of real bars', () => {
    const rules = privateRules('chido-notes');
    for (const n of notes) expect(brokenRules(n.note, rules), n.id).toEqual([]);
  });
  test('the rainy-season items name no months', () => {
    for (const i of all.filter((x) => /lluvia|lloviendo/i.test(x.es))) {
      for (const text of [i.note, i.blank]) expect(text ?? '', i.id).not.toMatch(/\b(May|June|Oct|October|mayo|junio|octubre)\b/i);
    }
  });
  test('no origin stories, safety rankings, prices, or operator names', () => {
    for (const n of notes) {
      expect(n.note, n.id).not.toMatch(/Nahuatl|Comes from|From the verb|safer than|Lime|best lunch|60-90|faster than|more common in Mexico|Aztecs/);
    }
  });
  test('every drop is null and every replacement is in the data', () => {
    for (const d of NOTE_DROPS) expect(all.find((i) => i.id === d.id)?.note, d.reason).toBeNull();
    for (const r of NOTE_REPLACEMENTS) {
      const item = all.find((i) => i.id === r.id);
      expect(item, r.reason).toBeDefined();
      expect(item?.note ?? '', r.reason).toContain(r.to);
    }
  });
});

describe('committed fill-in data', () => {
  const all = topicFiles.flatMap((f) => readTopic(f));
  test('answer is null exactly when blank is null, and a blank has one ___', () => {
    for (const i of all) {
      expect(i.answer === null, i.id).toBe(i.blank === null);
      if (i.blank !== null) expect(i.blank.split('___'), i.id).toHaveLength(2);
    }
  });
  test('putting the answer back leaves no blank', () => {
    for (const i of all.filter((x) => x.blank !== null)) expect(i.blank!.replace('___', i.answer!), i.id).not.toContain('___');
  });
  test('the rest of the sentence never gives the answer away', () => {
    for (const i of all.filter((x) => x.blank !== null)) expect(leaksAnswer({ blank: i.blank!, answer: i.answer! }), i.id).toBe(false);
  });
  test('known leaks skip the fill phase', () => {
    for (const es of ['Con todo', 'Estación', 'Línea', 'Rojos o verdes']) {
      expect(all.find((i) => i.es === es)?.blank, es).toBeNull();
    }
  });
});

describe('phonetic fixes and rule checks', () => {
  const all = topicFiles.flatMap((f) => readTopic(f));
  test('every phonetic fix is in the data', () => {
    for (const r of PHONETIC_REPLACEMENTS) expect(all.find((i) => i.id === r.id)?.phonetic, r.reason).toContain(r.to);
  });
  test('known bad spellings are gone', () => {
    for (const i of all) expect(i.phonetic ?? '', i.id).not.toMatch(/GWSTO|MUC-ho|AEE|MUEE|ec-HAR/);
  });
  test('a stale phonetic fix throws', () => {
    const r = PHONETIC_REPLACEMENTS[0];
    expect(() => cleanPhonetic(r.id, 'already fine')).toThrow(/stale/);
  });
  test('a rule whose item is not in the demo throws and says to remove it', () => {
    expect(() => assertRulesUsed(new Set())).toThrow(/remove the rule/);
  });
  test('all rule ids are in the demo', () => {
    expect(() => assertRulesUsed(new Set(all.map((i) => i.id)))).not.toThrow();
  });
});

describe('committed index', () => {
  test('lists the demo topics in order, with a curse-words file absent', () => {
    expect(existsSync(resolve(dataDir, 'topics', 'curse-words.json'))).toBe(false);
    expect(committedIndex.topics.map((t) => t.slug)).toEqual([...DEMO_TOPICS]);
  });
  test('each itemCount matches its file', () => {
    for (const t of committedIndex.topics) expect(t.itemCount).toBe(readTopic(`${t.slug}.json`).length);
  });
  test('the fallback has 8 base entries plus the extras, all unique', () => {
    const size = FALLBACK_SIZE + FALLBACK_EXTRAS.length;
    expect(committedIndex.fallback).toHaveLength(size);
    expect(committedIndex.fallback.slice(FALLBACK_SIZE).map((e) => e.es)).toEqual([...FALLBACK_EXTRAS]);
    expect(new Set(committedIndex.fallback.map((e) => answerKey(e.es))).size).toBe(size);
    expect(new Set(committedIndex.fallback.map((e) => answerKey(e.en))).size).toBe(size);
  });
});

test('the topics have the names on the app’s own cards', () => {
  expect(committedIndex.topics.map(({ title }) => title)).toEqual([
    'CDMX Slang', 'Survival Basics', 'Food & Drink', 'Getting Around', 'Social & Nightlife',
  ]);
});

describe('scenario categories', () => {
  const committed = readJson(resolve(dataDir, 'scenario-categories.json')) as ScenarioCategory[];
  test('come in the app’s order, each with its count', () => {
    const scenarios = ['Street Food', 'Getting Around', 'Getting Around'].map((category, id) => ({ id: `s${id}`, category }));
    expect(buildDemoContent(fx, { scenarios }, ['fixture-topic']).scenarioCategories).toEqual([
      { name: 'Street Food', count: 1 },
      { name: 'Getting Around', count: 2 },
    ]);
  });
  test('the committed ones add up to every scenario', () => {
    expect(committed.reduce((sum, { count }) => sum + count, 0)).toBe(committedCounts.scenarios);
  });
});

describe('project highlights', () => {
  const md = readFileSync(resolve(import.meta.dirname, '../../src/content/projects/chido-guey.md'), 'utf8');
  const front = parse(/^---\n([\s\S]*?)\n---/.exec(md)![1]) as { highlights: { countTo?: number; label: string }[] };
  const countFor = (label: string): number | undefined => front.highlights.find((h) => h.label === label)?.countTo;

  test('match the source counts', () => {
    expect(countFor('vocab items')).toBe(committedCounts.vocabItems);
    expect(countFor('lessons')).toBe(committedCounts.lessons);
    expect(countFor('real-life scenarios')).toBe(committedCounts.scenarios);
  });
  test('the committed counts are the audited ones', () => {
    expect(committedCounts).toMatchObject({
      vocabItems: 1272, lessons: 88, scenarios: 493, registerFlagged: 17, vulgarTagged: 3, excludedTotal: 35,
    });
  });
});

const SOURCE = resolve(import.meta.dirname, '../..', process.env.CHIDO_SOURCE ?? '../chido-guey/chido-guey/Content');
describe.skipIf(!existsSync(SOURCE))('source parity', () => {
  const real = () => ({
    lessons: parseLessons(readJson(resolve(SOURCE, 'lessons.json'))),
    scenarios: parseScenarios(readJson(resolve(SOURCE, 'scenarios.json'))),
  });
  test('committed counts match the source (stale? run pnpm chido:content)', () => {
    const { lessons, scenarios } = real();
    expect(computeCounts(lessons, scenarios)).toEqual(committedCounts);
  });
  test('the demo’s sentence about the lessons is true with the app’s default settings', () => {
    const [, over] = /^over (\d+) lessons$/.exec(APP_LESSONS)!;
    const shownByDefault = real().lessons.topics.filter(({ categorySlug }) => categorySlug !== 'curse-words');
    expect(shownByDefault.flatMap(({ lessons }) => lessons).length).toBeGreaterThan(Number(over));
  });
  test('committed topics match the source (stale? run pnpm chido:content)', () => {
    const { lessons, scenarios } = real();
    const built = buildDemoContent(lessons, scenarios);
    expect(built.index).toEqual(committedIndex);
    expect(built.scenarioCategories).toEqual(readJson(resolve(dataDir, 'scenario-categories.json')));
    for (const [slug, items] of Object.entries(built.topics)) expect(items).toEqual(readTopic(`${slug}.json`));
  });
  test('blank with answer put back equals the source example', () => {
    const { lessons } = real();
    const example = new Map(lessons.topics.flatMap((t) => t.lessons.flatMap((l) => l.vocabItems)).map((v) => [v.id, v.exampleSentence]));
    for (const i of topicFiles.flatMap((f) => readTopic(f)).filter((x) => x.blank !== null)) {
      expect(i.blank!.replace('___', i.answer!), i.id).toBe(cleanExample(i.id, example.get(i.id) ?? null)?.normalize('NFC'));
    }
  });
  test('known vulgar items are in no topic, and "Los sopes" is clean', () => {
    const { lessons } = real();
    const shown = new Set(topicFiles.flatMap((f) => readTopic(f).map((i) => answerKey(i.es))));
    for (const w of ['Está chingón', '¿Qué pedo?', 'No mames', 'Hace un frío de la chingada']) {
      expect(shown.has(answerKey(w)), w).toBe(false);
    }
    const sopes = lessons.topics.flatMap((t) => t.lessons.flatMap((l) => l.vocabItems)).find((v) => v.spanishWord === 'Los sopes');
    expect(sopes).toBeDefined();
    expect(exclusionReason(sopes!)).toBeNull();
  });
});

describe('notes and glosses claim only what is sure', () => {
  const all = topicFiles.flatMap((f) => readTopic(f));
  const byEs = (es: string) => all.find((i) => i.es === es)!;
  test('nothing says that every neighborhood has a market', () => {
    expect(all.filter((i) => /\b(each|every) (colonia|neighborhood)\b/i.test(i.note ?? '')).map((i) => i.es)).toEqual([]);
    expect(byEs('Mercado').note).toBe(
      'CDMX has hundreds of permanent indoor markets. Famous ones: La Merced (huge), San Juan (gourmet), Medellín (Colombian/tropical).',
    );
    expect(byEs('El tianguis').note).toBe('Weekly rotating street markets.');
    expect(byEs('Tianguis').note).toBe(
      'Open-air markets that pop up on specific days in different neighborhoods. Great for cheap produce, clothes, and food.',
    );
  });
  test('the scooter word has no note', () => {
    expect(byEs('El scooter eléctrico').note).toBeNull();
  });
  test('a fonda can be anywhere', () => {
    expect(byEs('Fonda').en).toBe('Small family-run eatery');
    expect(byEs('Fonda').note).toBe(
      "Fondas specialize in home-style cooking. Finding 'your' fonda is a CDMX rite of passage.",
    );
  });
  test('an elote is corn on the cob, grilled or not', () => {
    expect(byEs('Elote').en).toBe('Corn on the cob');
    expect(byEs('Elote').note).toMatch(/^Slathered with mayo, chili powder, lime, and cheese\. /);
    expect(byEs('Elote').note).not.toMatch(/grilled/i);
  });
  test('fresa names no neighborhood', () => {
    expect(byEs('fresa').note).toBe('Describes people from wealthy CDMX neighborhoods who act privileged. Not always pejorative.');
  });
  test('mande has no "Casual" tag, because its note calls it polite', () => {
    expect(byEs('mande').note).toMatch(/^The polite CDMX way/);
    expect(byEs('mande').register).toBe('both');
  });
  test('the notes use American spelling', () => {
    expect(byEs('cotorrear').note).toMatch(/^Casual socializing\. /);
    expect(byEs('tirar paro').note).toMatch(/Asking for a favor from a friend\.$/);
  });
  test('a register fix whose source changed throws', () => {
    const [fix] = REGISTER_REPLACEMENTS;
    expect(cleanRegister(fix.id, fix.from)).toBe(fix.to);
    expect(() => cleanRegister(fix.id, fix.to)).toThrow(/stale/);
    expect(cleanRegister('x', 'casual')).toBe('casual');
  });
});

describe('polished entries', () => {
  const all = topicFiles.flatMap((f) => readTopic(f));
  const byEs = (es: string) => all.find((i) => i.es === es)!;
  test('Está nublado has a comma before pero', () => {
    expect(byEs('Está nublado').blank).toBe('___, pero no creo que llueva.');
  });
  test('Enchilarse says burn your mouth on chili', () => {
    expect(byEs('Enchilarse').en).toBe('To burn your mouth on chili');
  });
  test('Andar con alguien drops the relationship-status sentence', () => {
    expect(byEs('Andar con alguien').note).not.toMatch(/relationship status/);
    expect(byEs('Andar con alguien').note).toMatch(/^'Andar' = to walk/);
  });
  test('Está muy caro, bájele says "often", not "never"', () => {
    expect(byEs('Está muy caro, bájele').note).toContain('the first price is often not the real price');
    expect(byEs('Está muy caro, bájele').note).not.toMatch(/never/);
  });
  test('chistoso is about a funny person, not a funnier one', () => {
    expect(byEs('chistoso').note).toBe("Describes a funny person or situation. 'Estás bien chistoso' = 'You're pretty funny'.");
  });
  test('güey is spelled WAY', () => {
    expect(byEs('güey').phonetic).toBe('WAY');
  });
  test('a stale example fix throws', () => {
    expect(() => cleanExample('eef21dcc-a72a-5b4e-87e7-64b4f24334bd', 'Otra frase.')).toThrow(/stale/);
  });
});
