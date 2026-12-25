const ROOM = 8;

export function revealCard(root: HTMLElement, card: HTMLElement, behavior: ScrollBehavior): void {
  const pane = card.closest<HTMLElement>('.r-pane');
  if (pane && getComputedStyle(pane).overflowY !== 'visible' && pane.scrollHeight > pane.clientHeight) {
    const top = card.getBoundingClientRect().top - pane.getBoundingClientRect().top + pane.scrollTop;
    const bottom = top + card.offsetHeight;
    const target = Math.min(top - ROOM, Math.max(pane.scrollTop, bottom + ROOM - pane.clientHeight));
    if (target !== pane.scrollTop) pane.scrollTo({ top: target, behavior });
    return;
  }
  const page = document.scrollingElement as HTMLElement;
  const height = document.documentElement.clientHeight;
  const cardBottom = card.getBoundingClientRect().bottom + page.scrollTop;
  const line = root.querySelector<HTMLElement>('.g-point') ?? root.querySelector<HTMLElement>('.g-say');
  const lineTop = line ? line.getBoundingClientRect().top + page.scrollTop - ROOM : Infinity;
  const target = Math.min(cardBottom + ROOM - height, lineTop);
  if (target > page.scrollTop) page.scrollTo({ top: target, behavior });
}

export function revealControl(control: HTMLElement): void {
  const pane = control.closest<HTMLElement>('.r-pane');
  const isOwnBox = pane !== null && getComputedStyle(pane).overflowY !== 'visible' && pane.scrollHeight > pane.clientHeight;
  const box = isOwnBox ? pane : (document.scrollingElement as HTMLElement);
  const edges = isOwnBox ? pane.getBoundingClientRect() : { top: 0, bottom: document.documentElement.clientHeight };
  const { top, bottom } = control.getBoundingClientRect();
  const above = top - ROOM - edges.top;
  const below = bottom + ROOM - edges.bottom;
  if (above < 0) box.scrollBy({ top: above, behavior: 'instant' });
  else if (below > 0) box.scrollBy({ top: Math.min(below, above), behavior: 'instant' });
}
