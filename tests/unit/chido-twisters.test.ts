import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { containsExcludedTerm } from '../../src/demos/chido/content/filter.ts';
import { TWISTER_FIXES, buildTwisters, parseTwisters } from '../../src/demos/chido/content/twisters.ts';
import {
  TWISTER_XP,
  formatClock,
  isNewBest,
  matchesTwister,
  twisterSteps,
  withBest,
  wordsToPractice,
  type Twister,
} from '../../src/demos/chido/lib/twisters.ts';
import { parseProfile } from '../../src/demos/chido/lib/profile.ts';
import { foldAccents } from '../../src/demos/chido/lib/text.ts';
import { capitalBlocks, judgeGuide, splitsPair } from './helpers/spanish-stress.ts';

const root = resolve(import.meta.dirname, '../..');
const readJson = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
const committed = readJson(resolve(root, 'src/demos/chido/data/twisters.json')) as Twister[];
const byId = (id: string): Twister => committed.find((twister) => twister.id === id)!;
const plain = (text: string) => foldAccents(text).replace(/[^\p{L}\s]/gu, '');

describe('the five twisters', () => {
  test('are these, in the app’s order and with its levels', () => {
    expect(committed.map(({ id, level }) => [id, level])).toEqual([
      ['tres-tristes', 'Beginner'],
      ['pablito', 'Beginner'],
      ['poco-coco', 'Intermediate'],
      ['pancha-plancha', 'Advanced'],
      ['parangaricutirimicuaro', 'Advanced'],
    ]);
  });
  test('have guides that stress the syllable that Spanish stresses', () => {
    expect(committed.filter(({ es, phonetic }) => judgeGuide(es, phonetic) !== 'right').map(({ es, phonetic }) => `${es}: ${phonetic}`)).toEqual([]);
    expect(committed.filter(({ phonetic }) => splitsPair(phonetic)).map(({ es }) => es)).toEqual([]);
    expect(committed.flatMap(({ es, phonetic }) => capitalBlocks(es, phonetic))).toEqual([]);
  });
  test('practice only words from their own phrase, with the same marks, each one once', () => {
    for (const { es, words } of committed) {
      const own = es.toLowerCase().split(/[^\p{L}]+/u);
      for (const word of words) expect(own, es).toContain(word.toLowerCase());
      expect(new Set(words).size).toBe(words.length);
    }
  });
  test('show no excluded term, and claim nothing that is not sure', () => {
    for (const { es, en, words } of committed) {
      for (const text of [es, en, ...words]) expect(containsExcludedTerm(text), text).toBe(false);
    }
    expect(byId('parangaricutirimicuaro').en).toBe(
      'Parangaricutirimícuaro (a play on Parangaricutiro, a town in Michoacán)',
    );
  });
  test('every fix has a reason and is in the data', () => {
    for (const { id, field, to, reason } of TWISTER_FIXES) {
      expect(reason).not.toBe('');
      expect([byId(id)[field]].flat().join(' '), reason).toContain(to);
    }
  });
});

const SOURCE = resolve(root, process.env.CHIDO_SOURCE ?? '../chido-guey/chido-guey/Content', 'pronunciation.json');
describe.skipIf(!existsSync(SOURCE))('the app’s own text', () => {
  const source = () => parseTwisters(readJson(SOURCE));
  test('the committed twisters match it, with the listed fixes (stale? run pnpm chido:content)', () => {
    expect(buildTwisters(source())).toEqual(committed);
  });
  test('the fixes change only marks and punctuation in a phrase, never a word', () => {
    const phrases = source().map(({ spanishText }) => plain(spanishText));
    for (const { es } of committed) expect(phrases, es).toContain(plain(es));
  });
  const FIXED_IN_THE_APP: [string, string][] = [
    ['que clavito clavó Pablito', '¿qué clavito clavó Pablito?'],
    ['did Pablo drive', 'did Pablo drive?'],
    ['KLAH-boh', 'klah-BOH'],
    ['"clavo"', '"clavó"'],
    ['does Pancha iron', 'does Pancha iron?'],
    ['mee-KWAH-roh', 'MEE-kwah-roh'],
    ['a real Mexican town in Michoacán', 'a play on Parangaricutiro, a town in Michoacán'],
  ];
  const withFixes = (pairs: [string, string][], replace: (text: string, from: string, to: string) => string) =>
    source().map((twister) =>
      Object.fromEntries(
        Object.entries(twister).map(([key, value]) => [key, pairs.reduce((text, [from, to]) => replace(text, from, to), String(value))]),
      ) as unknown as ReturnType<typeof source>[number],
    );
  test('nothing changes when the app gets the same fixes, all at once or one by one', () => {
    expect(withFixes(FIXED_IN_THE_APP, (text, from, to) => text.replaceAll(from, to))).not.toEqual(source());
    expect(buildTwisters(withFixes(FIXED_IN_THE_APP, (text, from, to) => text.replaceAll(from, to)))).toEqual(committed);
    for (const pair of FIXED_IN_THE_APP) {
      expect(buildTwisters(withFixes([pair], (text, from, to) => text.replaceAll(from, to))), pair[1]).toEqual(committed);
      expect(buildTwisters(withFixes([pair], (text, from, to) => text.replace(from, to))), pair[1]).toEqual(committed);
    }
  });
  test('a fix whose text is gone from the app says so', () => {
    const fixedUpstream = source().map((twister) => ({ ...twister, phoneticBreakdown: 'pah' }));
    expect(() => buildTwisters(fixedUpstream)).toThrow(/stale/);
  });
  test('a twister that is gone from the app says so', () => {
    expect(() => buildTwisters(source().slice(1))).toThrow(/tres-tristes/);
  });
});

