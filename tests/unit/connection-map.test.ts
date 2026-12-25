import { describe, expect, test } from 'vitest';
import { MAX_WEEKS, START, act, canDo, viewOf, type MapState } from '../../src/lib/connection-map';

describe('the connection map', () => {
  test('sets the migration to the day before the launch, whatever the week', () => {
    expect(viewOf(START)).toEqual({ launch: 'Thu, Mar 18', migration: 'Wed, Mar 17', status: 'In progress' });
    expect(viewOf({ weeks: 2, isDone: false })).toMatchObject({ launch: 'Thu, Apr 1', migration: 'Wed, Mar 31' });
  });

  test('carries a new launch date from Rocketlane to Jira, through Salesforce and Zapier', () => {
    const step = act(START, 'later');
    expect(step.state).toEqual({ weeks: 1, isDone: false });
    expect(step.route).toEqual(['rocketlane', 'salesforce', 'zapier', 'jira']);
    expect(step.carried).toBe('Wed, Mar 24, to Jira');
    expect(step.message).toContain('Thu, Mar 25');
  });

  test('brings the finished status back to Salesforce, and never to Rocketlane', () => {
    const step = act(START, 'finish');
    expect(viewOf(step.state).status).toBe('Done');
    expect(step.route).toEqual(['jira', 'zapier', 'salesforce']);
  });

  test('stops at the end of the calendar, and after the migration is done', () => {
    const last: MapState = { weeks: MAX_WEEKS, isDone: false };
    const done: MapState = { weeks: 1, isDone: true };
    expect(canDo(last, 'later')).toBe(false);
    expect(act(last, 'later').state).toBe(last);
    for (const action of ['later', 'finish'] as const) expect(canDo(done, action)).toBe(false);
  });

  test('starts again only when something changed', () => {
    expect(canDo(START, 'reset')).toBe(false);
    expect(act({ weeks: 2, isDone: true }, 'reset').state).toEqual(START);
  });

  test('leaves the state it was given alone', () => {
    const state = Object.freeze({ weeks: 1, isDone: false });
    act(state, 'later');
    act(state, 'finish');
    expect(state).toEqual({ weeks: 1, isDone: false });
  });
});
