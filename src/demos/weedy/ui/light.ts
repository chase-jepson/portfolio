const STEP_MS = 170;
const START_MS = 220;
const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function inTurn(steps: readonly (() => void)[]): { finish: () => void } {
  let done = 0;
  const run = () => {
    steps[done]!();
    done += 1;
  };
  const finish = () => {
    clearInterval(timer);
    while (done < steps.length) run();
  };
  let timer = 0;
  if (isCalm()) finish();
  else {
    timer = window.setTimeout(() => {
      timer = window.setInterval(() => (done < steps.length ? run() : clearInterval(timer)), STEP_MS);
    }, START_MS);
  }
  return { finish };
}

export function readValues(page: HTMLElement): Map<string, string> {
  const values = [...page.querySelectorAll<HTMLElement>('[data-field]')].map((element): [string, string] => [
    placeOf(element),
    element.querySelector('.sf-value')?.innerHTML ?? '',
  ]);
  return new Map(values);
}

function placeOf(element: HTMLElement): string {
  const row = element.closest<HTMLElement>('[data-row]')?.dataset.row ?? '';
  const part = element.closest('.sf-facts') ? 'fact' : 'field';
  return `${row}/${part}/${element.dataset.field}`;
}

export function lightSteps(page: HTMLElement, record: string, field: string, old: ReadonlyMap<string, string>): () => void {
  const isEntry = field.startsWith('entry-');
  const found = isEntry
    ? [...page.querySelectorAll<HTMLElement>(`[data-entry="${field.split('-').at(-1)}"]`)]
    : [...page.querySelectorAll<HTMLElement>(`[data-field="${field}"]`)].filter((element) => {
        const row = element.closest<HTMLElement>('[data-row]');
        return !row || row.dataset.row === record;
      });
  const swaps = found.map((element) => {
    const value = element.querySelector('.sf-value');
    const now = value?.innerHTML ?? '';
    const before = old.get(placeOf(element));
    if (value && before !== undefined) value.innerHTML = before;
    if (isEntry) element.classList.add('is-coming');
    return () => {
      if (value) value.innerHTML = now;
      element.classList.remove('is-coming');
      element.classList.add('is-lit');
    };
  });
  return () => swaps.forEach((swap) => swap());
}
