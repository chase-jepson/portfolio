import { describe, expect, it } from 'vitest';
import {
  ACK_AFTER_ROTATED_MS,
  CONFIRMED_AFTER_MS,
  DELIVERED_AFTER_MS,
  FRESH_CTX_PCT,
  PAUSE_AFTER_QUEUED_MS,
  ROTATED_BANNER_MS,
  ROTATE_AT_PCT,
} from '../../src/demos/corc/constants';
import { applyEvent, restAt, stateAt, visibleBanner } from '../../src/demos/corc/reducer';
import {
  ROTATION_OFFSETS_MS,
  pickRotationTarget,
  planManualRotation,
  shownStatus,
} from '../../src/demos/corc/rotation';
import { parseScript } from '../../src/demos/corc/script';
import scriptJson from '../../src/demos/corc/script.json';
import type { DemoState, PaneId, TimelineEvent } from '../../src/demos/corc/types';

const script = parseScript(scriptJson);
const STEP = 500;
const RUNNING = ['awaitingSafePoint', 'requestingHandoff', 'spinningUp', 'seeding', 'cutover'];

function at(t: number, injected: TimelineEvent[] = []): DemoState {
  return stateAt(script, injected, t);
}

describe('scripted rotation', () => {
  it('walks every phase in order and ends at generation 1, ctx 4, banner "Rotated."', () => {
    const phases: string[] = [];
    let state = at(0);
    for (const event of script.events) {
      state = applyEvent(state, event);
      if (event.type === 'rotation') phases.push(state.panes[event.pane].phase);
    }
    expect(phases).toEqual([
      'pending',
      'awaitingSafePoint',
      'requestingHandoff',
      'spinningUp',
      'seeding',
      'cutover',
      'rotated',
    ]);
    const end = at(script.durationMs);
    expect(end.panes.a.generation).toBe(1);
    expect(end.completedRotations).toEqual(['scripted-1']);
    const justRotated = at(27_500);
    expect(justRotated.panes.a.ctxPct).toBe(FRESH_CTX_PCT);
    expect(visibleBanner(justRotated.panes.a, 27_500)).toBe('Rotated.');
    expect(justRotated.panes.a.lines).toEqual(['Resumed from handoff · session 2']);
  });

  it('shows the prompt at 12 s and the approval banner 6.5 s later', () => {
    expect(visibleBanner(at(12_000).panes.a, 12_000)).toBe('Context 85% full. Rotate it to a fresh session now?');
    expect(at(12_000).panes.a.phase).toBe('pending');
    expect(at(12_000).panes.a.ctxPct).toBe(ROTATE_AT_PCT);
    expect(visibleBanner(at(12_000).panes.a, 12_000)).toContain(`${ROTATE_AT_PCT}%`);
    expect(visibleBanner(at(18_499).panes.a, 18_499)).toContain('Rotate it to a fresh session now?');
    expect(visibleBanner(at(18_500).panes.a, 18_500)).toBe('Approved. Rotating when the agent pauses.');
  });

  it('hides the rotated banner after 10 s', () => {
    const pane = at(27_500).panes.a;
    expect(visibleBanner(pane, 27_500 + ROTATED_BANNER_MS - 1)).toBe('Rotated.');
    expect(visibleBanner(pane, 27_500 + ROTATED_BANNER_MS)).toBeNull();
  });

  it('queues m2 with a reason while a rotates, and delivers it after rotated', () => {
    const m2 = (t: number) => at(t).messages.find((m) => m.id === 'm2');
    expect(m2(21_500)).toMatchObject({ state: 'queued', heldReason: 'rotation in progress' });
    expect(m2(22_300)).toMatchObject({ state: 'queued', heldReason: 'rotation in progress' });
    expect(m2(27_499)).toMatchObject({ state: 'queued', heldReason: 'rotation in progress' });
    expect(m2(27_500)).toMatchObject({ state: 'delivered', heldReason: null });
    expect(m2(28_999)).toMatchObject({ state: 'delivered' });
    expect(m2(29_000)).toMatchObject({ state: 'acknowledged', heldReason: null });
  });

  it('does not hold a message for a pane that is only at the prompt', () => {
    const state = applyEvent(at(12_000), {
      atMs: 12_100, type: 'message', id: 'x', from: 'c', to: 'a', body: 'hi', state: 'delivered',
    });
    expect(state.messages.find((m) => m.id === 'x')).toMatchObject({ state: 'delivered', heldReason: null });
  });

  it('never moves a phase backward', () => {
    const after = at(26_000);
    expect(after.panes.a.phase).toBe('cutover');
    for (const phase of ['requestingHandoff', 'spinningUp', 'seeding', 'cutover'] as const) {
      const replay = applyEvent(after, {
        atMs: 26_100, type: 'rotation', pane: 'a', rotationId: 'scripted-1', fromGeneration: 0, phase,
      });
      expect(replay.panes.a).toEqual(after.panes.a);
    }
  });
});

