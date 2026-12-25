import type { Product } from '../../product-catalog/types';
import { COLUMNS, LOCKED, PRICE_UPDATE, type Version } from './columns';

export type Preset = 'full' | 'price' | 'custom';
export type Scope = 'active' | 'inactive' | 'all';
export type Step = 'choose' | 'waiting' | 'ready' | 'failed';

export interface ExportState {
  preset: Preset;
  scope: Scope;
  columns: readonly string[];
  step: Step;
}

const ALL_IDS = [...new Set([...COLUMNS.first, ...COLUMNS.shipped].map(({ id }) => id))];
export const PRESETS: Readonly<Record<Exclude<Preset, 'custom'>, readonly string[]>> = { full: ALL_IDS, price: PRICE_UPDATE };
export const PRESET_NAMES: Readonly<Record<Preset, string>> = { full: 'Full Export', price: 'Price Update', custom: 'Custom' };

export const startExport: ExportState = { preset: 'full', scope: 'active', columns: ALL_IDS, step: 'choose' };

const PRICING_EXPORT = [
  'treezProductId', 'brand', 'productCategory', 'productSubcategory', 'priceTierName', 'treezVariantId',
  'skuName', 'amount', 'uom', 'skuStatus', 'basePrice', 'storeCustomPrices',
];

export function choosePreset(state: ExportState, preset: Preset, version: Version = 'first'): ExportState {
  if (preset === 'custom') return { ...state, preset };
  return { ...state, preset, columns: preset === 'price' && version === 'shipped' ? PRICING_EXPORT : PRESETS[preset] };
}

export function setColumns(state: ExportState, ids: readonly string[], isOn: boolean): ExportState {
  const free = ids.filter((id) => !LOCKED.includes(id) && state.columns.includes(id) !== isOn);
  if (free.length === 0) return state;
  const columns = isOn ? [...state.columns, ...free] : state.columns.filter((id) => !free.includes(id));
  return { ...state, preset: 'custom', columns };
}

export const inScope = (products: readonly Product[], scope: Scope): Product[] =>
  products.filter((product) => scope === 'all' || product.isActive === (scope === 'active'));

export const countRows = (products: readonly Product[], scope: Scope) => inScope(products, scope).reduce((sum, { skus }) => sum + skus.length, 0);

export const fileColumns = (state: ExportState, version: Version) => COLUMNS[version].filter(({ id }) => state.columns.includes(id));

export function fileName({ preset, scope }: ExportState, version: Version, time: string): string {
  const stamp = time.replace(/\D/g, version === 'first' ? '-' : '_');
  return `${preset}_${scope}_wickerby_catalog_export_${stamp}.csv`;
}
