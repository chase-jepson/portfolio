export function showPart(part: Element): void {
  const bars = Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  window.scrollTo({ top: part.getBoundingClientRect().top + window.scrollY - bars });
}

export function followLink(root: HTMLElement, event: Event): void {
  const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
  const section = link && root.querySelector<HTMLElement>(link.getAttribute('href')!);
  if (!section) return;
  event.preventDefault();
  section.tabIndex = -1;
  section.focus({ preventScroll: true });
  showPart(section);
}
