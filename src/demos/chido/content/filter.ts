import { answerKey, foldAccents } from '../lib/text.ts';
import type { SourceRegister, SourceVocab } from './source-types.ts';

export const EXCLUDED_REGISTERS: readonly SourceRegister[] = ['vulgar', 'offensive'];
export const EXCLUDED_TAGS: readonly string[] = ['vulgar'];

export const EXCLUDED_TERM_PATTERN =
  /(?<!\p{L})(?:ching\p{L}*|mames|pinches?|pendej\p{L}*|verga\p{L}*|cabron\p{L}*|put[ao]s?|culer[ao]s?|mamon\p{L}*|huevon\p{L}*|pedo|cagad\p{L}*|cagar|a\s+huevo|madread\p{L}*|vale\s+madres?)(?!\p{L})/u;

export const EXCLUDED_ANSWER_KEYS: readonly string[] = ['el pack'];

export const LEFT_OUT_ANSWER_KEYS: readonly string[] = ['naco', 'echar la hueva', 'está de hueva', '¿vas a ir a la peda?'];

export function containsExcludedTerm(text: string | null): boolean {
  return text !== null && EXCLUDED_TERM_PATTERN.test(foldAccents(text));
}

export function exclusionReason(item: SourceVocab): 'register' | 'tag' | 'term' | null {
  if (EXCLUDED_REGISTERS.includes(item.register)) return 'register';
  if (item.categoryTags.some((t) => EXCLUDED_TAGS.includes(t))) return 'tag';
  if (EXCLUDED_ANSWER_KEYS.includes(answerKey(item.spanishWord))) return 'term';
  const texts = [item.spanishWord, item.englishTranslation, item.exampleSentence];
  if (texts.some(containsExcludedTerm)) return 'term';
  return null;
}
