import { applyImport } from '../logic/apply';
import { findSku, setPrices, type Catalog, type PriceSet } from '../logic/catalog';
import { exportFile } from '../logic/export';
import { finishedStatus, type ImportRecord } from '../logic/imports';
import { toAmount } from '../logic/money';
import { BASE, SKU_ID, TIER, setCell, storeColumn, type PriceFile } from '../logic/price-file';
import { undoImport, undoSummary } from '../logic/undo';

const MINUTE = 60 * 1000;

type Edit = readonly [skuId: string, column: 'tier' | 'base' | string, before: number | string | null, after: number | string];

interface Past {
  readonly fileName: string;
  readonly start: number;
  readonly minutes: number;
  readonly edits: readonly Edit[];
  readonly refused?: readonly (readonly [skuId: string, column: string, value: string])[];
  readonly only?: readonly string[];
  readonly isUndone?: boolean;
}

const WEEKEND = ['SKU-2001', 'SKU-2002', 'SKU-2010', 'SKU-2013', 'SKU-2018', 'SKU-2021', 'SKU-2029', 'SKU-2034'];

const PAST: readonly Past[] = [
  {
    fileName: 'holiday-prices.csv', start: Date.UTC(2026, 11, 26, 8, 12), minutes: 1,
    edits: [['SKU-2008', 'base', 2200, 2500], ['SKU-2010', 'base', 1500, 1800], ['SKU-2013', 'base', 1500, 1800], ['SKU-2021', 'base', 3000, 3500], ['SKU-2023', 'base', 2400, 2800], ['SKU-2034', 'base', 500, 600]],
  },
  { fileName: 'export-reupload-no-edits.csv', start: Date.UTC(2027, 0, 8, 15, 31), minutes: 0, edits: [] },
  {
    fileName: 'tier-cleanup.csv', start: Date.UTC(2027, 0, 9, 9, 4), minutes: 1,
    edits: [['SKU-2027', 'tier', 'Everyday Flower', 'Summer Special'], ['SKU-2015', 'tier', 'Two for Eighty', 'House Pre-Roll']],
    refused: [['SKU-2020', TIER, 'Everyday Flower'], ['SKU-2023', TIER, 'Old Clearance'], ['SKU-2024', TIER, 'Old Clearance']],
  },
  {
    fileName: 'lookout-road-weekend.csv', start: Date.UTC(2027, 0, 11, 17, 20), minutes: 0, isUndone: true, only: WEEKEND,
    edits: WEEKEND.map((id, at) => [id, 'Lookout Road', null, [2800, 5200, 1600, 1600, 1900, 3200, 4600, 500][at]!] as const),
  },
  {
    fileName: 'winter-menu-refresh.csv', start: Date.UTC(2027, 0, 12, 11, 47), minutes: 1,
    edits: [['SKU-2002', 'base', 5200, 5500], ['SKU-2009', 'base', 4600, 4500], ['SKU-2009', 'Lookout Road', 4200, 4000], ['SKU-2018', 'base', 2400, 2200], ['SKU-2022', 'Weir Street', null, 6400], ['SKU-2029', 'base', 5200, 5000], ['SKU-2036', 'base', 2400, 2200], ['SKU-2036', 'Lookout Road', null, 2100]],
  },
];

const columnOf = (column: Edit[1]) => (column === 'tier' ? TIER : column === 'base' ? BASE : storeColumn(column));
const textOf = (value: number | string) => (typeof value === 'number' ? toAmount(value) : value);

function targetOf(catalog: Catalog, skuId: string, column: Edit[1]) {
  const productId = findSku(catalog, skuId)!.product.id;
  if (column === 'tier') return { productId };
  return column === 'base' ? { productId, skuId } : { productId, skuId, store: column };
}

const before = (catalog: Catalog, edits: readonly Edit[]) => setPrices(catalog, edits.map(([skuId, column, value]): PriceSet => ({ ...targetOf(catalog, skuId, column), value })));

function fileFor(catalog: Catalog, { fileName, edits, refused = [], only }: Past): PriceFile {
  const file = exportFile(catalog, fileName);
  const rows = file.rows.filter(({ cells }) => !only || only.includes(cells[SKU_ID]!));
  const keyOf = (skuId: string) => file.rows.find(({ cells }) => cells[SKU_ID] === skuId)!.key;
  const cells = edits.flatMap(([skuId, column, , after]) => {
    const skus = column === 'tier' ? findSku(catalog, skuId)!.product.skus.map(({ id }) => id) : [skuId];
    return skus.map((id) => [id, columnOf(column), textOf(after)] as const);
  });
  return [...cells, ...refused].reduce<PriceFile>((next, [skuId, column, value]) => setCell(next, keyOf(skuId), column, value), { ...file, rows });
}

function run(catalog: Catalog, past: Past, at: number): { catalog: Catalog; record: ImportRecord } {
  const file = fileFor(catalog, past);
  const result = applyImport(catalog, file);
  const end = past.start + past.minutes * MINUTE;
  const record: ImportRecord = {
    id: `past-${at}`, fileName: past.fileName, columns: file.columns, start: past.start, end,
    status: finishedStatus(result), processed: result.rows.length, rows: result.rows, changes: result.changes,
  };
  if (!past.isUndone) return { catalog: result.catalog, record };
  const undone = undoImport(result.catalog, result.changes);
  return { catalog: undone.catalog, record: { ...record, status: 'Undone', outcomes: undone.outcomes, details: undoSummary(Object.values(undone.outcomes)) } };
}

export function playPastImports(today: Catalog): { catalog: Catalog; imports: ImportRecord[] } {
  const start = PAST.filter(({ isUndone }) => !isUndone).toReversed().reduce((catalog, { edits }) => before(catalog, edits), today);
  return PAST.reduce(
    ({ catalog, imports }, past, at) => {
      const next = run(catalog, past, at);
      return { catalog: next.catalog, imports: [next.record, ...imports] };
    },
    { catalog: start, imports: [] as ImportRecord[] },
  );
}

