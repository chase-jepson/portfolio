import { STORES, type Store } from '../market/menus';
import { money as short } from '../market/math';
import type { Match } from './compare';

const HUES: Readonly<Record<string, number>> = { copperfinch: 187, inkwell: 255, 'lantern-loom': 47, ninepin: 249, saltbrick: 16, tidepool: 104, underbridge: 36 };
export const hueOf = ({ id, menu }: Store) => (menu === 'full' ? (HUES[id] ?? null) : null);
export const chartHueOf = ({ id }: Store) => HUES[id] ?? null;

export const money = short;
export const signed = (gap: number) => `${gap > 0 ? '+' : ''}${gap.toFixed(1)}%`;
const NEAR = 0.5;
export const side = (gap: number) => (gap >= NEAR ? 'above' : gap <= -NEAR ? 'below' : 'level');
export const gapText = (gap: number) => `<span class="pr-${side(gap)}">${signed(gap)}</span>`;
export const aboveOrBelow = (gap: number) => (gap === 0 ? 'at the market median' : `${Math.abs(gap).toFixed(1)}% ${gap > 0 ? 'above' : 'below'}`);
export const three = (below: number, same: number, above: number, between: string) => `<b class="pr-below">${below}</b>${between}<b class="pr-same">${same}</b>${between}<b class="pr-above">${above}</b>`;
export const fullName = ({ product: { brand, name, size, pack } }: Pick<Match, 'product'>) => `${brand} ${name} ${pack && pack > 1 ? `${pack} x ${size}` : size}`;

const FULL = 15;
export function gapBar(gap: number): string {
  const half = Math.min(1, Math.abs(gap) / FULL) * 50;
  return `<i class="pr-fill--${side(gap)}" style="width:${half.toFixed(2)}%;left:${(gap < 0 ? 50 - half : 50).toFixed(2)}%"></i>`;
}
export const storeNamed = (id: string) => STORES.find((store) => store.id === id)!;
