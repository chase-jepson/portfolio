import type { Price } from './catalog';

const PLAIN_AMOUNT = /^0*\d{1,6}(\.\d{1,2}0*)?$/;

export function toCents(cell: string): number | undefined {
  if (!PLAIN_AMOUNT.test(cell)) return undefined;
  const [dollars, cents = ''] = cell.split('.');
  return Number(dollars) * 100 + Number(cents.slice(0, 2).padEnd(2, '0'));
}

export const looksNumeric = (cell: string) => cell !== '' && Number.isFinite(Number(cell));

export const toAmount = (cents: number) => (cents / 100).toFixed(2);

export function showPrice(price: Price): string {
  if (price === null) return 'None';
  return typeof price === 'number' ? `$${toAmount(price)}` : price;
}
