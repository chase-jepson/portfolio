import { describe, expect, it } from 'vitest';
import { ROTATE_AT_PCT } from '../../src/demos/corc/constants';
import { inlineScript, parseScript } from '../../src/demos/corc/script';
import scriptJson from '../../src/demos/corc/script.json';
import type { PaneSeed, Script, Stage } from '../../src/demos/corc/types';
import { brokenRules, isPrivateDataMissing, privateRules } from './helpers/private-data';

const stage = (): Stage => ({
  handoff: ['Goal: g', 'Done: d', 'Next: n', 'Open question: q'],
  resume: [{ afterMs: 100, type: 'line', text: 'x' }],
});

const claudeSeed = (id: 'a' | 'c'): PaneSeed => ({
  id,
  provider: 'claude',
  label: 'x',
  account: 'Acct',
  ctxPct: 10,
  stages: [stage()],
  startLines: [],
});

const codexSeed = (id: 'b' | 'd'): PaneSeed => ({
  id,
  provider: 'codex',
  label: 'y',
  account: 'Acct',
  ctxPct: 10,
  startLines: [],
});

function base(): Script {
  return {
    version: 1,
    durationMs: 1000,
    accounts: { Acct: { fiveHourPct: 1, weekPct: 1, resetMin: 1 } },
    panes: [claudeSeed('a'), codexSeed('b'), claudeSeed('c'), codexSeed('d')],
    events: [],
  };
}

describe('parseScript', () => {
  it('accepts a minimal valid script', () => {
    expect(() => parseScript(base())).not.toThrow();
  });

  it('rejects unsorted events', () => {
    const s = base();
    s.events = [
      { atMs: 500, type: 'line', pane: 'a', text: 'x' },
      { atMs: 100, type: 'line', pane: 'a', text: 'y' },
    ];
    expect(() => parseScript(s)).toThrow(/sorted/);
  });

  it('rejects unknown pane id', () => {
    const s = base();
    s.events = [{ atMs: 1, type: 'line', pane: 'z' as 'a', text: 'x' }];
    expect(() => parseScript(s)).toThrow(/unknown pane id/);
  });

  it('rejects event past durationMs', () => {
    const s = base();
    s.events = [{ atMs: 1001, type: 'line', pane: 'a', text: 'x' }];
    expect(() => parseScript(s)).toThrow(/past durationMs/);
  });

  it('rejects a pane whose account is missing from accounts', () => {
    const s = base();
    s.panes = [{ ...claudeSeed('a'), account: 'Nope' }, ...s.panes.slice(1)];
    expect(() => parseScript(s)).toThrow(/account/);
  });

  it('rejects a Claude pane without exactly 4 handoff lines', () => {
    const s = base();
    s.panes = [
      { ...claudeSeed('a'), stages: [{ ...stage(), handoff: ['one', 'two', 'three'] }] },
      ...s.panes.slice(1),
    ];
    expect(() => parseScript(s)).toThrow(/handoff/);
  });

  it('rejects a Codex pane that has a handoff stage', () => {
    const s = base();
    s.panes = [s.panes[0]!, { ...codexSeed('b'), stages: [stage()] }, ...s.panes.slice(2)];
    expect(() => parseScript(s)).toThrow(/stages/);
  });
});

type Mutation = [name: string, mutate: (s: Record<string, any>) => void, error: RegExp];
const ev = (extra: Record<string, unknown>) => ({ atMs: 1, type: 'line', pane: 'a', text: 'x', ...extra });

const mutations: Mutation[] = [
  ['line text is a number', (s) => (s.events = [ev({ text: 5 })]), /text/],
  ['message body is missing', (s) => (s.events = [ev({ type: 'message', from: 'a', to: 'c', id: 'm', state: 'queued', body: undefined })]), /body/],
  ['ctx delta is NaN', (s) => (s.events = [ev({ type: 'ctx', delta: NaN })]), /delta/],
  ['ctx delta is a string', (s) => (s.events = [ev({ type: 'ctx', delta: '5' })]), /delta/],
  ['atMs is negative', (s) => (s.events = [ev({ atMs: -1 })]), /atMs/],
  ['atMs is Infinity', (s) => (s.events = [ev({ atMs: Infinity })]), /atMs/],
  ['durationMs is NaN', (s) => (s.durationMs = NaN), /durationMs/],
  ['usage number is NaN', (s) => (s.events = [ev({ type: 'usage', account: 'Acct', fiveHourPct: NaN, weekPct: 1, resetMin: 1 })]), /fiveHourPct/],
  ['account usage number is a string', (s) => (s.accounts.Acct.weekPct = '1'), /weekPct/],
  ['usage account is a prototype key', (s) => (s.events = [ev({ type: 'usage', account: 'toString', fiveHourPct: 1, weekPct: 1, resetMin: 1 })]), /account/],
  ['pane account is a prototype key', (s) => (s.panes[0].account = 'constructor'), /account/],
  ['status is unknown', (s) => (s.events = [ev({ type: 'status', status: 'sleeping' })]), /status/],
  ['message state is unknown', (s) => (s.events = [ev({ type: 'message', from: 'a', to: 'c', id: 'm', body: 'b', state: 'read' })]), /state/],
  ['rotation phase is unknown', (s) => (s.events = [ev({ type: 'rotation', rotationId: 'r', fromGeneration: 0, phase: 'nominal' })]), /phase/],
  ['event type is unknown', (s) => (s.events = [ev({ type: 'explode' })]), /unknown event type/],
  ['generation is negative', (s) => (s.events = [ev({ generation: -1 })]), /generation/],
  ['generation is fractional', (s) => (s.events = [ev({ generation: 1.5 })]), /generation/],
  ['pane label is a number', (s) => (s.panes[0].label = 7), /label/],
  ['startLines holds a number', (s) => (s.panes[0].startLines = [1]), /startLines/],
  ['handoff line is a number', (s) => (s.panes[0].stages[0].handoff = ['a', 'b', 'c', 4]), /handoff/],
  ['a Claude pane has no stages', (s) => (s.panes[0].stages = []), /stages/],
  ['a resume step has no time', (s) => (s.panes[0].stages[0].resume = [{ type: 'line', text: 'x' }]), /afterMs/],
  ['resume steps are out of order', (s) => (s.panes[0].stages[0].resume = [{ afterMs: 9, type: 'line', text: 'x' }, { afterMs: 1, type: 'line', text: 'y' }]), /order/],
  ['a resume step rotates a pane', (s) => (s.panes[0].stages[0].resume = [{ afterMs: 1, type: 'rotation' }]), /type/],
  ['a resume step sends to an unknown pane', (s) => (s.panes[0].stages[0].resume = [{ afterMs: 1, type: 'message', id: 'm', to: 'z', body: 'b' }]), /unknown pane id/],
  ['a line names a stage that does not exist', (s) => (s.events = [ev({ stage: 1 })]), /stage/],
  ['a resume step names a stage that does not exist', (s) => (s.panes[0].stages[0].resume[0].stage = 4), /stage/],
  ['a Codex line names a stage', (s) => (s.events = [ev({ pane: 'b', stage: 0 })]), /stage/],
  ['pane id appears twice', (s) => (s.panes[3].id = 'c'), /exactly once/],
  ['pane d is missing', (s) => s.panes.pop(), /exactly once/],
  ['error names the event index', (s) => (s.events = [ev({}), ev({ text: 5 })]), /event 1/],
];

