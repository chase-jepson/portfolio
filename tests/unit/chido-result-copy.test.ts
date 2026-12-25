import { describe, expect, test } from 'vitest';
import slang from '../../src/demos/chido/data/topics/cdmx-slang.json';
import { cheerFor, resultMessage, resultTitle, type Outcome } from '../../src/demos/chido/lib/result-copy';
import type { Exercise } from '../../src/demos/chido/lib/session';
import { advance, scorePercent, startSession, submitAnswer } from '../../src/demos/chido/lib/session-state';
import type { DemoItem } from '../../src/demos/chido/lib/types';

const words = slang as DemoItem[];
const word = (es: string) => words.find((item) => item.es === es)!;
const [chido, guey, neta, orale] = ['chido', 'güey', 'neta', 'órale'].map(word);
const LEARNED_BOTH = 'You just learned both of those words.';

function deck(items: readonly DemoItem[]): Exercise[] {
  return [
    ...items.map((item): Exercise => ({ type: 'flashcard', item })),
    ...(['multipleChoice', 'listeningMatch'] as const).flatMap((type) =>
      items.map((item): Exercise => ({ type, item, answer: item.en, options: [item.en, 'wrong'] })),
    ),
    ...items.map((item): Exercise => ({ type: 'speakCompare', item, answer: item.es })),
  ];
}

function everyOutcome(items: readonly DemoItem[]): { missed: ReadonlySet<string>; percent: number }[] {
  const cards = deck(items);
  const choices = cards.length - items.length;
  return Array.from({ length: 2 ** choices }, (_, pattern) => {
    const final = cards.reduce((state, card, i) => {
      const isWrong = i >= items.length && ((pattern >> (i - items.length)) & 1) === 1;
      const answer = card.type === 'flashcard' ? '' : isWrong ? 'wrong' : card.answer;
      return advance(submitAnswer(state, answer));
    }, startSession(cards));
    return { missed: final.missed, percent: scorePercent(final) };
  });
}

const DECKS: [string, Pick<Outcome, 'mode' | 'items' | 'teachesName'>][] = [
  ['the first slang lesson', { mode: 'lesson', items: [chido, guey, neta, orale], teachesName: true }],
  ['a later lesson with both name words', { mode: 'lesson', items: [chido, guey, neta, orale], teachesName: false }],
  ['a lesson with one name word', { mode: 'lesson', items: [guey, neta, orale], teachesName: false }],
  ['a lesson without them', { mode: 'lesson', items: [neta, orale], teachesName: false }],
  ['a review of 1 word', { mode: 'review', items: [neta], teachesName: false }],
  ['a review of 1 name word', { mode: 'review', items: [guey], teachesName: false }],
  ['a review of both name words', { mode: 'review', items: [chido, guey], teachesName: false }],
  ['a review of 3 words', { mode: 'review', items: [guey, neta, orale], teachesName: false }],
  ['a review of 4 words', { mode: 'review', items: [chido, guey, neta, orale], teachesName: false }],
];

describe.each(DECKS)('%s', (_name, run) => {
  const outcomes = everyOutcome(run.items).map(
    (played): Outcome => ({ ...run, ...played, hasBonus: run.mode === 'lesson' && played.missed.size === 0 }),
  );
  const textOf = (o: Outcome) => `${cheerFor(o).es} ${cheerFor(o).en} ${resultMessage(o)}`;

  test('praises both words only when this lesson taught them and neither was missed', () => {
    for (const o of outcomes) {
      const isEarned = o.teachesName && o.percent >= 80 && !o.missed.has(chido.id) && !o.missed.has(guey.id);
      expect(textOf(o).includes(LEARNED_BOTH), `${[...o.missed]} ${o.percent}%`).toBe(isEarned);
    }
  });

  test('says how many words were missed, and never both kinds of ending', () => {
    for (const o of outcomes) {
      const text = textOf(o);
      const isPerfect = o.missed.size === 0;
      expect(/didn’t miss any|You remembered/.test(text)).toBe(isPerfect);
      expect(/You missed/.test(text)).toBe(!isPerfect);
      expect(text.includes('¡Perfecto!')).toBe(isPerfect && !(run.items.includes(chido) && run.items.includes(guey)));
      const count = /You missed (\d+) (words?)\./.exec(text);
      if (count) expect([Number(count[1]), count[2]]).toEqual([o.missed.size, o.missed.size === 1 ? 'word' : 'words']);
    }
  });

  test('claims the review queue only when a lesson put words there', () => {
    for (const o of outcomes) {
      expect(/review queue/.test(textOf(o))).toBe(o.mode === 'lesson' && o.missed.size > 0);
      expect(/bonus word/.test(textOf(o))).toBe(o.hasBonus);
    }
  });

  test('never compares with other words, and never calls one word "they"', () => {
    for (const o of outcomes) {
      const message = resultMessage(o);
      expect(message).not.toMatch(/the rest|these words|sooner|longer/i);
      const spokenOf = o.missed.size > 0 ? o.missed.size : o.items.length;
      if (o.mode === 'review' && spokenOf === 1) expect(message).not.toMatch(/\bthey\b|\bwords\b/i);
      if (spokenOf > 1) expect(message).not.toMatch(/\bit\b|It’s/i);
    }
  });
});

