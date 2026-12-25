const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

export function morphDevice(change: () => void): void {
  if (!('startViewTransition' in document) || matchMedia(REDUCED_MOTION).matches) {
    change();
    return;
  }
  const morph = document.startViewTransition(() => {
    change();
    return new Promise<void>((resolve) => setTimeout(resolve, 0));
  });
  morph.ready.catch(() => {});
}
