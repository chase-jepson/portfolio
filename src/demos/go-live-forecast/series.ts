import { LAST_DAY, MONTH_ENDS } from './days';
import type { Model, PerType } from './model';

export type Point = [day: number, value: number];

const MONTHS_PER_QUARTER = 3;
const WHOLE_STORES: PerType = { new: 1, existing: 1 };

function runningTotal(from: Point, gains: Point[], end: number): Point[] {
  const byDay = new Map<number, number>();
  for (const [day, amount] of gains) byDay.set(day, (byDay.get(day) ?? 0) + amount);
  const points = [...byDay].reduce<Point[]>(
    (line, [day, amount]) => {
      const [lastDay, total] = line.at(-1)!;
      const flat: Point[] = lastDay < day - 1 ? [[day - 1, total]] : [];
      return [...line, ...flat, [day, total + amount]];
    },
    [from],
  );
  const [lastDay, total] = points.at(-1)!;
  return lastDay < end ? [...points, [end, total]] : points;
}

export function goalPoints({ goalByQuarter }: Pick<Model, 'goalByQuarter'>): Point[] {
  const perMonth = MONTH_ENDS.map((_, month) => goalByQuarter[Math.floor(month / MONTHS_PER_QUARTER)]! / MONTHS_PER_QUARTER);
  return [
    [0, 0],
    ...MONTH_ENDS.map((day, month): Point => [day, perMonth.slice(0, month + 1).reduce((a, b) => a + b, 0)]),
  ];
}

export function launchPoints({ liveDays, laterLaunches, today }: Model, part: 'untilToday' | 'later' = 'untilToday'): Point[] {
  if (part === 'untilToday') return runningTotal([0, 0], liveDays.map((day): Point => [day, 1]), today);
  return runningTotal([today, liveDays.length], laterLaunches.map(([day]): Point => [day, 1]), LAST_DAY);
}

export function promisedPoints({ liveDays, promised, today }: Model, rates: PerType = WHOLE_STORES): Point[] {
  return runningTotal([today, liveDays.length], promised.map(([day, type]): Point => [day, rates[type]]), LAST_DAY);
}

export function valueAt(points: Point[], day: number): number | undefined {
  const after = points.findIndex(([pointDay]) => pointDay >= day);
  if (after < 0 || day < points[0]![0]) return undefined;
  const [day2, value2] = points[after]!;
  if (day2 === day) return value2;
  const [day1, value1] = points[after - 1]!;
  return value1 + ((value2 - value1) * (day - day1)) / (day2 - day1);
}

export const yearEnd = (points: Point[]): number => points.at(-1)![1];
