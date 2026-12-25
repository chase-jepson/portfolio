import { around, stepOf, STEPS, wayBetween, type Box, type Edge } from './world';

export interface Row { readonly [field: string]: string | number }

export const PRODUCT_ROW: Row = { 'Product ID': 'OLD-5512', Name: ' Pondlight Pear  Seltzer 4pk 48 fl oz (8mg THC)', Type: 'Edible (Liquid)' };
export const STOCK_ROW: Row = { 'Product ID': 'OLD-5512', Package: 'DEMO-0417', Units: 24 };
export const NEW_ID = 'NEW-0091';

export const join = (product: Row, stock: Row): Row => ({ ...product, ...stock });

const tidy = (text: string) => text.trim().replace(/\s+/g, ' ').toUpperCase();
export const clean = (row: Row): Row => ({ ...row, Name: tidy(String(row.Name)), Type: tidy(String(row.Type)) });

const SHARED_TYPES = [['FLOWER', 'FLOWER'], ['EDIBLE', 'EDIBLE'], ['DRINK', 'BEVERAGE']] as const;
export const sharedType = (row: Row): Row => {
  const type = SHARED_TYPES.find(([word]) => String(row.Type).includes(word))?.[1];
  return { ...row, Type: type ?? '' };
};

export const storeType = (row: Row): Row => (String(row.Name).includes('SELTZER') ? { ...row, Type: 'BEVERAGE' } : row);

const BY_STRENGTH = ['EDIBLE', 'BEVERAGE'];
export const measure = (row: Row): Row => {
  if (!BY_STRENGTH.includes(String(row.Type))) return { ...row, Unit: 'GRAMS' };
  const thc = /(\d+)MG THC/.exec(String(row.Name))?.[1];
  return { ...row, Unit: 'MILLIGRAMS', Amount: thc ? Number(thc) : '' };
};

const VALID_TYPES = ['BEVERAGE', 'EDIBLE', 'FLOWER'];
export const errorsIn = (row: Row): string[] => [
  ...(VALID_TYPES.includes(String(row.Type)) ? [] : ['Invalid Product Type']),
  ...(row.Amount ? [] : ['Missing Amount']),
  ...(Number(row.Units) > 0 ? [] : ['Invalid Units']),
];

export const productFile = ({ Name, Type, Amount, Unit }: Row): Row => ({ Name: Name!, Type: Type!, Amount: Amount!, Unit: Unit! });
export const inventoryFile = ({ Package, Units }: Row): Row => ({ 'Treez product ID': NEW_ID, Package: Package!, Units: Units! });

const joined = join(PRODUCT_ROW, STOCK_ROW);
const cleaned = clean(joined);
const typed = sharedType(cleaned);
const fixed = storeType(typed);
const measured = measure(fixed);

export type StopId = 'exports' | 'join' | 'clean' | 'type' | 'review' | 'override' | 'amount' | 'errors' | 'files';

export interface Stop {
  id: StopId;
  title: string;
  text: string;
  at: number;
  steps: readonly number[];
  tables: readonly { name?: string; row: Row; changed?: readonly string[] }[];
}

const at = (card: number, ...labels: string[]) => labels.map((label) => stepOf(card, label).index);
const changes = (before: Row, after: Row) => Object.keys(after).filter((field) => after[field] !== before[field]);

