import { shortDollars, sizeLabel, skuName, statusText } from './format';
import { ATTRIBUTES, type Product, type Sku } from './types';

export type Change =
  | { kind: 'updated'; field: string; from: string; to: string }
  | { kind: 'set'; field: string; to: string }
  | { kind: 'removed'; field: string; from: string }
  | { kind: 'switched'; field: string; isOn: boolean }
  | { kind: 'store-price'; store: string; from: string; to: string }
  | { kind: 'list'; title: string; items: readonly string[] }
  | { kind: 'images'; title: string; images: readonly string[] }
  | { kind: 'note'; text: string };

export interface ChangeGroup {
  title: string;
  changes: readonly Change[];
}

export interface Entry {
  id: string;
  when: string;
  who: string;
  groups: readonly ChangeGroup[];
}

export interface Piece {
  text: string;
  isFixed?: boolean;
}
const fixed = (text: string): Piece => ({ text, isFixed: true });

const SEEN_TITLES = /^(Product updated|.+ SKU updated|Images added)$/;

export const titlePiece = (title: string): Piece => (SEEN_TITLES.test(title) ? fixed(title) : { text: title });

export function change(field: string, from: string, to: string): Change | undefined {
  if (from === to) return undefined;
  if (!from) return { kind: 'set', field, to };
  if (!to) return { kind: 'removed', field, from };
  return { kind: 'updated', field, from, to };
}

export function sentence(item: Change): Piece[] {
  switch (item.kind) {
    case 'updated': return [{ text: item.field }, fixed(' was updated from '), { text: item.from }, fixed(' to '), { text: item.to }];
    case 'set': return [{ text: item.field }, fixed(' was set to '), { text: item.to }];
    case 'removed': return [{ text: `${item.field} of ${item.from} was removed` }];
    case 'switched': return [{ text: `${item.field} was ${item.isOn ? 'enabled' : 'disabled'}` }];
    case 'store-price': {
      const action = !item.to ? `of ${item.from} was removed` : !item.from ? `was set to ${item.to}` : `was updated from ${item.from} to ${item.to}`;
      return [{ text: `Store price ${action} for ${item.store}` }];
    }
    case 'note': return [{ text: item.text }];
    default: return [titlePiece(item.title)];
  }
}

const quoted = (value: string) => (value ? `"${value}"` : '');
const priceOf = (sku: Sku) => (sku.tier ? `${sku.tier} tier` : sku.price && shortDollars(sku.price));

const SKU_FIELDS: readonly [string, (sku: Sku) => string][] = [
  ['Total Amount', (sku) => sku.amount],
  ['UoM', (sku) => sku.unit.toLowerCase()],
  ['Unit Count', (sku) => sku.count],
  ['Merchandise Size', (sku) => sku.merchandiseSize],
  ['Label Printer', (sku) => sku.labelPrinter],
  ['SKU Barcode', (sku) => sku.barcodes[0] ?? ''],
  ['Additional SKU Barcode', (sku) => sku.barcodes.slice(1).filter(Boolean).join(', ')],
  ['Total mg THC', (sku) => sku.thc],
  ['Total mg CBD', (sku) => sku.cbd],
  ['Total Flower Weight', (sku) => sku.flowerWeight],
  ['Total Concentrate Weight', (sku) => sku.concentrateWeight],
  ['Net Weight', (sku) => sku.netWeight],
  ['Net Weight UoM', (sku) => sku.netUnit],
  ['Menu Title', (sku) => sku.menuTitle],
  ['Description', (sku) => quoted(sku.description)],
  ['Base Price', priceOf],
  ['External ID', (sku) => sku.externalId],
];
const SKU_SWITCHES: readonly [string, (sku: Sku) => boolean][] = [
  ['Use custom name', (sku) => sku.usesCustomName],
  ['Use Reference ID', (sku) => sku.usesReferenceId],
  ['Hide from menu', (sku) => sku.isHidden],
];

const status = (item: Sku | Product) => statusText(item).toLowerCase();
const isChange = (item: Change | undefined): item is Change => item !== undefined;

function skuChanges(before: Sku, after: Sku): Change[] {
  const stores = [...new Set([...Object.keys(before.storePrices), ...Object.keys(after.storePrices)])];
  const storeChanges = stores.flatMap((store): Change[] => {
    const [from = '', to = ''] = [before.storePrices[store], after.storePrices[store]].map((price) => price && shortDollars(price));
    return from === to ? [] : [{ kind: 'store-price', store: store.replace(/^.* - /, ''), from, to }];
  });
  return [
    ...SKU_SWITCHES.map(([field, read]): Change | undefined => (read(before) === read(after) ? undefined : { kind: 'switched', field, isOn: read(after) })),
    before.usesCustomName && after.usesCustomName ? change('SKU Name', before.customName, after.customName) : undefined,
    change('Status', status(before), status(after)),
    ...SKU_FIELDS.map(([field, read]) => change(field, read(before), read(after))),
  ].filter(isChange).concat(storeChanges);
}

function productChanges(before: Product, after: Product): Change[] {
  const lists = ATTRIBUTES.flatMap((name): Change[] => {
    const added = after.attributes[name].filter((item) => !before.attributes[name].includes(item));
    const removed = before.attributes[name].filter((item) => !after.attributes[name].includes(item));
    return [
      { kind: 'list' as const, title: `${name} attributes added`, items: added },
      { kind: 'list' as const, title: `${name} attributes removed`, items: removed },
    ].filter(({ items }) => items.length > 0);
  });
  return [
    change('Name', before.name, after.name),
    change('Status', status(before), status(after)),
    change('Subcategory', before.subcategory, after.subcategory),
    change('Brand', before.brand, after.brand),
    change('Classification', before.classification, after.classification),
    change('Strain', before.strain, after.strain),
  ].filter(isChange).concat(lists);
}

const createdSku = (product: Product, sku: Sku): ChangeGroup => ({
  title: `${sizeLabel(sku)} SKU created`,
  changes: [
    { kind: 'set' as const, field: 'SKU Name', to: skuName(product, sku) },
    ...SKU_FIELDS.flatMap(([field, read]) => (read(sku) ? [{ kind: 'set' as const, field, to: read(sku) }] : [])),
  ],
});

export function changesBetween(before: Product, after: Product): ChangeGroup[] {
  const known = new Map(before.skus.map((sku) => [sku.id, sku]));
  return [
    { title: 'Product updated', changes: productChanges(before, after) },
    ...after.skus.map((sku) => {
      const old = known.get(sku.id);
      return old ? { title: `${sizeLabel(sku)} SKU updated`, changes: skuChanges(old, sku) } : createdSku(after, sku);
    }),
  ].filter(({ changes }) => changes.length > 0);
}

export function changesOfNew(product: Product): ChangeGroup[] {
  const fields: [string, string][] = [['Name', product.name], ['Subcategory', product.subcategory], ['Brand', product.brand], ['Classification', product.classification], ['Strain', product.strain]];
  return [
    { title: `${product.category} product created`, changes: fields.flatMap(([field, to]) => (to ? [{ kind: 'set' as const, field, to }] : [])) },
    ...product.skus.map((sku) => createdSku(product, sku)),
  ];
}
