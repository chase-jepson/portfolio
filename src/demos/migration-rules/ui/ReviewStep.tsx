import { useRef, useState } from 'preact/hooks';
import { Button } from '../../kit/Button';
import { PopList } from '../../kit/Popover';
import { SearchBox } from '../../migration-wizard/SearchBox';
import type { Score } from '../logic/score';
import type { Tile } from '../logic/state';
import { plural } from '../logic/words';
import './review.css';

const TILES: readonly { id: Tile; label: string }[] = [
  { id: 'valid', label: 'Valid' },
  { id: 'error', label: 'Errors' },
  { id: 'warning', label: 'Warnings' },
  { id: 'skipped', label: 'Skipped' },
];

interface OptionsMenuProps {
  canDownload: boolean;
  onRules: () => void;
  onDownload: () => void;
}

function OptionsMenu({ canDownload, onRules, onDownload }: OptionsMenuProps) {
  const anchor = useRef<HTMLButtonElement>(null);
  const [isOpen, setOpen] = useState(false);
  const choose = (action: () => void) => () => {
    anchor.current!.focus();
    setOpen(false);
    action();
  };
  return (
    <span class="mr-options" ref={(element) => { anchor.current = element?.querySelector('button') ?? null; }}>
      <Button look="outline" aria-haspopup="menu" aria-expanded={isOpen} onClick={() => setOpen(!isOpen)}><span class="k-hidden">Options</span><span aria-hidden="true">⋮</span></Button>
      {isOpen && (
        <PopList anchor={anchor} role="menu" label="Options" onClose={() => setOpen(false)}>
          <button type="button" role="menuitem" tabIndex={-1} onClick={choose(onRules)}>Rules</button>
          <button type="button" role="menuitem" tabIndex={-1} aria-disabled={!canDownload || undefined} onClick={canDownload ? choose(onDownload) : undefined}>Download rules</button>
        </PopList>
      )}
    </span>
  );
}

interface ReviewToolsProps extends OptionsMenuProps {
  score: Score;
  tile?: Tile;
  onTile: (tile?: Tile) => void;
  search: string;
  onSearch: (search: string) => void;
}

export function ReviewTools({ score, tile, onTile, search, onSearch, ...menu }: ReviewToolsProps) {
  const countOf = (id: Tile) => id === 'valid' ? score.right + score.hidden.length + score.warning.length : score[id].length;
  return (
    <div class="mr-tools">
      <div class="mr-tiles">
        {TILES.map(({ id, label }) => (
          <button key={id} type="button" class={countOf(id) > 0 ? `mr-tile is-${id}` : 'mr-tile'} aria-pressed={tile === id} onClick={() => onTile(tile === id ? undefined : id)}>
            <b>{countOf(id)}</b>
            <span>{label}</span>
          </button>
        ))}
        {['Imported', 'Delta'].map((label) => <div class="mr-tile mr-future" key={label}><b>—</b><span>{label}</span></div>)}
      </div>
      <SearchBox label="Search products" value={search} onChange={onSearch} />
      <OptionsMenu {...menu} />
    </div>
  );
}

export function RowCount({ shown, all, isNarrowed, onAll }: { shown: number; all: number; isNarrowed: boolean; onAll: () => void }) {
  return (
    <p class="mr-count" role="status" data-rows-end tabIndex={-1}>
      {isNarrowed ? `${shown} of ${plural(all, 'product')}` : plural(all, 'product')}
      {isNarrowed && <button type="button" onClick={onAll}>Show all</button>}
    </p>
  );
}