describe('parseScript strict validation', () => {
  it.each(mutations)('rejects: %s', (_name, mutate, error) => {
    const s = structuredClone(base()) as Record<string, any>;
    mutate(s);
    expect(() => parseScript(s)).toThrow(error);
  });
});

describe('script.json', () => {
  const script = parseScript(scriptJson);
  const claudeIds = script.panes.filter((p) => p.provider === 'claude').map((p) => p.id);
  const codexIds = script.panes.filter((p) => p.provider === 'codex').map((p) => p.id);

  it('parses; has 2 claude (a, c) and 2 codex (b, d) panes', () => {
    expect(claudeIds.sort()).toEqual(['a', 'c']);
    expect(codexIds.sort()).toEqual(['b', 'd']);
  });

  it('is synthetic', () => {
    const text = JSON.stringify(scriptJson);
    for (const pattern of [/\/Users\//, /treez/i, /chase/i, /github\.com/, /\.swift/]) {
      expect(text).not.toMatch(pattern);
    }
    if (!isPrivateDataMissing) expect(brokenRules(text, privateRules('corc'))).toEqual([]);
  });

  it('has no message or rotation event involving a Codex pane', () => {
    for (const e of script.events) {
      if (e.type === 'message') {
        expect(claudeIds).toContain(e.from);
        expect(claudeIds).toContain(e.to);
      }
      if (e.type === 'rotation') expect(claudeIds).toContain(e.pane);
    }
  });

  it('rotates pane a once, with the prompt at a context the app can ask at', () => {
    const seed = script.panes.find((p) => p.id === 'a')!;
    const firstIndex = script.events.findIndex((e) => e.type === 'rotation' && e.pane === 'a');
    expect(firstIndex).toBeGreaterThanOrEqual(0);
    const first = script.events[firstIndex]!;
    expect(first.type === 'rotation' && first.phase).toBe('pending');
    const before = script.events.slice(0, firstIndex);
    const ctx = before.reduce(
      (sum, e) => (e.type === 'ctx' && e.pane === 'a' ? sum + e.delta : sum),
      seed.ctxPct,
    );
    expect(ctx).toBe(ROTATE_AT_PCT);
    expect(ROTATE_AT_PCT).toBeGreaterThanOrEqual(50);
    expect(ROTATE_AT_PCT).toBeLessThanOrEqual(85);
    const ids = new Set(
      script.events.flatMap((e) => (e.type === 'rotation' ? [e.rotationId] : [])),
    );
    expect(ids.size).toBe(1);
  });

  it('tags every event of a Claude session with its generation, so a visitor rotation drops it', () => {
    const own = script.events.filter((e) => {
      if (e.type === 'message') return true;
      return (e.type === 'ctx' || e.type === 'line' || e.type === 'status') && claudeIds.includes(e.pane);
    });
    expect(own.length).toBeGreaterThan(0);
    for (const e of own) expect((e as { generation?: number }).generation, JSON.stringify(e)).toBe(0);
  });

  it('ends every stage at rest, soon after its last line', () => {
    for (const pane of script.panes.filter((p) => p.provider === 'claude')) {
      for (const { resume } of pane.stages!) {
        expect(resume.at(-1)).toMatchObject({ type: 'status', status: 'idle' });
        const lines = resume.filter((step) => step.type === 'line' || step.type === 'message');
        expect(resume.at(-1)!.afterMs - lines.at(-1)!.afterMs).toBeLessThanOrEqual(6000);
      }
    }
  });
});

describe('inlineScript', () => {
  it('gives back the same script, with no text that could close its tag', () => {
    const script = base();
    script.panes[0]!.startLines = ['</script><b>'];
    const text = inlineScript(script);
    expect(text).not.toContain('<');
    expect(JSON.parse(text)).toEqual(script);
  });

  it('throws on bad data', () => {
    expect(() => inlineScript({ ...base(), version: 2 })).toThrow();
  });
});
