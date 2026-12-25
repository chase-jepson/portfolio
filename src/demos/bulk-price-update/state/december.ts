import { CATALOG } from '../data/catalog';
import { checkChosenFile } from '../logic/file-check';
import { PRODUCT_ID, SKU_ID, SKU_NAME, readPriceFile, splitPriceFile, type RawFile } from '../logic/price-file';
import { checkRows, type RowProblem } from '../logic/row-check';
import type { StatusFilter } from '../logic/export';
import { say, type Message } from './toast';

const MAX_BYTES = 10 * 1024 * 1024;
const CHECK_MS = 1600;
export const DECEMBER_LAST_UPDATED = '12/19/2025, 09:47';

export interface LogRow {
  readonly row: number;
  readonly error: string;
  readonly productRef: string;
  readonly productId: string;
  readonly variantRef: string;
  readonly variantId: string;
  readonly name: string;
  readonly printer: string;
  readonly uom: string;
  readonly amount: string;
}

export interface Log {
  readonly id: string;
  readonly fileName: string;
  readonly user: string;
  readonly start: string;
  readonly complete: string;
  readonly status: 'Completed' | 'In Progress' | 'Failed';
  readonly total: number;
  readonly processed: number;
  readonly rows: readonly LogRow[];
}

export interface December {
  readonly tab: 'import' | 'history';
  readonly isExporting: boolean;
  readonly filter: StatusFilter;
  readonly logs: readonly Log[];
  readonly openId?: string;
  readonly search: string;
  readonly rowSearch: string;
  readonly running?: { readonly id: string; readonly raw: RawFile };
  readonly uploads: number;
  readonly toast?: Message;
}

export type DecemberAction =
  | { type: 'tab'; tab: December['tab'] }
  | { type: 'open-export' }
  | { type: 'close-export' }
  | { type: 'filter'; filter: StatusFilter }
  | { type: 'exported' }
  | { type: 'choose'; raw: RawFile }
  | { type: 'open'; id?: string }
  | { type: 'open-mine' }
  | { type: 'search'; value: string }
  | { type: 'search-rows'; value: string }
  | { type: 'tick' }
  | { type: 'dismiss' };

const NO_ROW = { row: 1, error: '', productRef: '', productId: '', variantRef: '', variantId: '', name: '', printer: '', uom: 'grams', amount: '' };

const SAMPLE_LOGS: readonly Log[] = [
  {
    id: 'log-1', fileName: 'Price_Update_Export_1.csv', user: 'Nora Bellamy', start: '08/19/2025, 10:23 AM', complete: '08/19/2025, 10:24 AM', status: 'Completed', total: 998, processed: 998,
    rows: [
      { ...NO_ROW, row: 1, error: 'defaultPrices/base must', productId: 'PRD-1031', name: 'Test Null Price Import', amount: '2' },
      { ...NO_ROW, row: 2, productRef: 'REF-001', productId: 'PRD-1032', variantRef: 'VAR-001', variantId: 'TV-001', name: 'Premium Flower 3.5g', printer: 'Label A', amount: '35' },
    ],
  },
  {
    id: 'log-2', fileName: 'Price_Update_Export_2.csv', user: 'Wes Ambrose', start: '08/19/2025, 10:21 AM', complete: '08/19/2025, 10:23 AM', status: 'Completed', total: 1337, processed: 1337,
    rows: [{ ...NO_ROW, productRef: 'REF-002', productId: 'PRD-1033', variantRef: 'VAR-002', variantId: 'TV-002', name: 'Concentrate 1g', printer: 'Label B', amount: '50' }],
  },
  { id: 'log-3', fileName: 'Price_Update_Export_3.csv', user: 'Juno Alvar', start: '08/19/2025, 10:20 AM', complete: '08/19/2025, 10:21 AM', status: 'Completed', total: 1337, processed: 1337, rows: [] },
  { id: 'log-4', fileName: 'Price_Update_Export_4.csv', user: 'Inez Fairweather', start: '08/19/2025, 10:20 AM', complete: '--', status: 'In Progress', total: 75, processed: 75, rows: [] },
];

