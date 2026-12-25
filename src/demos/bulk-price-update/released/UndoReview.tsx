import { IconProgressActivity } from '../../kit/icons-controls';
import { useState } from 'preact/hooks';
import { Button } from '../../kit/Button';
import { AppliedFilter, Filter } from '../../kit/Filters';
import type { ImportRecord } from '../logic/imports';
import { countGroups, undoGroup, type UndoGroup } from '../logic/undo';
import type { Released, ReleasedAction } from '../state/released';
import { Crumbs, Updated } from './ImportPage';
import { changeColumns, matchesWords } from './PriceChanges';
import { PagedTable, Tools, useTools } from './tables';

const GROUPS: Record<UndoGroup, { label: string; text: string; whileFiltering: string }> = {
  reverts: { label: 'Will Revert', text: 'Each price goes back to what it was before the import.', whileFiltering: 'prices will be reverted' },
  changed: { label: 'Changed Since Import', text: 'These prices were changed after the import, so the undo leaves them as they are.', whileFiltering: 'prices changed after the import' },
  'tier-gone': { label: 'Tier unavailable', text: 'These prices were on a price tier that is now deleted or inactive, so the undo leaves them as they are.', whileFiltering: 'prices on a deleted or inactive price tier' },
};
const ORDER = ['reverts', 'changed', 'tier-gone'] as const;

function GroupTable({ record, catalog, group }: { record: ImportRecord; catalog: Released['catalog']; group: UndoGroup }) {
  const tools = useTools();
  const [stores, setStores] = useState<readonly string[]>([]);
  const all = record.changes.filter((change) => undoGroup(catalog, change) === group);
  const rows = all.filter((change) => (stores.length === 0 || stores.includes(change.store ?? '')) && matchesWords(change, tools.words));
  const { text, whileFiltering } = GROUPS[group];
  return (
    <>
      <div class="r-filters">
        <Filter label="Store" height={32} options={catalog.stores} chosen={stores} onChange={setStores} />
        {stores.map((name) => <AppliedFilter key={name} label={name} onRemove={() => setStores(stores.filter((each) => each !== name))} />)}
      </div>
      <Tools tools={tools} searchLabel="Search prices">{rows.length < all.length ? <b>{rows.length} of {all.length} {whileFiltering}</b> : text}</Tools>
      <PagedTable label={GROUPS[group].label} columns={changeColumns(catalog, group === 'reverts' ? ['now', 'after'] : ['before', 'imported', 'now'], tools.isAll)} rows={rows} rowKey={({ id }) => id} rowName={({ sku }) => sku} empty={all.length === 0 ? 'No prices in this group.' : 'No prices match your filters.'} />
    </>
  );
}

export function UndoReview({ record, state, act }: { record: ImportRecord; state: Released; act: (action: ReleasedAction) => void }) {
  const { catalog, now, isLooking: isChecking = false } = state;
  const [asked, setAsked] = useState<UndoGroup>();
  const counts = countGroups(record.changes.map((change) => undoGroup(catalog, change)));
  const shown = ORDER.filter((group) => group !== 'tier-gone' || counts[group] > 0);
  const group = asked ?? ORDER.find((each) => counts[each] > 0) ?? 'reverts';
  const hasNothing = record.changes.length === 0;
  const isOff = isChecking || hasNothing;
  return (
    <div class="r-page r-undo">
      <Crumbs steps={[{ label: 'History', onOpen: () => act({ type: 'tab', tab: 'history' }) }, { label: record.fileName, onOpen: () => act({ type: 'view', view: 'results' }) }, { label: 'Undo' }]} />
      <div class="r-title">
        <h2>Undo {record.fileName}</h2>
        <div class="r-title__end"><Updated now={now} isBusy={isChecking} act={act} /></div>
      </div>
      <p class="r-note">Review what this undo will change before confirming. Prices that changed after the import are left as they are.</p>
      {isChecking && <div class="r-wait" role="status"><IconProgressActivity size={40} class="r-spin" />Checking which prices can be reverted...</div>}
      {!isChecking && hasNothing && <p class="r-none">This import didn't change any prices, so there is nothing to undo.</p>}
      {!isChecking && !hasNothing && (
        <>
          <div class="r-groups k-tabs k-tabs--pill" role="group" aria-label="What the undo does">
            {shown.map((id) => <button key={id} type="button" class="k-tab" aria-pressed={id === group} disabled={counts[id] === 0} onClick={() => setAsked(id)}>{GROUPS[id].label} ({counts[id]})</button>)}
          </div>
          <GroupTable key={group} record={record} catalog={catalog} group={group} />
        </>
      )}
      <div class="r-foot">
        <Button look="outline" onClick={() => act({ type: 'view', view: 'results' })}>Back</Button>
        <Button disabled={isOff} onClick={() => act({ type: 'dialog', dialog: 'undo' })}>Undo Import</Button>
      </div>
    </div>
  );
}