function expectArrivesAtPause(injected: TimelineEvent[], where: string) {
  const restMs = Math.max(script.durationMs, restAt(script, injected));
  const isHere = (id: string, t: number) => {
    const message = at(t, injected).messages.find((m) => m.id === id);
    return message !== undefined && message.state !== 'queued';
  };
  for (const { id, to } of at(restMs, injected).messages) {
    let [before, after] = [0, Math.ceil(restMs)];
    while (after - before > 1) {
      const middle = Math.floor((before + after) / 2);
      if (isHere(id, middle)) after = middle;
      else before = middle;
    }
    for (const t of [after - 1, after]) {
      const pane = at(t, injected).panes[to];
      if (t === after && RUNNING.includes(pane.phase)) continue;
      expect(shownStatus(pane, t), `${where}: ${id} reaches ${to} at ${t}`).not.toBe('working');
    }
  }
}

describe('a message arrives at the next pause of its recipient', () => {
  const statusOf = (pane: PaneId, t: number) => shownStatus(at(t).panes[pane], t);
  const stateOf = (id: string, t: number) => at(t).messages.find((m) => m.id === id)?.state;

  it('in the scripted run', () => {
    expectArrivesAtPause([], 'no clicks');
    expect([6_799, 6_800, 7_599, 7_600].map((t) => statusOf('c', t))).toEqual([
      'working', 'waiting', 'waiting', 'working',
    ]);
    expect([6_999, 7_000].map((t) => stateOf('m1', t))).toEqual(['queued', 'delivered']);
    expect([26_000, 27_500, 27_600].map((t) => statusOf('a', t))).toEqual(['waiting', 'waiting', 'working']);
    expect([27_499, 27_500].map((t) => stateOf('m2', t))).toEqual(['queued', 'delivered']);
    expect([35_300, 36_099].map((t) => statusOf('c', t))).toEqual(['waiting', 'waiting']);
    expect(stateOf('m3', 35_500)).toBe('delivered');
  });

  it('after a rotation of either pane, at any time', () => {
    for (const pane of ['a', 'c'] as const) {
      for (let t = 0; t <= script.durationMs; t += 250) {
        expectArrivesAtPause(planManualRotation(at(t), pane, t, 1), `${pane} at ${t}`);
      }
    }
  });

  const PARTS = 4;
  const PART_CASES = (['a', 'c'] as const).flatMap((pane) =>
    Array.from({ length: PARTS }, (_, part) => ({ pane, part })),
  );

  it.each(PART_CASES)(
    'and the pane prints nothing new while it shows Waiting, except the last line of its turn: pane $pane, part $part',
    ({ pane, part }) => {
      const turnEndMs = DELIVERED_AFTER_MS - PAUSE_AFTER_QUEUED_MS;
      for (let click = part * 500; click <= script.durationMs; click += PARTS * 500) {
        const plan = planManualRotation(at(click), pane, click, 1);
        const waitingSince: Partial<Record<PaneId, number>> = {};
        const printed: Partial<Record<PaneId, string>> = {};
        for (let t = 0; t <= Math.max(script.durationMs, restAt(script, plan)); t += 100) {
          const state = at(t, plan);
          for (const id of ['a', 'c'] as const) {
            const now = state.panes[id];
            const key = [now.generation, ...now.lines].join('|');
            const isNew = printed[id] !== undefined && printed[id] !== key;
            printed[id] = key;
            if (shownStatus(now, t) !== 'waiting') delete waitingSince[id];
            else waitingSince[id] ??= t;
            const since = waitingSince[id];
            if (!isNew || since === undefined) continue;
            expect(t - since, `${pane} at ${click}: pane ${id} prints "${now.lines.at(-1)}" at ${t}`).toBeLessThanOrEqual(turnEndMs);
          }
        }
      }
    },
  );

  it('and a message that waited for a rotation is confirmed 1.5 s after it arrives', () => {
    for (let click = 15_000; click < 18_500; click += 100) {
      const plan = planManualRotation(at(click), 'a', click, 1);
      const state = (t: number) => at(t, plan).messages.find((m) => m.id === 'm2')!.state;
      const rotated = plan.find((e) => e.type === 'rotation' && e.phase === 'rotated')!.atMs;
      expect(state(rotated), `click ${click}`).toBe('delivered');
      expect(state(rotated + ACK_AFTER_ROTATED_MS - 1), `click ${click}`).toBe('delivered');
      expect(state(rotated + ACK_AFTER_ROTATED_MS), `click ${click}`).toBe('acknowledged');
    }
  });

  it('and a rotation never borrows that pause: the pane keeps showing Working', () => {
    const t = 6_900;
    expect(statusOf('c', t)).toBe('waiting');
    const plan = planManualRotation(at(t), 'c', t, 1);
    expect(shownStatus(at(t, plan).panes.c, t)).toBe('working');
    expect(shownStatus(at(t + 500, plan).panes.c, t + 500)).toBe('working');
  });
});

