const OPENS = /(^|[\s([{“‘—–])(["'])/g;

export const curlQuotes = (text: string): string =>
  text
    .replace(OPENS, (_, before: string, quote: string) => before + (quote === '"' ? '“' : '‘'))
    .replaceAll('"', '”')
    .replaceAll("'", '’');

export function curlAll<T>(value: T): T {
  if (typeof value === 'string') return curlQuotes(value) as T;
  if (Array.isArray(value)) return value.map(curlAll) as T;
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key, one]) => [key, curlAll(one)])) as T;
}
