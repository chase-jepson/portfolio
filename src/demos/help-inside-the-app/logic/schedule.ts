export const WINDOW_DAYS = 14;
export const CLOSE_DELAY_MS = 3000;
export const FRIDAY = 5;
export const TUESDAY = 2;
const MOVE_NIGHTS = [1, 2, 3];
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const pad = (value: number) => String(value).padStart(2, '0');
const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
export const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

export const toIso = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

function fromIso(iso: string): Date | null {
  const [, year, month, day] = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso) ?? [];
  return year ? new Date(Number(year), Number(month) - 1, Number(day)) : null;
}

export function isMoveNight(iso: string, now: Date): boolean {
  const date = fromIso(iso);
  if (!date) return false;
  const daysAhead = Math.round((date.getTime() - startOfDay(now).getTime()) / MS_PER_DAY);
  return MOVE_NIGHTS.includes(date.getDay()) && daysAhead >= 0 && daysAhead <= WINDOW_DAYS;
}

export function nextWeekday(now: Date, weekday: number): string {
  const ahead = (weekday - now.getDay() + 7) % 7 || 7;
  return toIso(addDays(now, ahead));
}

const toUsDate = (iso: string) => iso.replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$2/$3/$1');

export interface Email {
  to: string;
  cc: string;
  subject: string;
  body: string;
}

export const writeEmail = (iso: string): Email => ({
  to: 'Robin, your account manager',
  cc: 'Chase',
  subject: 'Wickerby - Schedule Catalog Migration',
  body: [
    'Hi Robin,',
    "Our Catalog is staged and we're ready to schedule our migration to the new Catalog.",
    `Requested migration date (after hours): ${toUsDate(iso)}`,
    'Thanks,',
  ].join('\n\n'),
});