export const STOPS: readonly Stop[] = [
  {
    id: 'exports',
    title: 'Two exports, one drink',
    text: 'The product is in one file. Its stock is in another.',
    at: at(2, 'Product Export (Active)')[0]!,
    steps: at(2, 'Product Export (Active)', 'Product Export (Inactive)', 'Merge product barcodes', 'Inventory Export', 'Stack inventory exports'),
    tables: [{ name: 'Product export', row: PRODUCT_ROW }, { name: 'Inventory export', row: STOCK_ROW }],
  },
  {
    id: 'join',
    title: 'Joined on one ID',
    text: 'One shared ID makes them one row.',
    at: at(2, 'Combine tables')[0]!,
    steps: at(2, 'Combine tables', 'Previous POS', 'Keep catalog columns', 'THC Amount (Template)'),
    tables: [{ row: joined, changed: changes(PRODUCT_ROW, joined) }],
  },
  {
    id: 'clean',
    title: 'Shared rules clean it up',
    text: 'Every store shares these rules, so I marked them DO NOT EDIT.',
    at: at(4, 'Find & replace (Remove double spaces / Fix zero numbers)')[0]!,
    steps: at(4, 'Change text casing (UPPER)', 'Find & replace (Remove double spaces / Fix zero numbers)', 'Sum Units'),
    tables: [{ row: cleaned, changed: changes(joined, cleaned) }],
  },
  {
    id: 'type',
    title: 'A shared rule picks the type',
    text: 'The old type says EDIBLE, so the rule does too.',
    at: at(7, 'Product Type (Prev. POS Product Type)')[0]!,
    steps: at(7, 'Product Type (Prev. POS Product Type)', 'Product Type (Name)'),
    tables: [{ row: typed, changed: changes(cleaned, typed) }],
  },
  {
    id: 'review',
    title: 'You’re the second person',
    text: 'The seltzer is filed as EDIBLE, and the error log will accept that. Where do you fix it?',
    at: at(12, 'Remove duplicates')[0]!,
    steps: at(12, 'Keep column', 'Sort rows'),
    tables: [],
  },
  {
    id: 'override',
    title: 'The store gets its own rule',
    text: 'SELTZER in the name now means BEVERAGE, in this store only.',
    at: at(8, 'Product Type')[0]!,
    steps: at(8, 'Product Type**', 'Remove extra columns'),
    tables: [{ row: fixed, changed: changes(typed, fixed) }],
  },
  {
    id: 'amount',
    title: '48 ounces, or 8 milligrams?',
    text: 'Treez measures a drink by its THC, and only the name has it.',
    at: at(15, 'Amount (Template)')[0]!,
    steps: at(15, 'Total Mg THC (Template)', 'Amount (Template)'),
    tables: [{ row: measured, changed: changes(fixed, measured) }],
  },
  {
    id: 'errors',
    title: 'A card that only looks for mistakes',
    text: `It lists what the import would refuse. For this drink: ${errorsIn(measured).join(', ') || 'nothing'}.`,
    at: at(23, 'Import Errors')[0]!,
    steps: at(23, 'Keep columns + State', 'Edit columns', 'ImportErrors', 'Unit Count Difference'),
    tables: [{ row: measured }],
  },
  {
    id: 'files',
    title: 'One drink, two files',
    text: 'Products go in first. Their new ID then goes on the stock.',
    at: at(24, 'Inventory Import')[0]!,
    steps: at(18, 'Edit columns', 'Products').concat(at(24, 'Inventory Import', 'Treez Product Export')),
    tables: [{ name: 'Product file', row: productFile(measured) }, { name: 'Inventory file', row: inventoryFile(measured) }],
  },
];

export const stopAt = (id: StopId) => STOPS.findIndex((stop) => stop.id === id);

export interface Fix { id: 'shared' | 'store' | 'file'; label: string; result: string; isRight?: boolean }

export const FIXES: readonly Fix[] = [
  { id: 'shared', label: 'In the shared rule', result: 'It works tonight. But this store’s shared rules no longer match the others.' },
  { id: 'file', label: 'In the finished file', result: 'It works until the last night, when you export again and lose it.' },
  { id: 'store', label: 'In the store’s own card', result: 'It runs every time, and only for this store.', isRight: true },
];

export function stopBox({ steps }: Stop): Box {
  const box = around(steps.map((index) => STEPS[index]!));
  return { x: box.x - 60, y: box.y - 130, width: box.width + 120, height: box.height + 170 };
}

const BRANCHES: readonly StopId[] = ['review', 'errors'];
export function trailTo(stop: number): Edge[] {
  const stock = wayBetween(stepOf(2, 'Inventory Export').index, STOPS[1]!.at);
  const legs = STOPS.slice(1, stop + 1).flatMap(({ at: to }, index) => {
    const from = STOPS.slice(0, index + 1).findLast(({ id }) => !BRANCHES.includes(id))!;
    return wayBetween(from.at, to);
  });
  const files = stop === STOPS.length - 1 ? wayBetween(stepOf(22, 'Sort rows').index, stepOf(18, 'Products').index) : [];
  return [...new Set([...(stop > 0 ? stock : []), ...legs, ...files])];
}
