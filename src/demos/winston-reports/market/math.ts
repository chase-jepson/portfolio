export const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

export function quantile(values: readonly number[], share: number): number {
  const sorted = values.toSorted((a, b) => a - b);
  const at = (sorted.length - 1) * share;
  const low = sorted[Math.floor(at)]!;
  return low + (sorted[Math.ceil(at)]! - low) * (at % 1);
}
export const median = (values: readonly number[]) => quantile(values, 0.5);

export const unique = <T>(values: readonly T[]): T[] => [...new Set(values)];
export const byName = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true });
export const short = (value: number) => String(Math.round(value * 10) / 10);
export const money = (value: number) => `$${Number.isInteger(value) ? value : value.toFixed(2)}`;
export const signedPercent = (share: number) => {
  const percent = Math.round(share * 100);
  return `${percent > 0 ? '+' : ''}${percent}%`;
};
