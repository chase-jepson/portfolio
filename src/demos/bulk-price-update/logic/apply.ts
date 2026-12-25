import { findProduct, findSku, findTier, setPrices, type Catalog, type Price, type Product, type Sku, type Target } from './catalog';
import { looksNumeric, toCents } from './money';
import { BASE, PRODUCT_ID, SKU_ID, TIER, cellOf, isBlank, isDelete, storeColumn, type FileRow, type PriceFile } from './price-file';

export type PriceType = 'Product tier' | 'SKU base price' | 'Store price';

export interface PriceChange extends Target {
  readonly id: string;
  readonly rows: readonly number[];
  readonly product: string;
  readonly sku: string;
  readonly type: PriceType;
  readonly before: Price;
  readonly imported: Price;
}

export interface RowResult {
  readonly row: number;
  readonly cells: FileRow['cells'];
  readonly message?: string;
  readonly applied?: readonly string[];
}

export interface ImportResult {
  readonly catalog: Catalog;
  readonly rows: readonly RowResult[];
  readonly changes: readonly PriceChange[];
}

const ALL_SKUS = 'All SKUs';

interface Outcome {
  readonly name: string;
  readonly kind: 'applied' | 'unchanged' | 'failed';
  readonly reason?: string;
  readonly change?: Omit<PriceChange, 'rows' | 'id'>;
}

interface Context {
  readonly catalog: Catalog;
  readonly product: Product;
  readonly sku: Sku;
  readonly isTiered: boolean;
}

function tierProblem(catalog: Catalog, name: string, product: Product): string | undefined {
  const tier = findTier(catalog, name);
  if (!tier) return `price tier "${name}" not found`;
  if (!tier.isActive) return `price tier "${tier.name}" is inactive`;
  if (product.isSoldByWeight && !tier.isBulk) return 'Only Bulk Weight price tiers can be used for bulk products';
  if (!product.isSoldByWeight && tier.isBulk) return 'Bulk Weight price tiers can only be used for bulk products';
  return undefined;
}

function applyTier(cell: string, { catalog, product }: Context): Outcome {
  const name = 'Price Tier';
  if (product.tier?.toLowerCase() === cell.toLowerCase()) return { name, kind: 'unchanged' };
  const reason = tierProblem(catalog, cell, product);
  if (reason) return { name, kind: 'failed', reason };
  const imported = findTier(catalog, cell)!.name;
  return { name, kind: 'applied', change: { productId: product.id, product: product.name, sku: ALL_SKUS, type: 'Product tier', before: product.tier, imported } };
}

function applyBase(cell: string, { product, sku, isTiered }: Context): Outcome {
  const name = 'Base Price';
  const imported = toCents(cell)!;
  if (sku.base === imported) return { name, kind: 'unchanged' };
  if (isTiered && sku.kind === 'regular') return { name, kind: 'failed', reason: 'product is priced by a price tier; change its pricing on the product first' };
  return { name, kind: 'applied', change: { productId: product.id, skuId: sku.id, product: product.name, sku: sku.name, type: 'SKU base price', before: sku.base, imported } };
}

function applyStore(cell: string, store: string, { catalog, product, sku }: Context): Outcome {
  const before = sku.stores[store] ?? null;
  const isTier = !isDelete(cell) && !looksNumeric(cell);
  const imported = isDelete(cell) ? null : isTier ? (findTier(catalog, cell)?.name ?? cell) : toCents(cell)!;
  if (before === imported) return { name: store, kind: 'unchanged' };
  if (imported !== null && sku.kind !== 'regular') return { name: store, kind: 'failed', reason: 'store prices do not apply to promo, sample or display SKUs' };
  const reason = isTier ? tierProblem(catalog, cell, product) : undefined;
  if (reason) return { name: store, kind: 'failed', reason };
  return { name: store, kind: 'applied', change: { productId: product.id, skuId: sku.id, store, product: product.name, sku: sku.name, type: 'Store price', before, imported } };
}

function partOf(outcomes: readonly Outcome[]): Pick<RowResult, 'applied'> {
  const applied = outcomes.filter(({ kind }) => kind === 'applied').map(({ name }) => name);
  return applied.length > 0 && outcomes.some(({ kind }) => kind === 'failed') ? { applied } : {};
}

function messageOf(outcomes: readonly Outcome[]): string | undefined {
  const namesOf = (kind: Outcome['kind']) => outcomes.filter((outcome) => outcome.kind === kind).map(({ name, reason }) => (reason ? `${name} (${reason})` : name));
  if (namesOf('failed').length === 0) return undefined;
  const parts = [['Applied', namesOf('applied')], ['Unchanged', namesOf('unchanged')], ['Failed', namesOf('failed')]] as const;
  return parts.filter(([, names]) => names.length > 0).map(([label, names]) => `${label}: ${names.join(', ')}.`).join(' ');
}

function lostRow(catalog: Catalog, row: FileRow): string | undefined {
  const found = findSku(catalog, cellOf(row, SKU_ID));
  const product = findProduct(catalog, cellOf(row, PRODUCT_ID));
  if (!found) return 'Variant not found';
  if (!product) return 'Product not found';
  return found.product.id === product.id ? undefined : 'Variant does not belong to the given product';
}

function newlyTiered(catalog: Catalog, rows: readonly FileRow[]): Set<string> {
  const moved = rows.flatMap((row) => {
    const cell = cellOf(row, TIER);
    if (isBlank(cell) || lostRow(catalog, row)) return [];
    const product = findProduct(catalog, cellOf(row, PRODUCT_ID))!;
    return tierProblem(catalog, cell, product) ? [] : [product.id];
  });
  return new Set(moved);
}

function applyRow(row: FileRow, catalog: Catalog, tiered: ReadonlySet<string>): Outcome[] {
  const { product, sku } = findSku(catalog, cellOf(row, SKU_ID))!;
  const context = { catalog, product, sku, isTiered: product.tier !== null || tiered.has(product.id) };
  const tier = cellOf(row, TIER);
  const base = cellOf(row, BASE);
  const stores = catalog.stores.map((store) => [store, cellOf(row, storeColumn(store))] as const).filter(([, cell]) => !isBlank(cell));
  return [
    ...(isBlank(tier) ? [] : [applyTier(tier, context)]),
    ...(isBlank(base) ? [] : [applyBase(base, context)]),
    ...stores.map(([store, cell]) => applyStore(cell, store, context)),
  ];
}

const idOf = ({ productId, skuId, store }: Target) => [productId, skuId, store].filter(Boolean).join(' / ');

export function applyImport(catalog: Catalog, file: PriceFile): ImportResult {
  const tiered = newlyTiered(catalog, file.rows);
  const changes = new Map<string, PriceChange>();
  const rows = file.rows.map((row, at): RowResult => {
    const lost = lostRow(catalog, row);
    if (lost) return { row: at + 1, cells: row.cells, message: lost };
    const outcomes = applyRow(row, catalog, tiered);
    for (const { change } of outcomes) {
      if (!change) continue;
      const id = idOf(change);
      changes.set(id, { ...change, id, rows: [...(changes.get(id)?.rows ?? []), at + 1] });
    }
    return { row: at + 1, cells: row.cells, message: messageOf(outcomes), ...partOf(outcomes) };
  });
  const list = [...changes.values()];
  return { catalog: setPrices(catalog, list.map(({ productId, skuId, store, imported }) => ({ productId, skuId, store, value: imported }))), rows, changes: list };
}
