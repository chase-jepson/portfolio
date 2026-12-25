export type DateProblem = 'calendar' | 'day-first' | 'ambiguous';
export type DateResult = { iso: string } | { problem: DateProblem };

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const SLASHES = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/;
const LAST_MONTH = 12;
const LAST_DAY = 31;

const pad = (value: number) => String(value).padStart(2, '0');

function toIso(year: number, month: number, day: number): string | undefined {
  const date = new Date(Date.UTC(year, month - 1, day));
  const isReal = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return isReal ? `${year}-${pad(month)}-${pad(day)}` : undefined;
}

export function isIsoDate(text: string): boolean {
  const [, year, month, day] = ISO.exec(text) ?? [];
  return year !== undefined && toIso(Number(year), Number(month), Number(day)) === text;
}

export function readDate(text: string, isStrict: boolean): DateResult {
  if (isIsoDate(text)) return { iso: text };
  const match = SLASHES.exec(text);
  if (!match) return { problem: 'calendar' };
  const [first, second, year] = match.slice(1).map(Number) as [number, number, number];
  if (first > LAST_MONTH && first <= LAST_DAY && second >= 1 && second <= LAST_MONTH) return { problem: 'day-first' };
  if (isStrict && first <= LAST_MONTH && second <= LAST_MONTH && first !== second) return { problem: 'ambiguous' };
  const iso = toIso(match[3]!.length === 2 ? 2000 + year : year, first, second);
  return iso ? { iso } : { problem: 'calendar' };
}
