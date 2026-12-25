import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { ADDRESS_WORDS, NEVER_TOGETHER_GROUPS, NEVER_TOGETHER_KEYS, inSameGroup } from '../../src/demos/chido/lib/never-together.ts';
import { glossParts, sharesGloss } from '../../src/demos/chido/lib/gloss.ts';
import { mulberry32, shuffle } from '../../src/demos/chido/lib/rng.ts';
import {
  OPTION_COUNT,
  PHASE_LABEL,
  PHASE_ORDER,
  SESSION_WORDS,
  buildSession,
  pickDistractors,
  pickSessionItems,
  type Exercise,
} from '../../src/demos/chido/lib/session.ts';
import {
  SKIPPED,
  advance,
  scorePercent,
  startSession,
  submitAnswer,
  type SessionState,
} from '../../src/demos/chido/lib/session-state.ts';
import { answerKey } from '../../src/demos/chido/lib/text.ts';
import type { DemoIndex, DemoItem, PoolEntry } from '../../src/demos/chido/lib/types.ts';

const item = (n: number, over: Partial<DemoItem> = {}): DemoItem => ({
  id: `id-${n}`,
  es: `palabra ${n}`,
  en: `meaning ${n}`,
  blank: `Una frase con ___ ${n}.`,
  answer: `palabra ${n}`,
  note: null,
  phonetic: null,
  register: 'casual',
  ...over,
});
const ITEMS: DemoItem[] = [1, 2, 3, 4, 5].map((n) => item(n));
ITEMS.push(item(6, { es: 'No entiendo', en: 'I do not understand' }), item(7, { id: 'id-7b', es: 'no entiendo', en: 'I am lost' }));
const POOL: PoolEntry[] = Array.from({ length: 24 }, (_, i) => ({ es: `pool es ${i}`, en: `pool en ${i}` }));
const FOUR = ITEMS.slice(0, 4);
const countType = (ex: Exercise[], t: string) => ex.filter((e) => e.type === t).length;

