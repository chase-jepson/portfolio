export function focusQuietly(element: HTMLElement | null): void {
  element?.focus({ preventScroll: true });
}

export function scrollTabToTop(element: HTMLElement | null): void {
  element?.closest('.tab-panel')?.scrollTo(0, 0);
}

export function revealInTab(element: HTMLElement | null): void {
  const panel = element?.closest('.tab-panel');
  if (!element || !panel) return;
  const clearBottom = panel.getBoundingClientRect().bottom - Number.parseFloat(getComputedStyle(panel).scrollPaddingBottom);
  const hidden = element.getBoundingClientRect().bottom - clearBottom;
  if (hidden <= 0) return;
  const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches;
  panel.scrollBy({ top: hidden, behavior: isStill ? 'instant' : 'smooth' });
}
