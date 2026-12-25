import type { Catalog } from '../logic/catalog';
import { exportCsv, type StatusFilter } from '../logic/export';
import type { RawFile } from '../logic/price-file';

const MOST_BYTES = 100 * 1024 * 1024;
const isUtf16 = ([first, second]: Uint8Array) => (first === 0xff && second === 0xfe) || (first === 0xfe && second === 0xff);

export async function readFile(file: File): Promise<RawFile> {
  const { name, size } = file;
  if (size > MOST_BYTES) return { name, size, text: '' };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isWide = isUtf16(bytes);
  const encoding = !isWide ? 'utf-8' : bytes[0] === 0xff ? 'utf-16le' : 'utf-16be';
  return { name, size, text: new TextDecoder(encoding).decode(bytes), isUtf16: isWide };
}

export function downloadPrices(catalog: Catalog, filter: StatusFilter, now: number) {
  const stamp = new Date(now).toISOString().slice(0, 19).replace(/\D/g, '');
  const url = URL.createObjectURL(new Blob([exportCsv(catalog, filter)], { type: 'text/csv' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: `wickerby_pricing_${filter}_${stamp}.csv` });
  link.click();
  URL.revokeObjectURL(url);
}
