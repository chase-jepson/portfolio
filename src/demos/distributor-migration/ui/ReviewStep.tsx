import { useState } from 'preact/hooks';
import { Button } from '../../kit/Button';
import { pageOf } from '../../kit/logic/pages';
import { SkipRows } from '../../migration-wizard/Wizard';
import { SearchBox } from '../../migration-wizard/SearchBox';
import type { Review } from '../logic/review';
import { sharedTerms } from '../logic/terms';
import type { Row, Store } from '../logic/types';
import { placeOf, type CellPlace, type CellProps } from './cell-control';
import { Cards } from './Cards';
import { Grid } from './Grid';
import './review.css';
import { useIsPhone } from './use-is-phone';

export type Tile = 'valid' | 'errors' | 'warnings';

const PAGE_SIZE = 50;
const TILES: readonly { id: Tile; label: string }[] = [
  { id: 'valid', label: 'Valid' },
  { id: 'errors', label: 'Errors' },
  { id: 'warnings', label: 'Warnings' },
];

interface ReviewStepProps {
  rows: readonly Row[];
  stores: readonly Store[];
  review: Review;
  tile: Tile;
  onTile: (tile: Tile) => void;
  search: string;
  onSearch: (search: string) => void;
  held?: CellPlace;
  onHold: (cell?: CellPlace) => void;
  onEdit: CellProps['onEdit'];
  onDetails: () => void;
}

function belongs({ errorLines, warningLines }: Review, tile: Tile, line: number): boolean {
  if (tile === 'errors') return errorLines.has(line);
  return tile === 'warnings' ? warningLines.has(line) : !errorLines.has(line);
}

const NONE: Readonly<Record<Tile, string>> = { valid: 'No valid rows yet.', errors: 'No errors left.', warnings: 'No warnings.' };

function Empty({ review, tile, onAll }: { review: Review; tile: Tile; onAll: () => void }) {
  if (review.tiles[tile] > 0) return <>No distributors match this search.</>;
  return (
    <>
      <p>{NONE[tile]}</p>
      {tile !== 'valid' && review.tiles.errors === 0 && (
        <Button
          look="outline"
          size="small"
          onClick={(event: MouseEvent) => {
            (event.currentTarget as HTMLElement).closest('.dm-review')!.querySelector<HTMLElement>('.dm-tile')!.focus({ preventScroll: true });
            onAll();
          }}
        >
          Show all rows
        </Button>
      )}
    </>
  );
}

function Pager({ first, last, total, page, count, onPage }: { first: number; last: number; total: number; page: number; count: number; onPage: (page: number) => void }) {
  return (
    <div class="dm-pager">
      <span>{first}–{last} of {total}</span>
      <span>Rows {PAGE_SIZE}</span>
      <button type="button" aria-label="Previous page" disabled={page === 1} onClick={() => onPage(page - 1)}>‹</button>
      <span>Page {page} of {count}</span>
      <button type="button" aria-label="Next page" disabled={page === count} onClick={() => onPage(page + 1)}>›</button>
    </div>
  );
}

export function ReviewStep({ rows, stores, review, tile, onTile, search, onSearch, held, onHold, onEdit, onDetails }: ReviewStepProps) {
  const [wanted, setPage] = useState(1);
  const isPhone = useIsPhone();
  const word = search.trim().toLowerCase();
  const found = rows.filter(({ line, values }) => line === held?.line || (belongs(review, tile, line) && (!word || Object.values(values).some((value) => value.toLowerCase().includes(word)))));
  const { rows: shown, page, count } = pageOf(found, wanted, PAGE_SIZE);
  const first = found.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const showAll = () => {
    setPage(1);
    onSearch('');
    onTile('valid');
  };
  const table = { rows: shown, cells: review.cells, terms: sharedTerms(stores), mark: tile === 'valid' ? undefined : tile, onEdit, empty: <Empty review={review} tile={tile} onAll={showAll} /> };

  return (
    <section class="wz-card dm-review" aria-label="Review">
      <div class="dm-tiles">
        {TILES.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            class={review.tiles[id] > 0 ? `dm-tile is-${id}` : 'dm-tile'}
            aria-pressed={tile === id}
            onClick={() => {
              setPage(1);
              onTile(id);
            }}
          >
            <b>{review.tiles[id]}</b>
            <span>{label}</span>
          </button>
        ))}
        <div class="dm-tile">
          <b>{review.tiles.storesReady}</b>
          <span>Stores ready</span>
        </div>
      </div>
      <div class="dm-tools">
        <SearchBox label="Search distributors" value={search} onChange={onSearch} />
        <Button look="outline" onClick={onDetails}>Store Details</Button>
      </div>
      <SkipRows label="Skip supplier rows" />
      <div
        class="dm-rows"
        onFocusCapture={(event) => onHold(placeOf(event.target))}
        onBlurCapture={(event) => !placeOf(event.relatedTarget) && onHold(undefined)}
      >
        {isPhone ? <Cards {...table} held={held} /> : <Grid {...table} allRows={rows} />}
      </div>
      <Pager first={first} last={first === 0 ? 0 : first + shown.length - 1} total={found.length} page={page} count={count} onPage={setPage} />
    </section>
  );
}
