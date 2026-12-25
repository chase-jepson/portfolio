import { LISTINGS, YOU, menuOf, type Product } from '../market/menus';
import { byName, unique } from '../market/math';
import raw from './listings.json';

type Captured<T> = T | null;
type RawRow = [id: string, stock: number | null, photos: number | 'category', description: string | null, effects: string[] | null, classification: string | null, thc: string | null, cbd: string | null];

export type Finding = 'missing-image' | 'category-image' | 'missing-description' | 'short-description' | 'duplicate-description' | 'missing-effects' | 'category-review';

export interface AuditRow {
  id: string;
  product: Product;
  category: string;
  size: string;
  stock: Captured<number>;
  photos: number | 'category';
  description: Captured<string>;
  effects: Captured<readonly string[]>;
  classification: string | null;
  thc: string | null;
  cbd: string | null;
  price: number;
  promo: number | null;
  value: Captured<number>;
  findings: readonly Finding[];
}

const SHORT = 40;
const UNSORTED = 'House Mini Pack';
const categoryOf = ({ name, category }: Product) => (name === UNSORTED ? 'Unknown' : category === 'Drinks' ? 'Edibles' : category);
export const sizeOf = ({ size, pack }: Product) => (pack && pack > 1 ? `${pack} x ${size}` : size);

const mine = new Map(menuOf(YOU).map((listing) => [listing.product.id, listing]));
const rows = raw as unknown as readonly RawRow[];

const words = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase();
const reused = new Set(
  unique(rows.flatMap(([, , , text]) => (text && text.length >= SHORT ? [words(text)] : [])))
    .filter((text) => unique(rows.filter((row) => row[3] && words(row[3]) === text).map(([id]) => mine.get(id)!.product.brand)).length > 1),
);

function findingsOf([id, , photos, description, effects]: RawRow): Finding[] {
  const found: readonly (readonly [Finding, boolean])[] = [
    ['missing-description', description === ''],
    ['missing-image', photos === 0],
    ['category-image', photos === 'category'],
    ['short-description', Boolean(description) && description!.length < SHORT],
    ['duplicate-description', Boolean(description) && reused.has(words(description!))],
    ['missing-effects', effects?.length === 0],
    ['category-review', categoryOf(mine.get(id)!.product) === 'Unknown'],
  ];
  return found.filter(([, isFound]) => isFound).map(([finding]) => finding);
}

export const ROWS: readonly AuditRow[] = rows.map((row) => {
  const [id, stock, photos, description, effects, classification, thc, cbd] = row;
  const { product, regular, price } = mine.get(id)!;
  return {
    id, product, stock, photos, description, effects, classification, thc, cbd,
    category: categoryOf(product), size: sizeOf(product), price: regular, promo: price === regular ? null : price,
    value: stock === null ? null : stock * regular, findings: findingsOf(row),
  };
});
export const CATEGORIES = unique(ROWS.map(({ category }) => category)).toSorted(byName);
export const MENU_ITEMS = LISTINGS.filter(({ store }) => store === YOU).length;
export const EXCLUDED = 6;

const has = (row: AuditRow, ...findings: readonly Finding[]) => row.findings.some((finding) => findings.includes(finding));
export const isPhotoGap = (row: AuditRow) => has(row, 'missing-image', 'category-image');
export const isTextGap = (row: AuditRow) => has(row, 'missing-description');
export const isGap = (row: AuditRow) => isPhotoGap(row) || isTextGap(row);
export const isInStock = ({ stock }: AuditRow) => stock !== null && stock > 0;
export const isPriority = (row: AuditRow) => isInStock(row) && isGap(row);

const FIELDS = 5;
export const checksOf = ({ description, effects }: AuditRow) => FIELDS - Number(description === null) - Number(effects === null);
export function statusOf(row: AuditRow): string {
  if (row.findings.length === 0) return checksOf(row) < FIELDS ? 'Not fully assessed' : 'No gaps found in checked fields';
  return row.findings.every((finding) => finding === 'missing-effects') ? 'Effect-tag enrichment only' : 'Findings identified';
}

export type Tab = 'all' | 'details' | 'attributes' | 'descriptions' | 'images';
export const TAB_FINDINGS: Readonly<Record<Tab, readonly Finding[]>> = {
  all: ['missing-image', 'category-image', 'missing-description', 'short-description', 'duplicate-description', 'missing-effects', 'category-review'],
  details: ['category-review'],
  attributes: ['missing-effects'],
  descriptions: ['missing-description', 'short-description', 'duplicate-description'],
  images: ['missing-image', 'category-image'],
};

export interface Filter {
  tab: Tab;
  isAll: boolean;
  search: string;
  category: string;
  finding: string;
  stock: string;
  sort: string;
}

const matchesFinding = (row: AuditRow, finding: string) => {
  if (!finding) return true;
  if (finding === 'priority') return isPriority(row);
  return finding === 'gaps' ? isGap(row) : row.findings.includes(finding as Finding);
};
const matchesStock = ({ stock }: AuditRow, wanted: string) =>
  !wanted || wanted === (stock === null ? 'unknown' : stock > 0 ? 'in' : 'out');

const byProduct = (a: AuditRow, b: AuditRow) => byName(a.product.name, b.product.name);
const most = (value: (row: AuditRow) => number | null) => (a: AuditRow, b: AuditRow) => (value(b) ?? -1) - (value(a) ?? -1);
function urgency(row: AuditRow): number {
  if (isPriority(row)) return 0;
  if (row.findings.some((finding) => finding !== 'missing-effects')) return 1;
  return row.findings.length > 0 ? 2 : 3;
}
const byPriority = (a: AuditRow, b: AuditRow) => urgency(a) - urgency(b) || most(({ value }) => value)(a, b) || byProduct(a, b);
const SORTS: Readonly<Record<string, (a: AuditRow, b: AuditRow) => number>> = {
  priority: byPriority,
  name: byProduct,
  'on-hand': (a, b) => most(({ stock }) => stock)(a, b) || byProduct(a, b),
  findings: (a, b) => b.findings.length - a.findings.length || byProduct(a, b),
};
export const inOrder = (list: readonly AuditRow[], sort = 'priority') => list.toSorted(SORTS[sort]);

export function filtered({ tab, isAll, search, category, finding, stock, sort }: Filter): AuditRow[] {
  const text = search.trim().toLowerCase();
  return inOrder(ROWS.filter((row) =>
    (isAll || TAB_FINDINGS[tab].some((one) => row.findings.includes(one)))
    && `${row.product.name} ${row.product.brand}`.toLowerCase().includes(text)
    && (!category || row.category === category) && matchesFinding(row, finding) && matchesStock(row, stock)), sort);
}

export const LISTS: Readonly<Record<string, { title: string; test: (row: AuditRow) => boolean }>> = {
  all: { title: 'All listings', test: () => true },
  findings: { title: 'with findings', test: ({ findings }) => findings.length > 0 },
  priority: { title: 'In-stock content gaps', test: isPriority },
  photos: { title: 'Photo gaps', test: isPhotoGap },
  text: { title: 'Missing description', test: isTextGap },
  review: { title: 'Descriptions to review', test: (row) => has(row, 'short-description', 'duplicate-description') },
  effects: { title: 'Effect tags not set', test: (row) => has(row, 'missing-effects') },
};
export const listed = (list: string, category = '') => inOrder(ROWS.filter((row) => (!category || row.category === category) && LISTS[list]!.test(row)));
