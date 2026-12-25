import type { ComponentChildren } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { IconButton } from './Button';
import { IconMoreVert } from './icons-controls';
import { PopList } from './Popover';

export interface MenuItem {
  id: string;
  label: string;
  icon?: ComponentChildren;
  isDisabled?: boolean;
}

interface MenuProps {
  label: string;
  items: MenuItem[];
  onSelect: (id: string) => void;
}

export function RowMenu({ label, items, onSelect }: MenuProps) {
  const anchor = useRef<HTMLButtonElement>(null);
  const [isOpen, setOpen] = useState(false);

  function choose(item: MenuItem) {
    if (item.isDisabled) return;
    anchor.current!.focus({ preventScroll: true });
    setOpen(false);
    onSelect(item.id);
  }

  return (
    <>
      <IconButton ref={anchor} label={label} aria-haspopup="menu" aria-expanded={isOpen} onClick={() => setOpen(!isOpen)}>
        <IconMoreVert />
      </IconButton>
      {isOpen && (
        <PopList anchor={anchor} role="menu" label={label} onClose={() => setOpen(false)}>
          {items.map((item) => (
            <button key={item.id} type="button" role="menuitem" tabIndex={-1} aria-disabled={item.isDisabled || undefined} onClick={() => choose(item)}>
              {item.icon}
              {item.label}
            </button>
          ))}
        </PopList>
      )}
    </>
  );
}
