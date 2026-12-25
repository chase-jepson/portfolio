export const prefersReducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function hasFocusInside(root: HTMLElement | null): boolean {
  const frame = window.frameElement;
  const isFrameActive = !frame || frame.ownerDocument.activeElement === frame;
  return isFrameActive && !!root?.contains(document.activeElement);
}

export const stepTop = (main: HTMLElement): number =>
  parseFloat(getComputedStyle(main).scrollMarginTop) > 0 ? 0 : main.offsetTop;

export const isPlainClick = (event: MouseEvent): boolean =>
  !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
