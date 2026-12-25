const ROOM = 12;

const coveredHeight = (): number =>
  [...document.querySelectorAll('.answers, .map-steps')]
    .filter((bar) => bar.checkVisibility() && getComputedStyle(bar).position === 'sticky')
    .reduce((height, bar) => Math.max(height, bar.getBoundingClientRect().height), 0);

const headerHeight = (): number => {
  const bar = document.querySelector('.chapters');
  return bar && getComputedStyle(bar).position === 'sticky' ? bar.getBoundingClientRect().height : 0;
};

export function reveal(getElement: () => Element | null | undefined): void {
  requestAnimationFrame(() => {
    const box = getElement()?.getBoundingClientRect();
    if (!box) return;
    const above = box.top - headerHeight() - ROOM;
    const below = box.bottom + ROOM - (window.innerHeight - coveredHeight());
    if (above < 0) window.scrollBy({ top: above });
    else if (below > 0) window.scrollBy({ top: Math.min(below, above) });
  });
}
