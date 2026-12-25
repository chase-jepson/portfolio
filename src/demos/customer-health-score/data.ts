import { PERIOD_DAYS, type Account, type TicketRow } from './model';

type Rated = Account & { ratedOn: string };

export const STEADY: Rated = {
  name: 'Saltmarrow Supply',
  tier: 1,
  monthly: { payments: 46, live: 64, booked: 10 },
  parts: { flags: 10, business: 9, adoption: 8, engagement: 7 },
  band: 'Healthy',
  rating: '0 - No Risk',
  ratedOn: '2023-08-14',
};
export const FALLING: Rated = {
  name: 'Moonmilk Trading Post',
  tier: 1,
  monthly: { payments: 28, live: 75, booked: 15 },
  parts: { flags: 10, business: 1, adoption: 8, engagement: 7 },
  band: 'At Risk',
  rating: '0 - No Risk',
  ratedOn: '2023-05-09',
};
export const ACCOUNTS: readonly Account[] = [
  STEADY,
  FALLING,
  {
    name: 'Umberfield Goods', tier: 2, monthly: { payments: 22, live: 41, booked: 0 },
    parts: { flags: 4.5, business: 6, adoption: 5.5, engagement: 7 }, band: 'At Risk', rating: '1 - Low Risk',
  },
  {
    name: 'Quillfeather Market', tier: 2, monthly: { payments: 9, live: 38, booked: 8 },
    parts: { flags: 10, business: 8, adoption: 9, engagement: 9 }, band: 'Healthy', rating: '0 - No Risk',
  },
  {
    name: 'Cinderpeak Provisions', tier: 3, monthly: { payments: 6, live: 17, booked: 0 },
    parts: { flags: 10, business: 9, adoption: 7, engagement: 9 }, band: 'Healthy', rating: '0 - No Risk',
  },
  {
    name: 'Brasswick & Daughters', tier: 3, monthly: { payments: 3, live: 16, booked: 0 },
    parts: { flags: 1, business: 5, adoption: 4, engagement: 3 }, band: 'Critical', rating: '3 - High Risk',
  },
];

const FIRST_DAY = Date.UTC(2023, 2, 1);
const DAY_MS = 86_400_000;
export const FALL_STARTS = '2023-06-12';
const FALL_DAYS = 14;
const LEFT = 0.4;
const USUAL = { steady: 182, falling: 190 };
const WEEKDAY = [0.92, 0.86, 0.88, 0.94, 1, 1.18, 1.22];

const dayOf = (index: number) => new Date(FIRST_DAY + index * DAY_MS);
const isoDay = (date: Date) => date.toISOString().slice(0, 10);
const wobble = (index: number, step: number) => 1 + (((index * step) % 11) - 5) / 100;

export function ticketRows(): TicketRow[] {
  const fallIndex = (Date.parse(FALL_STARTS) - FIRST_DAY) / DAY_MS;
  return Array.from({ length: PERIOD_DAYS * 2 }, (_, i) => {
    const day = dayOf(i);
    const usual = WEEKDAY[day.getUTCDay()]!;
    const fallen = Math.min(Math.max((i - fallIndex + 1) / FALL_DAYS, 0), 1);
    return {
      date: isoDay(day),
      steady: Math.round(USUAL.steady * usual * wobble(i, 7) * (1 + 0.0002 * i)),
      falling: Math.round(USUAL.falling * usual * wobble(i, 4) * (1 - (1 - LEFT) * fallen)),
    };
  });
}

const MONTH_DAY = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
export const shortDate = (iso: string): string => MONTH_DAY.format(new Date(iso));
