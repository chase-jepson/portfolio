const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const DAY_MS = 86_400_000;
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

const toUtc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

export const isIsoDate = (text: unknown): text is string =>
  typeof text === 'string' && ISO.test(text) && !Number.isNaN(toUtc(text)) && addDays(text, 0) === text;

export function addDays(iso: string, days: number): string {
  return new Date(toUtc(iso) + days * DAY_MS).toISOString().slice(0, 10);
}

export const daysAgo = (iso: string, today: string) => Math.round((toUtc(today) - toUtc(iso)) / DAY_MS);

export function shortDate(iso: string): string {
  const [, year, month, day] = ISO.exec(iso)!;
  return `${Number(month)}/${Number(day)}/${year}`;
}

export function boxDate(iso: string): string {
  const [, year, month, day] = ISO.exec(iso)!;
  return `${MONTHS[Number(month) - 1]} ${Number(day)}, ${year}`;
}

const pad = (part: string | number) => String(part).padStart(2, '0');

function monthOf(word: string): number {
  const name = word.toLowerCase();
  if (name === 'sept') return 9;
  return FULL_MONTHS.findIndex((full) => name === full || name === full.slice(0, 3)) + 1;
}

export function parseDate(text: string): string | null {
  const typed = text.trim();
  const slashes = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(typed);
  const words = /^([a-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})$/i.exec(typed);
  const month = words ? monthOf(words[1]!) : 0;
  const iso = slashes
    ? `${slashes[3]!.length === 2 ? `20${slashes[3]}` : slashes[3]}-${pad(slashes[1]!)}-${pad(slashes[2]!)}`
    : words
      ? `${words[3]}-${pad(month)}-${pad(words[2]!)}`
      : typed;
  return isIsoDate(iso) ? iso : null;
}

export function monthGrid(iso: string): string[][] {
  const first = `${iso.slice(0, 8)}01`;
  const start = addDays(first, -new Date(toUtc(first)).getUTCDay());
  const weeks = Array.from({ length: 6 }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => addDays(start, week * 7 + day)),
  );
  return weeks.filter((week) => week.some((day) => day.slice(0, 7) === iso.slice(0, 7)));
}

export function addMonths(iso: string, months: number): string {
  const [year, month, day] = iso.split('-').map(Number) as [number, number, number];
  const last = new Date(Date.UTC(year, month - 1 + months + 1, 0));
  return `${last.toISOString().slice(0, 8)}${pad(Math.min(day, last.getUTCDate()))}`;
}

export const monthName = (iso: string) =>
  new Date(toUtc(iso)).toLocaleString('en-US', { month: 'long', timeZone: 'UTC' });
