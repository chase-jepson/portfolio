import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import { IconButton } from './Button';
import './css/base.css';
import './css/panel.css';
import './css/side.css';
import { IconClose } from './icons-controls';
import { useDialog } from './useDialog';

interface PanelProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  width?: 640 | 866;
  foot?: ComponentChildren;
  isFootEven?: boolean;
  children: ComponentChildren;
}

export function Panel({ isOpen, onClose, title, width = 640, foot, isFootEven, children }: PanelProps) {
  const id = useId();
  const dialog = useDialog({ isOpen, onClose });
  return (
    <dialog {...dialog} class={width === 640 ? 'k-panel k-panel--640 k-side' : 'k-panel k-side'} aria-labelledby={id}>
      {isOpen && (
        <>
          <div class="k-panel__head">
            <h2 id={id}>{title}</h2>
            <IconButton label="Close" onClick={onClose}>
              <IconClose />
            </IconButton>
          </div>
          <div class="k-panel__body k-scroll">{children}</div>
          {foot && <div class={isFootEven ? 'k-panel__foot k-panel__foot--even' : 'k-panel__foot'}>{foot}</div>}
        </>
      )}
    </dialog>
  );
}
