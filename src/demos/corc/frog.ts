import type { Place } from './desktop';
import { el } from './dom';

export const DRAG_THRESHOLD_PX = 3;
const KEY_STEP_PX = 20;
const KEY_MOVES: Record<string, readonly [number, number]> = {
  ArrowLeft: [-KEY_STEP_PX, 0],
  ArrowRight: [KEY_STEP_PX, 0],
  ArrowUp: [0, -KEY_STEP_PX],
  ArrowDown: [0, KEY_STEP_PX],
};
const HELP_ID = 'corc-frog-help';

export interface FrogView {
  element: HTMLElement;
  onClick(handler: () => void): void;
  focus(): void;
  setExpanded(isExpanded: boolean): void;
}

export interface MovableFrog extends FrogView {
  moveTo(place: Place, how: 'glide' | 'jump'): void;
  setFloating(isFloating: boolean): void;
  isExpanded(): boolean;
}

interface Press {
  pointer: number;
  x: number;
  y: number;
  from: Place;
  hasMoved: boolean;
}

export function createFrog(onMove: (place: Place, how: 'glide' | 'jump') => void): MovableFrog {
  const button = el('button', {
    class: 'frog-button',
    type: 'button',
    'aria-label': 'Corc',
    'aria-expanded': 'false',
    title: 'Ask Corc a question',
    'data-testid': 'corc-frog',
  });
  const element = el(
    'div',
    { class: 'frog', 'data-testid': 'corc-frog-box' },
    el('div', { class: 'avatar-slot', 'data-testid': 'corc-avatar-slot' }),
    button,
    el(
      'p',
      { id: HELP_ID, hidden: '' },
      'The window is minimized. Move Corc with the arrow keys.',
    ),
  );
  let place: Place = { x: 0, y: 0 };
  let isFloating = false;
  let press: Press | null = null;
  let wasDragged = false;

  button.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || press) return;
    wasDragged = false;
    const { pointerId, clientX, clientY } = event;
    press = { pointer: pointerId, x: clientX, y: clientY, from: place, hasMoved: false };
    button.setPointerCapture(pointerId);
  });
  button.addEventListener('pointermove', (event) => {
    if (!press || event.pointerId !== press.pointer) return;
    const [dx, dy] = [event.clientX - press.x, event.clientY - press.y];
    if (!press.hasMoved && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
    press = { ...press, hasMoved: true };
    if (!isFloating) return;
    element.dataset.held = 'true';
    onMove({ x: press.from.x + dx, y: press.from.y + dy }, 'jump');
  });
  button.addEventListener('lostpointercapture', (event) => {
    if (event.pointerId !== press?.pointer) return;
    wasDragged = press.hasMoved;
    press = null;
    delete element.dataset.held;
  });
  button.addEventListener('keydown', (event) => {
    const move = KEY_MOVES[event.key];
    const hasModifier = event.metaKey || event.ctrlKey || event.altKey || event.shiftKey;
    if (!move || !isFloating || hasModifier) return;
    event.preventDefault();
    onMove({ x: place.x + move[0], y: place.y + move[1] }, 'glide');
  });

  return {
    element,
    onClick(handler) {
      button.addEventListener('click', (event) => {
        if (event.detail > 0 && wasDragged) return;
        handler();
      });
    },
    focus: () => button.focus({ preventScroll: true }),
    setExpanded: (isExpanded) => button.setAttribute('aria-expanded', String(isExpanded)),
    isExpanded: () => button.getAttribute('aria-expanded') === 'true',
    moveTo(next, how) {
      place = next;
      element.dataset.move = how;
      element.style.transform = `translate(${next.x}px, ${next.y}px)`;
    },
    setFloating(next) {
      isFloating = next;
      element.dataset.floating = String(next);
      if (next) button.setAttribute('aria-describedby', HELP_ID);
      else button.removeAttribute('aria-describedby');
    },
  };
}
