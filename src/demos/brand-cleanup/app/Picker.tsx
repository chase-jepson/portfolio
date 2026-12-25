import type { RefObject } from 'preact';
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { STATE_NAMES, type Brand } from '../data/brands';
import { plural } from '../logic/store';
import { IconCheck, IconExpandMore } from '../../kit/icons';
import { placeBelow } from '../../kit/logic/place';
import { sortRows } from '../../kit/logic/sort';
import { PopList } from '../../kit/Popover';

const TALLEST = 264;

function usePlacedList(field: RefObject<HTMLElement | null>, list: RefObject<HTMLElement | null>, isOpen: boolean, rows: number) {
  useLayoutEffect(() => {
    if (!isOpen) return;
    const pop = list.current!;
    if (!pop.matches(':popover-open')) pop.showPopover();
    const place = () => {
      const box = field.current!.getBoundingClientRect();
      const view = document.documentElement;
      pop.style.width = `${box.width}px`;
      const height = Math.min(TALLEST, pop.scrollHeight + 2);
      const spot = placeBelow(box, { width: box.width, height }, { width: view.clientWidth, height: view.clientHeight });
      Object.assign(pop.style, { left: `${spot.left}px`, top: `${spot.top}px`, maxHeight: `${Math.min(TALLEST, spot.maxHeight)}px` });
    };
    place();
    addEventListener('resize', place);
    return () => removeEventListener('resize', place);
  }, [isOpen, rows]);
}

interface BrandPickerProps {
  brands: readonly Brand[];
  value?: Brand;
  onChange: (brand?: Brand) => void;
}

export function BrandPicker({ brands, value, onChange }: BrandPickerProps) {
  const id = useId();
  const field = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [text, setText] = useState('');
  const [isOpen, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const shown = useMemo(() => {
    const query = value ? '' : text.trim().toLowerCase();
    return sortRows(brands.filter(({ name }) => name.toLowerCase().includes(query)), ({ name }) => name, 'ascending');
  }, [brands, text, value]);
  usePlacedList(field, list, isOpen, shown.length);

  function show(index: number) {
    setOpen(true);
    setActive(index);
    requestAnimationFrame(() => {
      const [pop, row] = [list.current, list.current?.children[index] as HTMLElement | undefined];
      if (pop && row) pop.scrollTop = Math.max(0, row.offsetTop - pop.clientHeight + row.offsetHeight + 8);
    });
  }

  function choose(brand?: Brand) {
    if (!brand) return;
    setText(brand.name);
    setOpen(false);
    onChange(brand);
  }

  function onKeyDown(event: KeyboardEvent) {
    const { key } = event;
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault();
      const step = key === 'ArrowDown' ? 1 : -1;
      if (shown.length > 0) show(isOpen ? (active + step + shown.length) % shown.length : active);
    }
    if (!isOpen) return;
    if (key === 'Enter') {
      event.preventDefault();
      choose(shown[active]);
    }
    if (key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    }
  }

  return (
    <div ref={field} class="k-field b-pick">
      <input
        id={id}
        type="text"
        role="combobox"
        autocomplete="off"
        placeholder="Reassign to"
        value={text}
        aria-autocomplete="list"
        aria-expanded={isOpen}
        aria-controls={isOpen ? `${id}-list` : undefined}
        aria-activedescendant={isOpen && shown[active] ? `${id}-${active}` : undefined}
        onClick={() => show(0)}
        onBlur={() => setOpen(false)}
        onInput={(event) => {
          setText(event.currentTarget.value);
          onChange(undefined);
          show(0);
        }}
        onKeyDown={onKeyDown}
      />
      <label for={id}>Reassign to</label>
      <IconExpandMore />
      {isOpen && (
        <div ref={list} id={`${id}-list`} class="k-pop k-menu" popover="manual" role="listbox" aria-label="Brands">
          {shown.map((brand, index) => (
            <div
              key={brand.id}
              id={`${id}-${index}`}
              role="option"
              class={index === active ? 'is-active' : undefined}
              aria-selected={brand.id === value?.id}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => choose(brand)}
            >
              <span class="b-pick__name">{brand.name}</span>
              <span class="b-pick__count">({plural(brand.products, 'product')})</span>
            </div>
          ))}
          {shown.length === 0 && <div class="k-menu__empty">No brands found</div>}
        </div>
      )}
    </div>
  );
}

interface StatePickerProps {
  options: readonly string[];
  chosen: readonly string[];
  onChange: (chosen: string[]) => void;
}

export function StatePicker({ options, chosen, onChange }: StatePickerProps) {
  const id = useId();
  const anchor = useRef<HTMLButtonElement>(null);
  const [isOpen, setOpen] = useState(false);
  const toggle = (code: string) => onChange(options.filter((each) => (each === code ? !chosen.includes(each) : chosen.includes(each))));

  return (
    <div>
      <div class="k-field k-field--tall b-states">
        <button
          ref={anchor}
          id={id}
          type="button"
          class={chosen.length > 0 ? 'k-select' : 'k-select is-empty'}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-labelledby={`${id}-label ${id}`}
          onClick={() => setOpen(!isOpen)}
        >
          {chosen.map((code) => <span key={code} class="b-state">{STATE_NAMES[code]}</span>)}
        </button>
        <label id={`${id}-label`} for={id}>States</label>
        <IconExpandMore />
      </div>
      {isOpen && (
        <PopList anchor={anchor} role="listbox" label="States" isMulti isAnchorWide onClose={() => setOpen(false)}>
          {options.map((code) => (
            <button key={code} type="button" role="option" tabIndex={-1} aria-selected={chosen.includes(code)} onClick={() => toggle(code)}>
              {STATE_NAMES[code]}
              {chosen.includes(code) && <IconCheck />}
            </button>
          ))}
        </PopList>
      )}
    </div>
  );
}
