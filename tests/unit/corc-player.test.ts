import { describe, expect, it } from 'vitest';
import { createPlayer, type Player } from '../../src/demos/corc/player';
import { stateAt, visibleBanner } from '../../src/demos/corc/reducer';
import { ROTATION_OFFSETS_MS, shownStatus } from '../../src/demos/corc/rotation';
import { parseScript } from '../../src/demos/corc/script';
import scriptJson from '../../src/demos/corc/script.json';
import type { DemoState } from '../../src/demos/corc/types';

const script = parseScript(scriptJson);

function rig(reducedMotion = false) {
  let time = 1000;
  const pending = new Set<() => void>();
  const player = createPlayer({
    script,
    now: () => time,
    schedule: (cb) => {
      const entry = () => cb();
      pending.add(entry);
      return () => pending.delete(entry);
    },
    reducedMotion,
  });
  return {
    player,
    pending,
    advance(ms: number) {
      time += ms;
    },
    frame() {
      const run = [...pending];
      pending.clear();
      run.forEach((cb) => cb());
    },
    step(ms: number) {
      time += ms;
      const run = [...pending];
      pending.clear();
      run.forEach((cb) => cb());
    },
  };
}

const rotatingPanes = (state: DemoState) =>
  Object.values(state.panes).filter((p) => p.generation > 0 || (p.phase !== 'nominal' && p.phase !== 'pending'));

describe('player clock', () => {
  it('advances position with the clock, not with frame count', () => {
    const a = rig();
    for (let i = 0; i < 3; i++) a.step(1000 / 3);
    const b = rig();
    b.step(1000);
    expect(Math.round(a.player.positionMs())).toBe(1000);
    expect(b.player.positionMs()).toBe(1000);
  });

  it('freezes on pause and resumes from the same position', () => {
    const r = rig();
    r.step(2000);
    r.player.pause();
    r.advance(5000);
    expect(r.player.positionMs()).toBe(2000);
    expect(r.player.status()).toBe('paused');
    expect(r.pending.size).toBe(0);
    r.player.play();
    r.step(500);
    expect(r.player.positionMs()).toBe(2500);
  });

  it('ends at the end and plays out a trigger after the end', () => {
    const r = rig();
    r.step(script.durationMs + 5000);
    expect(r.player.status()).toBe('ended');
    expect(r.player.positionMs()).toBe(r.player.endMs());
    expect(r.pending.size).toBe(0);
    expect(r.player.triggerRotation('c')).toBe('started');
    expect(r.player.status()).toBe('playing');
    expect(r.player.positionMs()).toBe(script.durationMs);
    expect(r.player.endMs()).toBeGreaterThan(script.durationMs);
    r.step(60_000);
    expect(r.player.status()).toBe('ended');
    expect(r.player.positionMs()).toBe(r.player.endMs());
    expect(r.player.getState().panes.c.phase).toBe('rotated');
    expect(r.player.getState().messages.every((m) => !m.ackPending && m.heldReason === null)).toBe(true);
  });
});

describe('replay', () => {
  it('resets to 0, clears injected rotations, and reuses manual-1', () => {
    const r = rig();
    r.step(1000);
    expect(r.player.triggerRotation('c')).toBe('started');
    r.step(6000);
    expect(r.player.getState().panes.c.generation).toBe(1);
    r.player.replay();
    expect(r.player.positionMs()).toBe(0);
    expect(r.player.endMs()).toBe(script.durationMs);
    expect(r.player.getState()).toEqual(stateAt(script, [], 0));
    r.step(1000);
    expect(r.player.triggerRotation('c')).toBe('started');
    r.step(ROTATION_OFFSETS_MS.rotated);
    expect(r.player.getState().completedRotations).toEqual(['manual-1']);
  });

  it('leaves exactly one scheduled callback after a replay during a rotation', () => {
    const r = rig();
    r.step(1000);
    r.player.triggerRotation('a');
    r.step(500);
    r.player.replay();
    expect(r.pending.size).toBe(1);
  });
});

describe('visibility', () => {
  it('does not drift or burst after a long hidden period', () => {
    const r = rig();
    r.step(3000);
    const seen: DemoState[] = [];
    r.player.subscribe((s) => seen.push(s));
    const before = r.player.positionMs();
    r.player.setHidden(true);
    r.advance(120_000);
    expect(r.pending.size).toBe(0);
    r.player.setHidden(false);
    expect(r.player.positionMs() - before).toBeLessThan(50);
    seen.length = 0;
    r.step(16);
    expect(seen.length).toBeLessThanOrEqual(1);
    expect(r.player.positionMs() - before).toBeLessThan(100);
  });

  it('stays paused on show when the visitor paused before the tab hid', () => {
    const r = rig();
    r.step(1000);
    r.player.pause();
    r.player.setHidden(true);
    r.advance(10_000);
    r.player.setHidden(false);
    expect(r.player.status()).toBe('paused');
    expect(r.player.positionMs()).toBe(1000);
    expect(r.pending.size).toBe(0);
  });
});

