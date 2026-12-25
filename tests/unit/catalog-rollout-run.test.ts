import { describe, expect, test } from 'vitest';
import {
  chartCalls,
  frameOf,
  INITIAL,
  reduce,
  type Action,
  START_DAY,
  type RunState,
} from '../../src/demos/catalog-rollout/run';
import { PHASES } from '../../src/demos/catalog-rollout/data';

const play = (state: RunState, ...actions: Action[]) => actions.reduce(reduce, state);
function runUntil(state: RunState, isDone: (state: RunState) => boolean, limitMs = 60_000) {
  let ms = 0;
  let now = state;
  while (!isDone(now)) {
    if (ms > limitMs) throw new Error(`still ${now.mode} on day ${now.day} after ${limitMs} ms`);
    now = reduce(now, { type: 'tick', ms: 16 });
    ms += 16;
  }
  return { state: now, ms };
}
const isDeciding = ({ mode }: RunState) => mode === 'deciding';
const started = play(INITIAL, { type: 'start' });
const running = runUntil(started, ({ mode }) => mode === 'playing').state;
const atOutage = runUntil(started, isDeciding).state;
const afterOutage = play(atOutage, { type: 'pick', id: 'hold' }, { type: 'goOn' });
const atStock = runUntil(afterOutage, isDeciding).state;

describe('a full run', () => {
  test('starts as the finished picture: the whole year, at its last point', () => {
    expect(INITIAL.mode).toBe('poster');
    expect(frameOf(INITIAL)).toEqual({ day: 196, zoom: 0 });
  });

  test('reaches the outage about 3 seconds after the first press, with a go-live on the way', () => {
    const { state, ms } = runUntil(started, isDeciding);
    expect(state).toMatchObject({ day: 34, decision: 'outage', picked: null, isRevealed: false });
    expect(ms).toBeLessThan(3_300);
    expect(ms).toBeGreaterThan(2_000);
    const from = running.day;
    expect(PHASES.filter(({ liveDay }) => liveDay > from && liveDay < 34)).toHaveLength(1);
  });

  test('the clock stands still while a decision is open', () => {
    expect(reduce(atOutage, { type: 'tick', ms: 60_000 })).toBe(atOutage);
  });

  test('the second decision comes one day after the first', () => {
    expect(atStock).toMatchObject({ day: 35, decision: 'stock', picked: null, isRevealed: false });
  });

  test('ends on the whole year again', () => {
    const goingOn = play(atStock, { type: 'pick', id: 'reuse' }, { type: 'goOn' });
    const { state } = runUntil(goingOn, ({ mode }) => mode === 'done');
    expect(frameOf(state)).toEqual({ day: 196, zoom: 0 });
  });

  test('a second run asks both questions again', () => {
    const again = play({ ...INITIAL, mode: 'done', settled: ['outage', 'stock'] }, { type: 'start' });
    expect(runUntil(again, isDeciding).state.decision).toBe('outage');
  });

  test('one very long tick never jumps over a decision', () => {
    const open = { ...running, day: 20 };
    expect(reduce(open, { type: 'tick', ms: 1_000_000 })).toMatchObject({ mode: 'deciding', day: 34 });
  });
});

