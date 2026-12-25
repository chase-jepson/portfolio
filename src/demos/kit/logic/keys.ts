const FORWARD = ['ArrowDown', 'ArrowRight'];
const BACK = ['ArrowUp', 'ArrowLeft'];

export function movedIndex(key: string, index: number, count: number): number | undefined {
  if (count === 0) return undefined;
  if (FORWARD.includes(key)) return (index + 1) % count;
  if (BACK.includes(key)) return index <= 0 ? count - 1 : index - 1;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return undefined;
}

export function typedIndex(letter: string, index: number, labels: readonly string[]): number | undefined {
  const order = labels.map((_, step) => (index + 1 + step) % labels.length);
  return order.find((at) => labels[at]!.toLowerCase().startsWith(letter.toLowerCase()));
}

export function focusInBox(entry: HTMLElement, box: HTMLElement) {
  entry.focus({ preventScroll: true });
  const [inner, outer] = [entry, box].map((each) => each.getBoundingClientRect()) as [DOMRect, DOMRect];
  box.scrollBy(Math.max(0, inner.right - outer.right) - Math.max(0, outer.left - inner.left), Math.max(0, inner.bottom - outer.bottom) - Math.max(0, outer.top - inner.top));
}