export const DECEMBER: December = { tab: 'import', isExporting: false, filter: 'active', logs: SAMPLE_LOGS, search: '', rowSearch: '', uploads: 0 };

const ERROR_WORDS: Record<RowProblem['rule'], string> = {
  id: 'treezVariantId must',
  'tier-removal': 'defaultPrices/tier must',
  'base-price': 'defaultPrices/base must',
  'store-price': 'storePrices/price must',
  duplicate: 'treezVariantId must',
  'tier-conflict': 'defaultPrices/tier must',
};

function failedRows(raw: RawFile): { rows: LogRow[]; isRefused: boolean } {
  if (checkChosenFile(raw, CATALOG.stores)) return { rows: [], isRefused: true };
  const file = readPriceFile(raw);
  const seen = new Map(checkRows(file, CATALOG.stores).map((problem) => [problem.key, problem]));
  const rows = [...seen.values()].map(({ key, row, rule }): LogRow => {
    const { cells } = file.rows.find((each) => each.key === key)!;
    return { ...NO_ROW, row, error: ERROR_WORDS[rule], productId: cells[PRODUCT_ID]!, variantId: cells[SKU_ID]!, name: cells[SKU_NAME] ?? '', uom: cells.UoM ?? '', amount: cells.Amount ?? '' };
  });
  return { rows, isRefused: false };
}

function choose(state: December, raw: RawFile): December {
  if (raw.size > MAX_BYTES) return { ...state, toast: say(state.toast, 'File size exceeds 10 MB limit', true) };
  if (!raw.name.endsWith('.csv')) return { ...state, toast: say(state.toast, 'Only CSV files are supported', true) };
  const uploads = state.uploads + 1;
  const total = splitPriceFile(raw.text).filled.length;
  const log: Log = { id: `upload-${uploads}`, fileName: raw.name, user: 'You', start: '12/19/2025, 09:47 AM', complete: '--', status: 'In Progress', total, processed: 0, rows: [] };
  return { ...state, uploads, logs: [log, ...state.logs], openId: undefined, search: '', running: { id: log.id, raw }, toast: say(state.toast, `File "${raw.name}" uploaded successfully`) };
}

function finish(state: December): December {
  if (!state.running) return state;
  const { id, raw } = state.running;
  const { rows, isRefused } = failedRows(raw);
  const isFailed = isRefused || rows.length > 0;
  const logs = state.logs.map((log): Log => (log.id === id ? { ...log, complete: '12/19/2025, 09:48 AM', status: isFailed ? 'Failed' : 'Completed', processed: isFailed ? 0 : log.total, rows } : log));
  return { ...state, logs, running: undefined };
}

export const myLog = ({ logs, uploads }: December) => (uploads > 0 ? logs[0] : undefined);

export const decemberWait = ({ running }: December) => (running ? { key: running.id, ms: CHECK_MS } : undefined);

export function december(state: December, action: DecemberAction): December {
  switch (action.type) {
    case 'tab':
      return { ...state, tab: action.tab, openId: undefined };
    case 'open-export':
      return { ...state, isExporting: true };
    case 'close-export':
      return { ...state, isExporting: false };
    case 'filter':
      return { ...state, filter: action.filter };
    case 'exported':
      return { ...state, isExporting: false, toast: say(state.toast, 'Export generated successfully') };
    case 'choose':
      return choose(state.running ? finish(state) : state, action.raw);
    case 'open':
      return { ...state, openId: action.id, rowSearch: '' };
    case 'open-mine':
      return { ...state, tab: 'history', search: '', openId: myLog(state)?.id, rowSearch: '' };
    case 'search':
      return { ...state, search: action.value };
    case 'search-rows':
      return { ...state, rowSearch: action.value };
    case 'tick':
      return finish(state);
    case 'dismiss':
      return { ...state, toast: undefined };
  }
}
