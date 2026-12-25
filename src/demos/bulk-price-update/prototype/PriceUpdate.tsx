import { useDialog } from '../../kit/useDialog';
import { CATALOG } from '../data/catalog';
import { countRows, type StatusFilter } from '../logic/export';
import { DECEMBER_LAST_UPDATED, type December, type DecemberAction, type Log } from '../state/december';
import { Lucide } from './icons';
import { ProtoToast, SearchBox, Select } from './Shell';

type Do = (action: DecemberAction) => void;

const STEPS: readonly { title: string; lines: readonly (string | { text: string; look: 'is-in' | 'is-head' | 'is-flush' })[] }[] = [
  {
    title: 'Generate Your Price Update Export',
    lines: ['This exported file is the required template.', '• Do not add columns', '• Do not remove columns', '• Do not rename or modify any column headers', 'All columns must remain exactly as they appear in the export.', 'Any structural change will prevent the update from processing.'],
  },
  {
    title: 'Update the CSV in Excel or Google Sheets',
    lines: [
      'Only edit the fields listed below. Do not edit any other columns.', 'You may update:', '• Price Tier Name', '• Base Price', { text: '• Store Price', look: 'is-flush' }, { text: 'Store Price rules:', look: 'is-head' }, '• Enter either:',
      { text: '• A dollar amount including cents (example: 12.00)', look: 'is-in' }, { text: '• A Price Tier name', look: 'is-in' }, '• Each row may contain only one of the above — never both', { text: 'Price Tier rules:', look: 'is-head' },
      '• Price Tiers apply to the entire product', '• If using a Price Tier, the Price Tier Name must be repeated on every row for that product', '• Partial or mixed Price Tier application is not supported',
    ],
  },
  { title: 'Import the File', lines: ['• Click Choose File', '• Select your updated CSV', '• Click Import File', 'The system will automatically validate the file before processing.', 'If any errors are found, the import will not proceed.'] },
  { title: 'Review the History Tab', lines: ['• Use the History tab to track import status', '• All files are validated before processing begins', '• Only one file can be processed at a time'] },
];

const lineClass = (line: (typeof STEPS)[number]['lines'][number]) => (typeof line !== 'string' ? line.look : line.startsWith('•') ? 'is-bullet' : undefined);

function Steps() {
  return (
    <section class="p-card p-steps-card">
      <h2><Lucide name="upload" size={20} />Import Data — Price Updates</h2>
      <p>This import follows a strict, linear flow. Any deviation will cause the file to fail validation.</p>
      <ol class="p-steps" tabIndex={0} aria-label="The four steps">
        {STEPS.map(({ title, lines }, at) => (
          <li key={title}>
            <div class="p-step-head"><span>{at + 1}</span></div>
            <h3>{title}</h3>
            {lines.map((line) => {
              const text = typeof line === 'string' ? line : line.text;
              return <p key={text} class={lineClass(line)}>{text}</p>;
            })}
          </li>
        ))}
      </ol>
    </section>
  );
}

function Tiles({ act, onPick }: { act: Do; onPick: () => void }) {
  return (
    <div class="p-tiles">
      <button type="button" class="p-card p-tile" onClick={() => act({ type: 'open-export' })}>
        <b>Generate Price Update Export</b>
        <span class="p-drop"><i><Lucide name="upload" size={20} /></i><span><b>Click to generate export</b></span></span>
      </button>
      <div class="p-card p-tile">
        <b>Choose File to Import *<em>*</em></b>
        <button type="button" class="p-drop" onClick={onPick}><i><Lucide name="upload" size={20} /></i><span><b>Choose file</b> <span>Supported format csv. Max file size 10 MB.</span></span></button>
      </div>
    </div>
  );
}

const FILTER_NAMES: readonly (readonly [StatusFilter, string])[] = [['active', 'Active'], ['inactive', 'Inactive'], ['all', 'All']];

function ExportWindow({ state, act, onExport }: { state: December; act: Do; onExport: (filter: StatusFilter) => void }) {
  const close = () => act({ type: 'close-export' });
  const dialog = useDialog({ isOpen: state.isExporting, onClose: close });
  return (
    <dialog {...dialog} class="p-dialog" aria-labelledby="p-export-title">
      {state.isExporting && (
        <>
          <h2 id="p-export-title">Generate Price Update Export</h2>
          <button type="button" class="p-dialog-x" aria-label="Close" onClick={close}><Lucide name="close" /></button>
          <p>Select which Product Statuses you would like included in the export.</p>
          <div class="p-field">
            <span aria-hidden="true">Status</span>
            <Select label="Status" value={state.filter} options={FILTER_NAMES.map(([id, name]) => [id, `${name} (${countRows(CATALOG, id)} rows)`] as const)} onChange={(value) => act({ type: 'filter', filter: value as StatusFilter })} />
          </div>
          <div class="p-dialog-foot">
            <button type="button" class="p-btn p-btn--line" onClick={close}>Cancel</button>
            <button type="button" class="p-btn p-btn--main" onClick={() => onExport(state.filter)}>Export</button>
          </div>
        </>
      )}
    </dialog>
  );
}