test('the title says that it is done after a pass, and asks for another try under 80%', () => {
  const titleOf = (mode: Outcome['mode'], percent: number) => resultTitle({ mode, percent });
  expect([titleOf('lesson', 100), titleOf('lesson', 80)]).toEqual(['Lesson complete', 'Lesson complete']);
  expect(titleOf('review', 100)).toBe('Review complete');
  expect([titleOf('lesson', 79), titleOf('review', 0)]).toEqual(['Not quite. Let’s try again.', 'Not quite. Let’s try again.']);
});

describe('the exact sentences', () => {
  const outcome = (over: Partial<Outcome>): Outcome => ({
    mode: 'lesson',
    items: [chido, guey, neta, orale],
    missed: new Set(),
    percent: 100,
    teachesName: false,
    hasBonus: false,
    ...over,
  });
  const missed = (...items: DemoItem[]) => new Set(items.map(({ id }) => id));

  test.each<[string, Partial<Outcome>, string]>([
    ['lesson, none', { hasBonus: true }, 'You didn’t miss any. Here’s a bonus word to review:'],
    ['lesson, none, no bonus left', {}, 'You didn’t miss any.'],
    ['lesson, 1 of 4', { missed: missed(guey) }, 'You missed 1 word. It’s in your review queue now.'],
    ['lesson, 3 of 4', { missed: missed(chido, neta, orale) }, 'You missed 3 words. They’re in your review queue now.'],
    ['review, 1 of 1 right', { mode: 'review', items: [neta] }, 'You remembered it. It can wait a while before it comes back.'],
    ['review, 1 of 1 missed', { mode: 'review', items: [neta], missed: missed(neta) }, 'You missed it this time. It comes back soon.'],
    ['review, 2 of 2 right', { mode: 'review', items: [neta, orale] }, 'You remembered both words. They can wait a while before they come back.'],
    ['review, 4 of 4 right', { mode: 'review' }, 'You remembered all 4 words. They can wait a while before they come back.'],
    ['review, 1 of 4 missed', { mode: 'review', missed: missed(neta) }, 'You missed 1 word. It comes back soon.'],
    ['review, 4 of 4 missed', { mode: 'review', missed: missed(chido, guey, neta, orale) }, 'You missed 4 words. They come back soon.'],
  ])('%s', (_name, over, expected) => {
    expect(resultMessage(outcome(over))).toBe(expected);
  });

  test.each<[string, Partial<Outcome>, string, string]>([
    ['first slang lesson, none missed', { teachesName: true }, '¡Qué chido, güey!', `So cool, dude! ${LEARNED_BOTH}`],
    ['first slang lesson, güey missed', { teachesName: true, missed: missed(guey), percent: 91 }, '¡Qué chido, güey!', 'So cool, dude!'],
    ['first slang lesson, neta missed', { teachesName: true, missed: missed(neta), percent: 91 }, '¡Qué chido, güey!', `So cool, dude! ${LEARNED_BOTH}`],
    ['later lesson with both', {}, '¡Qué chido, güey!', 'So cool, dude!'],
    ['both name words, below 80%', { missed: missed(neta), percent: 79 }, '¡Ánimo, güey!', 'Hang in there, dude!'],
    ['other words, 100%', { items: [neta] }, '¡Perfecto!', 'You can guess that one.'],
    ['other words, 80%', { items: [neta, orale], missed: missed(neta), percent: 80 }, '¡Muy bien!', 'Very good!'],
    ['other words, 79%', { items: [neta, orale], missed: missed(neta), percent: 79 }, '¡Ánimo!', 'Hang in there!'],
  ])('cheer: %s', (_name, over, es, en) => {
    expect(cheerFor(outcome(over))).toEqual({ es, en });
  });
});
