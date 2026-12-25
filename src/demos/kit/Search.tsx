import './css/base.css';
import './css/search.css';
import { IconSearch } from './icons-controls';

interface SearchProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  isWide?: boolean;
}

export function Search({ label, value, onChange, hint = 'Search...', isWide }: SearchProps) {
  return (
    <div class={isWide ? 'k-search k-search--wide' : 'k-search'}>
      <IconSearch />
      <input type="search" placeholder={hint} aria-label={label} value={value} onInput={(event) => onChange(event.currentTarget.value)} />
    </div>
  );
}
