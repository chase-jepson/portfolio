import { CATALOG } from '../data/catalog';
import { playPastImports } from '../data/past-imports';
import { applyImport } from '../logic/apply';
import { setPrices, setTierActive, type Catalog } from '../logic/catalog';
import type { StatusFilter } from '../logic/export';
import { checkChosenFile, checkUploadedFile } from '../logic/file-check';
import { finishedStatus, isRunning, type ImportRecord } from '../logic/imports';
import { readPriceFile, type PriceFile, type RawFile } from '../logic/price-file';
import { checkRows, type RowProblem } from '../logic/row-check';
import { undoImport, undoSummary } from '../logic/undo';
import { say, type Message } from './toast';

const SECOND = 1000;
const START = Date.UTC(2027, 0, 14, 17, 42, 10);
const NEXT_MORNING = Date.UTC(2027, 0, 15, 9, 5, 0);

const MS = { checking: 500, uploading: 700, validating: 1100, exporting: 1300, importing: 650, undoing: 1300, looking: 700 };
const SAVE_STEPS = 3;

export interface Checked {
  readonly file: PriceFile;
  readonly problems: readonly RowProblem[];
  readonly fatal?: string;
}

export interface Rejection {
  readonly name: string;
  readonly message: string;
}

export type Upload =
  | { readonly phase: 'empty' }
  | { readonly phase: 'rejected'; readonly rejection: Rejection }
  | { readonly phase: 'checking' | 'uploading'; readonly raw: RawFile }
  | { readonly phase: 'ready'; readonly raw: RawFile; readonly wasReviewed?: boolean }
  | { readonly phase: 'validating'; readonly raw: RawFile }
  | { readonly phase: 'checked'; readonly raw: RawFile; readonly result: Checked; readonly rejection?: Rejection };

export type ImportView = 'results' | 'changes' | 'undo';

export interface Released {
  readonly now: number;
  readonly catalog: Catalog;
  readonly imports: readonly ImportRecord[];
  readonly upload: Upload;
  readonly tab: 'import' | 'history';
  readonly page?: { readonly id: string; readonly view: ImportView };
  readonly isLooking?: boolean;
  readonly dialog?: 'export' | 'import' | 'undo';
  readonly exportStage: 'pick' | 'making' | 'ready';
  readonly exportFilter: StatusFilter;
  readonly isNextDay: boolean;
  readonly toast?: Message;
}

export type ReleasedAction =
  | { type: 'choose'; raw: RawFile }
  | { type: 'remove-file' }
  | { type: 'validate' }
  | { type: 'back' }
  | { type: 'correct'; raw: RawFile }
  | { type: 'tab'; tab: Released['tab'] }
  | { type: 'dialog'; dialog?: Released['dialog'] }
  | { type: 'export-filter'; filter: StatusFilter }
  | { type: 'export' }
  | { type: 'start-import' }
  | { type: 'open'; id: string; view?: ImportView }
  | { type: 'view'; view: ImportView }
  | { type: 'next-day' }
  | { type: 'start-undo' }
  | { type: 'refresh' }
  | { type: 'tick' }
  | { type: 'dismiss' };

export const newReleased = (): Released => ({
  now: START,
  catalog: CATALOG,
  imports: playPastImports(CATALOG).imports,
  upload: { phase: 'empty' },
  tab: 'import',
  exportStage: 'pick',
  exportFilter: 'active',
  isNextDay: false,
});

const isMine = ({ id }: ImportRecord) => id.startsWith('import-');

export const myImport = ({ imports }: Released) => imports.find(isMine);
export const openImport = ({ imports, page }: Released) => page && imports.find(({ id }) => id === page.id);

function checkUpload(raw: RawFile, catalog: Catalog): Checked {
  const file = readPriceFile(raw);
  const fatal = checkUploadedFile({ ...file, isUtf16: raw.isUtf16 });
  return { file, fatal, problems: fatal ? [] : checkRows(file, catalog.stores) };
}

function correct(state: Released, raw: RawFile): Released {
  if (state.upload.phase !== 'checked') return state;
  const message = checkChosenFile(raw, state.catalog.stores);
  if (message) return { ...state, upload: { ...state.upload, rejection: { name: raw.name, message } } };
  return { ...state, upload: { phase: 'validating', raw } };
}

const BLOCKED = 'Another price update import is already in progress for this organization. Wait for it to finish before starting another import or undo.';

function startImport(state: Released): Released {
  if (state.upload.phase !== 'checked') return state;
  if (state.imports.some(isRunning)) return { ...state, dialog: undefined, toast: say(state.toast, BLOCKED) };
  const { file } = state.upload.result;
  const { rows, changes } = applyImport(state.catalog, file);
  const id = `import-${state.imports.filter(isMine).length + 1}`;
  const record: ImportRecord = { id, fileName: file.name, columns: file.columns, start: state.now, status: 'Pending', processed: 0, rows, changes };
  return { ...state, imports: [record, ...state.imports], upload: { phase: 'empty' }, dialog: undefined, tab: 'history', page: { id, view: 'results' }, toast: say(state.toast, 'Import started') };
}

const update = (state: Released, id: string, patch: Partial<ImportRecord>): readonly ImportRecord[] =>
  state.imports.map((record) => (record.id === id ? { ...record, ...patch } : record));

