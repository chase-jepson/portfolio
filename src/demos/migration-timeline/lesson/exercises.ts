import type { Cell, Exercise, Step, Table } from './types';
import { products } from './tables';

export const BLANK = '____';

const table = (columns: string[], rows: Cell[][]): Table => ({ columns, rows });
const list = (column: string, values: string[]): Table => table([column], values.map((value) => [value]));
const source = (name: string, rows: number, at: Step['at'], sql: string[]): Step => ({
  name, kind: 'source', setting: 'CSV file', rows, at, from: [], sql,
});
const productsStep = (row = 0.5) => source('Products', 8, [0, row], ['from products']);

const SAME_LIST = ['Marrowby Farm', 'Pocket Comet', 'Tansy & Tock'];
const forSale: Cell[][] = [
  [101, 'Velvet Canoe'], [102, 'Plum Gummies'], [104, 'Grape Zeppelin'], [105, 'House Lighter'], [107, 'Twiggy Lane'],
];
const withBrand: Cell[][] = [
  ['Velvet Canoe', 'Marrowby Farm'], ['Plum Gummies', 'Tansy & Tock'], ['Static Plum', 'Brindlewick'],
  ['Grape Zeppelin', 'Pocket Comet'], ['House Lighter', null], ['Sleep Drops', 'Tansy & Tock'],
  ['Twiggy Lane', 'Marrowby Farm'], ['Canvas Tote', null],
];
const byName = products.rows.toSorted((a, b) => String(a[1]).localeCompare(String(b[1])));

