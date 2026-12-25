import { HOURS, isNight, type Light } from './day';

const lightOf = (part: Element): Light | null => {
  const match = /\blight-(\d+)\b/.exec(part.className);
  return match ? (Number(match[1]) as Light) : null;
};

export function initDay(nav: HTMLElement): void {
  const links = [...nav.querySelectorAll<HTMLAnchorElement>('a[data-part]')];
  const parts = HOURS.map(({ id }) => document.getElementById(id)).filter((part): part is HTMLElement => !!part);
  const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');

  const show = (part: HTMLElement) => {
    const light = lightOf(part);
    if (light === null) return;
    nav.classList.forEach((name) => name.startsWith('light-') && nav.classList.remove(name));
    nav.classList.add(`light-${light}`);
    nav.toggleAttribute('data-night', isNight(light));
    nav.style.setProperty('--sun', String(HOURS.findIndex(({ id }) => id === part.id)));
    for (const link of links) {
      if (link.dataset.part === part.id) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
    const paper = getComputedStyle(part).backgroundColor;
    document.documentElement.style.backgroundColor = paper;
    theme?.setAttribute('content', paper);
  };

  const watcher = new IntersectionObserver(
    (entries) => entries.forEach((entry) => entry.isIntersecting && show(entry.target as HTMLElement)),
    { rootMargin: '-50% 0px -50% 0px' },
  );
  parts.forEach((part) => watcher.observe(part));
}
