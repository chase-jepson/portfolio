import { isNameWord, teachesAppName } from './lesson.ts';
import { isPass } from './session-state.ts';
import type { DemoItem } from './types.ts';

export interface Outcome {
  mode: 'lesson' | 'review';
  items: readonly DemoItem[];
  missed: ReadonlySet<string>;
  percent: number;
  teachesName: boolean;
  hasBonus: boolean;
}

export interface Cheer {
  es: string;
  en: string;
}

export function cheerFor({ items, missed, percent, teachesName }: Outcome): Cheer {
  const isPassed = isPass(percent);
  if (teachesAppName(items)) {
    if (!isPassed) return { es: '¡Ánimo, güey!', en: 'Hang in there, dude!' };
    const hasLearnedBoth = teachesName && !items.some((item) => isNameWord(item) && missed.has(item.id));
    const learned = hasLearnedBoth ? ' You just learned both of those words.' : '';
    return { es: '¡Qué chido, güey!', en: `So cool, dude!${learned}` };
  }
  if (percent === 100) return { es: '¡Perfecto!', en: 'You can guess that one.' };
  return isPassed ? { es: '¡Muy bien!', en: 'Very good!' } : { es: '¡Ánimo!', en: 'Hang in there!' };
}

export function resultTitle({ mode, percent }: Pick<Outcome, 'mode' | 'percent'>): string {
  if (!isPass(percent)) return 'Not quite. Let’s try again.';
  return mode === 'lesson' ? 'Lesson complete' : 'Review complete';
}

function everyWord(count: number): string {
  if (count === 1) return 'it';
  return count === 2 ? 'both words' : `all ${count} words`;
}

export function resultMessage({ mode, items, missed, hasBonus }: Outcome): string {
  if (missed.size === 0) {
    if (mode === 'lesson') return `You didn’t miss any.${hasBonus ? ' Here’s a bonus word to review:' : ''}`;
    const wait = items.length === 1 ? 'It can wait a while before it comes back.' : 'They can wait a while before they come back.';
    return `You remembered ${everyWord(items.length)}. ${wait}`;
  }
  const isOne = missed.size === 1;
  const count = items.length === 1 ? 'You missed it this time.' : `You missed ${missed.size} ${isOne ? 'word' : 'words'}.`;
  if (mode === 'lesson') return `${count} ${isOne ? 'It’s' : 'They’re'} in your review queue now.`;
  return `${count} ${isOne ? 'It comes' : 'They come'} back soon.`;
}
