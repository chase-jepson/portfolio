import { describe, expect, it } from 'vitest';
import {
  INITIAL_DESKTOP,
  defaultFrogPlace,
  desktopReducer,
  minimizeFrames,
  type Bounds,
  type DesktopEvent,
  type DesktopState,
} from '../../src/demos/corc/desktop';

const BOUNDS: Bounds = {
  width: 1038,
  height: 600,
  top: 24,
  bottom: 54,
  frog: { width: 139, height: 100 },
};
const LAST = { x: 1038 - 139, y: 600 - 54 - 100 };

const run = (events: DesktopEvent[], state: DesktopState = INITIAL_DESKTOP, bounds = BOUNDS) =>
  events.reduce((current, event) => desktopReducer(current, event, bounds), state);
const floating = run([{ type: 'minimize' }]);

describe('minimize and restore', () => {
  it('starts open, with a frog that was never moved and no visitor action', () => {
    expect(INITIAL_DESKTOP).toEqual({ isMinimized: false, frog: null, hasTouched: false });
  });

  it('minimizes and restores', () => {
    expect(floating.isMinimized).toBe(true);
    expect(run([{ type: 'restore' }], floating).isMinimized).toBe(false);
  });

  it('changes nothing when the window is already there', () => {
    const open = run([{ type: 'restore' }]);
    expect(open.isMinimized).toBe(false);
    expect(run([{ type: 'minimize' }], floating)).toEqual(floating);
  });

  it('keeps the floating place through a restore, for the next time', () => {
    const moved = run([{ type: 'moveFrog', x: 200, y: 120 }], floating);
    const back = run([{ type: 'restore' }, { type: 'minimize' }], moved);
    expect(back.frog).toEqual({ x: 200, y: 120 });
  });

  it('never changes the state it was given', () => {
    const before = structuredClone(floating);
    run([{ type: 'moveFrog', x: 5, y: 80 }, { type: 'restore' }], floating);
    expect(floating).toEqual(before);
  });
});

describe('where the frog may be', () => {
  it('first floats 24px in from the bottom right, above the dock', () => {
    expect(defaultFrogPlace(BOUNDS)).toEqual({ x: LAST.x - 24, y: LAST.y - 24 });
  });

  it.each<[string, { x: number; y: number }, { x: number; y: number }]>([
    ['the left edge', { x: -400, y: 200 }, { x: 0, y: 200 }],
    ['the menu bar', { x: 300, y: -50 }, { x: 300, y: 24 }],
    ['the right edge', { x: 5000, y: 200 }, { x: LAST.x, y: 200 }],
    ['the dock', { x: 300, y: 590 }, { x: 300, y: LAST.y }],
    ['a corner', { x: 9999, y: 9999 }, LAST],
  ])('stops at %s', (_, asked, place) => {
    expect(run([{ type: 'moveFrog', ...asked }], floating).frog).toEqual(place);
  });

  it('sits on whole pixels, so the drawing stays sharp', () => {
    expect(run([{ type: 'moveFrog', x: 100.4, y: 99.6 }], floating).frog).toEqual({ x: 100, y: 100 });
  });

  it('stays docked while the window is open, as in the app', () => {
    expect(run([{ type: 'moveFrog', x: 10, y: 80 }]).frog).toBeNull();
  });

  it('comes back into view when the panel gets smaller', () => {
    const corner = run([{ type: 'moveFrog', ...LAST }], floating);
    const small = run([{ type: 'resize', width: 942, height: 480 }], corner);
    expect(small.frog).toEqual({ x: 942 - 139, y: 480 - 54 - 100 });
  });

  it('comes back into view also when the panel shrinks while the window is open', () => {
    const docked = run([{ type: 'moveFrog', ...LAST }, { type: 'restore' }], floating);
    expect(run([{ type: 'resize', width: 942, height: 480 }], docked).frog).toEqual({ x: 803, y: 326 });
  });

  it('stays at the top left of a panel that is too small for it', () => {
    const moved = run([{ type: 'moveFrog', x: 300, y: 300 }], floating);
    expect(run([{ type: 'resize', width: 100, height: 120 }], moved).frog).toEqual({ x: 0, y: 24 });
  });

  it('a frog that was never moved has no place to keep', () => {
    expect(run([{ type: 'resize', width: 942, height: 480 }], floating).frog).toBeNull();
  });
});

describe('hasTouched', () => {
  it.each<[string, DesktopEvent]>([
    ['minimizing', { type: 'minimize' }],
    ['restoring', { type: 'restore' }],
    ['moving the frog', { type: 'moveFrog', x: 1, y: 1 }],
    ['clicking the frog', { type: 'touchFrog' }],
  ])('is set by %s', (_, event) => {
    expect(run([event]).hasTouched).toBe(true);
  });

  it('is not set by a resize, and stays set after one', () => {
    const resize: DesktopEvent = { type: 'resize', width: 942, height: 480 };
    expect(run([resize]).hasTouched).toBe(false);
    expect(run([resize], floating).hasTouched).toBe(true);
  });
});

describe('minimizeFrames', () => {
  const from = { x: 8, y: 30, width: 922, height: 516 };
  const to = { x: 470, y: 555, width: 64, height: 36 };
  const frames = minimizeFrames(from, to);
  const boxes = frames.map(({ transform }) => {
    const [x, y, sx, sy] = transform!.toString().match(/-?[\d.]+(?:e-?\d+)?/g)!.map(Number) as [
      number, number, number, number,
    ];
    return { x: from.x + x, y: from.y + y, width: from.width * sx, height: from.height * sy };
  });

  it('starts at the window and ends on its small copy in the dock', () => {
    for (const key of ['x', 'y', 'width', 'height'] as const) {
      expect(boxes[0]![key], key).toBeCloseTo(from[key], 1);
      expect(boxes.at(-1)![key], key).toBeCloseTo(to[key], 1);
    }
  });

  it('only shrinks and falls, and never leaves the space between the two', () => {
    boxes.slice(1).forEach((box, i) => {
      const before = boxes[i]!;
      expect(box.width).toBeLessThanOrEqual(before.width + 0.01);
      expect(box.y).toBeGreaterThanOrEqual(before.y - 0.01);
      expect(box.y + box.height).toBeLessThanOrEqual(to.y + to.height + 0.01);
      expect(box.x).toBeGreaterThanOrEqual(from.x - 0.01);
      expect(box.x + box.width).toBeLessThanOrEqual(from.x + from.width + 0.01);
    });
  });
});
