import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { HOURS, guessNow } from '../../src/components/about/day';
import { CARDS, flipAllLabel } from '../../src/components/about/cards';
import { WORDS, nextWord } from '../../src/components/about/words';
import { contrast } from './helpers/about-contrast';

const css = readFileSync('src/components/about/day.css', 'utf8');

function palette(light: number): Record<string, string> {
  const block = new RegExp(`\\.light-${light}[^{]*\\{([^}]*)\\}`).exec(css)?.[1];
  if (!block) throw new Error(`day.css has no .light-${light}`);
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map(([, name, value]) => [name, value]));
}

const LIGHTS = [...new Set(HOURS.map(({ light }) => light))];
const PAIRS = [
  ['ink', 'paper'], ['muted', 'paper'], ['accent', 'paper'],
  ['ink', 'paper-2'], ['muted', 'paper-2'], ['accent', 'paper-2'],
  ['on-accent', 'accent'], ['paper', 'ink'],
] as const;
const AA = 4.5;

describe.each(LIGHTS)('the %s:00 light', (light) => {
  test.each(PAIRS)('%s on %s passes AA', (text, paper) => {
    const colors = palette(light);
    expect(contrast(colors[text]!, colors[paper]!)).toBeGreaterThanOrEqual(AA);
  });
});

test('the check reads a palette that fails', () => {
  expect(contrast('#ac4f28', '#f6e4cf')).toBeLessThan(AA);
});

test('the day runs in order, and keeps the career anchor that old links use', () => {
  expect(HOURS.map(({ hour }) => hour)).toEqual([7, 9, 11, 18, 20, 22, 23]);
  expect(HOURS.map(({ id }) => id)).toContain('career');
  expect(new Set(HOURS.map(({ id }) => id)).size).toBe(HOURS.length);
});

describe('what I am probably doing now', () => {
  const at = (iso: string) => guessNow(new Date(iso));
  test.each([
    ['2026-12-21T13:30:00Z', 'hello', '7:30 AM', 'coffee'],
    ['2026-12-21T15:00:00Z', 'ideas', '9:00 AM', 'working'],
    ['2026-12-21T23:59:00Z', 'ideas', '5:59 PM', 'working'],
    ['2026-12-22T00:00:00Z', 'climbing', '6:00 PM', 'wall'],
    ['2026-12-22T02:00:00Z', 'billiards', '8:00 PM', 'pool hall'],
    ['2026-12-22T04:10:00Z', 'billiards', '10:10 PM', 'pool hall'],
    ['2026-12-22T05:00:00Z', 'map', '11:00 PM', 'asleep'],
    ['2026-12-22T09:00:00Z', 'map', '3:00 AM', 'asleep'],
  ])('%s, a Monday', (iso, id, clock, words) => {
    const guess = at(iso);
    expect(guess.id).toBe(id);
    expect(guess.text).toContain(clock);
    expect(guess.text).toContain(words);
  });

  test('on a weekend it says that it is only a guess', () => {
    const guess = at('2026-12-19T18:00:00Z');
    expect(guess.text).toBe('It’s 12:00 PM here, a Saturday. Your guess?');
    expect(at('2026-12-20T18:00:00Z').text).toContain('Sunday');
  });

  test('a weekend night is still a night', () => {
    expect(at('2026-12-20T08:00:00Z').text).toContain('asleep');
  });

  test('no hour guesses the mushrooms: a new grow comes only every other month', () => {
    for (let hour = 0; hour < 24 * 7; hour++) expect(guessNow(new Date(Date.UTC(2026, 11, 21, hour))).text).not.toMatch(/mushroom|grow/);
  });

  test('every guess jumps to a part of the page', () => {
    const ids = new Set(HOURS.map(({ id }) => id));
    for (let hour = 0; hour < 24 * 7; hour++) {
      expect(ids.has(guessNow(new Date(Date.UTC(2026, 11, 21, hour))).id)).toBe(true);
    }
  });
});

test('every Spanish word comes from the Chido Güey slang lesson, with its sound', () => {
  const lesson: { es: string; phonetic: string }[] = JSON.parse(
    readFileSync('src/demos/chido/data/topics/cdmx-slang.json', 'utf8'),
  );
  for (const word of WORDS) {
    const item = lesson.find(({ es }) => es === word.es);
    expect(item, word.es).toBeDefined();
    expect(word.say).toBe(item!.phonetic);
  }
  expect(new Set(WORDS.map(({ es }) => es)).size).toBe(WORDS.length);
});

test('"Another word" goes through every word and back to the first', () => {
  const seen = [0];
  for (let i = 0; i < WORDS.length; i++) seen.push(nextWord(seen.at(-1)!));
  expect(seen.slice(0, -1).toSorted((a, b) => a - b)).toEqual(WORDS.map((_, i) => i));
  expect(seen.at(-1)).toBe(0);
});

test('the four mottos are mine, word for word', () => {
  expect(CARDS.map(({ motto }) => motto)).toEqual([
    'Standardize → Optimize → Automate',
    'Simplicity is the ultimate sophistication',
    'Don’t let perfection get in the way of progress',
    'Sometimes there’s wood to chop and water to carry',
  ]);
});

test('"Flip all" becomes "Flip back" only when every card shows its motto', () => {
  expect(flipAllLabel([false, false])).toBe('Flip all');
  expect(flipAllLabel([true, false])).toBe('Flip all');
  expect(flipAllLabel([true, true])).toBe('Flip back');
});
