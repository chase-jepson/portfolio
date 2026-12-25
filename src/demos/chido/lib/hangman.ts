import type { Rng } from './rng.ts';
import type { DemoItem } from './types.ts';

export type HangmanWord = Pick<DemoItem, 'id' | 'es' | 'en'>;
export interface HangmanCategory {
  slug: string;
  title: string;
  words: readonly HangmanWord[];
}
export interface HangmanState {
  word: string;
  en: string;
  guessed: readonly string[];
  wrong: number;
  status: 'playing' | 'won' | 'lost';
}
export type KeyState = 'open' | 'right' | 'wrong';

export const MAX_WRONG = 7;
export const HANGMAN_XP = { first: 3, repeat: 1 } as const;
export const ALPHABET: readonly string[] = [...'abcdefghijklmnñopqrstuvwxyz'];

const PLAIN_VOWEL: Readonly<Record<string, string>> = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ü: 'u' };
const keyOf = (ch: string): string => PLAIN_VOWEL[ch] ?? ch;
const ONE_WORD = /^\p{L}{3,12}$/u;

export function hangmanWords(items: readonly DemoItem[]): DemoItem[] {
  return items.filter(({ es }) => ONE_WORD.test(es.normalize('NFC')));
}

export function drawWord(words: readonly HangmanWord[], won: ReadonlySet<string>, last: string | null, rng: Rng): HangmanWord {
  const others = words.filter(({ id }) => id !== last);
  const pools = [others.filter(({ id }) => !won.has(id)), others, words];
  const pool = pools.find((list) => list.length > 0)!;
  return pool[Math.floor(rng() * pool.length)];
}

export function startHangman({ es, en }: Pick<HangmanWord, 'es' | 'en'>): HangmanState {
  return { word: es.normalize('NFC').toLocaleLowerCase('es-MX'), en, guessed: [], wrong: 0, status: 'playing' };
}

export function isRevealed(state: HangmanState, ch: string): boolean {
  return state.guessed.includes(keyOf(ch));
}

export function guess(state: HangmanState, letter: string): HangmanState {
  if (state.status !== 'playing' || state.guessed.includes(letter)) return state;
  const next = { ...state, guessed: [...state.guessed, letter] };
  const letters = [...state.word];
  if (!letters.some((ch) => keyOf(ch) === letter)) {
    const wrong = state.wrong + 1;
    return { ...next, wrong, status: wrong >= MAX_WRONG ? 'lost' : 'playing' };
  }
  return letters.every((ch) => isRevealed(next, ch)) ? { ...next, status: 'won' } : next;
}

export function keyState({ word, guessed }: HangmanState, letter: string): KeyState {
  if (!guessed.includes(letter)) return 'open';
  return [...word].some((ch) => keyOf(ch) === letter) ? 'right' : 'wrong';
}

export function letterOfKey({ key, metaKey, ctrlKey, altKey }: Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey'>): string | null {
  if (metaKey || ctrlKey !== altKey) return null;
  const letter = keyOf(key.normalize('NFC').toLocaleLowerCase('es-MX'));
  return ALPHABET.includes(letter) ? letter : null;
}
