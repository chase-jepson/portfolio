const DOUBLE_CLICK_MS = 400;

export function isDoubleClick(event: MouseEvent, shownAt: number): boolean {
  return event.detail > 0 && event.timeStamp - shownAt < DOUBLE_CLICK_MS;
}