describe('Codex panes', () => {
  it('get no manual rotation plan', () => {
    expect(planManualRotation(at(5000), 'b', 5000, 1)).toEqual([]);
    expect(planManualRotation(at(5000), 'd', 5000, 1)).toEqual([]);
  });

  it('ignore scripted rotation events', () => {
    const before = at(5000);
    for (const phase of ['pending', 'awaitingSafePoint', 'requestingHandoff', 'cutover', 'rotated'] as const) {
      const next = applyEvent(before, {
        atMs: 5000, type: 'rotation', pane: 'b', rotationId: 'x', fromGeneration: 0, phase,
      });
      expect(next.panes.b).toEqual(before.panes.b);
      expect(next.completedRotations).toEqual([]);
    }
  });

  it('are never picked, even with the highest ctx', () => {
    const base = at(5000);
    const state = { ...base, panes: { ...base.panes, b: { ...base.panes.b, ctxPct: 99 } } };
    expect(pickRotationTarget(state)).toBe('a');
  });
});

describe('pickRotationTarget', () => {
  it('picks the Claude pane with the highest ctx, lowest id on a tie', () => {
    const base = at(1000);
    expect(pickRotationTarget(base)).toBe('a');
    const tied = {
      ...base,
      panes: { ...base.panes, c: { ...base.panes.c, ctxPct: base.panes.a.ctxPct } },
    };
    expect(pickRotationTarget(tied)).toBe('a');
    const cHigher = { ...base, panes: { ...base.panes, c: { ...base.panes.c, ctxPct: 99 } } };
    expect(pickRotationTarget(cHigher)).toBe('c');
  });

  it('returns null while a Claude pane is mid-rotation', () => {
    for (const t of [18_500, 21_000, 23_000, 24_500, 26_000]) {
      expect(pickRotationTarget(at(t))).toBeNull();
    }
  });

  it('returns null when no Claude pane is eligible', () => {
    const base = at(1000);
    const stuck = (id: PaneId) => ({ ...base.panes[id], phase: 'seeding' as const });
    expect(pickRotationTarget({ ...base, panes: { ...base.panes, a: stuck('a') } })).toBeNull();
    const noClaude = {
      ...base,
      panes: {
        ...base.panes,
        a: { ...base.panes.a, provider: 'codex' as const },
        c: { ...base.panes.c, provider: 'codex' as const },
      },
    };
    expect(pickRotationTarget(noClaude)).toBeNull();
  });
});

