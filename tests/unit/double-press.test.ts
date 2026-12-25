import { expect, test } from 'vitest';
import { DOUBLE_PRESS_MS, doublePressRule } from '../../src/demos/double-press';

const HERE = { clientX: 200, clientY: 400 };
type Press = [click: { timeStamp: number; detail: number; clientX: number; clientY: number }, pointer: string];
const mouse = (timeStamp: number, detail: number, place = HERE): Press => [{ timeStamp, detail, ...place }, 'mouse'];
const tap = (timeStamp: number, detail = 1, place = HERE): Press => [{ timeStamp, detail, ...place }, 'touch'];
const key = (timeStamp: number, lastPointer = 'mouse'): Press => [{ timeStamp, detail: 0, clientX: 0, clientY: 0 }, lastPointer];
const ignored = (presses: Press[]) => {
  const isSecondHalf = doublePressRule();
  return presses.map((press) => isSecondHalf(...press));
};

test('the second half of a double click is ignored, and the next press counts', () => {
  expect(ignored([mouse(1000, 1), mouse(1120, 2), mouse(1000 + DOUBLE_PRESS_MS, 3)])).toEqual([false, true, false]);
});

test('a slow double click, at the speed that its user chose, is still one press', () => {
  expect(ignored([mouse(1000, 1), mouse(1000 + 2 * DOUBLE_PRESS_MS, 2)])).toEqual([false, true]);
});

test('a double tap counts once when both halves say they are the first, as in WebKit', () => {
  expect(ignored([tap(1000, 1), tap(1180, 1)])).toEqual([false, true]);
});

test('a browser that doesn’t say what pressed is treated like a finger', () => {
  expect(ignored([[{ timeStamp: 1000, detail: 1, ...HERE }, ''], [{ timeStamp: 1180, detail: 1, ...HERE }, '']])).toEqual([false, true]);
});

test('fast taps in one place never get stuck: an ignored tap doesn’t start the time again', () => {
  expect(ignored([0, 300, 600, 900, 1200, 1500, 1200 + DOUBLE_PRESS_MS].map((at) => tap(at)))).toEqual([false, true, false, true, false, true, false]);
});

test('fast clicks in one place never get stuck, even when the system counts them as one long multiple click', () => {
  expect(ignored([1, 2, 3, 4, 5].map((detail, at) => mouse(at * 300, detail)))).toEqual([false, true, false, true, false]);
});

test('two single clicks of a mouse both count, however fast: the system says that they are not a double click', () => {
  expect(ignored([mouse(1000, 1), mouse(1100, 1)])).toEqual([false, false]);
});

test('a quick tap somewhere else counts', () => {
  expect(ignored([tap(1000), tap(1150, 1, { clientX: 200, clientY: 460 })])).toEqual([false, false]);
});

test('a press of a key always counts, also twice in a row, whatever pressed before it', () => {
  expect(ignored([key(1000), key(1050), key(1100, 'touch'), key(1150, 'touch')])).toEqual([false, false, false, false]);
});

test('a key press between the halves of a double click changes nothing', () => {
  expect(ignored([mouse(1000, 1), key(1050), mouse(1120, 2)])).toEqual([false, false, true]);
});

test.each(['touch', 'mouse'])('Mobile Safari: the second tap counts as 2 for gaps of 47 to 384 ms, and is ignored (pointer says %s)', (pointer) => {
  for (const gap of [47, 120, 384]) expect(ignored([[{ timeStamp: 1000, detail: 1, ...HERE }, pointer], [{ timeStamp: 1000 + gap, detail: 2, ...HERE }, pointer]])).toEqual([false, true]);
});

test('Mobile Safari: a second tap that counts as 1 is ignored at 466 ms and counts at 618 ms', () => {
  expect(ignored([tap(1000, 1), tap(1466, 1)])).toEqual([false, true]);
  expect(ignored([tap(1000, 1), tap(1618, 1)])).toEqual([false, false]);
});

test('Mobile Safari: a click reported 8 px across and down from the tap is still the same place', () => {
  expect(ignored([tap(1000, 1), tap(1466, 1, { clientX: HERE.clientX + 8, clientY: HERE.clientY + 8 })])).toEqual([false, true]);
  expect(ignored([tap(1000, 1), tap(1466, 1, { clientX: HERE.clientX - 8, clientY: HERE.clientY - 8 })])).toEqual([false, true]);
});
