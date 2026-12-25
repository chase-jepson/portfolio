import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import './css/base.css';
import './css/dialog.css';
import { IconCloseLarge } from './icons-controls';
import { useDialog } from './useDialog';

interface DialogProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  foot?: ComponentChildren;
  isWide?: boolean;
  hasTallHead?: boolean;
  children: ComponentChildren;
}

export function Dialog({ isOpen, onClose, title, foot, isWide, hasTallHead, children }: DialogProps) {
  const id = useId();
  const dialog = useDialog({ isOpen, onClose });
  return (
    <dialog {...dialog} class={isWide ? 'k-dialog k-dialog--wide' : 'k-dialog'} aria-labelledby={id}>
      {isOpen && (
        <>
          <div class={hasTallHead ? 'k-dialog__head k-dialog__head--tall' : 'k-dialog__head'}>
            <h2 id={id} class="k-dialog__title">{title}</h2>
            <button type="button" class="k-dialog__close" aria-label="Close" onClick={onClose}>
              <IconCloseLarge />
            </button>
          </div>
          <div class="k-dialog__body">{children}</div>
          {foot && <div class="k-dialog__foot">{foot}</div>}
        </>
      )}
    </dialog>
  );
}
