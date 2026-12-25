import { showPrice } from '../logic/money';
import { FILTERS, PAGE_SIZE, TIERS, octoberRows, optionsOf, type FilterName, type October, type OctoberAction, type OctoberRow } from '../state/october';
import { pageOf } from '../../kit/logic/pages';
import { Lucide } from './icons';
import { ProtoToast, SearchBox, Select } from './Shell';

type Do = (action: OctoberAction) => void;

const NAMES: Record<FilterName, string> = { category: 'Category', subcategory: 'Subcategory', brand: 'Brand', classification: 'Classification', status: 'Status' };
const COLUMNS = ['Product', 'Size / Amount', 'Brand', 'Category', 'Subcategory', 'Classification', 'Status', 'Price'];

function Filters({ filters, search }: October, act: Do) {
  const active = FILTERS.filter((name) => filters[name]).length;
  return (
    <div class="p-filters">
      <div class="p-filter-row">
        {FILTERS.map((name) => (
          <Select
            key={name}
            class="p-select--180"
            label={NAMES[name]}
            value={filters[name]}
            options={[['', NAMES[name]], ...optionsOf(name).map((option) => [option, option] as const)]}
            onChange={(value) => act({ type: 'filter', name, value })}
          />
        ))}
      </div>
      <div class="p-filter-foot">
        <div class="p-active">
          {active > 0 && (
            <>
              <span>{active} {active === 1 ? 'filter' : 'filters'} active</span>
              <button type="button" class="p-btn p-btn--ghost" onClick={() => act({ type: 'reset-filters' })}>Reset Filters ×</button>
            </>
          )}
        </div>
        <SearchBox class="p-search--320" label="Search products" value={search} onChange={(value) => act({ type: 'search', value })} />
      </div>
    </div>
  );
}

function ApplyStrip({ checked, method, price, tier }: October, act: Do) {
  return (
    <form
      class="p-strip"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        act({ type: 'apply' });
      }}
    >
      <b>{checked.size} Selected</b>
      <div>
        <Select class="p-select--140" label="Price method" value={method} options={[['flat', 'Flat'], ['tier', 'Tier']]} onChange={(value) => act({ type: 'method', method: value as October['method'] })} />
        {method === 'flat' ? (
          <input class="p-input p-input--140" type="number" step="0.01" min="0" inputMode="decimal" placeholder="Enter price" aria-label="Price" value={price} onInput={(event) => act({ type: 'price', value: event.currentTarget.value })} />
        ) : (
          <Select class="p-select--180" label="Price tier" value={tier} options={[['', 'Select tier'], ...TIERS.map((name) => [name, name] as const)]} onChange={(value) => act({ type: 'tier', value })} />
        )}
        <button type="submit" class="p-btn p-btn--main">Apply</button>
      </div>
    </form>
  );
}

function Check({ label, isOn, onChange }: { label: string; isOn: boolean; onChange: (isOn: boolean) => void }) {
  return (
    <span class="p-check">
      <input type="checkbox" aria-label={label} checked={isOn} onClick={(event) => event.stopPropagation()} onChange={(event) => onChange(event.currentTarget.checked)} />
      {isOn && <Lucide name="check" />}
    </span>
  );
}

function Row({ row, isOn, act }: { row: OctoberRow; isOn: boolean; act: Do }) {
  const toggle = () => act({ type: 'check', ids: [row.id], isOn: !isOn });
  return (
    <tr onClick={toggle}>
      <td class="p-cell-check"><Check label={`Select ${row.product}${row.size ? `, ${row.size}` : ''}`} isOn={isOn} onChange={toggle} /></td>
      <td class="p-cell-product"><span><Lucide name="right" /><span>{row.product}</span></span></td>
      <td class="p-cell-size">{row.size && <span class="p-size">{row.size}</span>}</td>
      <td>{row.brand}</td>
      <td>{row.category}</td>
      <td>{row.subcategory}</td>
      <td>{row.classification}</td>
      <td>{row.status}</td>
      <td class="p-cell-price">{row.price === null ? '-' : showPrice(row.price)}</td>
    </tr>
  );
}

export function Prices({ state, act }: { state: October; act: Do }) {
  const all = octoberRows(state);
  const { rows, page, count } = pageOf(all, state.page, PAGE_SIZE);
  const ids = rows.map(({ id }) => id);
  const checkedHere = ids.filter((id) => state.checked.has(id)).length;
  return (
    <>
      {Filters(state, act)}
      {ApplyStrip(state, act)}
      <div class="p-table-box" tabIndex={0} role="region" aria-label="Products">
        <table class="p-table p-table--products">
          <thead>
            <tr>
              <th class="p-cell-check"><Check label="Select all on this page" isOn={ids.length > 0 && checkedHere === ids.length} onChange={(isOn) => act({ type: 'check', ids, isOn })} /></th>
              {COLUMNS.map((name) => <th key={name} scope="col">{name}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => <Row key={row.id} row={row} isOn={state.checked.has(row.id)} act={act} />)}
            {rows.length === 0 && <tr class="p-none"><td colSpan={9}>No products match your filters.</td></tr>}
          </tbody>
        </table>
      </div>
      <nav class="p-pages" aria-label="Pages">
        {Array.from({ length: count }, (_, at) => at + 1).map((number) => (
          <button key={number} type="button" class="p-btn" aria-label={`Page ${number}`} aria-current={number === page ? 'page' : undefined} onClick={() => act({ type: 'page', page: number })}>{number}</button>
        ))}
        <button type="button" class="p-btn p-btn--ghost" aria-label="Next page" disabled={page === count} onClick={() => act({ type: 'page', page: page + 1 })}><Lucide name="right" /></button>
      </nav>
      <ProtoToast message={state.toast} onClose={() => act({ type: 'dismiss' })} />
    </>
  );
}
