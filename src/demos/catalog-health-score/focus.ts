import type { Target } from './guide';

const GLOW_MS = 1600;

function fieldOf(root: HTMLElement, words: string): HTMLElement | null {
  const label = [...root.querySelectorAll('label')].find((each) => each.textContent?.trim() === words);
  if (label?.htmlFor) return root.ownerDocument.getElementById(label.htmlFor);
  const multi = [...root.querySelectorAll('.pc-multi__label')].find((each) => each.textContent?.trim() === words);
  return multi?.parentElement?.querySelector('button') ?? null;
}

const TARGETS: Record<Target, (root: HTMLElement, isEffectDone: boolean) => HTMLElement | null> = {
  size: (root) => root.querySelector('[data-section="sku"] .pc-product__top button'),
  photo: (root) => root.querySelector('[data-guide="photo"]'),
  classification: (root) => fieldOf(root, 'Classification'),
  subcategory: (root) => fieldOf(root, 'Subcategory *'),
  length: (root) => fieldOf(root, 'Description'),
  tags: (root, isEffectDone) => fieldOf(root, isEffectDone ? 'Flavor' : 'Effects'),
  words: (root) => fieldOf(root, 'Description'),
};

function slideTo(field: HTMLElement) {
  const box = field.closest<HTMLElement>('.k-drawer__body');
  if (!box) return;
  const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const offset = field.getBoundingClientRect().top - box.getBoundingClientRect().top;
  const top = box.scrollTop + offset - (box.clientHeight - field.offsetHeight) / 2;
  box.scrollTo({ top: Math.max(0, top), behavior: isStill ? 'instant' : 'smooth' });
}

export function showField(root: HTMLElement, target: Target, isEffectDone: boolean): boolean {
  const field = TARGETS[target](root, isEffectDone);
  if (!field) return false;
  slideTo(field);
  field.focus({ preventScroll: true });
  const box = field.closest<HTMLElement>('.k-field, .pc-multi') ?? field;
  box.classList.add('chs-glow');
  setTimeout(() => box.classList.remove('chs-glow'), GLOW_MS);
  return true;
}
