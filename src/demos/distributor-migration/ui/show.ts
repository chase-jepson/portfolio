export const cellId = (line: number, key: string) => `cell-${line}-${key}`;

const GAP = 8;

const behavior = (): ScrollBehavior => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

export function showCell(line: number, key: string, isFocus = false) {
  const control = document.getElementById(cellId(line, key));
  if (!control) return;
  if (isFocus) control.focus({ preventScroll: true });
  const cell = (control.closest('td') ?? control.closest('li'))!.getBoundingClientRect();
  const grid = control.closest('.dm-grid');
  const box = grid ?? control.closest('.wz-body')!;
  const cover = box.querySelector(grid ? 'th' : '.dm-tiles')!.getBoundingClientRect();
  const frame = box.getBoundingClientRect();
  box.scrollBy({
    left: grid ? cell.left + cell.width / 2 - (frame.left + frame.width / 2) : 0,
    top: cell.top - frame.top - cover.height - GAP,
    behavior: behavior(),
  });
  const body = control.closest('.wz-body')!;
  const edge = body.getBoundingClientRect();
  if (grid && frame.bottom > edge.bottom) body.scrollBy({ top: grid.closest('.dm-review')!.getBoundingClientRect().top - edge.top, behavior: behavior() });
}

export function showEdge(edge: 'start' | 'end') {
  const body = document.querySelector('.wz-body');
  requestAnimationFrame(() => body?.scrollTo({ top: edge === 'start' ? 0 : body.scrollHeight, behavior: behavior() }));
}
