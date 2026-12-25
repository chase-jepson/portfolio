import { describe, expect, it } from 'vitest';
import { reachable, stepAfter, type Scene, type Step } from '../../src/components/skills/demo/scene';
import { checkIn } from '../../src/components/skills/demo/scenes/check-in';
import { pause } from '../../src/components/skills/demo/scenes/pause';
import { rotate } from '../../src/components/skills/demo/scenes/rotate';
import { windDown } from '../../src/components/skills/demo/scenes/wind-down';

const scenes = { rotate, windDown, checkIn, pause };

const walk = (scene: Scene, ...moves: string[]): Step =>
  scene.steps[
    moves.reduce((at, move) => {
      const { actions, controls = {} } = scene.steps[at]!;
      const to = actions.find(({ label }) => label === move)?.to ?? controls[move];
      if (!to) throw new Error(`"${move}" does nothing at "${at}"`);
      return stepAfter(scene, at, to);
    }, scene.start)
  ]!;
const statusAt = (scene: Scene, ...moves: string[]) => walk(scene, ...moves).status;

describe.each(Object.entries(scenes))('%s', (_, scene) => {
  it('reaches every step, and no step is a dead end', () => {
    expect(reachable(scene).sort()).toEqual(Object.keys(scene.steps).sort());
    for (const { actions, controls = {} } of Object.values(scene.steps)) {
      const exits = [...actions.map((action) => action.to), ...Object.values(controls)];
      expect(exits.length).toBeGreaterThan(0);
      for (const to of exits) {
        expect(scene.steps).toHaveProperty(to);
      }
    }
  });

  it('describes the same parts at every step, so nothing from the step before stays behind', () => {
    const names = (step: Step) => [Object.keys(step.parts).sort(), Object.keys(step.texts).sort()];
    for (const step of Object.values(scene.steps)) expect(names(step)).toEqual(names(scene.steps[scene.start]!));
  });

  it('stays where it is when a step does not allow the move', () => {
    expect(stepAfter(scene, scene.start, 'no-such-step')).toBe(scene.start);
  });
});

describe('/rotate', () => {
  const CLOSE = 'Close the old session';
  it('warns, names who would stop, and says when it finishes', () => {
    const warned = walk(rotate, CLOSE);
    expect(warned.status).toMatch(/^\/rotate already told me not to close it.*Retry uploads.*4:40 PM/);
    expect(warned.parts.oldWindow).toBe('open');
  });
  it('says at the start why there are two sessions', () => {
    expect(walk(rotate).status).toMatch(/ran low.*new one took over/);
  });
  it('cannot lock the window: closing anyway interrupts the agent', () => {
    const closed = walk(rotate, CLOSE, 'Close it anyway');
    expect(closed.parts).toMatchObject({ oldWindow: 'closed', upload: 'stopped' });
    expect(closed.status).toContain('can only warn');
  });
  it('calls it safe only after the last agent has reported', () => {
    const safe = Object.values(rotate.steps).filter(({ status }) => /safe to close/i.test(status));
    expect(safe).toHaveLength(1);
    expect(safe[0]!.parts.upload).toBe('reported');
    expect(walk(rotate, CLOSE, 'Let it finish', CLOSE).parts).toMatchObject({ oldWindow: 'closed', upload: 'reported' });
  });
});

describe('/wind-down', () => {
  const START = 'Start a new task';
  it('blocks a new task at 4:05, before the alarm rings, and lets the running one go on', () => {
    const blocked = walk(windDown, START);
    expect(blocked.parts).toMatchObject({ alarm: 'late', captions: 'blocked', upload: 'running' });
    expect(blocked.status).toMatch(/Blocked.*4:00 PM/);
  });
  it('keeps the deadline when the late alarm rings', () => {
    const [before, after] = [walk(windDown, START), walk(windDown, START, 'Wait for the alarm')];
    expect(after.parts.alarm).toBe('rang');
    expect(after.parts.captions).toBe(before.parts.captions);
    expect(after.texts.alarm).toContain('4:20 PM');
  });
  it('ends only when the running task is done, and never starts the blocked one', () => {
    const end = walk(windDown, START, 'Wait for the alarm', 'Let the running task finish');
    expect(end.parts).toMatchObject({ upload: 'done', captions: 'blocked' });
  });
});

describe('/check-in', () => {
  it('keeps the question open after "Decide later", at this check-in and at the next', () => {
    for (const moves of [['later'], ['later', 'Check in again']]) {
      const step = walk(checkIn, ...moves);
      expect(step.parts).toMatchObject({ decision: 'held', exclude: 'suggested', include: '' });
      expect(step.texts.decision).toBe('Still open');
      expect(step.status).toMatch(/still/i);
    }
  });
  it('changes the picture when I decide later', () => {
    const [before, after] = [walk(checkIn), walk(checkIn, 'later')];
    expect(after.parts).not.toEqual(before.parts);
    expect(after.texts).not.toEqual(before.texts);
  });
  it('shows by the evening that the other work went on', () => {
    for (const step of Object.values(checkIn.steps)) {
      const isEvening = step.texts.when === '5:30 PM';
      expect(step.parts.resize).toBe(isEvening ? 'reported' : 'running');
      expect(step.texts.resize).toBe(isEvening ? 'Done' : 'Running');
    }
  });
  it('holds only the work that needs the answer', () => {
    const later = walk(checkIn, 'later');
    expect(later.parts).toMatchObject({ preview: 'waiting', resize: 'running' });
  });
  it('records an answer only when the visitor picks one, and does not ask again', () => {
    for (const option of ['exclude', 'include'] as const) {
      const step = walk(checkIn, option);
      expect(step.parts).toMatchObject({ decision: 'decided', [option]: 'picked', preview: 'running' });
      expect(walk(checkIn, option, 'Check in again').parts.decision).toBe('decided');
    }
  });
});

describe('the clock in /check-in', () => {
  it('never goes back, except to start over', () => {
    const isEvening = (step: Step) => step.texts.when!.includes('PM');
    for (const step of Object.values(checkIn.steps).filter(isEvening)) {
      const next = [...step.actions.filter(({ label }) => label !== 'Start over').map(({ to }) => to), ...Object.values(step.controls ?? {})];
      for (const to of next) expect(isEvening(checkIn.steps[to]!), to).toBe(true);
    }
  });
});

describe('/pause', () => {
  const [MOVE, OLD, NEW] = ['Move it to 5 PM', 'Ring the 2 PM alarm', 'Ring the 5 PM alarm'] as const;
  it('refuses the old alarm, and the work stays paused', () => {
    const refused = walk(pause, MOVE, OLD);
    expect(refused.parts).toMatchObject({ first: 'rejected', second: 'current', work: 'paused' });
    expect(refused.status).toContain('Rejected');
  });
  it('restarts the work only from the latest alarm', () => {
    const running = Object.values(pause.steps).filter(({ parts }) => parts.work === 'running');
    expect(running).toEqual([walk(pause, MOVE, OLD, NEW)]);
    expect(statusAt(pause, MOVE, OLD, NEW)).toContain('5 PM');
  });
});
