import { describe, expect, test } from 'vitest';
import { captionFile, showCaptions } from '../../../src/demos/landrace/academy/player/captions';
import { SPEEDS, keyAction, nextSpeed, seekTarget, timeText } from '../../../src/demos/landrace/academy/player/controls';

const key = (value: string, more: object = {}) => ({ key: value, ctrlKey: false, metaKey: false, altKey: false, repeat: false, ...more });

describe('the speed button', () => {
  test('steps through the four speeds of the real player, and starts again', () => {
    expect(SPEEDS).toEqual([1, 1.25, 1.5, 2]);
    expect(SPEEDS.map(nextSpeed)).toEqual([1.25, 1.5, 2, 1]);
  });
});

describe('times', () => {
  test.each([[0, '0:00'], [9.9, '0:09'], [60, '1:00'], [134, '2:14'], [3725, '62:05'], [-1, '0:00'], [Number.NaN, '0:00']])(
    '%d seconds read as %s',
    (seconds, text) => expect(timeText(seconds)).toBe(text),
  );
});

describe('the keys of the player', () => {
  test.each([[' ', 'play'], ['k', 'play'], ['m', 'mute'], ['c', 'captions'], ['f', 'fullScreen'], ['M', 'mute'], ['C', 'captions'], ['F', 'fullScreen']])(
    '"%s" does its job',
    (value, action) => expect(keyAction(key(value), false)).toBe(action),
  );

  test('other keys do nothing', () => {
    for (const value of ['x', 'Enter', 'Tab', 'Escape', 'ArrowRight']) expect(keyAction(key(value), false), value).toBeNull();
  });

  test("a browser's own shortcut stays the browser's, for example copy", () => {
    for (const held of ['metaKey', 'ctrlKey', 'altKey']) expect(keyAction(key('c', { [held]: true }), false), held).toBeNull();
  });

  test('a held key counts once', () => {
    expect(keyAction(key('m', { repeat: true }), false)).toBeNull();
  });

  test('the space bar on a button presses that button, and the letters still work there', () => {
    expect(keyAction(key(' '), true)).toBeNull();
    expect(keyAction(key('m'), true)).toBe('mute');
  });
});

describe('the arrow keys on the seek bar', () => {
  test('move five seconds, and stop at both ends', () => {
    expect(seekTarget('ArrowRight', 10, 134)).toBe(15);
    expect(seekTarget('ArrowUp', 10, 134)).toBe(15);
    expect(seekTarget('ArrowLeft', 10, 134)).toBe(5);
    expect(seekTarget('ArrowDown', 3, 134)).toBe(0);
    expect(seekTarget('ArrowRight', 132, 134)).toBe(134);
  });

  test('leave every other key to the browser', () => {
    for (const value of ['Home', 'End', 'PageUp', 'a']) expect(seekTarget(value, 10, 134), value).toBeNull();
  });
});

describe('the captions', () => {
  test('sit beside the video, under the same name', () => {
    expect(captionFile('sample')).toBe('/demos/landrace/academy/sample.vtt');
  });

  test('show and hide', () => {
    const textTracks = [{ mode: 'disabled' }, { mode: 'disabled' }];
    const video = { textTracks } as unknown as HTMLVideoElement;
    showCaptions(video, true);
    expect(textTracks.map(({ mode }) => mode)).toEqual(['showing', 'showing']);
    showCaptions(video, false);
    expect(textTracks.map(({ mode }) => mode)).toEqual(['hidden', 'hidden']);
  });
});
