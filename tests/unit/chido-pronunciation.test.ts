import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { DEMO_TOPICS } from '../../src/demos/chido/content/build.ts';
import type { DemoItem } from '../../src/demos/chido/lib/types.ts';
import { capitalBlocks, judgeGuide, splitsPair, stressOf } from './helpers/spanish-stress.ts';

const all = DEMO_TOPICS.flatMap(
  (slug) => JSON.parse(readFileSync(`src/demos/chido/data/topics/${slug}.json`, 'utf8')) as DemoItem[],
);
const guides = all.flatMap(({ es, phonetic }) => (phonetic === null ? [] : [{ es, phonetic }]));

const CHECKED_BY_HAND: Readonly<Record<string, string>> = {
  'El AICM': 'spells out the letters',
  Línea: 'writes "nea" as one syllable',
};

test.each([
  ['semáforo', 4, 1],
  ['inglés', 2, 1],
  ['estación', 3, 2],
  ['ciclovía', 4, 2],
  ['línea', 3, 0],
  ['quiúbole', 3, 0],
  ['chido', 2, 0],
  ['ayudar', 3, 2],
  ['gracias', 2, 0],
  ['ahorita', 4, 2],
  ['tianguis', 2, 0],
  ['güey', 1, 0],
  ['Uber', 2, 0],
])('reads %s: %i syllables, stress at %i', (word, count, stressed) => {
  expect(stressOf(word)).toEqual({ count, stressed });
});

test('the capitals of every guide sit on the syllable that Spanish stresses', () => {
  const wrong = guides.filter(({ es, phonetic }) => judgeGuide(es, phonetic) === 'wrong');
  expect(wrong.map(({ es, phonetic }) => `${es}: ${phonetic}`)).toEqual([]);
});

test('the guides that the rule cannot read are exactly the ones checked by hand', () => {
  const unclear = guides.filter(({ es, phonetic }) => judgeGuide(es, phonetic) === 'unclear').map(({ es }) => es);
  expect(unclear.sort()).toEqual(Object.keys(CHECKED_BY_HAND).sort());
});

test('no guide splits letters that Spanish keeps in one syllable', () => {
  expect(['KOB-ra', 'AB-la', 'kor-RI-da'].map(splitsPair)).toEqual([true, true, true]);
  expect(['KO-bra', 'A-bla', 'OH-lah', 'mehr-KAH-doh', 'tar-HE-ta'].map(splitsPair)).toEqual([false, false, false, false, false]);
  expect(guides.filter(({ phonetic }) => splitsPair(phonetic)).map(({ es, phonetic }) => `${es}: ${phonetic}`)).toEqual([]);
});

test('no guide writes a longer word as one block of capitals', () => {
  expect(capitalBlocks('Traer algo', 'TRAER AL-go')).toEqual(['TRAER']);
  expect(capitalBlocks('Aquí está bien', 'a-KI es-TA BIEN')).toEqual([]);
  const blocks = guides.flatMap(({ es, phonetic }) => capitalBlocks(es, phonetic).map((block) => `${es}: ${block}`));
  expect(blocks).toEqual([]);
});

test('qué is never spelled KWE, because it sounds like "keh"', () => {
  expect(guides.filter(({ phonetic }) => /kwe/i.test(phonetic)).map(({ es }) => es)).toEqual([]);
});
