import { hasStorePrice, skuName, statusText } from '../../product-catalog/format';
import { STORES } from '../../product-catalog/products';
import type { Product, Sku } from '../../product-catalog/types';

export type Version = 'first' | 'shipped';
type Read = (product: Product, sku: Sku) => string;

export interface ExportColumn {
  id: string;
  group: 'product' | 'sku';
  first?: string;
  shipped?: string;
  read: Read;
}

const yes = (isOn: boolean) => (isOn ? 'TRUE' : 'FALSE');
const list = (name: keyof Product['attributes']): Read => (product) => product.attributes[name].join('; ');
const perDose = (total: string, sku: Sku) => (total && Number(sku.count) > 0 ? String(Number(total) / Number(sku.count)) : '');

const both = (id: string, group: ExportColumn['group'], label: string, read: Read): ExportColumn => ({ id, group, first: label, shipped: label, read });
const onlyFirst = (id: string, group: ExportColumn['group'], label: string, read: Read): ExportColumn => ({ id, group, first: label, read });
const onlyShipped = (id: string, group: ExportColumn['group'], label: string, read: Read): ExportColumn => ({ id, group, shipped: label, read });
const none: Read = () => '';

const FIRST: readonly ExportColumn[] = [
  both('importProductReferenceId', 'product', 'ImportProductReferenceId', none),
  both('treezProductId', 'product', 'TreezProductId', (product) => product.id),
  both('productName', 'product', 'Product Name', (product) => product.name),
  both('brand', 'product', 'Brand', (product) => product.brand),
  both('productCategory', 'product', 'Product Category', (product) => product.category),
  both('productSubcategory', 'product', 'Product Subcategory', (product) => product.subcategory),
  both('productStatus', 'product', 'Product Status', statusText),
  both('classification', 'product', 'Classification', (product) => product.classification),
  both('strain', 'product', 'Strain', (product) => product.strain),
  both('priceTierId', 'product', 'Price Tier ID', (_, sku) => sku.tier && 'by-the-gram'),
  both('priceTierName', 'product', 'Price Tier Name', (_, sku) => sku.tier),
  both('effects', 'product', 'Effects', list('Effects')),
  both('flavor', 'product', 'Flavor', list('Flavor')),
  both('aroma', 'product', 'Aroma', list('Aroma')),
  both('general', 'product', 'General', list('General')),
  both('internalTags', 'product', 'Internal Tags', list('Internal Tags')),
  both('ingredients', 'product', 'Ingredients', list('Ingredients')),
  onlyFirst('productLastUpdatedAt', 'product', 'Product Last Updated At', (product) => product.updated),
  both('importVariantReferenceId', 'sku', 'ImportVariantReferenceId', none),
  both('treezVariantId', 'sku', 'TreezVariantId', (_, sku) => sku.id),
  both('skuName', 'sku', 'SKU Name', skuName),
  both('useCustomSkuName', 'sku', 'Use Custom SKU Name', (_, sku) => yes(sku.usesCustomName)),
  both('amount', 'sku', 'Amount', (_, sku) => sku.amount),
  both('uom', 'sku', 'UoM', (_, sku) => sku.unit),
  both('unitCount', 'sku', 'Unit Count', (_, sku) => sku.count),
  both('merchandiseSize', 'sku', 'Merchandise Size', (_, sku) => sku.merchandiseSize),
  both('isPromo', 'sku', 'Is Promo', (_, sku) => yes(sku.kind === 'Promo')),
  both('isSample', 'sku', 'Is Sample', (_, sku) => yes(sku.kind === 'Sample')),
  both('skuBarcode', 'sku', 'SKU Barcode', (_, sku) => sku.barcodes.filter(Boolean).join('; ')),
  both('skuStatus', 'sku', 'SKU Status', (_, sku) => statusText(sku)),
  both('basePrice', 'sku', 'Base Price', (_, sku) => sku.price),
  both('storeCustomPrices', 'sku', 'Store Custom Prices', none),
  both('skuDescription', 'sku', 'SKU Description', (_, sku) => sku.description),
  both('menuTitle', 'sku', 'Menu Title', (_, sku) => sku.menuTitle),
  both('totalFlowerWeight', 'sku', 'Total Flower Weight', (_, sku) => sku.flowerWeight),
  both('totalConcentrateWeight', 'sku', 'Total Concentrate Weight', (_, sku) => sku.concentrateWeight),
  both('hideFromMenu', 'sku', 'Hide From Menu', (_, sku) => yes(sku.isHidden)),
  both('totalMgThc', 'sku', 'Total mg THC', (_, sku) => sku.thc),
  both('thcPerDose', 'sku', 'THC Per Dose', (_, sku) => perDose(sku.thc, sku)),
  both('totalMgCbd', 'sku', 'Total mg CBD', (_, sku) => sku.cbd),
  both('cbdPerDose', 'sku', 'CBD Per Dose', (_, sku) => perDose(sku.cbd, sku)),
  both('doses', 'sku', 'Doses', (_, sku) => sku.count),
  both('images', 'sku', 'Images', none),
  both('referenceIds', 'sku', 'Reference IDs', (_, sku) => sku.externalId),
  onlyFirst('variantLastUpdatedAt', 'sku', 'Variant Last Updated At', (product) => product.updated),
];

const NEW_IN_SHIPPED: readonly ExportColumn[] = [
  onlyShipped('extractionMethod', 'product', 'Extraction Method', none),
  onlyShipped('lastUpdated', 'product', 'Last Updated', (product) => product.updated),
  onlyShipped('isDisplay', 'sku', 'Is Display', () => 'FALSE'),
];

const SHIPPED_ORDER = `
  importProductReferenceId treezProductId productName brand productCategory productSubcategory productStatus classification strain
  extractionMethod lastUpdated effects flavor aroma general internalTags ingredients priceTierId priceTierName
  importVariantReferenceId treezVariantId skuName useCustomSkuName amount uom unitCount merchandiseSize isPromo isSample isDisplay skuBarcode
  skuStatus skuDescription menuTitle totalFlowerWeight totalConcentrateWeight hideFromMenu totalMgThc thcPerDose totalMgCbd cbdPerDose doses
  images referenceIds basePrice storeCustomPrices`.trim().split(/\s+/);

const known = new Map([...FIRST, ...NEW_IN_SHIPPED].map((column) => [column.id, column]));

export const COLUMNS: Readonly<Record<Version, readonly ExportColumn[]>> = { first: FIRST, shipped: SHIPPED_ORDER.map((id) => known.get(id)!) };
export const LOCKED: readonly string[] = ['treezProductId', 'treezVariantId'];
export const PRICE_UPDATE: readonly string[] = [
  'treezProductId', 'treezVariantId', 'productName', 'brand', 'productCategory', 'productSubcategory', 'amount', 'uom', 'unitCount', 'merchandiseSize',
  'basePrice', 'priceTierName', 'storeCustomPrices',
];
export const STORE_PRICES = 'storeCustomPrices';

export const isKept = (column: ExportColumn) => column.first === column.shipped;

export const storesWithPrices = (products: readonly Product[]) =>
  STORES.filter((store) => products.some((product) => hasStorePrice(product) && product.skus.some((sku) => sku.storePrices[store])));
