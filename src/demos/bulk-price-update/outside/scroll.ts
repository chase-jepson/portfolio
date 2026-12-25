const ROOM = 16;

export function showInside(box: HTMLElement | null, part: Element | null | undefined, isTop = false) {
  if (!box || !part) return;
  const outer = box.getBoundingClientRect();
  const inner = part.getBoundingClientRect();
  const above = parseFloat(getComputedStyle(part).scrollMarginTop) || ROOM;
  const isAbove = inner.top < outer.top + above;
  const isBelow = inner.bottom > outer.bottom - ROOM;
  if (isTop || isAbove || inner.height > outer.height) box.scrollTop += inner.top - outer.top - above;
  else if (isBelow) box.scrollTop += inner.bottom - outer.bottom + ROOM;
}
