import type { ComponentChildren, RefObject } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { IconClose } from '../../kit/icons';

const STOPS = 'button, input, [tabindex="0"]';

function keepTabInside(panel: HTMLElement, event: KeyboardEvent) {
  const stops = [...panel.querySelectorAll<HTMLElement>(STOPS)].filter((stop) => stop.checkVisibility());
  const [first, last] = [stops[0], stops.at(-1)];
  const edge = event.shiftKey ? first : last;
  if (!edge || (document.activeElement !== edge && document.activeElement !== panel)) return;
  event.preventDefault();
  (event.shiftKey ? last : first)!.focus();
}

interface SidePanelProps {
  panel: RefObject<HTMLElement | null>;
  first?: RefObject<HTMLElement | null>;
  title: string;
  aside?: ComponentChildren;
  onClose: () => void;
  children: ComponentChildren;
}

export function SidePanel({ panel, first, title, aside, onClose, children }: SidePanelProps) {
  const opener = useRef(document.activeElement);
  useEffect(() => {
    (first ?? panel).current!.focus({ preventScroll: true });
    return () => {
      if (opener.current instanceof HTMLElement && opener.current.isConnected) opener.current.focus({ preventScroll: true });
    };
  }, []);

  return (
    <section
      ref={panel}
      tabIndex={-1}
      class="f-panel"
      aria-label={title}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose();
        if (event.key === 'Tab') keepTabInside(event.currentTarget, event);
      }}
    >
      <div class="f-head">
        <div>
          <p class="f-tag">Added for this site</p>
          <h2>{title}</h2>
        </div>
        {aside}
        <button type="button" class="f-close" aria-label="Close" onClick={onClose}><IconClose /></button>
      </div>
      {children}
    </section>
  );
}
