const CONTROL = 'button, a, summary, label, [role="button"]';
const FIELD = 'input, textarea, select, [contenteditable]';

const isIn = (target: EventTarget | null, selector: string) => target instanceof Element && target.closest(selector) !== null;

export function keepButtonsFromSelecting(root: Document | HTMLElement): () => void {
  let isFromControl = false;
  const onMouseDown = (event: Event) => {
    const { detail, target } = event as MouseEvent;
    if (detail <= 1) isFromControl = isIn(target, CONTROL);
    else if (isFromControl && !isIn(target, FIELD)) event.preventDefault();
  };
  root.addEventListener('mousedown', onMouseDown);
  return () => root.removeEventListener('mousedown', onMouseDown);
}
