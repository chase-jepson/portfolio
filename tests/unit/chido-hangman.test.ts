import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { LEFT_OUT_ANSWER_KEYS, containsExcludedTerm } from '../../src/demos/chido/content/filter.ts';
import {
  ALPHABET,
  MAX_WRONG,
  drawWord,
  guess,
  hangmanWords,
  isRevealed,
  keyState,
  letterOfKey,
  startHangman,
  type HangmanCategory,
  type HangmanState,
} from '../../src/demos/chido/lib/hangman.ts';
import { answerKey } from '../../src/demos/chido/lib/text.ts';
import type { DemoIndex, DemoItem } from '../../src/demos/chido/lib/types.ts';

const dataDir = resolve(import.meta.dirname, '../../src/demos/chido/data');
const readJson = (path: string): unknown => JSON.parse(readFileSync(resolve(dataDir, path), 'utf8'));
const topicItems = (slug: string) => readJson(`topics/${slug}.json`) as DemoItem[];

const item = (es: string, id = es): DemoItem => ({
  id, es, en: `${es} in English`, blank: null, answer: null, note: null, phonetic: null, register: 'both',
});
const play = (es: string, letters: string): HangmanState => [...letters].reduce(guess, startHangman(item(es)));
const shown = (state: HangmanState) => [...state.word].map((ch) => (isRevealed(state, ch) ? ch : '_')).join('');

describe('guessing', () => {
  test('a new round hides the whole word, in small letters', () => {
    const state = startHangman(item('Estación'));
    expect(state).toEqual({ word: 'estación', en: 'Estación in English', guessed: [], wrong: 0, status: 'playing' });
    expect(shown(state)).toBe('________');
  });
  test('a right letter shows everywhere it is, and costs nothing', () => {
    const state = play('Agua', 'a');
    expect(shown(state)).toBe('a__a');
    expect(state.wrong).toBe(0);
  });
  test('a wrong letter counts', () => {
    expect(play('agua', 'z')).toMatchObject({ wrong: 1, status: 'playing', guessed: ['z'] });
  });
  test.each([
    ['mamá', 'a', '_a_á'],
    ['órale', 'o', 'ó____'],
    ['Línea', 'i', '_í___'],
    ['güey', 'u', '_ü__'],
  ])('%s: the letter %s finds the one with a mark, and the word keeps it', (es, letter, expected) => {
    expect(shown(play(es, letter))).toBe(expected);
  });
  test('a composed letter and a decomposed one are the same', () => {
    expect(shown(play('mama\u0301', 'a'))).toBe('_a_á');
  });
  test('ñ is a letter of its own', () => {
    expect(shown(play('niño', 'n'))).toBe('n___');
    expect(shown(play('niño', 'nñ'))).toBe('n_ñ_');
    expect(play('nene', 'ñ').wrong).toBe(1);
  });
  test('a repeated guess changes nothing, right or wrong', () => {
    const once = play('agua', 'az');
    expect(guess(once, 'z')).toBe(once);
    expect(guess(once, 'a')).toBe(once);
  });
  test('the last letter wins, also after six wrong ones', () => {
    expect(play('sol', 'abcdefsol')).toMatchObject({ status: 'won', wrong: 6 });
  });
  test('the seventh wrong guess loses', () => {
    expect(MAX_WRONG).toBe(7);
    expect(play('sol', 'abcdef')).toMatchObject({ status: 'playing', wrong: 6 });
    expect(play('sol', 'abcdefg')).toMatchObject({ status: 'lost', wrong: 7 });
  });
  test('a guess after the end changes nothing', () => {
    const won = play('sol', 'sol');
    const lost = play('sol', 'abcdefg');
    expect(guess(won, 'z')).toBe(won);
    expect(guess(lost, 's')).toBe(lost);
  });
  test('a key says what its letter did', () => {
    const state = play('güey', 'uz');
    expect(['u', 'z', 'g'].map((letter) => keyState(state, letter))).toEqual(['right', 'wrong', 'open']);
  });
});