describe('visitor-triggered rotation', () => {
  it('plans six events from the pane generation, offset from the click', () => {
    const plan = planManualRotation(at(3000), 'a', 3000, 1);
    expect(plan.map((e) => e.type === 'rotation' && e.phase)).toEqual([
      'awaitingSafePoint', 'requestingHandoff', 'spinningUp', 'seeding', 'cutover', 'rotated',
    ]);
    expect(plan.map((e) => e.atMs - 3000)).toEqual(Object.values(ROTATION_OFFSETS_MS));
    expect(plan.every((e) => e.type === 'rotation' && e.rotationId === 'manual-1' && e.fromGeneration === 0)).toBe(true);
  });

  it('shows the handoff card as long as the script does', () => {
    const scripted = (phase: string) =>
      script.events.find((e) => e.type === 'rotation' && e.phase === phase)!.atMs;
    const cardMs = scripted('cutover') - scripted('requestingHandoff');
    expect(cardMs).toBe(5000);
    expect(ROTATION_OFFSETS_MS.cutover - ROTATION_OFFSETS_MS.requestingHandoff).toBe(cardMs);
  });

  it('plans nothing while the pane is mid-rotation', () => {
    expect(planManualRotation(at(23_000), 'a', 23_000, 2)).toEqual([]);
  });

  it('a second click after the first plan is folded plans nothing', () => {
    const first = planManualRotation(at(3000), 'a', 3000, 1);
    const during = at(3000 + ROTATION_OFFSETS_MS.spinningUp, first);
    expect(during.panes.a.phase).toBe('spinningUp');
    expect(planManualRotation(during, 'a', during.atMs, 2)).toEqual([]);
  });

  it('two plans made from the same state still rotate once', () => {
    const base = at(3000);
    const events = [...planManualRotation(base, 'a', 3000, 1), ...planManualRotation(base, 'a', 3000, 2)];
    const end = at(script.durationMs, events);
    expect(end.panes.a.generation).toBe(1);
    expect(end.completedRotations).toEqual(['manual-1']);
  });

  it('a late duplicate plan from an old state is ignored after the first finishes', () => {
    const base = at(3000);
    const events = [...planManualRotation(base, 'a', 3000, 1), ...planManualRotation(base, 'a', 9000, 2)];
    const end = at(script.durationMs, events);
    expect(end.panes.a.generation).toBe(1);
    expect(end.completedRotations).toEqual(['manual-1']);
  });

  it('a click at the prompt approves it: one rotation, the scripted events after it change nothing', () => {
    const state = at(17_500);
    expect(state.panes.a.phase).toBe('pending');
    const plan = planManualRotation(state, 'a', 17_500, 1);
    expect(plan).toHaveLength(6);
    const end = at(script.durationMs, plan);
    expect(end.panes.a.generation).toBe(1);
    expect(end.completedRotations).toEqual(['manual-1']);
    const mid = at(18_500 + 3500, plan);
    expect(mid.panes.a.activeRotationId).toBe('manual-1');
    expect(mid.panes.a.phase).toBe('seeding');
  });

  it('a click right after rotated starts a second rotation (generation 2)', () => {
    const state = at(27_600);
    expect(state.panes.a.phase).toBe('rotated');
    const plan = planManualRotation(state, 'a', 27_600, 1);
    expect(plan).toHaveLength(6);
    const end = at(script.durationMs, plan);
    expect(end.panes.a.generation).toBe(2);
    expect(end.completedRotations).toEqual(['scripted-1', 'manual-1']);
  });

  it('a click at the very end still rotates, and finishes after the script ends', () => {
    const end = at(script.durationMs);
    const plan = planManualRotation(end, 'a', script.durationMs, 1);
    expect(plan).toHaveLength(5);
    const later = at(script.durationMs + 6000, plan);
    expect(later.panes.a.generation).toBe(2);
    expect(later.panes.a.phase).toBe('rotated');
  });

  it('a click on c while a rotates rotates c on its own, and a is not touched', () => {
    const state = at(23_000);
    expect(state.panes.a.phase).toBe('spinningUp');
    const plan = planManualRotation(state, 'c', 23_000, 1);
    expect(plan).toHaveLength(6);
    const end = at(script.durationMs, plan);
    expect(end.panes.a.generation).toBe(1);
    expect(end.panes.c.generation).toBe(1);
    expect(end.completedRotations.sort()).toEqual(['manual-1', 'scripted-1']);
  });

  it('a rotation before 12 s cancels the scripted one', () => {
    const plan = planManualRotation(at(5000), 'a', 5000, 1);
    const end = at(script.durationMs, plan);
    expect(end.panes.a.generation).toBe(1);
    expect(end.completedRotations).toEqual(['manual-1']);
  });

  it('a rotation at 3 s stops scripted generation-0 events from applying', () => {
    const plan = planManualRotation(at(3000), 'a', 3000, 1);
    const before = at(11_000, plan);
    expect(before.panes.a.generation).toBe(1);
    expect(before.panes.a.ctxPct).toBeLessThan(10);
    expect(before.panes.a.lines.slice(0, 2)).toEqual([
      'Resumed from handoff · session 2',
      'Reading the handoff',
    ]);
    const later = at(25_000, plan);
    expect(later.panes.a.lines).not.toContain('Reading src/parser.ts');
    expect(later.panes.a.lines.filter((line) => line === 'Reading the handoff')).toHaveLength(1);
    expect(later.panes.a.lines.at(-1)).toBe('14 passed, 0 failed');
  });
});

describe('rotation at any moment', () => {
  it('keeps the state consistent for every click time, Claude pane and later time', () => {
    for (const pane of ['a', 'c'] as const) {
      for (let t = 0; t <= script.durationMs; t += STEP) {
        const plan = planManualRotation(at(t), pane, t, 1);
        const waitingSince = new Map<string, number>();
        for (let u = t; u <= script.durationMs + 6000; u += STEP) {
          const state = at(u, plan);
          const where = `pane ${pane}, click ${t}, view ${u}`;
          for (const p of Object.values(state.panes)) {
            expect(p.ctxPct, where).toBeGreaterThanOrEqual(0);
            expect(p.ctxPct, where).toBeLessThanOrEqual(100);
            expect([0, 1, 2], where).toContain(p.generation);
            const active = p.phase === 'pending' || RUNNING.includes(p.phase);
            expect(p.activeRotationId !== null, where).toBe(active);
          }
          expect(new Set(state.completedRotations).size, where).toBe(state.completedRotations.length);
          for (const m of state.messages) {
            if (m.state !== 'queued' || m.heldReason !== null) waitingSince.delete(m.id);
            else if (!waitingSince.has(m.id)) waitingSince.set(m.id, u);
            else expect(u - waitingSince.get(m.id)!, where).toBeLessThanOrEqual(1000);
          }
        }
      }
    }
  });
});

