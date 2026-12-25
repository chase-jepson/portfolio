const LEADING_WORD = /^(?:to|the|a) /;
const PARENTHESES = /\([^)]*\)/g;
const PUNCTUATION = /[?!¿¡.…]/g;
const GLOSS_SEPARATOR = /[/,;]/;

export function glossParts(en: string): string[] {
  return en
    .replace(PARENTHESES, '')
    .replace(PUNCTUATION, '')
    .split(GLOSS_SEPARATOR)
    .map((part) => part.replace(/\s+/g, ' ').trim().toLowerCase().replace(LEADING_WORD, '').trim())
    .filter((part) => part !== '');
}

export function sharesGloss(a: string, b: string): boolean {
  const left = new Set(glossParts(a));
  return glossParts(b).some((part) => left.has(part));
}