const ROW_COLUMNS = ['Row Number', 'Error Message', 'ImportProductReference', 'TreezProductId', 'ImportVariantReference', 'TreezVariantId', 'Name', 'Label Printer', 'UoM', 'Liquid Volume UoM', 'Amount'];

function OpenLog({ log, search, act }: { log: Log; search: string; act: Do }) {
  const words = search.trim().toLowerCase();
  const rows = log.rows.filter((row) => `${row.name} ${row.productId} ${row.productRef}`.toLowerCase().includes(words));
  const facts = [['User', log.user], ['Start', log.start], ['Complete', log.complete], ['Status', log.status], ['Processed', `${log.processed} / ${log.total}`]];
  return (
    <section class="p-open" aria-label={`Selected import: ${log.fileName}`}>
      <div class="p-open-head">
        <h3>Selected Import: {log.fileName}</h3>
        <button type="button" class="p-btn p-btn--ghost" aria-label="Close" onClick={() => act({ type: 'open' })}><Lucide name="close" /></button>
      </div>
      <dl class="p-facts">{facts.map(([name, value]) => <div key={name}><dt>{name}:</dt> <dd>{value}</dd></div>)}</dl>
      <div class="p-open-tools">
        <span>Last Updated {DECEMBER_LAST_UPDATED}</span>
        <div><Lucide name="refresh" /><SearchBox class="p-search--256" label="Search the rows of this file" value={search} onChange={(value) => act({ type: 'search-rows', value })} /></div>
      </div>
      <div class="p-table-box" tabIndex={0} role="region" aria-label="Rows of the file">
        <table class="p-table p-table--small p-table--rows">
          <thead><tr>{ROW_COLUMNS.map((name) => <th key={name} scope="col">{name}</th>)}</tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.row}>
                <td>{row.row}</td><td class="p-red">{row.error}</td><td>{row.productRef}</td><td>{row.productId}</td><td>{row.variantRef}</td><td>{row.variantId}</td><td>{row.name}</td><td>{row.printer}</td><td>{row.uom}</td><td /><td>{row.amount}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr class="p-none"><td colSpan={11}>No data available</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const LOG_COLUMNS = ['File Name', 'User Name', 'Start Time ↓', 'Complete Time', 'Status', 'Total Records', 'Processed'];

function History({ state, act }: { state: December; act: Do }) {
  const words = state.search.trim().toLowerCase();
  const logs = state.logs.filter(({ fileName, user }) => `${fileName} ${user}`.toLowerCase().includes(words));
  const open = state.logs.find(({ id }) => id === state.openId);
  return (
    <div class="p-history">
      {open && <OpenLog key={open.id} log={open} search={state.rowSearch} act={act} />}
      <div class="p-history-tools">
        <span>{logs.length} Import Logs</span>
        <SearchBox class="p-search--256" label="Search the import logs" value={state.search} onChange={(value) => act({ type: 'search', value })} />
      </div>
      <div class="p-table-box" tabIndex={0} role="region" aria-label="Import logs">
        <table class="p-table p-table--small p-table--logs">
          <thead><tr>{LOG_COLUMNS.map((name) => <th key={name} scope="col">{name}</th>)}</tr></thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id} onClick={() => act({ type: 'open', id: log.id })}>
                <td><button type="button" class="p-link">{log.fileName}</button></td><td>{log.user}</td><td>{log.start}</td><td>{log.complete}</td><td>{log.status}</td><td>{log.total}</td><td>{log.processed}</td>
              </tr>
            ))}
            {logs.length === 0 && <tr class="p-none"><td colSpan={7}>No data available</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const TABS = [['import', 'Import'], ['history', 'History']] as const;

export function PriceUpdate({ state, act, onPick, onExport }: { state: December; act: Do; onPick: () => void; onExport: (filter: StatusFilter) => void }) {
  return (
    <>
      <nav class="p-subtabs" aria-label="Price Update">
        {TABS.map(([id, name]) => <button key={id} type="button" aria-current={state.tab === id ? 'page' : undefined} onClick={() => act({ type: 'tab', tab: id })}>{name}</button>)}
      </nav>
      {state.tab === 'import' ? (
        <>
          <Steps />
          <Tiles act={act} onPick={onPick} />
        </>
      ) : (
        <History state={state} act={act} />
      )}
      <ExportWindow state={state} act={act} onExport={onExport} />
      <ProtoToast message={state.toast} onClose={() => act({ type: 'dismiss' })} />
    </>
  );
}