describe('acknowledgements wait for the recipient', () => {
  const msg = (state: DemoState, id: string) => state.messages.find((m) => m.id === id);

  it('m1: a click on c at 6 495 ms holds the delivery and the acknowledgement', () => {
    const plan = planManualRotation(at(6495), 'c', 6495, 1);
    expect(plan).toHaveLength(6);
    const rotatedAt = 6495 + ROTATION_OFFSETS_MS.rotated;
    expect(msg(at(7500, plan), 'm1')).toMatchObject({ state: 'queued', heldReason: 'rotation in progress' });
    expect(at(9500, plan).panes.c.phase).toBe('spinningUp');
    expect(msg(at(9500, plan), 'm1')).toMatchObject({ state: 'queued', heldReason: 'rotation in progress' });
    expect(msg(at(rotatedAt - 1, plan), 'm1')?.state).toBe('queued');
    expect(msg(at(rotatedAt, plan), 'm1')).toMatchObject({ state: 'delivered', heldReason: null });
    expect(msg(at(rotatedAt + ACK_AFTER_ROTATED_MS - 1, plan), 'm1')?.state).toBe('delivered');
    expect(msg(at(rotatedAt + ACK_AFTER_ROTATED_MS, plan), 'm1')?.state).toBe('acknowledged');
  });

  it('m2: a click on a at 27 600 ms holds the acknowledgement that is due at 29 000 ms', () => {
    const plan = planManualRotation(at(27_600), 'a', 27_600, 1);
    const rotatedAt = 27_600 + ROTATION_OFFSETS_MS.rotated;
    expect(at(32_000, plan).panes.a.phase).toBe('seeding');
    expect(msg(at(32_000, plan), 'm2')?.state).not.toBe('acknowledged');
    expect(msg(at(rotatedAt, plan), 'm2')?.state).toBe('delivered');
    expect(msg(at(rotatedAt + ACK_AFTER_ROTATED_MS, plan), 'm2')?.state).toBe('acknowledged');
  });

  it('a delivered message whose ack is due when a new rotation starts waits again', () => {
    const first = planManualRotation(at(6495), 'c', 6495, 1);
    const rotatedAt = 6495 + ROTATION_OFFSETS_MS.rotated;
    const clickAt = rotatedAt + 500;
    const second = planManualRotation(at(clickAt, first), 'c', clickAt, 2);
    expect(second).toHaveLength(6);
    const events = [...first, ...second];
    expect(msg(at(clickAt + 3000, events), 'm1')?.state).not.toBe('acknowledged');
    const secondRotated = clickAt + ROTATION_OFFSETS_MS.rotated;
    expect(msg(at(secondRotated + ACK_AFTER_ROTATED_MS, events), 'm1')?.state).toBe('acknowledged');
  });
});

describe('a session that is being replaced', () => {
  it('ignores untagged line, status and ctx events until it has rotated', () => {
    const plan = planManualRotation(at(6495), 'c', 6495, 1);
    const before = at(9600, plan).panes.c;
    expect(before.phase).toBe('spinningUp');
    const events: TimelineEvent[] = [
      { atMs: 9600, type: 'line', pane: 'c', text: 'late line' },
      { atMs: 9600, type: 'status', pane: 'c', status: 'idle' },
      { atMs: 9600, type: 'ctx', pane: 'c', delta: 9 },
    ];
    const after = events.reduce(applyEvent, at(9600, plan)).panes.c;
    expect(after).toEqual(before);
  });

  it('applies untagged events for the fresh session after rotated', () => {
    const plan = planManualRotation(at(6495), 'c', 6495, 1);
    const rotatedAt = 6495 + ROTATION_OFFSETS_MS.rotated;
    const state = applyEvent(at(rotatedAt, plan), { atMs: rotatedAt, type: 'line', pane: 'c', text: 'fresh line' });
    expect(state.panes.c.lines.at(-1)).toBe('fresh line');
  });
});

