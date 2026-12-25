const LONG_TEXT = 14;

export function sizeOf(text: string): 'is-short' | 'is-long' {
  return text.length > LONG_TEXT ? 'is-long' : 'is-short';
}
