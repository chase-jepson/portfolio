import { describe, expect, test } from 'vitest';
import { answerKey, foldAccents } from '../../src/demos/chido/lib/text.ts';
import { exclusionReason, containsExcludedTerm } from '../../src/demos/chido/content/filter.ts';
import { buildFillBlank } from '../../src/demos/chido/content/fill-blank.ts';
import { parseLessons, parseScenarios } from '../../src/demos/chido/content/source-types.ts';
import type { SourceVocab } from '../../src/demos/chido/content/source-types.ts';

const clean: SourceVocab = {
  id: 'v1',
  spanishWord: 'Hola',
  englishTranslation: 'Hello',
  exampleSentence: 'Hola, buenas tardes.',
  usageNote: null,
  categoryTags: ['greeting', 'slang'],
  register: 'casual',
  phoneticPronunciation: null,
};
const withItem = (change: Partial<SourceVocab>): SourceVocab => ({ ...clean, ...change });

describe('answerKey', () => {
  test('ignores case and outer spaces', () => {
    expect(answerKey('Qué ')).toBe(answerKey('qué'));
  });
  test('keeps accents significant', () => {
    expect(answerKey('papá')).not.toBe(answerKey('papa'));
  });
  test('treats composed and decomposed accents as equal', () => {
    expect(answerKey('a\u0301')).toBe(answerKey('á'));
  });
});

describe('foldAccents', () => {
  test('strips accents and lowercases', () => {
    expect(foldAccents('CABRÓN')).toBe('cabron');
  });
});

describe('exclusionReason', () => {
  test('returns null for a clean item', () => {
    expect(exclusionReason(clean)).toBeNull();
  });
  test.each(['vulgar', 'offensive'] as const)('flags register %s', (register) => {
    expect(exclusionReason(withItem({ register }))).toBe('register');
  });
  test('flags the vulgar tag', () => {
    expect(exclusionReason(withItem({ categoryTags: ['slang', 'vulgar'] }))).toBe('tag');
  });
  test('flags an excluded term in the word', () => {
    expect(exclusionReason(withItem({ spanishWord: 'Está chingón' }))).toBe('term');
    expect(exclusionReason(withItem({ spanishWord: 'CABRÓN' }))).toBe('term');
  });
  test.each(['A huevo', 'Qué cagado', 'Cagar', 'Vale madres', 'Madreado'])('flags %s', (spanishWord) => {
    expect(exclusionReason(withItem({ spanishWord }))).toBe('term');
  });
  test('flags a term in the translation', () => {
    expect(exclusionReason(withItem({ englishTranslation: 'It is worthless (vale madre)' }))).toBe('term');
  });
  test.each(['huevo', 'Huevos rancheros', 'Mi madre'])('keeps %s', (spanishWord) => {
    expect(exclusionReason(withItem({ spanishWord }))).toBeNull();
  });
  test('flags El pack by explicit list', () => {
    expect(exclusionReason(withItem({ spanishWord: 'El pack' }))).toBe('term');
  });
  test('does not scan the usage note', () => {
    expect(exclusionReason(withItem({ usageNote: 'Softer than no mames or pinche.' }))).toBeNull();
  });
  test('flags an excluded term in the example', () => {
    expect(exclusionReason(withItem({ exampleSentence: 'No mames, me canceló.' }))).toBe('term');
  });
  test.each([
    ['usage note', { usageNote: 'Pinched edges hold the salsa.' }],
    ['word computadora', { spanishWord: 'La computadora' }],
    ['note reputación', { usageNote: 'Protect your reputación.' }],
    ['word hola', { spanishWord: 'Hola' }],
  ])('keeps clean text (%s)', (_name, change) => {
    expect(exclusionReason(withItem(change))).toBeNull();
  });
  test('containsExcludedTerm accepts null', () => {
    expect(containsExcludedTerm(null)).toBe(false);
  });
});

describe('buildFillBlank', () => {
  test.each([
    ['¿Qué onda?', '¡Hey, qué onda! ¿Cómo has estado?', '¡Hey, ___! ¿Cómo has estado?'],
    ['Señor / Señora', 'Buenos días, señora.', 'Buenos días, ___.'],
    ['La contingencia', 'Hoy hay contingencia ambiental.', 'Hoy hay ___ ambiental.'],
    ['Me llamo...', 'Hola, me llamo Chase.', 'Hola, ___ Chase.'],
    ['Él / Ella', 'ella vino', '___ vino'],
    ['va', 'Vamos, va.', 'Vamos, ___.'],
    ['está', 'Esta casa está bonita.', 'Esta casa ___ bonita.'],
  ])('blanks %s', (word, example, expected) => {
    expect(buildFillBlank(word, example)?.blank).toBe(expected);
  });
  test.each([
    ['chido', null],
    ['x', ''],
    ['está', 'Ya esta listo.'],
  ])('returns null for %s / %s', (word, example) => {
    expect(buildFillBlank(word, example)).toBeNull();
  });
});

describe('parsers', () => {
  const lessons = {
    version: 1,
    topics: [
      {
        id: 't',
        title: 'T',
        sortOrder: 1,
        categorySlug: 'c',
        lessons: [{ id: 'l', title: 'L', sortOrder: 1, vocabItems: [clean] }],
      },
    ],
  };
  test('parseLessons accepts a valid file', () => {
    expect(parseLessons(lessons).topics[0]?.lessons[0]?.vocabItems[0]?.spanishWord).toBe('Hola');
  });
  test('parseLessons names the path of an unknown register', () => {
    const bad = structuredClone(lessons);
    bad.topics[0]!.lessons[0]!.vocabItems[0]!.register = 'rude' as never;
    expect(() => parseLessons(bad)).toThrow(
      /^lessons\.json: topics\[0\]\.lessons\[0\]\.vocabItems\[0\]\.register: /,
    );
  });
  test('parseScenarios accepts id and category', () => {
    expect(parseScenarios({ scenarios: [{ id: 's', category: 'Street Food', title: 'x' }] }).scenarios).toEqual([
      { id: 's', category: 'Street Food' },
    ]);
  });
  test('parseScenarios rejects a missing category', () => {
    expect(() => parseScenarios({ scenarios: [{ id: 's' }] })).toThrow(/^scenarios\.json: scenarios\[0\]\.category: /);
  });
});
