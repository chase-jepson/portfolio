import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import { useDialog } from '../../kit/useDialog';
import './outside.css';

interface WindowProps {
  isOpen: boolean;
  onClose: () => void;
  label: string;
  title: string;
  isLarge?: boolean;
  children: ComponentChildren;
}

export function Window({ isOpen, onClose, label, title, isLarge, children }: WindowProps) {
  const id = useId();
  const dialog = useDialog({ isOpen, onClose });
  return (
    <dialog {...dialog} class={isLarge ? 'o-window o-window--large' : 'o-window'} aria-labelledby={id}>
      {isOpen && (
        <>
          <div class="o-window-head">
            <div>
              <span>{label}</span>
              <h2 id={id}>{title}</h2>
            </div>
            <button type="button" class="o-close" aria-label="Close" onClick={onClose}>×</button>
          </div>
          {children}
        </>
      )}
    </dialog>
  );
}
