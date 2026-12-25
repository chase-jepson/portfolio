import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import '../../kit/css/overlay.css';
import { DrawingX } from '../../kit/drawings';

interface LayerProps {
  class: string;
  label: string;
  onClose: () => void;
  canClose?: boolean;
  hasCross?: boolean;
  isCovered?: boolean;
  takesFocus?: boolean;
  children: ComponentChildren;
}

export function Layer({ class: look, label, onClose, canClose = true, hasCross = true, isCovered, takesFocus = true, children }: LayerProps) {
  const card = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (takesFocus) card.current!.focus({ preventScroll: true });
  }, []);
  return (
    <div class="hd-layer k-dim" inert={isCovered} onKeyDown={({ key }) => key === 'Escape' && canClose && onClose()}>
      <div ref={card} class={look} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>
        {hasCross && canClose && <button type="button" class="k-x" aria-label="Close" onClick={onClose}><DrawingX /></button>}
        {children}
      </div>
    </div>
  );
}
