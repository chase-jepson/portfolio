export const YEAR = 2030;
export const LAST_DAY = 364;

const DAY_MS = 86_400_000;
const NEW_YEAR = Date.UTC(YEAR, 0, 1);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const dayOf = (isoDate: string): number => Math.round((Date.parse(isoDate) - NEW_YEAR) / DAY_MS);

const dateOf = (day: number) => new Date(NEW_YEAR + day * DAY_MS);

export const monthLabel = (day: number): string => MONTHS[dateOf(day).getUTCMonth()]!;
export const dayLabel = (day: number): string => `${monthLabel(day)} ${dateOf(day).getUTCDate()}`;

export const MONTH_STARTS = MONTHS.map((_, month) => Math.round((Date.UTC(YEAR, month, 1) - NEW_YEAR) / DAY_MS));
export const MONTH_ENDS = MONTHS.map((_, month) => Math.round((Date.UTC(YEAR, month + 1, 0) - NEW_YEAR) / DAY_MS));
