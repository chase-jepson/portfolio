import { BASE, PRODUCT_ID, REFERENCE, SKU_ID, TIER, splitPriceFile, storeColumn, type RawFile } from './price-file';

const MAX_BYTES = 100 * 1024 * 1024;
const STORE_COLUMN = / - Price$/;
const IDS = [PRODUCT_ID, SKU_ID];

const NOT_COMMAS = 'The file is not comma-separated. Save it as CSV (comma delimited) and choose it again.';
const hasOtherSeparator = (text: string) => /^[^,\r\n]*[;\t|][^,\r\n]*(?:[\r\n]|$)/.test(text);

const typeOf = (name: string) => (name.includes('.') ? name.slice(name.lastIndexOf('.')).toLowerCase() : 'unknown');
const isStoreColumn = (column: string) => STORE_COLUMN.test(column);

function checkHeaders(head: readonly string[], stores: readonly string[]): string | undefined {
  const missing = IDS.filter((column) => !head.includes(column));
  if (missing.length > 0) return `The file is missing required columns: ${missing.join(', ')}.`;
  if (!head.some((column) => column === TIER || column === BASE || isStoreColumn(column))) return 'The file has no price columns, so there is nothing to import.';
  const repeated = head.find((column, at) => column !== '' && head.indexOf(column) !== at);
  if (repeated) return `The file has more than one ${repeated} column.`;
  const known = stores.map(storeColumn);
  const unknown = head.filter((column) => isStoreColumn(column) && !known.includes(column));
  if (unknown.length > 0) return `The file has price columns for stores this organization doesn't have: ${unknown.join(', ')}. Export a fresh file and copy your changes into it.`;
  return undefined;
}

export function checkChosenFile({ name, size, text, isUtf16 }: RawFile, stores: readonly string[]): string | undefined {
  if (size > MAX_BYTES) return 'File is too large (max 100 MB)';
  if (typeOf(name) !== '.csv') return `File type ${typeOf(name)} is not allowed`;
  const { columns: head, filled, problem, isBroken } = splitPriceFile(text);
  if (isBroken) return hasOtherSeparator(text) ? NOT_COMMAS : problem;
  if (head.every((cell) => cell === '')) return 'The file is empty.';
  if (head.length === 1 && /[;\t|]/.test(head[0]!)) return NOT_COMMAS;
  const headerProblem = checkHeaders(head, stores);
  if (headerProblem) return headerProblem;
  if (!isUtf16 && filled.length === 0) return 'The file has no rows below the column headers.';
  return problem;
}

export function checkUploadedFile({ columns, isUtf16 }: { columns: readonly string[]; isUtf16?: boolean }): string | undefined {
  if (isUtf16) return 'The file is UTF-16; save it as CSV UTF-8 and upload it again';
  const known = [...IDS, ...REFERENCE, TIER, BASE, 'Custom Subcategory'];
  const unknown = columns.filter((column) => !known.includes(column) && !isStoreColumn(column));
  return unknown.length > 0 ? `CSV column header(s) "${unknown.join('", "')}" do not map to a known schema property` : undefined;
}