describe('seeded random click sequences', () => {
  const RANK = { queued: 0, delivered: 1, acknowledged: 2 } as const;
  const RUN_COUNT = 200;
  const SAMPLE_MS = 400;

  function makeRandom(seed: number): () => number {
    let value = seed;
    return () => {
      value = (value * 1_664_525 + 1_013_904_223) >>> 0;
      return value / 2 ** 32;
    };
  }

  function expectRest(injected: TimelineEvent[], where: string) {
    const restMs = Math.max(script.durationMs, restAt(script, injected));
    const state = stateAt(script, injected, restMs);
    for (const pane of Object.values(state.panes)) {
      expect(shownStatus(pane, restMs), `${where}, pane ${pane.id}`).toBe('idle');
      expect(visibleBanner(pane, restMs), `${where}, pane ${pane.id}`).toBeNull();
    }
    expect(state.agenda, where).toEqual([]);
    expect(state.messages.every((m) => m.state === 'acknowledged'), where).toBe(true);
    expect({ ...stateAt(script, injected, restMs + 60_000), atMs: 0 }, where).toEqual({ ...state, atMs: 0 });
  }

  function expectNoSilence(injected: TimelineEvent[], where: string) {
    const quietSince: Record<string, { key: string; ms: number }> = {};
    const restMs = Math.max(script.durationMs, restAt(script, injected));
    for (let t = 0; t <= restMs; t += 200) {
      const state = stateAt(script, injected, t);
      for (const pane of Object.values(state.panes)) {
        if (pane.provider !== 'claude') continue;
        const sent = state.messages.filter((m) => m.from === pane.id).length;
        const key = [pane.phase, pane.generation, sent, ...pane.lines].join('|');
        if (quietSince[pane.id]?.key !== key) quietSince[pane.id] = { key, ms: t };
        if (shownStatus(pane, t) !== 'working') continue;
        expect(t - quietSince[pane.id]!.ms, `${where}, pane ${pane.id}, t ${t}`).toBeLessThanOrEqual(6000);
      }
    }
  }

  const rnd = makeRandom(12_345);
  const RUNS = Array.from({ length: RUN_COUNT }, () => {
    const clickCount = 1 + Math.floor(rnd() * 3);
    return Array.from({ length: clickCount }, () => ({
      t: Math.floor(rnd() * (script.durationMs + 1)),
      pane: rnd() < 0.5 ? ('a' as const) : ('c' as const),
    })).sort((x, y) => x.t - y.t);
  });

  const PART_SIZE = 25;
  const PART_STARTS = Array.from({ length: Math.ceil(RUN_COUNT / PART_SIZE) }, (_, part) => part * PART_SIZE);

  it.each(PART_STARTS)('keeps generation, ctx, messages and rotations sound, from run %i', (first) => {
    const horizon = script.durationMs + 20_000;
    for (const [offset, clicks] of RUNS.slice(first, first + PART_SIZE).entries()) {
      const run = first + offset;
      let injected: TimelineEvent[] = [];
      let serial = 0;
      const owner = new Map<string, PaneId>();
      for (const click of clicks) {
        const plan = planManualRotation(stateAt(script, injected, click.t), click.pane, click.t, serial + 1);
        if (plan.length === 0) continue;
        serial += 1;
        owner.set(`manual-${serial}`, click.pane);
        injected = [...injected, ...plan];
      }
      for (const e of script.events) if (e.type === 'rotation') owner.set(e.rotationId, e.pane);
      let previous: DemoState | null = null;
      const times = new Set<number>();
      for (let t = 0; t <= horizon; t += SAMPLE_MS) times.add(t);
      for (const e of [...script.events, ...injected]) {
        times.add(e.atMs);
        times.add(e.atMs + ACK_AFTER_ROTATED_MS);
        if (e.type !== 'rotation' || e.phase !== 'cutover') continue;
        const stages = script.panes.find((p) => p.id === e.pane)!.stages!;
        for (const step of stages.flatMap((stage) => stage.resume)) {
          for (const later of [0, DELIVERED_AFTER_MS, CONFIRMED_AFTER_MS]) {
            times.add(e.atMs + step.afterMs + later);
          }
        }
      }
      for (const t of [...times].filter((x) => x <= horizon).sort((x, y) => x - y)) {
        const state = stateAt(script, injected, t);
        const where = `run ${run}, clicks ${JSON.stringify(clicks)}, t ${t}`;
        for (const pane of Object.values(state.panes)) {
          expect(pane.ctxPct, where).toBeGreaterThanOrEqual(0);
          expect(pane.ctxPct, where).toBeLessThanOrEqual(100);
          const finished = state.completedRotations.filter((id) => owner.get(id) === pane.id).length;
          expect(pane.generation, where).toBe(finished + (pane.phase === 'cutover' ? 1 : 0));
        }
        for (const m of state.messages) {
          const was = previous?.messages.find((x) => x.id === m.id);
          if (was) expect(RANK[m.state], where).toBeGreaterThanOrEqual(RANK[was.state]);
          const justAcknowledged = m.state === 'acknowledged' && was?.state !== 'acknowledged';
          if (justAcknowledged) expect(RUNNING).not.toContain(state.panes[m.to].phase);
        }
        previous = state;
      }
      const end = stateAt(script, injected, horizon);
      for (const pane of Object.values(end.panes)) expect(['nominal', 'rotated']).toContain(pane.phase);
      for (const m of end.messages) expect(m).toMatchObject({ state: 'acknowledged', heldReason: null });
      expectRest(injected, `run ${run}, clicks ${JSON.stringify(clicks)}`);
      expectNoSilence(injected, `run ${run}, clicks ${JSON.stringify(clicks)}`);
      expectArrivesAtPause(injected, `run ${run}, clicks ${JSON.stringify(clicks)}`);
    }
  });
});