describe('finished twisters in the saved profile', () => {
  const saved = (finishedTwisters: unknown) => parseProfile(JSON.stringify({ finishedTwisters })).finishedTwisters;
  test('come back as they were saved, each one once', () => {
    expect(saved(['pablito', 'poco-coco', 'pablito'])).toEqual(['pablito', 'poco-coco']);
  });
  test.each([undefined, null, 'pablito', 3, { pablito: true }])('%j is no list, so none is finished', (value) => {
    expect(saved(value)).toEqual([]);
  });
  test('a damaged entry costs only itself', () => {
    expect(saved(['pablito', 4, null, '', ['x']])).toEqual(['pablito']);
  });
});

test('a damaged source file names the place', () => {
  expect(() => parseTwisters({ categories: [] })).toThrow(/tongue-twisters/);
  expect(() => parseTwisters({ categories: [{ slug: 'tongue-twisters', items: [{ id: 'x' }] }] })).toThrow(/items\[0\]\.spanishText/);
});

describe('a session', () => {
  test('goes from the words to the phrase to two speed rounds, in this order', () => {
    expect(twisterSteps(byId('pablito'))).toEqual([
      { kind: 'word', text: 'Pablito' },
      { kind: 'word', text: 'clavó' },
      { kind: 'word', text: 'clavito' },
      { kind: 'phrase', text: byId('pablito').es },
      { kind: 'speed', round: 'Practice' },
      { kind: 'speed', round: 'Final' },
    ]);
  });
  test('a twister of one word has no word card, because it would be the phrase again', () => {
    expect(twisterSteps(byId('parangaricutirimicuaro')).map(({ kind }) => kind)).toEqual(['phrase', 'speed', 'speed']);
  });
  test('names the words that were not nailed', () => {
    const steps = twisterSteps(byId('pablito'));
    expect(wordsToPractice(steps, ['nailed', 'try-again', 'getting-there', 'try-again', null, 'nailed'])).toEqual(['clavó', 'clavito']);
    expect(wordsToPractice(steps, steps.map(() => 'nailed' as const))).toEqual([]);
  });
  test('gives the app’s points', () => {
    expect(TWISTER_XP).toEqual({ first: 10, repeat: 2 });
  });
});

describe('the speed round', () => {
  test('passes when the phrase is in what was heard, as on the Speak card', () => {
    const { es } = byId('tres-tristes');
    expect(matchesTwister(es, 'tres tristes tigres tragaban trigo en un trigal')).toBe(true);
    expect(matchesTwister(es, 'tres tristes tigres comían trigo')).toBe(false);
  });
  test('a number that the browser wrote as a digit still counts', () => {
    expect(matchesTwister(byId('tres-tristes').es, '3 tristes tigres tragaban trigo en un trigal')).toBe(true);
    expect(matchesTwister(byId('pancha-plancha').es, 'Pancha plancha con 4 planchas con cuántas planchas Pancha plancha')).toBe(true);
    expect(matchesTwister(byId('pancha-plancha').es, 'Pancha plancha con 34 planchas con cuántas planchas Pancha plancha')).toBe(false);
  });
  test('the first time is no "new best", and only a faster one is', () => {
    expect(isNewBest(undefined, 4000)).toBe(false);
    expect(isNewBest(4000, 3999)).toBe(true);
    expect(isNewBest(4000, 4000)).toBe(false);
  });
  test('a difference that the clock can’t show is no "new best"', () => {
    expect(isNewBest(3480, 3420)).toBe(false);
  });
  test('the best time is kept per twister, and a slower one changes nothing', () => {
    const bests = { pablito: 5000 };
    expect(withBest(bests, 'pablito', 4000)).toEqual({ pablito: 4000 });
    expect(withBest(bests, 'pablito', 6000)).toBe(bests);
    expect(withBest(bests, 'poco-coco', 6000)).toEqual({ pablito: 5000, 'poco-coco': 6000 });
    expect(bests).toEqual({ pablito: 5000 });
  });
  test.each([
    [0, '0:00.0'],
    [3449, '0:03.4'],
    [59_999, '0:59.9'],
    [61_250, '1:01.2'],
  ])('shows %i ms as %s', (ms, text) => {
    expect(formatClock(ms)).toBe(text);
  });
});
