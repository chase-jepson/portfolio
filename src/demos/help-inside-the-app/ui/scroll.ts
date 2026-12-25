function scrollerOf(element: HTMLElement): HTMLElement | null {
  for (let box = element.parentElement; box && box !== document.body; box = box.parentElement) {
    const canScroll = /auto|scroll/.test(getComputedStyle(box).overflowY) && box.scrollHeight > box.clientHeight;
    if (canScroll) return box;
  }
  return null;
}

export function scrollIntoBox(element: HTMLElement, block: 'start' | 'nearest') {
  const box = scrollerOf(element);
  if (!box) return;
  const view = box.getBoundingClientRect();
  const part = element.getBoundingClientRect();
  const above = part.top - (view.top + box.clientTop);
  const below = part.bottom - (view.top + box.clientTop + box.clientHeight);
  const isTooTall = part.height > box.clientHeight;
  if (block === 'start' || above < 0 || isTooTall) box.scrollTop += above;
  else if (below > 0) box.scrollTop += below;
}