function goOnWithImport(state: Released, record: ImportRecord): Released {
  const total = record.rows.length;
  if (record.status === 'Pending') return { ...state, now: state.now + 2 * SECOND, imports: update(state, record.id, { status: 'Processing' }) };
  const now = state.now + 3 * SECOND;
  const processed = Math.min(total, record.processed + Math.ceil(total / SAVE_STEPS));
  if (processed < total) return { ...state, now, imports: update(state, record.id, { processed }) };
  const catalog = setPrices(state.catalog, record.changes.map(({ productId, skuId, store, imported }) => ({ productId, skuId, store, value: imported })));
  return { ...state, now, catalog, imports: update(state, record.id, { processed, status: finishedStatus(record), end: now }) };
}

function startUndo(state: Released): Released {
  const record = openImport(state);
  if (!record || state.imports.some(isRunning)) return { ...state, dialog: undefined, toast: say(state.toast, BLOCKED) };
  return { ...state, dialog: undefined, page: { id: record.id, view: 'results' }, imports: update(state, record.id, { status: 'Undoing', details: 'Undo requested' }), toast: say(state.toast, 'Undo started') };
}

function finishUndo(state: Released, record: ImportRecord): Released {
  const { catalog, outcomes } = undoImport(state.catalog, record.changes);
  const groups = Object.values(outcomes);
  const words = groups.some((group) => group !== 'reverts') ? 'Import undone. Some prices were left as they are.' : 'Import undone';
  return { ...state, now: state.now + 4 * SECOND, catalog, imports: update(state, record.id, { status: 'Undone', outcomes, details: undoSummary(groups) }), toast: say(state.toast, words) };
}

function nextDay(state: Released): Released {
  const edited = setPrices(state.catalog, [
    { productId: 'PRD-1001', skuId: 'SKU-2001', value: 3100 },
    { productId: 'PRD-1007', skuId: 'SKU-2017', store: 'Lookout Road', value: 3700 },
  ]);
  return { ...state, now: NEXT_MORNING, isNextDay: true, catalog: setTierActive(edited, 'Summer Special', false) };
}

export function releasedWait({ upload, dialog, exportStage, imports, isLooking }: Released): { key: string; ms: number } | undefined {
  if (upload.phase === 'checking' || upload.phase === 'uploading' || upload.phase === 'validating') return { key: upload.phase, ms: MS[upload.phase] };
  if (dialog === 'export' && exportStage === 'making') return { key: 'export', ms: MS.exporting };
  if (isLooking) return { key: 'looking', ms: MS.looking };
  const running = imports.find(isRunning);
  if (!running) return undefined;
  return { key: `${running.id} ${running.status} ${running.processed}`, ms: running.status === 'Undoing' ? MS.undoing : MS.importing };
}

function tick(state: Released): Released {
  const { upload } = state;
  if (upload.phase === 'checking') {
    const message = checkChosenFile(upload.raw, state.catalog.stores);
    return { ...state, upload: message ? { phase: 'rejected', rejection: { name: upload.raw.name, message } } : { phase: 'ready', raw: upload.raw } };
  }
  if (upload.phase === 'uploading') return { ...state, upload: { phase: 'validating', raw: upload.raw } };
  if (upload.phase === 'validating') return { ...state, upload: { phase: 'checked', raw: upload.raw, result: checkUpload(upload.raw, state.catalog) } };
  if (state.dialog === 'export' && state.exportStage === 'making') return { ...state, exportStage: 'ready' };
  if (state.isLooking) return { ...state, isLooking: false };
  const running = state.imports.find(isRunning);
  if (!running) return state;
  return running.status === 'Undoing' ? finishUndo(state, running) : goOnWithImport(state, running);
}

export function released(state: Released, action: ReleasedAction): Released {
  const { upload } = state;
  switch (action.type) {
    case 'choose':
      return { ...state, upload: { phase: 'checking', raw: action.raw } };
    case 'remove-file':
      return { ...state, upload: { phase: 'empty' } };
    case 'validate':
      return upload.phase === 'ready' ? { ...state, upload: { phase: 'uploading', raw: upload.raw } } : state;
    case 'back':
      return 'raw' in upload ? { ...state, upload: { phase: 'ready', raw: upload.raw, wasReviewed: true } } : state;
    case 'correct':
      return correct(state, action.raw);
    case 'tab':
      return { ...state, tab: action.tab, page: undefined, toast: undefined };
    case 'dialog':
      return { ...state, dialog: action.dialog, exportStage: 'pick' };
    case 'export-filter':
      return { ...state, exportFilter: action.filter };
    case 'export':
      return { ...state, exportStage: 'making' };
    case 'start-import':
      return startImport(state);
    case 'open':
      return { ...state, tab: 'history', page: { id: action.id, view: action.view ?? 'results' }, isLooking: action.view === 'undo', toast: undefined };
    case 'view':
      return state.page ? { ...state, page: { ...state.page, view: action.view }, isLooking: action.view === 'undo', toast: undefined } : state;
    case 'next-day':
      return state.isNextDay ? state : nextDay(state);
    case 'start-undo':
      return startUndo(state);
    case 'refresh':
      return { ...state, now: state.now + 5 * SECOND };
    case 'tick':
      return tick(state);
    case 'dismiss':
      return { ...state, toast: undefined };
  }
}
