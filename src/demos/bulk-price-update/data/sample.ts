import { BASE, SKU_ID, TIER, storeColumn, removeRow, setCell, type PriceFile, type RawFile } from '../logic/price-file';
import text from './january-prices.csv?raw';

const bytes = (words: string) => new TextEncoder().encode(words).length;

export const SAMPLE: RawFile = { name: 'january-prices.csv', size: bytes(text), text };

export const EXCEL: RawFile = { name: 'january-prices.xlsx', size: 11_264, text: '' };

const CELL_FIXES = [
  { skuId: 'SKU-2007', column: TIER, wrong: 'Everyday Flower', right: 'Top Shelf Flower' },
  { skuId: 'SKU-2008', column: BASE, wrong: '$24.00', right: '24.00' },
  { skuId: 'SKU-2017', column: storeColumn('Weir Street'), wrong: '36.555', right: '36.55' },
];
const TWICE = 'SKU-2013';

const isSku = (skuId: string) => ({ cells }: PriceFile['rows'][number]) => cells[SKU_ID] === skuId;

export function fixSample(file: PriceFile): PriceFile {
  const copies = file.rows.filter(isSku(TWICE));
  const single = copies.length > 1 ? copies.slice(1).reduce((next, { key }) => removeRow(next, key), file) : file;
  return CELL_FIXES.reduce((next, { skuId, column, wrong, right }) => {
    const row = next.rows.find(isSku(skuId));
    return row?.cells[column] === wrong ? setCell(next, row.key, column, right) : next;
  }, single);
}