describe('a fresh session picks up its task', () => {
  const click = (pane: PaneId, t: number) => planManualRotation(at(t), pane, t, 1);
  const cardAt = (pane: PaneId, t: number) => {
    const state = at(t, click(pane, t));
    const writing = at(t + 900, click(pane, t)).panes[pane];
    return { lines: state.panes[pane].lines, handoff: writing.stages![writing.stage]!.handoff.join(' ') };
  };

  it.each([
    ['a', 0], ['a', 3000], ['a', 13_000], ['a', 29_500], ['a', 45_000],
    ['c', 0], ['c', 20_000], ['c', 45_000],
  ] as const)('pane %s rotated at %i ms reads the handoff within 2 s of its switch', (pane, t) => {
    const plan = click(pane, t);
    const cutover = plan.find((e) => e.type === 'rotation' && e.phase === 'cutover')!.atMs;
    expect(at(cutover, plan).panes[pane].lines).toHaveLength(1);
    expect(at(cutover + 2000, plan).panes[pane].lines.at(-1)).toBe('Reading the handoff');
  });

  it.each([
    ['a', 3000, /12 pass, 2 fail/, /Add the ISO week format/],
    ['a', 13_000, /12 of 14 tests pass/, /Fix the two failing leap-year cases/],
    ['a', 33_500, /All 14 tests pass/, /Tell the release notes session/],
    ['a', 45_000, /All 14 tests pass/, /Nothing left/],
    ['c', 1000, /Listed 31 commits/, /Group them by type/],
    ['c', 20_000, /Grouped 31 commits by type/, /Finish the Fixes section/],
    ['c', 29_500, /Wrote the Fixes section/, /Finish the Upgrade section/],
    ['c', 45_000, /Drafted the Fixes and Upgrade sections/, /Read the draft/],
  ] as const)('pane %s at %i ms hands over what is really done and left', (pane, t, done, next) => {
    const { handoff } = cardAt(pane, t);
    expect(handoff).toMatch(done);
    expect(handoff).toMatch(next);
  });

  it('never hands over finished work as the next step', () => {
    for (let t = 0; t <= script.durationMs + 5000; t += 100) {
      const state = at(t);
      const card = (id: PaneId) => state.panes[id].stages![state.panes[id].stage]!.handoff.join(' ');
      if (state.panes.a.lines.includes('14 passed, 0 failed')) expect(card('a')).not.toMatch(/leap-year/);
      if (state.panes.c.lines.includes('Upgrade section drafted')) expect(card('c')).not.toMatch(/Finish/);
    }
  });

  const FINISHED: Record<string, Array<[string, RegExp]>> = {
    a: [
      ['Edit: handle ISO week dates', /Add the ISO week format/],
      ['14 passed, 0 failed', /leap-year|Add the ISO|fix the tests/],
    ],
    c: [
      ['Writing the Upgrade section', /Fixes/],
      ['Upgrade section drafted', /Fixes|Upgrade|Finish/],
      ['Draft ready for review', /Read the draft/],
    ],
  };

  it.each([
    ['c', 2], ['c', 3], ['c', 4], ['a', 2], ['a', 3], ['a', 4],
  ] as const)('pane %s rotated %i times in a row never hands over finished work', (pane, count) => {
    for (const first of [0, 3000, 13_000, 29_500, 45_000]) {
      let injected: TimelineEvent[] = [];
      let clickMs = first;
      const seen = new Set<string>();
      const rotations: Array<[number, number]> = [];
      for (let i = 0; i < count; i++) {
        const plan = planManualRotation(stateAt(script, injected, clickMs), pane, clickMs, i + 1);
        injected = [...injected, ...plan];
        const rest = restAt(script, injected);
        rotations.push([clickMs, rest]);
        clickMs = rest + 500;
      }
      const endMs = restAt(script, injected) + 1000;
      for (let t = 0; t <= endMs; t += 100) {
        const state = stateAt(script, injected, t);
        const target = state.panes[pane];
        for (const line of target.lines) seen.add(line);
        const next = target.stages![target.stage]!.handoff.find((l) => l.startsWith('Next:'))!;
        for (const [line, repeats] of FINISHED[pane]!) {
          if (seen.has(line)) {
            expect(next, `first ${first}, ${rotations.length} rotations, t ${t}, after "${line}"`).not.toMatch(repeats);
          }
        }
      }
    }
  });

  it('sends the news about the fix once, even when the session rotates just before it', () => {
    const passedAt = 32_500;
    expect(at(passedAt).panes.a.lines.at(-1)).toBe('14 passed, 0 failed');
    expect(at(passedAt).messages.some((m) => m.id === 'm3')).toBe(false);
    const plan = click('a', passedAt + 500);
    const end = at(restAt(script, plan), plan);
    expect(end.messages.filter((m) => m.id === 'm3')).toHaveLength(1);
    expect(end.messages.find((m) => m.id === 'm3')!.state).toBe('acknowledged');
  });

  it('drops a message whose sender rotates before sending it', () => {
    const end = at(script.durationMs, click('a', 3000));
    expect(end.messages.map((m) => m.id)).not.toContain('m1');
    expect(end.panes.c.lines).not.toContain('Using ISO dates in the notes');
  });

  it('acts on a message when it confirms it, and an idle pane works on it for a moment', () => {
    const plan = click('a', 29_500);
    const acked = Array.from({ length: 200 }, (_, i) => 30_000 + i * 100).find(
      (t) => at(t, plan).messages.find((m) => m.id === 'm3')?.state === 'acknowledged',
    )!;
    expect(acked).toBeLessThan(restAt(script, plan));
    const before = at(acked - 100, plan).panes.c;
    expect(shownStatus(before, acked - 100)).toBe('idle');
    const now = at(acked, plan).panes.c;
    expect(now.lines.at(-1)).toBe('Added the parser fix to the notes');
    expect(shownStatus(now, acked)).toBe('working');
    expect(shownStatus(at(acked + 4000, plan).panes.c, acked + 4000)).toBe('idle');
  });
});

