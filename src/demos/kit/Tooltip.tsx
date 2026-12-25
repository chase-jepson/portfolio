import type { ComponentChildren } from 'preact';
import { useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import './css/base.css';
import './css/tooltip.css';

const GAP = 6;
const EDGE = 8;

interface TooltipProps {
  text: string;
  isDescription?: boolean;
  children: ComponentChildren;
}

export function Tooltip({ text, isDescription = true, children }: TooltipProps) {
  const id = useId();
  const anchor = useRef<HTMLSpanElement>(null);
  const note = useRef<HTMLSpanElement>(null);
  const [isOpen, setOpen] = useState(false);

  useLayoutEffect(() => {
    if (isDescription) anchor.current!.firstElementChild?.setAttribute('aria-describedby', id);
  }, [isDescription, id]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    const hint = note.current!;
    hint.showPopover();
    const place = () => {
      const box = anchor.current!.getBoundingClientRect();
      const left = box.left + box.width / 2 - hint.offsetWidth / 2;
      const above = box.top - hint.offsetHeight - GAP;
      hint.style.left = `${Math.max(EDGE, Math.min(left, document.documentElement.clientWidth - hint.offsetWidth - EDGE))}px`;
      hint.style.top = `${above < EDGE ? box.bottom + GAP : above}px`;
    };
    place();
    addEventListener('scroll', place, true);
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      removeEventListener('scroll', place, true);
      if (hint.isConnected) hint.hidePopover();
    };
  }, [isOpen]);

  return (
    <span
      ref={anchor}
      class="k-hint-anchor"
      onPointerEnter={() => setOpen(true)}
      onPointerLeave={() => setOpen((wasOpen) => wasOpen && !!anchor.current?.querySelector(':focus-visible'))}
      onFocusCapture={() => setOpen(true)}
      onBlurCapture={() => setOpen((wasOpen) => wasOpen && !!anchor.current?.matches(':hover'))}
    >
      {children}
      <span ref={note} id={id} class="k-hint" role="tooltip" popover="manual" onClick={(event) => event.stopPropagation()}>{text}</span>
    </span>
  );
}
