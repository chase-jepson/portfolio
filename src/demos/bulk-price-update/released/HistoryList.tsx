import { useState } from 'preact/hooks';
import { Button } from '../../kit/Button';
import { AppliedFilter, Filter } from '../../kit/Filters';
import { IconUndo } from '../../kit/icons-controls';
import { RowMenu } from '../../kit/Menu';
import { Search } from '../../kit/Search';
import type { Column } from '../../kit/Table';
import { errorCount, undoState, type ImportRecord } from '../logic/imports';
import { showTime } from '../logic/time';
import type { Released, ReleasedAction } from '../state/released';
import { StatusChip } from './StatusChip';
import { PagedTable } from './tables';

const STATUSES = ['Pending', 'Validating', 'Processing', 'Completed', 'Completed with Errors', 'Failed', 'Undoing', 'Undone'];

function menuState(record: ImportRecord, { imports, now }: Released) {
  const state = undoState(record, imports, now);
  return record.changes.length === 0 && !state.isHidden && now - record.end! < 7 * 24 * 60 * 60 * 1000 ? {} : state;
}

function columnsFor(state: Released, act: (action: ReleasedAction) => void): Column<ImportRecord>[] {
  return [
    {
      key: 'menu', label: 'Actions', isLabelHidden: true, width: 56, phone: 'corner',
      cell: (record) => {
        const { isHidden, reason } = menuState(record, state);
        if (isHidden) return null;
        return <RowMenu label={`Actions for ${record.fileName}`} items={[{ id: 'undo', label: reason ? `Undo Import: ${reason}` : 'Undo Import', icon: <IconUndo />, isDisabled: Boolean(reason) }]} onSelect={() => act({ type: 'open', id: record.id, view: 'undo' })} />;
      },
    },
    { key: 'name', label: 'File Name', width: 240, overflow: 'cut', phone: 'title', cell: (record) => <button type="button" class="r-link" onClick={() => act({ type: 'open', id: record.id })}>{record.fileName}</button> },
    { key: 'start', label: 'Start Time', width: 190, cell: ({ start }) => showTime(start) },
    { key: 'end', label: 'Complete Time', width: 190, cell: ({ end }) => (end ? showTime(end) : '--') },
    { key: 'status', label: 'Status', width: 200, cell: ({ status }) => <StatusChip status={status} /> },
    { key: 'details', label: 'Details', width: 240, overflow: 'cut', cell: ({ details }) => (details ? <span title={details}>{details}</span> : null) },
    { key: 'total', label: 'Total Records', width: 140, align: 'end', cell: ({ rows }) => rows.length },
    { key: 'processed', label: 'Processed', width: 140, align: 'end', cell: ({ processed }) => processed },
    { key: 'errors', label: 'Errors', width: 140, align: 'end', cell: errorCount },
  ];
}

export function HistoryList({ state, act }: { state: Released; act: (action: ReleasedAction) => void }) {
  const [chosen, setChosen] = useState<readonly string[]>([]);
  const [search, setSearch] = useState('');
  const words = search.trim().toLowerCase();
  const shown = state.imports.filter(({ fileName, status }) => fileName.toLowerCase().includes(words) && (chosen.length === 0 || chosen.includes(status)));
  return (
    <div class="r-page">
      <div class="r-filters">
        <Filter label="Status" height={32} options={STATUSES} chosen={chosen} onChange={setChosen} />
        {chosen.map((status) => <AppliedFilter key={status} label={status} onRemove={() => setChosen(chosen.filter((each) => each !== status))} />)}
      </div>
      <div class="r-tools">
        <div class="r-count"><b>{shown.length} Import {shown.length === 1 ? 'Log' : 'Logs'}</b></div>
        <Search label="Search imports" isWide value={search} onChange={setSearch} />
      </div>
      <PagedTable label="Import history" columns={columnsFor(state, act)} rows={shown} rowKey={({ id }) => id} rowName={({ fileName }) => fileName} empty="No imports match your filters." />
      {shown.length === 0 && <Button look="text" onClick={() => { setChosen([]); setSearch(''); }}>Clear</Button>}
    </div>
  );
}
