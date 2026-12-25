import type { ComponentChildren, RefObject } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import './css/base.css';
import './css/menu.css';
import { focusInBox, movedIndex, typedIndex } from './logic/keys';
import { placeBelow } from './logic/place';

const TALLEST = 320;
const ITEMS = '[role^="menuitem"]:not([aria-disabled="true"]), [role="option"]:not([aria-disabled="true"])';

function useOpenBelow(anchor: RefObject<HTMLElement | null>, list: RefObject<HTMLElement | null>, isAnchorWide: boolean, onClose: () => void) {
  useLayoutEffect(() => {
    const pop = list.current!;
    const button = anchor.current!;
    pop.showPopover();

    const place = () => {
      const box = button.getBoundingClientRect();
      if (isAnchorWide) pop.style.width = `${box.width}px`;
      const view = document.documentElement;
      const size = { width: pop.offsetWidth, height: pop.scrollHeight + 2 };
      const spot = placeBelow(box, size, { width: view.clientWidth, height: view.clientHeight });
      pop.style.left = `${spot.left}px`;
      pop.style.top = `${spot.top}px`;
      pop.style.maxHeight = `${Math.min(TALLEST, spot.maxHeight)}px`;
    };
    place();

    const onScroll = (event: Event) => {
      if (event.target !== pop) place();
    };
    const onPress = ({ target }: PointerEvent) => {
      if (target instanceof Node && !pop.contains(target) && !button.contains(target)) onClose();
    };
    addEventListener('scroll', onScroll, true);
    addEventListener('resize', place);
    document.addEventListener('pointerdown', onPress, true);
    return () => {
      removeEventListener('scroll', onScroll, true);
      removeEventListener('resize', place);
      document.removeEventListener('pointerdown', onPress, true);
    };
  }, []);
}

interface PopListProps {
  anchor: RefObject<HTMLElement | null>;
  role: 'menu' | 'listbox';
  label: string;
  id?: string;
  isMulti?: boolean;
  isAnchorWide?: boolean;
  onClose: () => void;
  children: ComponentChildren;
}

export function PopList({ anchor, role, label, id, isMulti, isAnchorWide = false, onClose, children }: PopListProps) {
  const list = useRef<HTMLDivElement>(null);
  const items = () => [...list.current!.querySelectorAll<HTMLElement>(ITEMS)];
  useOpenBelow(anchor, list, isAnchorWide, onClose);
  useLayoutEffect(() => {
    const all = items();
    focusInBox(all.find((item) => item.getAttribute('aria-selected') === 'true') ?? all[0] ?? list.current!, list.current!);
  }, []);

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape' || event.key === 'Tab') {
      if (event.key === 'Escape') event.preventDefault();
      event.stopPropagation();
      anchor.current?.focus({ preventScroll: true });
      onClose();
      return;
    }
    const all = items();
    const at = all.indexOf(document.activeElement as HTMLElement);
    const isLetter = event.key.length === 1 && event.key !== ' ' && !event.metaKey && !event.ctrlKey && !event.altKey;
    const to = isLetter ? typedIndex(event.key, at, all.map((item) => item.textContent.trim())) : movedIndex(event.key, at, all.length);
    if (to === undefined) return;
    event.preventDefault();
    focusInBox(all[to]!, list.current!);
  }

  return (
    <div
      ref={list}
      id={id}
      class="k-pop k-menu"
      popover="manual"
      role={role}
      aria-label={label}
      aria-multiselectable={isMulti || undefined}
      tabIndex={-1}
      onKeyDown={onKeyDown}
    >
      {children}
    </div>
  );
}
