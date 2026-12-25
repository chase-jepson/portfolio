export function reveal(element: HTMLElement | null, behavior: ScrollBehavior): void {
  if (!element) return;
  const padding = getComputedStyle(document.documentElement);
  const { top, bottom } = element.getBoundingClientRect();
  const overTop = top - parseFloat(padding.scrollPaddingTop);
  const overBottom = bottom - (window.innerHeight - parseFloat(padding.scrollPaddingBottom));
  const distance = overTop < 0 ? overTop : Math.min(overTop, Math.max(overBottom, 0));
  if (distance !== 0) window.scrollBy({ top: distance, behavior });
}