describe('triggerRotation', () => {
  it('picks the target itself and ignores when none is eligible', () => {
    const r = rig();
    r.step(1000);
    expect(r.player.triggerRotation()).toBe('started');
    expect(r.player.getState().panes.a.phase).toBe('awaitingSafePoint');
    r.step(ROTATION_OFFSETS_MS.rotated + 100);
    expect(r.player.triggerRotation()).toBe('started');
    expect(r.player.getState().panes.c.phase).toBe('awaitingSafePoint');
  });

  it('never rotates a second pane on a double trigger', () => {
    const r = rig();
    r.step(1000);
    expect(r.player.triggerRotation()).toBe('started');
    expect(r.player.triggerRotation()).toBe('ignored');
    r.step(ROTATION_OFFSETS_MS.rotated + 100);
    const state = r.player.getState();
    expect(state.panes.a.generation).toBe(1);
    expect(state.panes.c.generation).toBe(0);
    expect(rotatingPanes(state).map((p) => p.id)).toEqual(['a']);
  });

  it('ignores Codex panes', () => {
    const r = rig();
    r.step(1000);
    expect(r.player.triggerRotation('b')).toBe('ignored');
    expect(r.player.triggerRotation('d')).toBe('ignored');
    expect(r.pending.size).toBe(1);
  });

  it('rotates an explicit pane while another one rotates', () => {
    const r = rig();
    r.step(1000);
    expect(r.player.triggerRotation('a')).toBe('started');
    expect(r.player.triggerRotation('c')).toBe('started');
    expect(r.player.triggerRotation('a')).toBe('ignored');
  });

  it('counts a click during the prompt as the approval; the scripted one changes nothing', () => {
    const r = rig();
    r.step(12_500);
    expect(r.player.getState().panes.a.phase).toBe('pending');
    expect(r.player.triggerRotation('a')).toBe('started');
    r.step(60_000);
    const state = r.player.getState();
    expect(state.panes.a.generation).toBe(1);
    expect(state.panes.a.phase).toBe('rotated');
    expect(state.completedRotations).toEqual(['manual-1']);
  });

  it('resumes a paused player', () => {
    const r = rig();
    r.step(1000);
    r.player.pause();
    expect(r.player.triggerRotation('a')).toBe('started');
    expect(r.player.status()).toBe('playing');
  });
});

describe('reduced motion', () => {
  it('starts ended on the final state, and trigger and replay still work', () => {
    const r = rig(true);
    expect(r.player.status()).toBe('ended');
    expect(r.player.positionMs()).toBe(script.durationMs);
    expect(r.player.getState()).toEqual(stateAt(script, [], script.durationMs));
    expect(r.pending.size).toBe(0);
    expect(r.player.triggerRotation('c')).toBe('started');
    expect(r.player.positionMs()).toBe(script.durationMs);
    r.step(60_000);
    expect(r.player.getState().panes.c.generation).toBe(1);
    r.player.replay();
    expect(r.player.status()).toBe('playing');
    expect(r.player.positionMs()).toBe(0);
  });
});

describe('subscribers and destroy', () => {
  function destroyed(): { r: ReturnType<typeof rig>; player: Player } {
    const r = rig();
    return { r, player: r.player };
  }

  it('destroy cancels the frame and stops notifying', () => {
    const { r, player } = destroyed();
    let calls = 0;
    player.subscribe(() => calls++);
    r.step(100);
    expect(calls).toBe(1);
    player.destroy();
    expect(r.pending.size).toBe(0);
    r.step(100);
    player.play();
    player.replay();
    expect(r.pending.size).toBe(0);
    expect(calls).toBe(1);
  });

  it('unsubscribe stops notifying; paused players schedule nothing', () => {
    const { r, player } = destroyed();
    let calls = 0;
    const off = player.subscribe(() => calls++);
    r.step(100);
    off();
    r.step(100);
    expect(calls).toBe(1);
    player.pause();
    expect(r.pending.size).toBe(0);
  });
});

describe('stalled frames', () => {
  it('does not jump the position when a trigger follows a stalled frame', () => {
    const r = rig();
    r.advance(script.durationMs + 1000);
    expect(r.player.positionMs()).toBe(script.durationMs);
    expect(r.player.triggerRotation('c')).toBe('started');
    expect(r.player.positionMs()).toBe(script.durationMs);
    r.step(1000);
    expect(r.player.positionMs()).toBe(script.durationMs + 1000);
  });

  it('reports ended, not paused, when pause follows a stalled frame', () => {
    const r = rig();
    r.advance(script.durationMs + 1000);
    r.player.pause();
    expect(r.player.status()).toBe('ended');
    expect(r.pending.size).toBe(0);
  });

  it('resumes a play() made while hidden when the tab is shown', () => {
    const r = rig();
    r.step(1000);
    r.player.pause();
    r.player.setHidden(true);
    r.player.play();
    expect(r.player.status()).toBe('paused');
    r.player.setHidden(false);
    expect(r.player.status()).toBe('playing');
    expect(r.pending.size).toBe(1);
  });
});

