import { options } from 'preact';

type WithTransition = Document & { startViewTransition?: (update: () => void) => { finished: Promise<void> } };

function drawNow(update: () => void) {
  const usual = options.debounceRendering;
  options.debounceRendering = (draw) => draw();
  try {
    update();
  } finally {
    options.debounceRendering = usual;
  }
}

export function turnPage(update: () => void, onDone: () => void): void {
  const page = document as WithTransition;
  if (!page.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    update();
    onDone();
    return;
  }
  page.startViewTransition(() => drawNow(update)).finished.then(onDone, onDone);
}