describe('a decision', () => {
  test('needs a call before the run can go on', () => {
    expect(reduce(atOutage, { type: 'goOn' })).toBe(atOutage);
    expect(reduce(atOutage, { type: 'reveal' })).toBe(atOutage);
  });

  test('another call shows its own result first, and then what the team did', () => {
    const picked = play(atOutage, { type: 'pick', id: 'go' });
    expect(picked.isRevealed).toBe(false);
    expect(chartCalls(picked).outage).toBe('go');
    expect(reduce(picked, { type: 'goOn' })).toBe(picked);
    const revealed = play(picked, { type: 'reveal' });
    expect(revealed).toMatchObject({ picked: 'go', isRevealed: true });
    expect(chartCalls(revealed).outage).toBe('hold');
  });

  test('the call that the team made is revealed at once', () => {
    expect(play(atOutage, { type: 'pick', id: 'hold' }).isRevealed).toBe(true);
  });

  test('a visitor can look at every call, also after the reveal', () => {
    const state = play(atOutage, { type: 'pick', id: 'go' }, { type: 'reveal' }, { type: 'pick', id: 'wait' });
    expect(state).toMatchObject({ picked: 'wait', isRevealed: true });
    expect(chartCalls(state).outage).toBe('hold');
  });

  test('the same call again takes it back, until the team’s call is out', () => {
    const open = play(atOutage, { type: 'pick', id: 'go' }, { type: 'pick', id: 'go' });
    expect(open).toMatchObject({ picked: null, isRevealed: false });
    expect(chartCalls(open).outage).toBeNull();
    const revealed = play(atOutage, { type: 'pick', id: 'hold' }, { type: 'pick', id: 'hold' });
    expect(revealed).toMatchObject({ picked: 'hold', isRevealed: true });
  });

  test('an unknown call changes nothing', () => {
    expect(reduce(atOutage, { type: 'pick', id: 'sync' })).toBe(atOutage);
  });

  test('after it, the chart keeps what the team did', () => {
    const state = play(atOutage, { type: 'pick', id: 'go' }, { type: 'reveal' }, { type: 'goOn' });
    expect(state.mode).toBe('playing');
    expect(chartCalls(state)).toEqual({ outage: 'hold', stock: null });
  });
});

describe('moving by hand', () => {
  test('stops the clock on that day', () => {
    expect(play(running, { type: 'scrub', day: 10 })).toMatchObject({ mode: 'paused', day: 10 });
  });

  test('cannot pass an open decision', () => {
    expect(play(running, { type: 'scrub', day: 70 })).toMatchObject({ mode: 'deciding', day: 34 });
    expect(play(afterOutage, { type: 'scrub', day: 70 })).toMatchObject({ mode: 'deciding', day: 35 });
  });

  test('goes back freely, and does not ask an answered question twice', () => {
    const back = play(afterOutage, { type: 'scrub', day: 5 }, { type: 'resume' });
    expect(back.day).toBe(5);
    expect(runUntil(back, isDeciding).state.decision).toBe('stock');
  });

  test('stays inside the rollout', () => {
    expect(play(running, { type: 'scrub', day: -100 }).day).toBe(-18);
  });

  test('does nothing while a question is open or the picture shows the whole year', () => {
    expect(reduce(atOutage, { type: 'scrub', day: 3 })).toBe(atOutage);
    expect(reduce(INITIAL, { type: 'scrub', day: 3 })).toBe(INITIAL);
  });
});

describe('pause and skip', () => {
  test('pause holds the day, and resume goes on from there', () => {
    const paused = play({ ...running, day: 12 }, { type: 'pause' });
    expect(reduce(paused, { type: 'tick', ms: 5_000 })).toBe(paused);
    expect(play(paused, { type: 'resume' })).toMatchObject({ mode: 'playing', day: 12 });
    expect(play(started, { type: 'pause' })).toMatchObject({ mode: 'paused', day: START_DAY });
  });

  test('skip goes to the result from any place, also from an open question', () => {
    for (const state of [INITIAL, started, running, atOutage, atStock]) {
      const end = runUntil(play(state, { type: 'skip' }), ({ mode }) => mode === 'done');
      expect(end.ms).toBeLessThan(2_500);
    }
  });
});

describe('with less motion', () => {
  const calm = { ...INITIAL, isCalm: true };
  const step: Action = { type: 'step' };

  test('each press shows the next moment at once', () => {
    expect(play(calm, step)).toMatchObject({ mode: 'paused', day: 28 });
    expect(play(calm, step, step)).toMatchObject({ mode: 'deciding', decision: 'outage' });
  });

  test('a decision stays on its day until the next press', () => {
    const settled = play(calm, step, step, { type: 'pick', id: 'hold' }, { type: 'goOn' });
    expect(settled).toMatchObject({ mode: 'paused', day: 34 });
    expect(play(settled, step)).toMatchObject({ mode: 'deciding', decision: 'stock' });
  });

  test('the last press shows the whole year, and skip does too', () => {
    const end = { ...calm, mode: 'paused', day: 77, settled: ['outage', 'stock'] } as const;
    expect(play(end, step).mode).toBe('done');
    expect(play(calm, step, { type: 'skip' }).mode).toBe('done');
  });
});