export const exercises: Exercise[] = [
  {
    id: 1,
    title: 'Pick your columns',
    part: 'Part 2: Basic querying',
    story: 'The buyer wants a plain list to read out loud. Seven columns is five too many.',
    task: 'Return only the product name and size. Sort the list from A to Z by product name.',
    hint: 'In the flow you tick the columns you want to keep. In SQL you name them after select.',
    steps: [
      productsStep(),
      { name: 'Select columns', kind: 'columns', setting: 'Keep product_name and size', rows: 8, at: [1, 0.5], from: [0], sql: ['select', 'product_name,', 'size', '*', '____'] },
      { name: 'Sort rows', kind: 'sort', setting: 'product_name, A to Z', rows: 8, at: [2, 0.5], from: [1], sql: ['order by'] },
    ],
    focus: 1,
    before: 'select\n  ',
    blank: '____',
    after: '\nfrom products\norder by product_name;',
    options: [
      {
        label: '*',
        sql: '*',
        isRight: false,
        feedback: 'The order is right, but the star keeps every column. Name the two you need.',
        result: table(products.columns, byName),
        changes: { 1: { setting: 'Keep every column' } },
      },
      {
        label: 'product_name, size',
        sql: 'product_name,\n  size',
        isRight: true,
        feedback: 'select changes columns. It never removes a row, so you still have eight.',
        result: table(['product_name', 'size'], byName.map((row) => [row[1]!, row[4]!])),
      },
    ],
  },
  {
    id: 2,
    title: 'Keep the right rows',
    part: 'Part 2: Basic querying',
    story: 'A deleted product can still say “active”. One is hiding in this table.',
    task: 'Return the product_id and product_name of every product that is active and has not been deleted. Sort by product_id.',
    hint: 'The flow says “is blank”. SQL says is null. An equals sign will not find a blank.',
    steps: [
      productsStep(),
      { name: 'Filter rows', kind: 'filter', setting: 'Keep a row if ALL rules match: status is "active", deleted_on is blank', rows: 5, at: [1, 0.5], from: [0], sql: ['where', 'and'] },
      { name: 'Select columns', kind: 'columns', setting: 'Keep product_id and product_name', rows: 5, at: [2, 0.5], from: [1], sql: ['select', 'product_id,', 'product_name'] },
    ],
    focus: 1,
    before: "select\n  product_id,\n  product_name\nfrom products\nwhere status = 'active'",
    blank: '\n  and ____',
    after: '\norder by product_id;',
    options: [
      {
        label: '= null',
        sql: '\n  and deleted_on = null',
        isRight: false,
        feedback: 'Zero rows. Nothing ever equals null, so this filter throws everything away. Use is null.',
        result: table(['product_id', 'product_name'], []),
        changes: { 1: { setting: 'Keep a row if ALL rules match: status is "active", deleted_on equals nothing', rows: 0 }, 2: { rows: 0 } },
      },
      {
        label: 'is null',
        sql: '\n  and deleted_on is null',
        isRight: true,
        feedback: 'Two rules joined by and both have to be true. The deleted product passes the first and fails the second.',
        result: table(['product_id', 'product_name'], forSale),
      },
      {
        label: 'no second rule',
        sql: '',
        isRight: false,
        feedback: 'Close. Sleep Drops was deleted in March, but its status still says active.',
        result: table(['product_id', 'product_name'], [...forSale.slice(0, 4), [106, 'Sleep Drops'], forSale[4]!]),
        changes: { 1: { setting: 'Keep a row if status is "active"', rows: 6 }, 2: { rows: 6 } },
      },
    ],
  },
  {
    id: 3,
    title: 'Add an if/else column',
    part: 'Part 3: Transforming data',
    story: 'Products without a brand cause trouble later. Flag them before the import does.',
    task: "Return product_name and a new column named has_brand. It says 'Yes' when the product has a brand_id and 'No' when it doesn’t. Sort by product_id.",
    hint: 'Read the flow step out loud: if brand_id is not blank, then Yes, else No. The SQL is the same sentence.',
    steps: [
      productsStep(),
      { name: 'Insert if/else column', kind: 'ifelse', setting: 'New column has_brand: if brand_id is not blank then Yes, else No', rows: 8, at: [1, 0.5], from: [0], sql: ['case', 'when', 'else', 'end', '____'] },
      { name: 'Select columns', kind: 'columns', setting: 'Keep product_name and has_brand', rows: 8, at: [2, 0.5], from: [1], sql: ['select', 'product_name,', 'end as'] },
    ],
    focus: 1,
    before: 'select\n  product_name,\n  case\n    ',
    blank: '____',
    after: '\n  end as has_brand\nfrom products\norder by product_id;',
    options: [
      {
        label: 'brand_id = null',
        sql: "when brand_id = null then 'No'\n    else 'Yes'",
        isRight: false,
        feedback: 'Everything says Yes, even the lighter. brand_id = null is never true, so every row falls through to else.',
        result: table(['product_name', 'has_brand'], withBrand.map(([name]) => [name!, 'Yes'])),
        changes: { 1: { setting: 'New column has_brand: if brand_id equals nothing then No, else Yes' } },
      },
      {
        label: 'brand_id is not null',
        sql: "when brand_id is not null then 'Yes'\n    else 'No'",
        isRight: true,
        feedback: 'case makes a new column and leaves the rows alone.',
        result: table(['product_name', 'has_brand'], withBrand.map(([name, brand]) => [name!, brand ? 'Yes' : 'No'])),
      },
    ],
  },
  {
    id: 4,
    title: 'Combine two tables',
    part: 'Part 2: Basic querying',
    story: 'The product table only knows a brand by its number. The names live somewhere else.',
    task: 'Return each product_name with its brand_name. Keep products that have no brand. Sort by product_id.',
    hint: 'The flow asks which table keeps all of its rows. left join keeps every row of the table you name first.',
    steps: [
      source('Products', 8, [0, 0], ['from products']),
      source('Brands', 4, [0, 1], ['join brands', 'left join brands', '____ brands']),
      { name: 'Combine tables', kind: 'join', setting: 'Keep all rows from Products. Match brand_id to brand_id', rows: 8, at: [1, 0.5], from: [0, 1], sql: ['join', 'left join', '____', 'on '], word: BLANK },
      { name: 'Select columns', kind: 'columns', setting: 'Keep product_name and brand_name', rows: 8, at: [2, 0.5], from: [2], sql: ['select', 'p.product_name', 'b.brand_name'] },
    ],
    focus: 2,
    before: 'select\n  p.product_name,\n  b.brand_name\nfrom products p\n',
    blank: '____',
    after: ' brands b\n  on b.brand_id = p.brand_id\norder by p.product_id;',
    options: [
      {
        label: 'join',
        sql: 'join',
        isRight: false,
        feedback: 'Two products vanished without an error. A plain join drops any row with no match. In a migration, that is a product the store loses.',
        result: table(['product_name', 'brand_name'], withBrand.filter(([, brand]) => brand !== null)),
        changes: { 2: { setting: 'Keep only matching rows. Match brand_id to brand_id', rows: 6, word: 'join' }, 3: { rows: 6 } },
      },
      {
        label: 'left join',
        sql: 'left join',
        isRight: true,
        feedback: 'The two merch items have no brand. A left join keeps them and leaves the brand blank.',
        result: table(['product_name', 'brand_name'], withBrand),
        changes: { 2: { word: 'left join' } },
      },
    ],
  },
  {
    id: 5,
    title: 'Stack two lists',
    part: 'Part 2: Basic querying',
    story: 'Two stores, two brand lists, one new shared catalog.',
    task: 'Return one list of brand names from both stores, with no repeats. Sort from A to Z.',
    hint: 'The flow needs two steps here: stack, then remove duplicates. One SQL word does both.',
    steps: [
      source('West store brands', 3, [0, 0], ['from west_store_brands']),
      source('East store brands', 3, [0, 1], ['from east_store_brands']),
      { name: 'Stack tables', kind: 'stack', setting: 'East goes under West', rows: 6, at: [1, 0.5], from: [0, 1], sql: ['union', '____'], word: BLANK },
      { name: 'Remove duplicates', kind: 'dedupe', setting: 'Check brand_name', rows: 4, at: [2, 0.5], from: [2], sql: ['union', '____'], word: BLANK },
      { name: 'Sort rows', kind: 'sort', setting: 'brand_name, A to Z', rows: 4, at: [3, 0.5], from: [3], sql: ['order by'] },
    ],
    focus: 2,
    before: 'select brand_name\nfrom west_store_brands\n',
    blank: '____',
    after: '\nselect brand_name\nfrom east_store_brands\norder by brand_name;',
    options: [
      {
        label: 'union',
        sql: 'union',
        isRight: true,
        feedback: 'union stacks and removes repeats. union all only stacks.',
        result: list('brand_name', ['Brindlewick', ...SAME_LIST]),
        changes: { 2: { word: 'union' }, 3: { word: 'union' } },
      },
      {
        label: 'union all',
        sql: 'union all',
        isRight: false,
        feedback: 'Six rows, and two brands appear twice. union all keeps repeats. Drop the word all.',
        result: list('brand_name', ['Brindlewick', 'Marrowby Farm', 'Marrowby Farm', 'Pocket Comet', 'Pocket Comet', 'Tansy & Tock']),
        changes: { 2: { word: 'union all' }, 3: { off: true, rows: 6, word: 'union' }, 4: { rows: 6 } },
      },
    ],
  },
  {
    id: 6,
    title: 'Build the whole flow',
    part: 'Part 3: Transforming data',
    isNew: true,
    story: 'Put it together. Every step in the flow has a match in the query.',
    task: 'Which brands have at least one product for sale right now? Return each brand_name once, from A to Z. For sale means active and not deleted.',
    hint: 'One brand can have two products for sale. The flow has a step for that.',
    steps: [
      source('Products', 8, [0, 0], ['from products']),
      { name: 'Filter rows', kind: 'filter', setting: 'status is "active" and deleted_on is blank', rows: 5, at: [1, 0], from: [0], sql: ['where', 'and'] },
      source('Brands', 4, [1, 1], ['join brands']),
      { name: 'Combine tables', kind: 'join', setting: 'Keep only matching rows. Match brand_id to brand_id', rows: 4, at: [2, 0.5], from: [1, 2], sql: ['join', 'on '] },
      { name: 'Remove duplicates', kind: 'dedupe', setting: 'Check brand_name', rows: 3, at: [3, 0.5], from: [3], sql: ['select distinct', 'select ____'], word: BLANK },
      { name: 'Sort rows', kind: 'sort', setting: 'brand_name, A to Z', rows: 3, at: [4, 0.5], from: [4], sql: ['order by'] },
    ],
    focus: 4,
    before: "with for_sale as (\n  select *\n  from products\n  where status = 'active'\n    and deleted_on is null\n)\nselect",
    blank: ' ____',
    after: '\n  b.brand_name\nfrom for_sale f\njoin brands b\n  on b.brand_id = f.brand_id\norder by b.brand_name;',
    options: [
      {
        label: 'select',
        sql: '',
        isRight: false,
        feedback: 'Marrowby Farm shows up twice because it has two products for sale. Add distinct.',
        result: list('brand_name', ['Marrowby Farm', ...SAME_LIST]),
        changes: { 4: { off: true, rows: 4, word: 'distinct' }, 5: { rows: 4 } },
      },
      {
        label: 'select distinct',
        sql: ' distinct',
        isRight: true,
        feedback: 'Brindlewick drops out because its only product is inactive. A plain join is right this time, because a product with no brand has nothing to add.',
        result: list('brand_name', SAME_LIST),
        changes: { 4: { word: 'distinct' } },
      },
    ],
  },
];

export const SQL_WORD: Partial<Record<Step['kind'], string>> = {
  columns: 'select',
  filter: 'where',
  join: 'join',
  sort: 'order by',
  ifelse: 'case',
  dedupe: 'distinct',
  stack: 'union',
};
