import { test, type Locator } from '@playwright/test';
import { DOUBLE_PRESS_MS } from '../../../src/demos/double-press';

export const DOUBLE_PRESSES = ['mouse', 'touch', 'webkit'] as const;
export type DoublePress = (typeof DOUBLE_PRESSES)[number];
export const AFTER_DOUBLE_PRESS_MS = DOUBLE_PRESS_MS + 100;
const HALVES_APART_MS = 120;

export const skipWithoutTouch = (kind: DoublePress) => test.skip(kind === 'touch' && test.info().project.name !== 'phone', 'two taps need a touch screen');

export async function doublePress(target: Locator, kind: DoublePress): Promise<void> {
  if (kind === 'mouse') return target.dblclick();
  await target.scrollIntoViewIfNeeded();
  if (kind === 'touch') {
    const box = (await target.boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await target.page().touchscreen.tap(x, y);
    await target.page().touchscreen.tap(x, y);
    return;
  }
  await target.evaluate(async (element, apart) => {
    const { left, top, width, height } = element.getBoundingClientRect();
    const place = { bubbles: true, cancelable: true, view: window, clientX: left + width / 2, clientY: top + height / 2 };
    const tap = (on: Element | null) => {
      on?.dispatchEvent(new PointerEvent('pointerdown', { ...place, pointerType: 'touch' }));
      on?.dispatchEvent(new PointerEvent('click', { ...place, pointerType: 'mouse', detail: 1 }));
    };
    tap(element);
    await new Promise((done) => setTimeout(done, apart));
    tap(document.elementFromPoint(place.clientX, place.clientY));
  }, HALVES_APART_MS);
}