describe('an idle pane', () => {
  it('goes straight to the handoff, because there is no pause to wait for', () => {
    const t = script.durationMs;
    for (const pane of ['a', 'c'] as const) {
      expect(shownStatus(at(t).panes[pane], t)).toBe('idle');
      const plan = planManualRotation(at(t), pane, t, 1);
      expect(plan.map((e) => e.type === 'rotation' && e.phase)).toEqual([
        'requestingHandoff', 'spinningUp', 'seeding', 'cutover', 'rotated',
      ]);
      expect(plan[0]!.atMs).toBe(t);
      const started = at(t, plan).panes[pane];
      expect(visibleBanner(started, t)).toBe('Writing a handoff…');
      expect(shownStatus(started, t)).toBe('working');
    }
  });
});

describe('a pane that is busy with a message when a rotation starts', () => {
  it('keeps showing Working while it waits for a pause', () => {
    const news = planManualRotation(at(29_500), 'a', 29_500, 1);
    const busyTimes = Array.from({ length: 200 }, (_, i) => 30_000 + i * 100).filter((t) => {
      const pane = at(t, news).panes.c;
      return pane.status === 'idle' && shownStatus(pane, t) === 'working';
    });
    expect(busyTimes.length).toBeGreaterThan(0);
    for (const t of busyTimes) {
      const state = at(t, [...news, ...planManualRotation(at(t, news), 'c', t, 2)]);
      const pane = state.panes.c;
      expect(visibleBanner(pane, t), `t ${t}`).toBe('Rotating when the agent pauses.');
      expect(shownStatus(pane, t), `t ${t}`).toBe('working');
    }
  });
});

describe('pane c while a visitor rotates a early', () => {
  it.each([[[]], [planManualRotation(at(3000), 'a', 3000, 1)]])(
    'prints a new line at least every 6 s from 2 s to 21.5 s',
    (injected) => {
      let lastChange = 2000;
      let previous = stateAt(script, injected, 2000).panes.c.lines.join('|');
      for (let t = 2100; t <= 21_500; t += 100) {
        const now = stateAt(script, injected, t).panes.c.lines.join('|');
        if (now !== previous) lastChange = t;
        previous = now;
        expect(t - lastChange, `t ${t}`).toBeLessThanOrEqual(6000);
      }
    },
  );
});

describe('a visitor who starts the rotation', () => {
  it('sees that their click was taken, not a scripted approval', () => {
    for (const t of [3000, 13_000]) {
      const state = at(t, planManualRotation(at(t), 'a', t, 1));
      expect(visibleBanner(state.panes.a, t)).toBe('Rotating when the agent pauses.');
    }
  });

  it('holds a message that is already queued from the moment the rotation starts', () => {
    const plan = planManualRotation(at(6500), 'c', 6500, 1);
    expect(at(6499, plan).messages[0]).toMatchObject({ id: 'm1', state: 'queued', heldReason: null });
    expect(at(6500, plan).messages[0]).toMatchObject({ state: 'queued', heldReason: 'rotation in progress' });
  });
});
