import type { Product, Sku } from './types';

const UNIT_LETTERS: Record<string, string> = { GRAMS: 'g', MILLIGRAMS: 'mg', EACH: 'each' };
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const NOON = 12;
const pad = (value: number) => String(value).padStart(2, '0');

export function activePrices(product: Product): Product {
  return { ...product, skus: product.skus.map((sku) => sku.tier ? { ...sku, price: '', storePrices: {} } : sku) };
}

const CENTS = 100;
export const isPrice = (value: string) => /^(\d+(\.\d{0,2})?)?$/.test(value) && Number.isSafeInteger(Math.round(Number(value) * CENTS));
export const isAmount = (value: string) => /^(\d+\.?\d*|\.\d+)$/.test(value.trim()) && Number(value) > 0 && Number(value) <= Number.MAX_SAFE_INTEGER;
export const isCount = (value: string) => /^\d+$/.test(value.trim()) && Number(value) > 0 && Number.isSafeInteger(Number(value));

export const numberError = (value: string, words: string) => (value.includes(',') ? `${words}, without commas` : words);

export const dollars = (value: string | number) => `$${Number(value).toFixed(2)}`;
export const shortDollars = (value: string) => (Number.isInteger(Number(value)) ? `$${Number(value)}` : dollars(value));

export function sizeLabel(sku: Sku): string {
  const size = sku.merchandiseSize || (sku.amount ? `${sku.amount} ${UNIT_LETTERS[sku.unit] ?? ''}`.trim() : 'New SKU');
  return [size, Number(sku.count) > 1 && `${sku.count} Pack`, sku.kind].filter(Boolean).join(' - ');
}

export const skuName = (product: Pick<Product, 'name'>, sku: Sku) => (sku.usesCustomName ? sku.customName : `${product.name} - ${sizeLabel(sku)}`);

export function priceText(product: Product): string {
  const tier = product.skus.find((sku) => sku.tier)?.tier;
  if (tier) return tier;
  const prices = product.skus.filter((sku) => sku.price !== '' && isPrice(sku.price)).map((sku) => Number(sku.price));
  if (prices.length === 0) return '-';
  const [low, high] = [Math.min(...prices), Math.max(...prices)];
  return low === high ? dollars(low) : `${dollars(low)} - ${dollars(high)}`;
}

export const hasStorePrice = (product: Product) => product.skus.some((sku) => Object.keys(sku.storePrices).length > 0);
export const statusText = (item: { isActive: boolean }) => (item.isActive ? 'Active' : 'Deactivated');

function readTime(iso: string) {
  const [year, month, day, hour, minute] = iso.split(/[-T:]/).map(Number) as [number, number, number, number, number];
  return { year, month, day, hour, minute, half: hour < NOON ? 'AM' : 'PM', clockHour: hour % NOON || NOON };
}

export function listDate(iso: string): string {
  const { year, month, day, minute, half, clockHour } = readTime(iso);
  const weekday = DAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  return `${weekday}, ${MONTHS[month - 1]!.slice(0, 3)} ${day}, ${clockHour}:${pad(minute)} ${half}`;
}

export function logDate(iso: string): string {
  const { year, month, day, minute, half, clockHour } = readTime(iso);
  return `${day} ${MONTHS[month - 1]} ${year}, ${pad(clockHour)}:${pad(minute)} ${half}`;
}

export function demoTime(minutesSinceStart: number): string {
  const time = new Date(Date.UTC(2027, 0, 15, 14, 5 + Math.floor(minutesSinceStart)));
  return time.toISOString().slice(0, 16);
}
