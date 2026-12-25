import { expect, test } from 'vitest';
import { choose, FIRST_POPUP, press, reportFor, type PopupState } from '../../src/demos/winston-adoption/logic/popups';

const after = (state: PopupState, ...actions: Parameters<typeof press>[1][]) => actions.reduce(press, state);
const webinar = choose(FIRST_POPUP, 'webinar');

test('closing the recap leaves it closed, and the launcher brings it back as a second view', () => {
  expect(FIRST_POPUP.isOpen.recap).toBe(true);
  const closed = after(FIRST_POPUP, 'close');
  expect(closed.isOpen.recap).toBe(false);
  expect(reportFor(closed, 'recap')).toMatchObject({ views: 1, clicks: 0, count: { close: 1 } });
  const back = after(closed, 'launcher');
  expect(back.isOpen.recap).toBe(true);
  expect(back.log.map(({ action }) => action)).toEqual(['shown', 'close', 'launcher', 'shown']);
  expect(reportFor(back, 'recap')).toMatchObject({ views: 2, clicks: 0, count: { launcher: 1 } });
});

test('Register and Sign in are recorded apart, and Pendo’s own report adds them up', () => {
  const both = after(webinar, 'register', 'again', 'signin');
  expect(reportFor(both, 'webinar')).toEqual({ views: 2, clicks: 2, count: { shown: 2, register: 1, signin: 1 } });
  expect(both.isOpen.webinar).toBe(false);
});

test('“See my recap” and “Sign up free” are recorded apart', () => {
  const both = after(FIRST_POPUP, 'recap', 'launcher', 'signup');
  expect(reportFor(both, 'recap').count).toEqual({ shown: 2, recap: 1, launcher: 1, signup: 1 });
  expect(reportFor(after(FIRST_POPUP, 'signup'), 'recap').count).toEqual({ shown: 1, signup: 1 });
});

test('closing the webinar popup or asking for a reminder is not a click-through', () => {
  expect(reportFor(after(webinar, 'later'), 'webinar').clicks).toBe(0);
  expect(reportFor(after(webinar, 'close'), 'webinar').clicks).toBe(0);
});

test('each campaign keeps its own count, and only its first visit shows its popup', () => {
  expect(webinar.isOpen.webinar).toBe(true);
  const closed = after(webinar, 'register');
  const returned = choose(choose(closed, 'recap'), 'webinar');
  expect(returned.isOpen).toEqual({ recap: true, webinar: false });
  expect(reportFor(returned, 'recap')).toMatchObject({ views: 1, clicks: 0 });
  expect(reportFor(returned, 'webinar')).toMatchObject({ views: 1, clicks: 1 });
});

test('a button of a closed popup does nothing, and an open one is not shown twice', () => {
  const closed = after(webinar, 'register');
  expect(after(closed, 'signin')).toBe(closed);
  expect(after(FIRST_POPUP, 'launcher')).toBe(FIRST_POPUP);
});
