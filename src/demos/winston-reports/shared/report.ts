import { followLink } from './scroll';

export type Handler = (value: string, control: HTMLElement) => void;

export interface Wiring {
  clicks: Readonly<Record<string, Handler>>;
  changes?: Readonly<Record<string, Handler>>;
  inputs?: Readonly<Record<string, Handler>>;
}

export interface Report {
  html: () => string;
  start: (root: HTMLElement, signal: AbortSignal) => void;
}

const FOCUS_KEYS = ['id', 'data-act', 'data-value'] as const;

function sameControl(part: HTMLElement, old: Element): HTMLElement | undefined {
  const ready = [...part.querySelectorAll<HTMLElement>('input, select, button, a, [tabindex]')].filter((control) => !control.matches(':disabled'));
  const like = (keys: readonly string[]) => ready.find((control) => control.tagName === old.tagName && keys.every((key) => control.getAttribute(key) === old.getAttribute(key)));
  return like(FOCUS_KEYS) ?? (old.hasAttribute('data-act') ? like(['data-act']) : undefined) ?? ready[0];
}

export function redraw(root: HTMLElement, name: string, html: string): void {
  const part = root.querySelector<HTMLElement>(`[data-part="${name}"]`)!;
  const focused = part.contains(document.activeElement) ? document.activeElement : null;
  const scrolled = [...part.querySelectorAll('.wn-scroll')].map((box) => box.scrollLeft);
  part.innerHTML = html;
  part.querySelectorAll('.wn-scroll').forEach((box, index) => {
    box.scrollLeft = scrolled[index] ?? 0;
  });
  if (focused) sameControl(part, focused)?.focus({ preventScroll: true });
}

export function wire(root: HTMLElement, signal: AbortSignal, { clicks, changes = {}, inputs = {} }: Wiring): void {
  const closest = (event: Event, name: string) => (event.target as Element).closest<HTMLElement>(`[data-${name}]`);
  root.addEventListener('click', (event) => {
    const control = closest(event, 'act');
    if (control && !control.matches(':disabled')) clicks[control.dataset.act!]?.(control.dataset.value ?? '', control);
    followLink(root, event);
  }, { signal });
  root.addEventListener('change', (event) => {
    const control = closest(event, 'change') as HTMLSelectElement | null;
    if (control) changes[control.dataset.change!]?.(control.value, control);
  }, { signal });
  root.addEventListener('input', (event) => {
    const control = closest(event, 'input') as HTMLInputElement | null;
    if (control) inputs[control.dataset.input!]?.(control.value, control);
  }, { signal });
  root.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    if (!(event.target as Element).matches('[role="button"]')) return;
    event.preventDefault();
    (event.target as HTMLElement).click();
  }, { signal });
}

export function wireMenu(root: HTMLElement, signal: AbortSignal): Handler {
  const nav = root.querySelector<HTMLElement>('.wn-bar')!;
  const button = nav.querySelector('.wn-bar__menu')!;
  const set = (isOpen: boolean) => {
    nav.toggleAttribute('data-open', isOpen);
    button.setAttribute('aria-expanded', String(isOpen));
  };
  nav.querySelector('.wn-bar__links')!.addEventListener('click', () => set(false), { signal });
  return () => set(!nav.hasAttribute('data-open'));
}

type Rows = readonly (readonly (string | number)[])[];
export const csvText = (rows: Rows) => rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\n');

export function saveCsv(name: string, rows: Rows): void {
  const text = csvText(rows);
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