describe('the keyboard', () => {
  const press = (key: string, held: Partial<KeyboardEvent> = {}) =>
    letterOfKey({ key, metaKey: false, ctrlKey: false, altKey: false, ...held });
  test('has 27 letters, with ñ after n', () => {
    expect(ALPHABET.join('')).toBe('abcdefghijklmnñopqrstuvwxyz');
  });
  test('reads small letters, capitals, ñ, and letters with a mark', () => {
    expect(['a', 'A', 'ñ', 'Ñ', 'á', 'Ü'].map((key) => press(key))).toEqual(['a', 'a', 'ñ', 'ñ', 'a', 'u']);
  });
  test('leaves other keys alone', () => {
    for (const key of ['Enter', 'Tab', ' ', 'Dead', '1', '.', 'ç', 'F5', 'ArrowLeft']) expect(press(key), key).toBeNull();
  });
  test('leaves shortcuts alone, but reads an ñ typed with AltGr', () => {
    expect(press('r', { metaKey: true })).toBeNull();
    expect(press('r', { ctrlKey: true })).toBeNull();
    expect(press('f', { altKey: true })).toBeNull();
    expect(press('ñ', { ctrlKey: true, altKey: true })).toBe('ñ');
  });
});

describe('the words', () => {
  test('are single words of 3 to 12 letters', () => {
    const entries = ['va', 'sol', 'semáforo', 'transbordos', 'parangaricutiro', '¿Qué onda?', '¡Auxilio!', 'La cuenta', 'niño'];
    expect(hangmanWords(entries.map((es) => item(es))).map(({ es }) => es)).toEqual(['sol', 'semáforo', 'transbordos', 'niño']);
  });

  const committed = readJson('hangman-words.json') as HangmanCategory[];
  const drawable = committed.flatMap(({ words }) => words);
  test('the committed ones are the demo’s own proofread words (stale? run pnpm chido:content)', () => {
    const { topics } = readJson('index.json') as DemoIndex;
    expect(committed).toEqual(
      topics.map(({ slug, title }) => ({ slug, title, words: hangmanWords(topicItems(slug)).map(({ id, es, en }) => ({ id, es, en })) })),
    );
    for (const { words, slug } of committed) expect(words.length, slug).toBeGreaterThanOrEqual(5);
  });
  test('no word that was left out can be drawn', () => {
    expect(drawable.filter(({ es }) => LEFT_OUT_ANSWER_KEYS.includes(answerKey(es)))).toEqual([]);
    expect(drawable.filter(({ es, en }) => containsExcludedTerm(es) || containsExcludedTerm(en))).toEqual([]);
  });
  test('every word can be won on the 27 keys', () => {
    for (const word of drawable) {
      const letters = [...word.es].map((key) => letterOfKey({ key, metaKey: false, ctrlKey: false, altKey: false }));
      expect(letters, word.es).not.toContain(null);
      expect((letters as string[]).reduce(guess, startHangman(word)).status, word.es).toBe('won');
    }
  });
});

describe('drawing a word', () => {
  const words = ['uno', 'dos', 'tres'].map((es) => item(es));
  const draws = (won: string[], last: string | null) =>
    new Set([0, 0.34, 0.67, 0.999].map((n) => drawWord(words, new Set(won), last, () => n).es));
  test('any word can come first', () => {
    expect(draws([], null)).toEqual(new Set(['uno', 'dos', 'tres']));
  });
  test('words that are not won yet come first, and never the same one twice in a row', () => {
    expect(draws(['uno'], 'uno')).toEqual(new Set(['dos', 'tres']));
    expect(draws([], 'dos')).toEqual(new Set(['uno', 'tres']));
    expect(draws(['uno', 'dos'], 'dos')).toEqual(new Set(['tres']));
  });
  test('after the last word is won, or the only open one was just lost, the others come back', () => {
    expect(draws(['uno', 'dos', 'tres'], 'tres')).toEqual(new Set(['uno', 'dos']));
    expect(draws(['uno', 'dos'], 'tres')).toEqual(new Set(['uno', 'dos']));
  });
  test('a list of one word still gives one', () => {
    expect(drawWord([words[0]], new Set(['uno']), 'uno', () => 0.5).es).toBe('uno');
  });
});
