import { sortRows, type Sort } from '../kit/logic/sort';
import { priceText, sizeLabel, statusText } from './format';
import { ATTRIBUTES, type Product } from './types';

export const FILTERS = ['Category', 'Subcategory', 'Brand', 'Size / Amount', 'Classification', 'Status', ...ATTRIBUTES] as const;
export type FilterName = (typeof FILTERS)[number];
export type Chosen = Readonly<Partial<Record<FilterName, readonly string[]>>>;

const VALUES: Record<string, (product: Product) => readonly string[]> = {
  Category: (product) => [product.category],
  Subcategory: (product) => [product.subcategory],
  Brand: (product) => [product.brand],
  'Size / Amount': (product) => product.skus.map(sizeLabel),
  Classification: (product) => [product.classification],
  Status: (product) => [statusText(product)],
};
const valuesOf = (product: Product, filter: FilterName) => VALUES[filter]?.(product) ?? product.attributes[filter as (typeof ATTRIBUTES)[number]];
const words = new Intl.Collator('en', { numeric: true });

export const optionsOf = (products: readonly Product[], filter: FilterName): string[] =>
  [...new Set(products.flatMap((product) => valuesOf(product, filter)))].filter(Boolean).toSorted(words.compare);

export function findProducts(products: readonly Product[], chosen: Chosen, query: string): Product[] {
  const filters = (Object.entries(chosen) as [FilterName, readonly string[]][]).filter(([, options]) => options.length > 0);
  const wanted = query.trim().toLowerCase();
  return products.filter(
    (product) =>
      filters.every(([filter, options]) => valuesOf(product, filter).some((value) => options.includes(value))) &&
      `${product.name} ${product.brand}`.toLowerCase().includes(wanted),
  );
}

const lowestPrice = (product: Product) => {
  const prices = product.skus.filter((sku) => sku.price !== '').map((sku) => Number(sku.price));
  return prices.length > 0 && !product.skus.some((sku) => sku.tier) ? Math.min(...prices) : priceText(product).replace(/^-$/, '');
};

const SORT_VALUES: Record<string, (product: Product) => string | number> = {
  name: (product) => product.name,
  sizes: (product) => (product.skus[0] ? sizeLabel(product.skus[0]) : ''),
  brand: (product) => product.brand,
  category: (product) => product.category,
  subcategory: (product) => product.subcategory,
  classification: (product) => product.classification,
  status: statusText,
  price: lowestPrice,
  updated: (product) => product.updated,
};

export const sortProducts = (products: readonly Product[], { key, direction }: Sort): Product[] => sortRows(products, SORT_VALUES[key]!, direction);
