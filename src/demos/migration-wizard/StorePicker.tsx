import { useId, useState } from 'preact/hooks';
import { SearchBox } from './SearchBox';
import './stores.css';

export interface StoreChoice {
  readonly id: string;
  readonly name: string;
  readonly shortname: string;
  readonly status: 'Ready' | 'Checking…' | 'Needs attention' | 'Unavailable';
  readonly reason?: string;
}

interface StorePickerProps {
  stores: readonly StoreChoice[];
  selected: readonly string[];
  onChange: (selected: string[]) => void;
}

const LOOKS = { Ready: 'is-ready', 'Checking…': '', 'Needs attention': 'is-bad', Unavailable: '' };

export function StorePicker({ stores, selected, onChange }: StorePickerProps) {
  const id = useId();
  const [search, setSearch] = useState('');
  const word = search.trim().toLowerCase();
  const shown = stores.filter(({ name, shortname }) => `${name} ${shortname}`.toLowerCase().includes(word));
  const ready = stores.filter(({ status }) => status === 'Ready');
  const chosen = ready.filter((store) => selected.includes(store.id));
  const isAll = ready.length > 0 && chosen.length === ready.length;

  return (
    <div>
      <div class="wz-stores-top">
        <p class="wz-note" role="status">{`${chosen.length} of ${ready.length} available stores selected`}</p>
        <SearchBox label="Search stores" value={search} onChange={setSearch} />
      </div>
      <div class="wz-stores k-scroll">
        <table aria-label="Available migration stores">
          <colgroup><col class="wz-stores__box" /><col /><col class="wz-stores__status" /></colgroup>
          <thead>
            <tr>
              <th scope="col">
                <label>
                  <span class="k-hidden">Select all available stores</span>
                  <input
                    type="checkbox"
                    checked={isAll}
                    indeterminate={!isAll && chosen.length > 0}
                    disabled={ready.length === 0}
                    onChange={() => onChange(isAll ? [] : ready.map((store) => store.id))}
                  />
                </label>
              </th>
              <th scope="col">Store</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((store) => {
              const isOn = selected.includes(store.id);
              const box = `${id}-${store.id}`;
              return (
                <tr key={store.id} class={[isOn && 'is-on', store.status === 'Unavailable' && 'is-out'].filter(Boolean).join(' ') || undefined}>
                  <td>
                    <label>
                      <input
                        id={box}
                        type="checkbox"
                        aria-label={`Select ${store.name}`}
                        checked={isOn}
                        disabled={store.status !== 'Ready'}
                        onChange={() => onChange(isOn ? selected.filter((other) => other !== store.id) : [...selected, store.id])}
                      />
                    </label>
                  </td>
                  <td>
                    <label for={box}>
                      <b>{store.name}</b>
                      <span>{store.shortname}</span>
                    </label>
                  </td>
                  <td>
                    <p class={LOOKS[store.status]}>{store.status}</p>
                    {store.reason && <p>{store.reason}</p>}
                  </td>
                </tr>
              );
            })}
            {shown.length === 0 && <tr><td class="wz-stores__none" colSpan={3}>No stores match this search.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
