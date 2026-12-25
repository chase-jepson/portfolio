import { UNKNOWN, type Product } from '../market/menus';
import { short } from '../market/math';
import type { Slice } from './counts';

export function difference(yours: number, typical: number, fewer = 'fewer items'): string {
  const gap = yours - typical;
  if (gap === 0) return 'Same number of items';
  return `${short(Math.abs(gap))} ${gap > 0 ? 'more items' : fewer}`;
}

export const isDosed = (category: string) => ['Drinks', 'Edibles', 'Topicals'].includes(category);
const NOT_STATED = 'pack count not stated';
export function packageOf({ category, size, pack }: Product): string {
  if (pack) return `${size} · ${pack}-pack`;
  return category === 'Edibles' ? `${size} · ${NOT_STATED}` : size;
}
export const packLabel = (pack: number | null) => (pack ? `${pack}-pack` : 'Pack count not stated');

export function sliceTitle({ category, type, size, pack }: Slice): string {
  const parts = [category, type || 'All subcategories'];
  if (!size) return parts.join(' · ');
  const packed = pack ? packLabel(Number(pack) || null) : 'All pack counts';
  return [...parts, isDosed(category) ? `${size} total per package` : size, packed].join(' · ');
}
export const isUnknown = (type: string) => type === UNKNOWN;
export const rounded = (value: number) => String(Math.round(value));
