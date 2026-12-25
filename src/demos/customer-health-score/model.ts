export const BANDS = ['Healthy', 'At Risk', 'Critical'] as const;
export type Band = (typeof BANDS)[number];

export const CHECK_LINE = 50;
export const PERIOD_DAYS = 90;
const MONTHS = 12;
const POINTS = 10;
const CHART_DAYS = 10;

export interface Monthly {
  payments: number;
  live: number;
  booked: number;
}
export interface Parts {
  flags: number;
  business: number;
  adoption: number;
  engagement: number;
}
export interface Account {
  name: string;
  tier: 1 | 2 | 3;
  monthly: Monthly;
  parts: Parts;
  band: Band;
  rating: string;
}
export type Series = 'steady' | 'falling';
export type TicketRow = { date: string } & Record<Series, number>;
export interface Usage {
  prior: number;
  last: number;
  change: number;
}

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

export const monthlyTotal = ({ payments, live, booked }: Monthly): number => payments + live + booked;
export const annualRevenue = (monthly: Monthly): number => monthlyTotal(monthly) * MONTHS;

export function healthScore(parts: Parts): number {
  const values = Object.values(parts) as number[];
  return (sum(values) / values.length) * POINTS;
}

export function usageOf(rows: readonly TicketRow[], series: Series): Usage {
  const tickets = rows.map((row) => row[series]);
  const prior = sum(tickets.slice(0, PERIOD_DAYS));
  const last = sum(tickets.slice(PERIOD_DAYS));
  return { prior, last, change: last / prior - 1 };
}

export const tenDayAverages = (rows: readonly TicketRow[], series: Series): number[] =>
  Array.from({ length: rows.length / CHART_DAYS }, (_, i) =>
    sum(rows.slice(i * CHART_DAYS, (i + 1) * CHART_DAYS).map((row) => row[series])) / CHART_DAYS,
  );

export const belowLine = <T extends Account>(accounts: readonly T[]): T[] =>
  accounts.filter(({ parts }) => healthScore(parts) < CHECK_LINE);

export const flag = <T extends Account>(account: T): T => ({
  ...account,
  rating: '3 - High Risk',
  band: 'Critical',
  parts: { ...account.parts, flags: 1 },
});