describe('rng', () => {
  test('mulberry32 repeats for one seed and stays in [0, 1)', () => {
    const a = mulberry32(7);
    const b = mulberry32(7);
    for (let i = 0; i < 50; i += 1) {
      const x = a();
      expect(x).toBe(b());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
  test('shuffle keeps every element and leaves the input alone', () => {
    const input = [1, 2, 3, 4, 5, 6];
    const out = shuffle(input, mulberry32(3));
    expect(input).toEqual([1, 2, 3, 4, 5, 6]);
    expect([...out].sort()).toEqual(input);
  });
});

describe('glossParts and sharesGloss', () => {
  test('splits on / , ; drops parentheses and a leading to/the/a', () => {
    expect(glossParts('To eat / the Meal (food); a snack, bite')).toEqual(['eat', 'meal', 'snack', 'bite']);
  });
  test('finds a shared meaning', () => {
    expect(sharesGloss('cool / great', 'Great')).toBe(true);
    expect(sharesGloss('to dance', 'the dance')).toBe(true);
    expect(sharesGloss('cool', 'cold')).toBe(false);
  });
  test('ignores ? ! ¿ ¡ . … and extra spaces', () => {
    expect(glossParts('pardon? / excuse  me? / yes?')).toEqual(['pardon', 'excuse me', 'yes']);
    expect(sharesGloss('Excuse me (to get attention)', 'pardon? / excuse me? / yes?')).toBe(true);
    expect(sharesGloss('¡Help!', 'help...')).toBe(true);
  });
});

describe('buildSession', () => {
  const session = buildSession(FOUR, POOL, mulberry32(1));
  test('gives 20 cards, 4 per phase, in the app order: cards, pick, listen, speak, fill', () => {
    expect(PHASE_ORDER).toEqual(['flashcard', 'multipleChoice', 'listeningMatch', 'speakCompare', 'fillBlank']);
    expect(session).toHaveLength(20);
    PHASE_ORDER.forEach((type, p) => {
      expect(session.slice(p * 4, p * 4 + 4).map((e) => e.type)).toEqual([type, type, type, type]);
    });
  });
  test('each phase holds each item exactly once', () => {
    for (let p = 0; p < PHASE_ORDER.length; p += 1) {
      expect(session.slice(p * 4, p * 4 + 4).map((e) => e.item.id).sort()).toEqual(FOUR.map((i) => i.id).sort());
    }
  });
  test('every choice card has 4 options with the answer and no repeated key', () => {
    for (const e of session) {
      if (!('options' in e)) continue;
      expect(e.options).toHaveLength(OPTION_COUNT);
      expect(e.options).toContain(e.answer);
      expect(new Set(e.options.map(answerKey)).size).toBe(4);
    }
  });
  test('pick and listen answer in English, fill answers in Spanish with Spanish options', () => {
    const poolEs = new Set([...POOL.map((p) => p.es), ...FOUR.map((i) => i.es)]);
    for (const e of session) {
      if (e.type === 'multipleChoice' || e.type === 'listeningMatch') expect(e.answer).toBe(e.item.en);
      if (e.type === 'fillBlank') {
        expect(e.answer).toBe(e.item.es);
        for (const o of e.options) expect(poolEs.has(o)).toBe(true);
      }
    }
  });
  test('the same seed gives the same session', () => {
    expect(buildSession(FOUR, POOL, mulberry32(1))).toEqual(session);
    expect(buildSession(FOUR, POOL, mulberry32(2))).not.toEqual(session);
  });
  test('a speak card asks for the Spanish, and has nothing to choose from', () => {
    for (const e of session.filter(({ type }) => type === 'speakCompare')) {
      expect(e).toEqual({ type: 'speakCompare', item: e.item, answer: e.item.es });
    }
  });
  test('4 items with no blank give 16 cards and no fill card', () => {
    const noBlank = FOUR.map((i) => ({ ...i, blank: null, answer: null }));
    const s = buildSession(noBlank, POOL, mulberry32(1));
    expect(s).toHaveLength(16);
    for (const t of ['flashcard', 'multipleChoice', 'listeningMatch', 'speakCompare']) expect(countType(s, t)).toBe(4);
    expect(countType(s, 'fillBlank')).toBe(0);
  });
  test('2 items with a blank and 2 without give 18 cards', () => {
    const mixed = FOUR.map((i, n) => (n < 2 ? i : { ...i, blank: null, answer: null }));
    const s = buildSession(mixed, POOL, mulberry32(1));
    expect(s).toHaveLength(18);
    expect(countType(s, 'fillBlank')).toBe(2);
    expect(s.filter((e) => e.type === 'fillBlank').every((e) => e.item.blank !== null)).toBe(true);
  });
  test('labels match the app', () => {
    expect(PHASE_LABEL).toEqual({
      flashcard: 'Cards',
      multipleChoice: 'Pick',
      listeningMatch: 'Listen',
      speakCompare: 'Speak',
      fillBlank: 'Fill',
    });
  });
});

describe('pickSessionItems', () => {
  test('never returns two items with the same id or Spanish key', () => {
    for (let seed = 0; seed < 40; seed += 1) {
      const picked = pickSessionItems([...ITEMS, ITEMS[0]], SESSION_WORDS, mulberry32(seed));
      expect(picked).toHaveLength(4);
      expect(new Set(picked.map((i) => i.id)).size).toBe(4);
      expect(new Set(picked.map((i) => answerKey(i.es))).size).toBe(4);
    }
  });
  test('prefers unseen items', () => {
    const six = ITEMS.slice(0, 6);
    const seen = new Set(six.slice(0, 4).map((i) => i.id));
    for (let seed = 0; seed < 20; seed += 1) {
      const picked = pickSessionItems(six, 4, mulberry32(seed), seen);
      expect(picked.filter((i) => !seen.has(i.id)).map((i) => i.id).sort()).toEqual(['id-5', 'id-6']);
      expect(picked.filter((i) => seen.has(i.id))).toHaveLength(2);
    }
  });
});

describe('pickDistractors', () => {
  test('never returns the answer in another case', () => {
    for (let seed = 0; seed < 30; seed += 1) {
      const out = pickDistractors('qué', ['Qué', 'que', 'cómo', 'dónde'], 3, mulberry32(seed));
      expect(out).not.toContain('Qué');
      expect(out).toHaveLength(3);
    }
  });
  test('keeps one of two entries that share a key', () => {
    for (let seed = 0; seed < 30; seed += 1) {
      const out = pickDistractors('a', ['a', 'b', 'B'], 3, mulberry32(seed));
      expect([['b'], ['B']]).toContainEqual(out);
    }
  });
});

describe('a distractor is never also a right answer', () => {
  const pool: PoolEntry[] = [
    { es: 'pesos', en: 'pesos' },
    { es: 'varos', en: 'Pesos (slang)' },
    { es: 'chido', en: 'cool / great' },
    { es: 'padre', en: 'great' },
    ...[1, 2, 3, 4, 5].map((n) => ({ es: `x${n}`, en: `other ${n}` })),
  ];
  const pesos = item(50, { es: 'pesos', en: 'pesos' });
  const chido = item(51, { es: 'chido', en: 'cool / great' });
  test('drops pool entries that share a gloss, on every choice type', () => {
    for (let seed = 0; seed < 60; seed += 1) {
      for (const e of buildSession([pesos, chido], pool, mulberry32(seed))) {
        if (!('options' in e)) continue;
        const bad = e.item === pesos ? ['varos', 'Pesos (slang)'] : ['padre', 'great'];
        for (const o of e.options.filter((x) => x !== e.answer)) expect(bad).not.toContain(o);
      }
    }
  });
});

describe('real topics always give 4 options', () => {
  const dataDir = resolve(import.meta.dirname, '../../src/demos/chido/data');
  const index = JSON.parse(readFileSync(resolve(dataDir, 'index.json'), 'utf8')) as DemoIndex;
  const topics = readdirSync(resolve(dataDir, 'topics'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => ({ slug: f.replace('.json', ''), items: JSON.parse(readFileSync(resolve(dataDir, 'topics', f), 'utf8')) as DemoItem[] }));
  const toPool = (list: readonly DemoItem[]): PoolEntry[] => list.map(({ es, en }) => ({ es, en }));
  const SEEDS = 200;

  function check(items: DemoItem[], pool: PoolEntry[], fallback: PoolEntry[], seed: number, label: string): void {
    const s = buildSession(items, pool, mulberry32(seed), fallback);
    for (const e of s) {
      if (!('options' in e)) continue;
      expect(e.options, `${label} seed ${seed} ${e.type} ${e.item.es}`).toHaveLength(OPTION_COUNT);
      expect(new Set(e.options.map(answerKey)).size).toBe(OPTION_COUNT);
      for (const o of e.options) {
        if (o === e.answer) continue;
        const entry = [...pool, ...fallback].find((p) => (e.type === 'fillBlank' ? p.es : p.en) === o)!;
        expect(sharesGloss(entry.en, e.item.en), `${label}: "${o}" is a second right answer for "${e.item.es}"`).toBe(false);
      }
    }
  }

  test('a slang lesson has four speak cards, one for each of its words', () => {
    const { items } = topics.find(({ slug }) => slug === 'cdmx-slang')!;
    for (let seed = 0; seed < 20; seed += 1) {
      const words = pickSessionItems(items, SESSION_WORDS, mulberry32(seed));
      const spoken = buildSession(words, toPool(items), mulberry32(seed), index.fallback).filter((e) => e.type === 'speakCompare');
      expect(spoken).toHaveLength(SESSION_WORDS);
      expect(new Set(spoken.map((e) => e.item.id))).toEqual(new Set(words.map(({ id }) => id)));
    }
  });
  test('there are 5 topics and a fallback of 10', () => {
    expect(topics).toHaveLength(5);
    expect(index.fallback).toHaveLength(10);
  });
  test.each(topics.map((t) => [t.slug, t] as const))('%s: lesson sessions (topic plus fallback)', (_slug, t) => {
    for (let seed = 0; seed < SEEDS; seed += 1) {
      check(pickSessionItems(t.items, SESSION_WORDS, mulberry32(seed)), toPool(t.items), index.fallback, seed, t.slug);
    }
  });
  test.each(topics.map((t) => [t.slug, t] as const))('%s: a review of one word (that word plus fallback)', (_slug, t) => {
    for (const one of t.items) {
      for (let seed = 0; seed < 20; seed += 1) check([one], toPool([one]), index.fallback, seed, `${t.slug}/${one.es}`);
    }
  });
  test('the fallback pool alone', () => {
    const fb = index.fallback.map((p, n): DemoItem => item(900 + n, { es: p.es, en: p.en }));
    for (let seed = 0; seed < SEEDS; seed += 1) check(fb.slice(0, 4), index.fallback, [], seed, 'fallback');
  });
});

describe('session state', () => {
  const choice = (type: 'multipleChoice' | 'fillBlank', n: number, answer: string): Exercise => ({
    type,
    item: item(n),
    answer,
    options: [answer, 'a', 'b', 'c'],
  });
  const flash: Exercise = { type: 'flashcard', item: item(1) };

  test('any answer on a flashcard is correct', () => {
    const s = submitAnswer(startSession([flash]), 'whatever');
    expect(s.feedback).toBe('correct');
    expect(s.correct).toBe(1);
  });
  test('a wrong choice answer is incorrect and records the item id', () => {
    const s = submitAnswer(startSession([choice('multipleChoice', 2, 'right')]), 'wrong');
    expect(s.feedback).toBe('incorrect');
    expect(s.correct).toBe(0);
    expect([...s.missed]).toEqual(['id-2']);
  });
  test('a fill answer without its accent is incorrect', () => {
    const s = submitAnswer(startSession([choice('fillBlank', 3, 'papá')]), 'papa');
    expect(s.feedback).toBe('incorrect');
    expect(s.missed.has('id-3')).toBe(true);
    expect(submitAnswer(startSession([choice('fillBlank', 3, 'papá')]), ' Papá ').feedback).toBe('correct');
  });
  describe('a speak card', () => {
    const say: Exercise = { type: 'speakCompare', item: item(4), answer: 'palabra 4' };
    test('the Spanish itself is right, however the visitor said it: out loud, or by pretending', () => {
      const s = submitAnswer(startSession([say]), say.answer);
      expect(s).toMatchObject({ feedback: 'correct', correct: 1 });
      expect(scorePercent(advance(s))).toBe(100);
    });
    test('Skip is a miss, as in the app', () => {
      const s = submitAnswer(startSession([say]), SKIPPED);
      expect(s).toMatchObject({ feedback: 'incorrect', correct: 0 });
      expect([...s.missed]).toEqual(['id-4']);
      expect(scorePercent(advance(s))).toBe(0);
    });
  });
  test('a second answer on the same card changes nothing', () => {
    const start = startSession([choice('multipleChoice', 2, 'right'), flash]);
    const first = submitAnswer(start, 'wrong');
    expect(submitAnswer(first, 'right')).toEqual(first);
    expect(submitAnswer(first, 'right').correct).toBe(0);
  });
  test('advance clears feedback, moves on, and completes after the last card', () => {
    const start = startSession([flash, { ...flash, item: item(2) }]);
    const next = advance(submitAnswer(start, 'x'));
    expect(next).toMatchObject({ index: 1, feedback: 'none', complete: false });
    const done = advance(submitAnswer(next, 'x'));
    expect(done).toMatchObject({ index: 1, feedback: 'none', complete: true });
    expect(submitAnswer(done, 'x')).toEqual(done);
    expect(advance(done)).toEqual(done);
  });
  test('the state is never changed in place', () => {
    const start = startSession([choice('multipleChoice', 2, 'right')]);
    const snapshot = structuredClone({ ...start, missed: [...start.missed] });
    submitAnswer(start, 'wrong');
    advance(start);
    expect({ ...start, missed: [...start.missed] }).toEqual(snapshot);
  });

  const run = (total: number, right: number): SessionState => {
    let s = startSession(Array.from({ length: total }, (_, n) => choice('multipleChoice', n, 'right')));
    for (let n = 0; n < total; n += 1) s = advance(submitAnswer(s, n < right ? 'right' : 'wrong'));
    return s;
  };
  test('the score uses the real card count and rounds down', () => {
    const scores = [[16, 13], [16, 12], [14, 11], [12, 10], [12, 9], [5, 4]].map(([total, right]) => scorePercent(run(total, right)));
    expect(scores).toEqual([81, 75, 78, 83, 75, 80]);
  });
  test('an empty session is complete and scores 0', () => {
    const s = startSession([]);
    expect([s.complete, scorePercent(s)]).toEqual([true, 0]);
  });
});


describe('never two right answers, checked without sharesGloss', () => {
  const dataDir = resolve(import.meta.dirname, '../../src/demos/chido/data');
  const index = JSON.parse(readFileSync(resolve(dataDir, 'index.json'), 'utf8')) as DemoIndex;
  const topics = readdirSync(resolve(dataDir, 'topics'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => ({ slug: f.replace('.json', ''), items: JSON.parse(readFileSync(resolve(dataDir, 'topics', f), 'utf8')) as DemoItem[] }));
  const everything: DemoItem[] = topics.flatMap((t) => t.items);
  const toPool = (list: readonly DemoItem[]): PoolEntry[] => list.map(({ es, en }) => ({ es, en }));
  const allPool = toPool(everything);
  const find = (es: string): DemoItem => everything.find((i) => i.es === es)!;
  const topicOf = (es: string) => topics.find((t) => t.items.some((i) => i.es === es))!;
  const sessionFor = (x: string, seed: number): Exercise[] =>
    buildSession([find(x)], toPool(topicOf(x).items), mulberry32(seed), index.fallback);
  const optionTexts = (e: Exercise): string[] => ('options' in e ? e.options.map(answerKey) : []);

  const MEANING_PAIRS: ReadonlyArray<readonly [string, string]> = [
    ['Disculpe', 'mande'],
    ['Ahorita', 'Al rato'],
    ['Mercado', 'El tianguis'],
    ['Mercado', 'Tianguis'],
    ['¿Cuánto cobra?', '¿Cuánto cuesta?'],
    ['¿Cuánto cobra?', '¿Cuánto me cobra a...?'],
    ['lana', 'Pesos'],
    ['Varos', 'Pesos'],
    ['lana', 'Varos'],
    ['Me cae bien', 'Me caes bien'],
    ['chido', 'Padre'],
    ['Hola', '¿Qué onda?'],
    ['Hola', '¿Cómo andas?'],
    ['Quiúbole', '¿Qué transa?'],
    ['¿Cómo andas?', 'Quiúbole'],
    ['¿Qué onda?', '¿Qué transa?'],
  ];
  const FILL_PAIRS: ReadonlyArray<readonly [string, string]> = [
    ['Elote', 'Esquite'],
    ['Tacos al pastor', 'Una quesadilla'],
    ['Estación', 'Línea'],
    ['Línea', 'Transbordo'],
    ['La banqueta', 'La ciclovía'],
    ['Gracias', 'Por favor'],
    ['Pica mucho', 'Enchilarse'],
    ['No entiendo', 'Disculpe'],
    ['Padre', 'No manches'],
    ['Neta', '¿Qué transa?'],
    ['Ligar', 'Echar relajo'],
    ['La Ecobici', 'La ciclovía'],
    ['Ligar', 'Andar con alguien'],
    ['Una quesadilla', 'Orden'],
    ['Fonda', 'Comida corrida'],
    ['La cuenta, por favor', 'La carta / El menú'],
    ['Disculpe', 'Hola'],
    ['Disculpe', '¡Auxilio!'],
    ['¿Qué hora es?', '¿Me puede ayudar?'],
    ['¿Me puede ayudar?', '¿Habla inglés?'],
    ['Está muy caro', 'Gracias'],
    ['¿Me hace precio?', '¿Cuánto cuesta?'],
    ['¿Cuánto es lo menos?', '¿Aceptan tarjeta?'],
    ['¿Cuánto me cobra a...?', '¿Por dónde queda...?'],
    ['Derecho', 'A la vuelta'],
    ['Aquí está bien', 'A la vuelta'],
    ['Semáforo', 'Tianguis'],
    ['Neta', 'Quiúbole'],
    ['Neta', 'Me caes bien'],
    ['órale', 'No manches'],
    ['De nada', 'órale'],
    ['De nada', 'chido'],
    ['Andar con alguien', 'chambear'],
    ['Un agua de horchata', 'chela'],
    ['La cuenta, por favor', 'chela'],
    ['Tacos al pastor', 'chela'],
    ['La pulquería', 'chela'],
    ['¿Qué hora es?', 'neta'],
    ['Quiúbole', 'órale'],
    ['Me caes bien', 'chido'],

    ['bronca', 'Hay mucho tráfico'],
  ];

  test('every key in the never-together list is in the data', () => {
    const keys = new Set([...everything, ...index.fallback].map((i) => answerKey(i.es)));
    for (const k of NEVER_TOGETHER_KEYS) expect(keys.has(k), `"${k}" is not in the data`).toBe(true);
    for (const g of NEVER_TOGETHER_GROUPS) expect(g.reason, g.es.join()).toMatch(/^[a-z]+$/);
  });
  test('every hand-written pair exists in the data and has the right kind of clash', () => {
    for (const [a, b] of MEANING_PAIRS) {
      expect(inSameGroup(a, b, false) || sharesGloss(find(a).en, find(b).en), `${a} / ${b}`).toBe(true);
    }
    for (const [a, b] of FILL_PAIRS) {
      expect(find(a) && find(b), `${a} / ${b}`).toBeTruthy();
      expect(inSameGroup(a, b, true), `${a} / ${b}`).toBe(true);
      expect(inSameGroup(a, b, false), `${a} / ${b} is a fill clash only`).toBe(false);
    }
  });
  test('a meaning pair never shares any choice card, in either direction', () => {
    for (const [a, b] of MEANING_PAIRS) {
      for (const [x, y] of [[a, b], [b, a]] as const) {
        for (let seed = 0; seed < 120; seed += 1) {
          for (const e of [...sessionFor(x, seed), ...buildSession([find(x)], allPool, mulberry32(seed))]) {
            if (!('options' in e)) continue;
            const bad = e.type === 'fillBlank' ? find(y).es : find(y).en;
            expect(optionTexts(e), `${x} vs ${y} (${e.type})`).not.toContain(answerKey(bad));
          }
        }
      }
    }
  });
  test('a fill pair never shares a fill card, but can share a pick or listen card', () => {
    for (const [a, b] of FILL_PAIRS) {
      let sharedPick = false;
      for (const [x, y] of [[a, b], [b, a]] as const) {
        if (topicOf(x) !== topicOf(y)) continue;
        for (let seed = 0; seed < 200; seed += 1) {
          for (const e of sessionFor(x, seed)) {
            if (e.type === 'fillBlank') expect(optionTexts(e), `${x} vs ${y} (fill)`).not.toContain(answerKey(find(y).es));
            if (e.type === 'multipleChoice' && optionTexts(e).includes(answerKey(find(y).en))) sharedPick = true;
          }
        }
      }
      if (topicOf(a) === topicOf(b)) expect(sharedPick, `${a} and ${b} should appear together on a pick card`).toBe(true);
    }
  });
  test('no option set holds two entries of one clashing group, across the whole pool', () => {
    const esForText = (isFill: boolean, text: string): string[] =>
      allPool.filter((p) => answerKey(isFill ? p.es : p.en) === answerKey(text)).map((p) => p.es);
    for (const item of everything) {
      for (let seed = 0; seed < 6; seed += 1) {
        for (const e of buildSession([item], allPool, mulberry32(seed), index.fallback)) {
          if (!('options' in e)) continue;
          const isFill = e.type === 'fillBlank';
          const sets = e.options.map((o) => esForText(isFill, o));
          for (let i = 0; i < sets.length; i += 1) {
            for (let j = i + 1; j < sets.length; j += 1) {
              for (const a of sets[i]) for (const b of sets[j]) expect(inSameGroup(a, b, isFill), `${item.es}: ${a} / ${b}`).toBe(false);
            }
          }
        }
      }
    }
  });
  test('at least 2 of the 3 distractors come from the item\'s own topic', () => {
    for (const t of topics) {
      const own = new Map<string, Set<string>>([
        ['en', new Set(t.items.map((i) => answerKey(i.en)))],
        ['es', new Set(t.items.map((i) => answerKey(i.es)))],
      ]);
      for (const item of t.items) {
        for (let seed = 0; seed < 10; seed += 1) {
          for (const e of buildSession([item], toPool(t.items), mulberry32(seed), index.fallback)) {
            if (!('options' in e)) continue;
            const ownSet = own.get(e.type === 'fillBlank' ? 'es' : 'en')!;
            const fromTopic = e.options.filter((o) => o !== e.answer && ownSet.has(answerKey(o))).length;
            expect(fromTopic, `${t.slug}: ${item.es} (${e.type})`).toBeGreaterThanOrEqual(2);
          }
        }
      }
    }
  });
  test('the fallback only tops up when the topic runs short', () => {
    const slang = topics.find((t) => t.slug === 'cdmx-slang')!;
    const thin = toPool(slang.items.slice(0, 5));
    const fb = new Set(index.fallback.map((p) => answerKey(p.en)));
    const thinKeys = new Set(thin.map((p) => answerKey(p.en)));
    const exercise = buildSession([slang.items[0]], thin, mulberry32(4), index.fallback).find((e) => e.type === 'multipleChoice')!;
    expect('options' in exercise ? exercise.options.filter((o) => o !== exercise.answer && thinKeys.has(answerKey(o))) : []).not.toHaveLength(0);
    for (const o of ('options' in exercise ? exercise.options : [])) expect(thinKeys.has(answerKey(o)) || fb.has(answerKey(o))).toBe(true);
  });
  test('every item builds 4 options from its topic, from the full pool, and as a one-word review', () => {
    for (const item of everything) {
      for (let seed = 0; seed < 10; seed += 1) {
        const builds = [
          sessionFor(item.es, seed),
          buildSession([item], allPool, mulberry32(seed)),
          buildSession([item], [{ es: item.es, en: item.en }], mulberry32(seed), index.fallback),
        ];
        for (const b of builds) for (const e of b) if ('options' in e) expect(e.options).toHaveLength(OPTION_COUNT);
      }
    }
  });
  test('an address word is never a wrong option on a fill card, in any topic or one-word review', () => {
    const fallbackOnly = (item: DemoItem) => [{ es: item.es, en: item.en }];
    const builds = (item: DemoItem, seed: number): Exercise[] => [
      ...sessionFor(item.es, seed),
      ...buildSession([item], allPool, mulberry32(seed)),
      ...buildSession([item], fallbackOnly(item), mulberry32(seed), index.fallback),
    ];
    let fillCards = 0;
    for (const item of everything.filter((i) => i.blank !== null)) {
      for (let seed = 0; seed < 30; seed += 1) {
        for (const e of builds(item, seed)) {
          if (e.type !== 'fillBlank') continue;
          fillCards += 1;
          expect(e.options).toHaveLength(OPTION_COUNT);
          for (const o of e.options.filter((x) => x !== e.answer)) expect(ADDRESS_WORDS.map(answerKey), `${item.es}: ${o}`).not.toContain(answerKey(o));
        }
      }
    }
    expect(fillCards).toBeGreaterThan(1000);
  });
  test('address words still appear on pick and listen cards', () => {
    const slang = topics.find((t) => t.slug === 'cdmx-slang')!;
    let seen = false;
    for (let seed = 0; seed < 100; seed += 1) {
      for (const e of buildSession([slang.items.find((i) => i.es === 'chido')!], toPool(slang.items), mulberry32(seed), index.fallback)) {
        if (e.type === 'multipleChoice' && e.options.includes(find('cuate').en)) seen = true;
      }
    }
    expect(seen).toBe(true);
  });
  test('a pool that is too small throws a clear message instead of showing fewer options', () => {
    const tiny: PoolEntry[] = [{ es: 'uno', en: 'one' }, { es: 'dos', en: 'two' }];
    expect(() => buildSession([item(1)], tiny, mulberry32(1))).toThrow(/Not enough distinct options for "palabra 1"/);
    expect(() => buildSession([item(1)], tiny, mulberry32(1), tiny)).toThrow(/Not enough/);
  });
  test('a pool that only holds clashing entries throws', () => {
    const clash: PoolEntry[] = [
      { es: 'Hola', en: 'Hello' },
      ...['¿Qué onda?', 'Quiúbole', '¿Cómo andas?', '¿Qué transa?'].map((es, n) => ({ es, en: `greeting ${n}` })),
    ];
    expect(() => buildSession([item(2, { es: 'Hola', en: 'Hello' })], clash, mulberry32(1))).toThrow(/Not enough/);
  });
});
