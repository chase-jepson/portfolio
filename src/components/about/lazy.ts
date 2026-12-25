const NEAR = '600px 0px';

export function whenNear(element: Element, load: () => Promise<unknown>): void {
  const watcher = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      watcher.disconnect();
      const part = element.closest('section.part');
      load().catch((error: unknown) => {
        part?.setAttribute('data-plain', '');
        console.warn('A part of the About page could not load.', error);
        if (navigator.onLine) return;
        const tryAgain = () => {
          part?.removeAttribute('data-plain');
          whenNear(element, load);
        };
        addEventListener('online', tryAgain, { once: true });
      });
    },
    { rootMargin: NEAR },
  );
  watcher.observe(element);
}

export const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