describe('calls from inside a subscriber', () => {
  const actions: Record<string, (p: Player) => void> = {
    pause: (p) => p.pause(),
    hide: (p) => p.setHidden(true),
    destroy: (p) => p.destroy(),
    replay: (p) => p.replay(),
    trigger: (p) => void p.triggerRotation('a'),
  };
  for (const [name, act] of Object.entries(actions)) {
    it(`${name} leaves at most one frame, and none when not playing`, () => {
      const r = rig();
      let done = false;
      r.player.subscribe(() => {
        if (done) return;
        done = true;
        act(r.player);
      });
      r.step(100);
      expect(r.pending.size).toBeLessThanOrEqual(1);
      if (r.player.status() !== 'playing') expect(r.pending.size).toBe(0);
      if (name === 'destroy') expect(r.pending.size).toBe(0);
    });
  }
});

describe('random call sequences', () => {
  function rng(seed: number) {
    let s = seed;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 2 ** 32;
    };
  }

  it('keeps one frame at most, no jumps, and silence after destroy', () => {
    const fails: string[] = [];
    for (let seed = 1; seed <= 150; seed++) {
      const rand = rng(seed);
      const r = rig(rand() < 0.1);
      const p = r.player;
      let destroyed = false;
      let hidden = false;
      let prev = p.positionMs();
      p.subscribe(() => {
        if (destroyed) fails.push(`seed ${seed}: notified after destroy`);
      });
      for (let i = 0; i < 60 && !destroyed; i++) {
        const k = Math.floor(rand() * 12);
        const tag = `seed ${seed} step ${i} k ${k}`;
        let moves = false;
        if (k === 0) p.play();
        else if (k === 1) p.pause();
        else if (k === 2) (p.replay(), (moves = true));
        else if (k === 3) p.triggerRotation((['a', 'b', 'c', 'd', undefined] as const)[Math.floor(rand() * 5)]);
        else if (k === 4) p.setHidden((hidden = !hidden));
        else if (k === 5) (r.advance(rand() * 60_000), (moves = true));
        else if (k === 6) (r.step(rand() * 3000), (moves = true));
        else if (k === 7) (r.step(120_000 * rand()), (moves = true));
        else if (k === 8 && rand() < 0.2) (p.destroy(), (destroyed = true));
        else if (k === 10) p.askLater((['a', 'b', 'c'] as const)[Math.floor(rand() * 3)]!);
        else if (k === 11) p.waitForVisitor();
        else r.frame();
        if (destroyed) {
          if (r.pending.size) fails.push(`${tag}: frame after destroy`);
          break;
        }
        const status = p.status();
        const pos = p.positionMs();
        if (r.pending.size > 1) fails.push(`${tag}: ${r.pending.size} frames`);
        if (status !== 'playing' && r.pending.size > 0) fails.push(`${tag}: frame while ${status}`);
        if (status === 'playing' && r.pending.size === 0) fails.push(`${tag}: playing without a frame`);
        if (!moves && k !== 9 && Math.abs(pos - prev) > 1e-6) fails.push(`${tag}: jumped ${prev} -> ${pos}`);
        prev = pos;
      }
    }
    expect(fails.slice(0, 10)).toEqual([]);
  });
});

describe('the run lasts until everything rests', () => {
  function expectAtRest(state: DemoState, where: string) {
    for (const pane of Object.values(state.panes)) {
      expect(shownStatus(pane, state.atMs), `${where}, pane ${pane.id}`).toBe('idle');
      expect(visibleBanner(pane, state.atMs), `${where}, pane ${pane.id}`).toBeNull();
    }
    expect(state.messages.every((m) => m.state === 'acknowledged'), where).toBe(true);
  }

  it.each([false, true])('after a rotation at the very end (reduced motion: %s)', (reducedMotion) => {
    for (const pane of ['a', 'c', undefined] as const) {
      const r = rig(reducedMotion);
      r.step(script.durationMs + 1000);
      r.frame();
      expect(r.player.status()).toBe('ended');
      expectAtRest(r.player.getState(), 'before the click');
      expect(r.player.triggerRotation(pane)).toBe('started');
      while (r.player.status() === 'playing') r.step(100);
      const state = r.player.getState();
      expectAtRest(state, `pane ${pane}`);
      expect(state.panes[pane ?? 'c'].lines.length).toBeGreaterThan(2);
    }
  });

  it('after random clicks on any button at any time', () => {
    const rand = (() => {
      let s = 77;
      return () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;
    })();
    for (let run = 0; run < 60; run++) {
      const r = rig(rand() < 0.2);
      for (let i = 0; i < 1 + rand() * 6; i++) {
        r.step(rand() * 15_000);
        r.player.triggerRotation((['a', 'c', undefined] as const)[Math.floor(rand() * 3)]);
      }
      while (r.player.status() === 'playing') r.step(1000);
      expect(r.player.status()).toBe('ended');
      expectAtRest(r.player.getState(), `run ${run}`);
    }
  });
});
