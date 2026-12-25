export const BLANK = '___';

const LEADING_ARTICLE = /^(?:el|la|los|las|un|una) /i;

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function candidates(spanish: string): string[] {
  const stripped = spanish.replace(/\.\.\.|[¿¡?!]/g, '').trim();
  const parts = stripped.split('/').map((p) => p.trim());
  const noArticle = stripped.replace(LEADING_ARTICLE, '');
  return [spanish, stripped, ...parts, noArticle].filter((c) => c.length > 0);
}

export interface FillBlank {
  blank: string;
  answer: string;
}

export function buildFillBlank(spanish: string, example: string | null): FillBlank | null {
  if (!example) return null;
  for (const candidate of candidates(spanish)) {
    const re = new RegExp(`(?<!\\p{L})${escapeRegExp(candidate)}(?!\\p{L})`, 'iu');
    const match = re.exec(example);
    if (match) return { blank: example.replace(re, BLANK), answer: match[0] };
  }
  return null;
}

const MIN_SHARED_WORD = 5;

export function leaksAnswer(fill: FillBlank): boolean {
  const words = fill.answer.split(/[^\p{L}]+/u).filter((w) => w.length >= MIN_SHARED_WORD);
  return [fill.answer, ...words].some((part) =>
    new RegExp(`(?<!\\p{L})${escapeRegExp(part)}(?!\\p{L})`, 'iu').test(fill.blank),
  );
}
