import { useState } from 'preact/hooks';
import { AppliedFilter, Filter } from '../../kit/Filters';
import type { Column } from '../../kit/Table';
import type { PriceChange, PriceType } from '../logic/apply';
import { priceOf, type Catalog } from '../logic/catalog';
import type { ImportRecord } from '../logic/imports';
import { showPrice } from '../logic/money';
import type { UndoGroup } from '../logic/undo';
import { PagedTable, Tools, useTools } from './tables';

const TYPES: readonly PriceType[] = ['Product tier', 'SKU base price', 'Store price'];
const OUTCOMES: readonly (readonly [UndoGroup, string])[] = [['reverts', 'Reverted'], ['changed', 'Changed after the import'], ['tier-gone', 'Price tier deleted or inactive']];
const MOST_ROWS = 3;

const showRows = (rows: readonly number[]) => rows.slice(0, MOST_ROWS).join(', ') + (rows.length > MOST_ROWS ? ` +${rows.length - MOST_ROWS} more` : '');

type Money = 'before' | 'imported' | 'now' | 'after';

export function changeColumns(catalog: Catalog, money: readonly Money[], isAll: boolean): Column<PriceChange>[] {
  const cells: Record<Money, Column<PriceChange>> = {
    before: { key: 'before', label: 'Before import', width: 150, overflow: 'wrap', cell: ({ before }) => showPrice(before) },
    imported: { key: 'imported', label: 'Imported', width: 150, overflow: 'wrap', cell: ({ imported }) => showPrice(imported) },
    now: { key: 'now', label: 'Now', width: 150, overflow: 'wrap', cell: (change) => showPrice(priceOf(catalog, change)) },
    after: { key: 'after', label: 'After undo', width: 150, overflow: 'wrap', cell: ({ before }) => <b>{showPrice(before)}</b> },
  };
  const ids: Column<PriceChange>[] = [
    { key: 'product-id', label: 'TreezProductId', width: 140, cell: ({ productId }) => productId },
    { key: 'sku-id', label: 'TreezVariantId', width: 140, cell: ({ skuId }) => skuId ?? null },
  ];
  return [
    { key: 'row', label: 'Row', width: 140, overflow: 'wrap', phone: 'corner', cell: ({ rows }) => <><span class="r-phone-only">Row </span>{showRows(rows)}</> },
    ...(isAll ? ids : []),
    { key: 'product', label: 'Product', width: 180, overflow: 'wrap', phone: 'title', cell: ({ product }) => product },
    { key: 'sku', label: 'SKU', width: 220, overflow: 'wrap', cell: ({ sku }) => sku },
    { key: 'type', label: 'Price type', width: 200, overflow: 'wrap', cell: ({ type, store }) => (store ? `${type}: ${store}` : type) },
    ...money.map((name) => cells[name]),
  ];
}

export const matchesWords = ({ product, sku, type, store }: PriceChange, words: string) => `${product} ${sku} ${type} ${store ?? ''}`.toLowerCase().includes(words);

const withCount = (label: string, count: number) => `${label} (${count})`;
const withoutCount = (label: string) => label.replace(/ \(\d+\)$/, '');

export function PriceChanges({ record, catalog }: { record: ImportRecord; catalog: Catalog }) {
  const tools = useTools();
  const [groups, setGroups] = useState<readonly string[]>([]);
  const [stores, setStores] = useState<readonly string[]>([]);
  const { outcomes, changes } = record;
  const groupOf = (change: PriceChange) => (outcomes ? OUTCOMES.find(([id]) => id === outcomes[change.id])![1] : change.type);
  const names = outcomes ? OUTCOMES.map(([, name]) => name) : TYPES;
  const options = names.map((name) => withCount(name, changes.filter((change) => groupOf(change) === name).length));
  const rows = changes.filter((change) => (groups.length === 0 || groups.includes(groupOf(change))) && (stores.length === 0 || stores.includes(change.store ?? '')) && matchesWords(change, tools.words));

  const undone: Column<PriceChange>[] = [
    { key: 'after', label: 'After undo', width: 150, overflow: 'wrap', cell: (change) => (outcomes?.[change.id] === 'reverts' ? <b>{showPrice(change.before)}</b> : 'Not changed') },
    { key: 'now', label: 'Now', width: 150, overflow: 'wrap', cell: (change) => showPrice(priceOf(catalog, change)) },
    { key: 'outcome', label: 'Outcome', width: 140, cell: (change) => (outcomes?.[change.id] === 'reverts' ? <span class="k-pill k-pill--green">Reverted</span> : <span class="k-pill">Left alone</span>) },
  ];
  const columns = outcomes ? [...changeColumns(catalog, ['before', 'imported'], tools.isAll), ...undone] : changeColumns(catalog, ['before', 'imported', 'now'], tools.isAll);

  return (
    <>
      <p class="r-note">{outcomes
        ? 'Skipped prices were changed after the import, or their price tier was deleted or made inactive, so they were left as they are.'
        : 'Only prices the import changed appear here. Failed rows are under Import results.'}</p>
      <div class="r-filters">
        <Filter label={outcomes ? 'Outcome' : 'Price Type'} height={32} options={options} chosen={options.filter((option) => groups.includes(withoutCount(option)))} onChange={(chosen) => setGroups(chosen.map(withoutCount))} />
        <Filter label="Store" height={32} options={catalog.stores} chosen={stores} onChange={setStores} />
        {groups.map((name) => <AppliedFilter key={name} label={name} onRemove={() => setGroups(groups.filter((each) => each !== name))} />)}
        {stores.map((name) => <AppliedFilter key={name} label={name} onRemove={() => setStores(stores.filter((each) => each !== name))} />)}
      </div>
      <Tools tools={tools} searchLabel="Search price changes"><b>{rows.length === changes.length ? `${changes.length} price changes` : `${rows.length} of ${changes.length} price changes`}</b></Tools>
      <PagedTable label="Price changes" columns={columns} rows={rows} rowKey={({ id }) => id} rowName={({ sku }) => sku} empty="No price changes match your filters." />
    </>
  );
}
