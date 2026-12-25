import { useState } from 'preact/hooks';
import '../../kit/css/buttons.css';
import '../../kit/css/pages.css';
import '../../kit/css/search.css';
import { IconMoreVert } from '../../kit/icons';
import { Pages } from '../../kit/Pages';
import { Search } from '../../kit/Search';
import { PAGE_SIZE, searchCollections, type Collection } from '../logic/collections';

interface CollectionsProps {
  collections: readonly Collection[];
  onAdd: () => void;
  onEdit: (id: string) => void;
}

export function Collections({ collections, onAdd, onEdit }: CollectionsProps) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const found = searchCollections(collections, query);
  const count = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
  const current = Math.min(page, count);

  return (
    <>
      <div class="k-band hd-band">
        <button type="button" class="k-btn hd-add" data-tour="add" onClick={onAdd}>Add Collection</button>
      </div>
      <div class="hd-list">
        <div class="hd-list__tools">
          <h2 class="hd-list__count">{found.length} Collections</h2>
          <Search label="Search collections" value={query} onChange={(value) => { setQuery(value); setPage(1); }} />
        </div>
        <div class="hd-list__scroll k-scroll" tabIndex={0} role="region" aria-label="Collections">
          <table>
            <thead>
              <tr>
                <th scope="col"><span class="k-hidden">Actions</span></th>
                <th scope="col">Collection</th>
                <th scope="col">Last Update</th>
                <th scope="col">Type</th>
              </tr>
            </thead>
            <tbody>
              {found.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE).map(({ id, name, updated, type }) => (
                <tr key={id}>
                  <td aria-hidden="true"><IconMoreVert /></td>
                  <td><button type="button" class="hd-list__name" onClick={() => onEdit(id)}>{name}</button></td>
                  <td>{updated}</td>
                  <td>{type}</td>
                </tr>
              ))}
              {found.length === 0 && <tr><td colSpan={4} class="hd-list__none">No collections match “{query.trim()}”.</td></tr>}
            </tbody>
          </table>
        </div>
        <div class="hd-list__pages"><Pages page={current} count={count} onPage={setPage} /></div>
      </div>
    </>
  );
}
