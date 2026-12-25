import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import { IconButton } from '../kit/Button';
import { IconClose } from '../kit/icons';
import { useDialog } from '../kit/useDialog';
import './dialog.css';

interface WizardDialogProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  isWide?: boolean;
  hasCloseMark?: boolean;
  isBusy?: boolean;
  foot?: ComponentChildren;
  children: ComponentChildren;
}

export function WizardDialog({ isOpen, onClose, title, isWide, hasCloseMark, isBusy, foot, children }: WizardDialogProps) {
  const id = useId();
  const dialog = useDialog({ isOpen, onClose: () => !isBusy && onClose() });
  return (
    <dialog {...dialog} class={isWide ? 'wz-dialog wz-dialog--wide k-scroll' : 'wz-dialog k-scroll'} aria-labelledby={id}>
      {isOpen && (
        <>
          <div class="wz-dialog__head">
            <h2 id={id} class="wz-h">{title}</h2>
            {hasCloseMark && <IconButton label="Close" size={36} disabled={isBusy} onClick={onClose}><IconClose /></IconButton>}
          </div>
          {children}
          {foot && <div class="wz-dialog__foot">{foot}</div>}
        </>
      )}
    </dialog>
  );
}
