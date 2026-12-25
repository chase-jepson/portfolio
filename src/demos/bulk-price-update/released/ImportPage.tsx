import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { Alert } from '../../kit/Alert';
import { Button, IconButton } from '../../kit/Button';
import { AppliedFilter, Filter } from '../../kit/Filters';
import { IconChevronRight, IconProgressActivity, IconSync } from '../../kit/icons-controls';
import type { Column } from '../../kit/Table';
import { Tabs } from '../../kit/Tabs';
import { Tooltip } from '../../kit/Tooltip';
import type { RowResult } from '../logic/apply';
import { errorCount, failureNote, flaggedRows, isRunning, rowState, undoState, type ImportRecord } from '../logic/imports';
import { SKU_NAME } from '../logic/price-file';
import { showTime, showUpdated } from '../logic/time';
import type { ImportView, Released, ReleasedAction } from '../state/released';
import { PriceChanges } from './PriceChanges';
import { StatusChip } from './StatusChip';
import { PagedTable, Tools, fileColumns, useTools } from './tables';

type Do = (action: ReleasedAction) => void;

interface CrumbsProps {
  steps: readonly { label: string; onOpen?: () => void }[];
}

export const Crumbs = ({ steps }: CrumbsProps) => (
  <nav class="r-crumbs" aria-label="Breadcrumb">
    <ol>
      {steps.map(({ label, onOpen }, at) => (
        <li key={label}>
          {at > 0 && <IconChevronRight size={18} />}
          {onOpen ? <button type="button" onClick={onOpen}>{label}</button> : <span aria-current="page">{label}</span>}
        </li>
      ))}
    </ol>
  </nav>
);

export const Updated = ({ now, isBusy, act }: { now: number; isBusy: boolean; act: Do }) => (
  <div class="r-updated">
    <span>Last Updated {showUpdated(now)}</span>
    <IconButton isGreen label="Refresh" onClick={() => act({ type: 'refresh' })}><IconSync size={18} class={isBusy ? 'r-spin' : undefined} /></IconButton>
  </div>
);

function UndoButton({ record, state, act }: { record: ImportRecord; state: Released; act: Do }) {
  const { isHidden, reason } = undoState(record, state.imports, state.now);
  if (record.status === 'Undoing') return <span class="r-undoing">Undo in progress</span>;
  if (isHidden) return null;
  if (reason) return <Tooltip text={reason}><Button look="outline" aria-disabled="true" class="r-off">Undo Import</Button></Tooltip>;
  return <Button look="outline" onClick={() => act({ type: 'view', view: 'undo' })}>Undo Import</Button>;
}

function Header({ record, state, act }: { record: ImportRecord; state: Released; act: Do }) {
  const facts: [string, ComponentChildren][] = [
    ['Start Time', showTime(record.start)],
    ['Complete Time', record.end ? showTime(record.end) : '--'],
    ['Total Records', record.rows.length],
    ['Processed', record.processed],
    ['Errors', errorCount(record)],
  ];
  return (
    <header class="r-head">
      <Crumbs steps={[{ label: 'History', onOpen: () => act({ type: 'tab', tab: 'history' }) }, { label: record.fileName }]} />
      <div class="r-title">
        <h2>{record.fileName}</h2>
        <StatusChip status={record.status} />
        <div class="r-title__end">
          <Updated now={state.now} isBusy={isRunning(record)} act={act} />
          <UndoButton record={record} state={state} act={act} />
        </div>
      </div>
      {record.details && <p class="r-details">{record.details}</p>}
      <dl class="r-facts">{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
    </header>
  );
}

const EMPTY = { waiting: 'No data available yet. Rows appear as the import processes.', search: 'No rows match your search.' };

function ImportResults({ record }: { record: ImportRecord }) {
  const tools = useTools();
  const [status, setStatus] = useState<string>();
  const note = failureNote(record);
  const hasPartial = flaggedRows(record).partial.length > 0;
  const done = record.rows.slice(0, record.processed);
  const good = record.status === 'Undone' ? 'Undone' : 'Success';
  const rows = done.filter((row) => (!status || (status === 'Error' ? Boolean(row.message) : rowState(record, row) === status)) && [...Object.values(row.cells), row.message].join(' ').toLowerCase().includes(tools.words));
  const columns: Column<RowResult>[] = [
    { key: 'row', label: 'Row', width: 80, isPinned: true, phone: 'corner', cell: ({ row }) => <><span class="r-phone-only">Row </span>{row}</> },
    { key: 'name', label: 'SKU Name', width: 220, isPinned: true, overflow: 'cut', phone: 'title', cell: ({ cells }) => cells[SKU_NAME] },
    { key: 'status', label: 'Status', width: 100, isPinned: true, cell: (row) => <span class={row.message ? 'r-red' : undefined}>{rowState(record, row)}</span> },
    { key: 'message', label: 'Error Message', width: 280, overflow: 'wrap', cell: ({ message }) => (message ? <span class="r-red">{message}</span> : null) },
    ...fileColumns<RowResult>(record.columns, ({ cells }) => cells, tools.isAll),
  ];
  return (
    <>
      {isRunning(record) && record.status !== 'Undoing' && <p class="r-running" role="status"><IconProgressActivity class="r-spin" />Processing · {record.processed} of {record.rows.length} rows</p>}
      {note && !isRunning(record) && record.status !== 'Undone' && status !== 'Error' && (
        <Alert color="yellow" title={note.title} action={<Button look="text" size="small" onClick={() => setStatus('Error')}>{hasPartial ? 'Show Rows With Errors' : 'Show Failed Rows'}</Button>}>{note.text}</Alert>
      )}
      <div class="r-filters">
        <Filter label="Status" height={32} options={[good, isRunning(record) ? 'Pending' : 'Not processed', 'Error']} chosen={status ? [status] : []} onChange={(chosen) => setStatus(chosen.find((each) => each !== status))} />
        {status && <AppliedFilter label={status} onRemove={() => setStatus(undefined)} />}
      </div>
      <Tools tools={tools} searchLabel="Search rows"><b>{rows.length === done.length ? `${done.length} rows` : `${rows.length} of ${done.length} rows`}</b></Tools>
      <PagedTable label="Import results" columns={columns} rows={rows} rowKey={({ row }) => String(row)} rowName={({ cells }) => cells[SKU_NAME] ?? ''} empty={done.length === 0 ? EMPTY.waiting : EMPTY.search} />
    </>
  );
}

const VIEWS = [{ id: 'results', label: 'Import Results' }, { id: 'changes', label: 'Price Changes' }];

export function ImportPage({ record, state, act }: { record: ImportRecord; state: Released; act: Do }) {
  const view = state.page!.view;
  const hasChanges = record.changes.length > 0 && record.end !== undefined;
  return (
    <div class="r-page">
      <Header record={record} state={state} act={act} />
      {hasChanges && <div class="r-views"><Tabs label="Parts of this import" tabs={VIEWS} value={view} onChange={(id) => act({ type: 'view', view: id as ImportView })} /></div>}
      {hasChanges && view === 'changes' ? <PriceChanges key="changes" record={record} catalog={state.catalog} /> : <ImportResults key="results" record={record} />}
    </div>
  );
}
