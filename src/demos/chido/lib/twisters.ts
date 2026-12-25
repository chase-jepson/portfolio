import { matchesSpoken } from './speaking.ts';

export type TwisterLevel = 'Beginner' | 'Intermediate' | 'Advanced';
export interface Twister {
  id: string;
  es: string;
  en: string;
  phonetic: string;
  words: readonly string[];
  level: TwisterLevel;
}

export type TwisterStep =
  | { kind: 'word' | 'phrase'; text: string }
  | { kind: 'speed'; round: 'Practice' | 'Final' };

export type Rating = 'nailed' | 'getting-there' | 'try-again';

export const TWISTER_XP = { first: 10, repeat: 2 } as const;

export function twisterSteps({ es, words }: Twister): TwisterStep[] {
  const practice = words.filter((text) => text !== es);
  return [
    ...practice.map((text): TwisterStep => ({ kind: 'word', text })),
    { kind: 'phrase', text: es },
    { kind: 'speed', round: 'Practice' },
    { kind: 'speed', round: 'Final' },
  ];
}

export function wordsToPractice(steps: readonly TwisterStep[], ratings: readonly (Rating | null)[]): string[] {
  return steps.flatMap((step, i) => (step.kind === 'word' && ratings[i] !== 'nailed' ? [step.text] : []));
}

const DIGIT_WORDS: Readonly<Record<string, string>> = { '3': 'tres', '4': 'cuatro' };

export function matchesTwister(es: string, heard: string): boolean {
  return matchesSpoken(es, heard.replace(/\d+/g, (digits) => DIGIT_WORDS[digits] ?? digits));
}

const TENTH_MS = 100;
const tenths = (ms: number): number => Math.floor(ms / TENTH_MS);

export function formatClock(ms: number): string {
  const total = tenths(ms);
  const seconds = Math.floor(total / 10);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}.${total % 10}`;
}

export function isNewBest(best: number | undefined, ms: number): boolean {
  return best !== undefined && tenths(ms) < tenths(best);
}

export function withBest(bests: Readonly<Record<string, number>>, id: string, ms: number): Readonly<Record<string, number>> {
  return bests[id] !== undefined && bests[id] <= ms ? bests : { ...bests, [id]: ms };
}
