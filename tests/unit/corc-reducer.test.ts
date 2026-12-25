import { describe, expect, it } from 'vitest';
import { advance, applyEvent, initialState, stateAt, usageTint, visibleBanner } from '../../src/demos/corc/reducer';
import { parseScript } from '../../src/demos/corc/script';
import scriptJson from '../../src/demos/corc/script.json';
import type { TimelineEvent } from '../../src/demos/corc/types';

const script = parseScript(scriptJson);

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

describe('applyEvent', () => {
  it('does not mutate its input', () => {
    const frozen = deepFreeze(initialState(script));
    const events: TimelineEvent[] = [
      { atMs: 1, type: 'line', pane: 'a', text: 'x' },
      { atMs: 1, type: 'ctx', pane: 'a', delta: 5 },
      { atMs: 1, type: 'status', pane: 'a', status: 'idle' },
      { atMs: 1, type: 'usage', account: 'Claude · Personal', fiveHourPct: 50, weekPct: 1, resetMin: 1 },
      { atMs: 1, type: 'message', id: 'z', from: 'a', to: 'c', body: 'hi', state: 'queued' },
    ];
    for (const event of events) {
      const next = applyEvent(frozen, event);
      expect(next).not.toBe(frozen);
    }
  });

  it('adds ctx deltas and clamps to 0..100', () => {
    const s0 = initialState(script);
    const start = s0.panes.a.ctxPct;
    const s1 = applyEvent(s0, { atMs: 1, type: 'ctx', pane: 'a', delta: 5 });
    expect(s1.panes.a.ctxPct).toBe(start + 5);
    const high = applyEvent(s0, { atMs: 1, type: 'ctx', pane: 'a', delta: 500 });
    expect(high.panes.a.ctxPct).toBe(100);
    const low = applyEvent(s0, { atMs: 1, type: 'ctx', pane: 'a', delta: -500 });
    expect(low.panes.a.ctxPct).toBe(0);
  });

  it('keeps only the last 6 lines per pane', () => {
    let s = initialState(script);
    for (let i = 0; i < 10; i++) s = applyEvent(s, { atMs: i, type: 'line', pane: 'b', text: `l${i}` });
    expect(s.panes.b.lines).toEqual(['l4', 'l5', 'l6', 'l7', 'l8', 'l9']);
  });

  it('ignores an event tagged with another generation; untagged always applies', () => {
    const s0 = initialState(script);
    const ctx = applyEvent(s0, { atMs: 1, type: 'ctx', pane: 'a', delta: 5, generation: 1 });
    const line = applyEvent(s0, { atMs: 1, type: 'line', pane: 'a', text: 'late', generation: 1 });
    const status = applyEvent(s0, { atMs: 1, type: 'status', pane: 'a', status: 'idle', generation: 1 });
    expect(ctx).toEqual(s0);
    expect(line).toEqual(s0);
    expect(status).toEqual(s0);
    const untagged = applyEvent(s0, { atMs: 1, type: 'ctx', pane: 'a', delta: 5 });
    expect(untagged.panes.a.ctxPct).toBe(s0.panes.a.ctxPct + 5);
    const matching = applyEvent(s0, { atMs: 1, type: 'ctx', pane: 'a', delta: 5, generation: 0 });
    expect(matching.panes.a.ctxPct).toBe(s0.panes.a.ctxPct + 5);
  });

  it('updates state.usage[account]; initial usage equals script.accounts', () => {
    const s0 = initialState(script);
    expect(s0.usage).toEqual(script.accounts);
    const s1 = applyEvent(s0, {
      atMs: 1,
      type: 'usage',
      account: 'Claude · Personal',
      fiveHourPct: 78,
      weekPct: 33,
      resetMin: 100,
    });
    expect(s1.usage['Claude · Personal']).toEqual({ fiveHourPct: 78, weekPct: 33, resetMin: 100 });
    expect(s0.usage['Claude · Personal']!.fiveHourPct).toBe(42);
  });

  it('advances messages queued, delivered, acknowledged and never goes backward', () => {
    const msg = (state: 'queued' | 'delivered' | 'acknowledged'): TimelineEvent => ({
      atMs: 1,
      type: 'message',
      id: 'q',
      from: 'a',
      to: 'c',
      body: 'hi',
      state,
    });
    let s = initialState(script);
    s = applyEvent(s, msg('queued'));
    expect(s.messages.map((m) => m.state)).toEqual(['queued']);
    s = applyEvent(s, msg('delivered'));
    expect(s.messages[0]!.state).toBe('delivered');
    s = applyEvent(s, msg('acknowledged'));
    expect(s.messages[0]!.state).toBe('acknowledged');
    s = applyEvent(s, msg('queued'));
    expect(s.messages[0]!.state).toBe('acknowledged');
    s = applyEvent(s, msg('delivered'));
    expect(s.messages[0]!.state).toBe('acknowledged');
    expect(s.messages).toHaveLength(1);
  });
});

describe('stateAt', () => {
  it('at 0 equals initialState', () => {
    expect(stateAt(script, [], 0)).toEqual(initialState(script));
  });

  it('is deterministic', () => {
    expect(stateAt(script, [], 20_000)).toEqual(stateAt(script, [], 20_000));
  });

  it('equals folding events one by one up to t', () => {
    const t = 30_000;
    const folded = script.events
      .filter((e) => e.atMs <= t)
      .reduce(applyEvent, initialState(script));
    expect(stateAt(script, [], t)).toEqual({ ...advance(folded, t), atMs: t });
  });

  it('applies equal-time events in order: script before injected, script events in file order', () => {
    const tie = { ...script, events: [
      { atMs: 100, type: 'line', pane: 'b', text: 's1' },
      { atMs: 100, type: 'line', pane: 'b', text: 's2' },
    ] } as typeof script;
    const injected: TimelineEvent[] = [{ atMs: 100, type: 'line', pane: 'b', text: 'inj' }];
    expect(stateAt(tie, injected, 100).panes.b.lines.slice(-3)).toEqual(['s1', 's2', 'inj']);
    const at12 = script.events.filter((e) => e.atMs === 12_000).map((e) => e.type);
    expect(at12.indexOf('ctx')).toBeLessThan(at12.indexOf('rotation'));
  });

  it('merges injected events in time order', () => {
    const injected: TimelineEvent[] = [{ atMs: 500, type: 'line', pane: 'b', text: 'injected' }];
    const s = stateAt(script, injected, 1000);
    expect(s.panes.b.lines.at(-2)).toBe('injected');
  });
});

describe('usageTint', () => {
  it('uses the warn and critical thresholds', () => {
    expect(usageTint(74)).toBe('normal');
    expect(usageTint(75)).toBe('warning');
    expect(usageTint(89)).toBe('warning');
    expect(usageTint(90)).toBe('critical');
  });
});

describe('visibleBanner', () => {
  it('hides the banner once atMs reaches untilMs', () => {
    const pane = { ...initialState(script).panes.a, banner: { text: 'Rotated', untilMs: 1000 } };
    expect(visibleBanner(pane, 999)).toBe('Rotated');
    expect(visibleBanner(pane, 1000)).toBeNull();
    expect(visibleBanner({ ...pane, banner: { text: 'Stay', untilMs: null } }, 99_999)).toBe('Stay');
    expect(visibleBanner({ ...pane, banner: null }, 0)).toBeNull();
  });
});
