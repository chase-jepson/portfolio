export interface Stress {
  count: number;
  stressed: number;
}

const LOANWORDS: Readonly<Record<string, Stress>> = {
  uber: { count: 2, stressed: 0 },
  scooter: { count: 2, stressed: 0 },
};

const isStrong = (c: string): boolean => 'aeoáéó'.includes(c);
const isAccentedWeak = (c: string): boolean => 'íú'.includes(c);
const ACCENTED = /[áéíóú]/;

function isBreak(a: string, b: string): boolean {
  return (isStrong(a) && isStrong(b)) || (isAccentedWeak(a) && isStrong(b)) || (isStrong(a) && isAccentedWeak(b));
}

function vowelGroups(word: string): string[] {
  const sounded = word.replace(/([qg])u(?=[eiéí])/g, '$1').replace(/y$/, 'i');
  return (sounded.match(/[aeiouáéíóúü]+/g) ?? []).flatMap((run) =>
    [...run].reduce<string[]>((groups, vowel) => {
      const last = groups.at(-1);
      if (last === undefined || isBreak(last.at(-1)!, vowel)) return [...groups, vowel];
      return [...groups.slice(0, -1), last + vowel];
    }, []),
  );
}

export function stressOf(text: string): Stress {
  const word = text.normalize('NFC').toLowerCase();
  if (Object.hasOwn(LOANWORDS, word)) return LOANWORDS[word];
  const groups = vowelGroups(word);
  const written = groups.findIndex((group) => ACCENTED.test(group));
  if (written >= 0) return { count: groups.length, stressed: written };
  return { count: groups.length, stressed: /[aeiouns]$/.test(word) ? Math.max(groups.length - 2, 0) : groups.length - 1 };
}

const wordsOf = (text: string): string[] => text.split(/[^\p{L}]+/u).filter((part) => part !== '');
const isCapitals = (chunk: string): boolean => chunk === chunk.toUpperCase();

const SPLIT_PAIR = /[bdfgkpt]-r|[bfgkpt]-l|r-r/i;

export function splitsPair(guide: string): boolean {
  return SPLIT_PAIR.test(guide);
}

export function capitalBlocks(spanish: string, guide: string): string[] {
  const words = wordsOf(spanish);
  const guideWords = guide.split(/[^\p{L}-]+/u).filter((part) => part !== '');
  if (words.length !== guideWords.length) return [];
  return guideWords.filter((word, i) => !word.includes('-') && isCapitals(word) && stressOf(words[i]).count > 1);
}

export function judgeGuide(spanish: string, guide: string): 'right' | 'wrong' | 'unclear' {
  const stresses = wordsOf(spanish).map(stressOf);
  const chunks = wordsOf(guide);
  if (stresses.reduce((sum, { count }) => sum + count, 0) !== chunks.length) return 'unclear';
  let start = 0;
  for (const { count, stressed } of stresses) {
    const own = chunks.slice(start, start + count);
    start += count;
    if (count > 1 && own.some((chunk, i) => isCapitals(chunk) !== (i === stressed))) return 'wrong';
  }
  return 'right';
}
