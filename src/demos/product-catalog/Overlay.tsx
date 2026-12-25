import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import './overlay.css';

interface OverlayProps {
  class: string;
  labelledBy: string;
  onClose: () => void;
  dim?: '50' | '80';
  closesOutside?: boolean;
  focusKey?: string;
  children: ComponentChildren;
}

export function Overlay({ class: look, labelledBy, onClose, dim, closesOutside, focusKey, children }: OverlayProps) {
  const box = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [isOpening] = useState(() => typeof document !== 'undefined' && !!document.activeElement?.closest('[data-stage]'));
  const moves = isOpening ? ' is-opening' : '';

  useLayoutEffect(() => {
    const active = document.activeElement;
    const isFromStage = active instanceof HTMLElement && !!box.current!.closest('[data-stage]')?.contains(active);
    if (!isFromStage || box.current!.contains(active)) return;
    opener.current = active;
    box.current!.focus({ preventScroll: true });
  }, [focusKey]);

  useLayoutEffect(
    () => () => {
      const back = opener.current;
      queueMicrotask(() => {
        if (back?.isConnected) back.focus({ preventScroll: true });
      });
    },
    [],
  );

  return (
    <>
      {dim && <div class={`pc-dim pc-dim--${dim}${moves}`} onClick={closesOutside ? onClose : undefined} />}
      <div
        ref={box}
        class={`pc-overlay ${look}${moves}`}
        role="dialog"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key !== 'Escape') return;
          event.stopPropagation();
          onClose();
        }}
      >
        {children}
      </div>
    </>
  );
}
