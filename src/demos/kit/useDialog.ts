import { useEffect, useRef } from 'preact/hooks';

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

const isOutside = (box: DOMRect, { clientX: x, clientY: y }: MouseEvent) => x < box.left || x > box.right || y < box.top || y > box.bottom;

function keepTabInside(dialog: HTMLElement, event: KeyboardEvent) {
  const stops = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((element) => element.tabIndex >= 0 && element.checkVisibility());
  const edge = event.shiftKey ? stops[0] : stops.at(-1);
  const isAtEdge = document.activeElement === edge || document.activeElement === dialog;
  if (!edge || !isAtEdge) return;
  event.preventDefault();
  (event.shiftKey ? stops.at(-1) : stops[0])!.focus({ preventScroll: true });
}

interface DialogOptions {
  isOpen: boolean;
  onClose: () => void;
  isModal?: boolean;
}

export function useDialog({ isOpen, onClose, isModal = true }: DialogOptions) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!isOpen) return;
    const dialog = ref.current!;
    const opener = document.activeElement;
    if (isModal) dialog.showModal();
    else dialog.show();
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [isOpen, isModal]);

  return {
    ref,
    onCancel: (event: Event) => {
      event.preventDefault();
      onClose();
    },
    onClose: () => {
      if (isOpen && !ref.current?.open) onClose();
    },
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key === 'Tab' && isModal) keepTabInside(ref.current!, event);
      if (event.key === 'Escape' && !isModal) onClose();
    },
    onClick: (event: MouseEvent) => {
      const isBackdrop = event.target === ref.current && isModal && isOutside(ref.current!.getBoundingClientRect(), event);
      if (isBackdrop) onClose();
    },
  };
}
