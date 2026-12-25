import type { ComponentChildren } from 'preact';
import { useRef, useState } from 'preact/hooks';
import './css/base.css';
import './css/checks.css';
import './css/filters.css';
import { IconClose, IconExpandMore } from './icons-controls';
import { PopList } from './Popover';

export const FilterRow = ({ children }: { children: ComponentChildren }) => <div class="k-chips">{children}</div>;

interface FilterProps {
  label: string;
  options: readonly string[];
  chosen: readonly string[];
  onChange: (chosen: string[]) => void;
  height?: 32 | 37;
}

export function Filter({ label, options, chosen, onChange, height = 37 }: FilterProps) {
  const anchor = useRef<HTMLButtonElement>(null);
  const [isOpen, setOpen] = useState(false);
  const toggle = (option: string) =>
    onChange(options.filter((each) => (each === option ? !chosen.includes(each) : chosen.includes(each))));

  return (
    <>
      <button
        ref={anchor}
        type="button"
        class={height === 32 ? 'k-filter k-filter--32' : 'k-filter'}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        data-chosen={`|${chosen.join('|')}|`}
        onClick={() => setOpen(!isOpen)}
      >
        {chosen.length > 0 && <span class="k-count">{chosen.length}</span>}
        <span>{label}</span>
        <IconExpandMore />
      </button>
      {isOpen && (
        <PopList anchor={anchor} role="listbox" label={label} isMulti onClose={() => setOpen(false)}>
          {options.map((option) => (
            <button key={option} type="button" role="option" tabIndex={-1} aria-selected={chosen.includes(option)} onClick={() => toggle(option)}>
              <input type="checkbox" class="k-box" checked={chosen.includes(option)} tabIndex={-1} aria-hidden="true" />
              {option}
            </button>
          ))}
        </PopList>
      )}
    </>
  );
}

export function AppliedFilter({ label, onRemove }: { label: string; onRemove?: () => void }) {
  if (!onRemove) return <span class="k-applied k-applied--fixed">{label}</span>;
  const remove = () => {
    const filter = document.querySelector<HTMLElement>(`.k-filter[data-chosen*="|${CSS.escape(label)}|"]`);
    onRemove();
    filter?.focus({ preventScroll: true });
  };
  return (
    <button type="button" class="k-applied" aria-label={`Remove filter: ${label}`} onClick={remove}>
      <span>{label}</span>
      <IconClose />
    </button>
  );
}

export function ResetFilters({ isClear, isDisabled, onReset }: { isClear?: boolean; isDisabled?: boolean; onReset: () => void }) {
  return (
    <button type="button" class={isClear ? 'k-reset k-reset--clear' : 'k-reset'} disabled={isDisabled} onClick={onReset}>
      {isClear ? 'Clear Filters' : 'Reset Filters'}
      <IconClose />
    </button>
  );
}
