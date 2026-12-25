import { YOU, type Listing, type Product } from '../market/menus';
import { byName, unique } from '../market/math';
import { COMPARED, at, count } from './counts';

export interface Popular {
  name: string;
  carriers: number;
  share: number;
  nearby: number;
  yours: readonly Listing[];
  listings: readonly Listing[];
}
export interface PopularProduct extends Popular {
  product: Product;
}

function popular(name: string, listings: readonly Listing[]): Popular {
  const { carriers, stores } = count(name, listings);
  const yours = at(listings, YOU);
  return { name, carriers, share: carriers / stores.length, nearby: listings.length - yours.length, yours, listings };
}
const mostFirst = (a: Popular, b: Popular) => b.carriers - a.carriers || byName(a.name, b.name);

export const BRANDS = unique(COMPARED.map(({ product }) => product.brand)).toSorted(byName);
export const brandRows = (search: string): Popular[] =>
  BRANDS.filter((brand) => brand.toLowerCase().includes(search.trim().toLowerCase()))
    .map((brand) => popular(brand, COMPARED.filter(({ product }) => product.brand === brand)))
    .toSorted(mostFirst);

export interface ProductFilter {
  search: string;
  brand: string;
  category: string;
  yours: string;
}
const PRODUCT_ROWS: readonly PopularProduct[] = unique(COMPARED.map(({ product }) => product))
  .map((product) => ({ ...popular(product.name, COMPARED.filter((listing) => listing.product === product)), product }))
  .toSorted(mostFirst);

export const productRows = ({ search, brand, category, yours }: ProductFilter): PopularProduct[] => {
  const words = search.trim().toLowerCase();
  return PRODUCT_ROWS.filter(({ product, yours: mine }) =>
    (!brand || product.brand === brand)
    && (!category || product.category === category)
    && (!yours || (yours === 'yes') === mine.length > 0)
    && `${product.name} ${product.brand}`.toLowerCase().includes(words));
};
