import { describe, expect, it } from 'vitest';
import type { DemoAlert } from '../../src/demos/use-ai/shim/alerts';
import { createMock } from '../../src/demos/use-ai/shim/mock-app';
import { resetNote, type WindowReset } from '../../src/demos/use-ai/shim/resets';
import type { AccountDTO, Snapshot, WindowDTO } from '../../src/demos/use-ai/shim/types';

const START = Date.parse('2026-12-20T15:00:00Z');
const BETWEEN_PRESSES_MS = 2_000;
const PRESSES = 150;
const SEEDS = [1, 2, 3, 4, 5];
const LENGTH_MS = { session: 5 * 3_600_000, weekly: 7 * 86_400_000 } as const;
const MOST_A_PRESS_ADDS = { session: 8, weekly: 3 } as const;
const HIGHEST_START = { session: 8, weekly: 25 } as const;
const NEAR_FULL = 95;
const ROUNDING_ERROR = 1e-9;
const THRESHOLDS = [75, 90];
const WINDOWS = ['session', 'weekly'] as const;
const WINDOW_WORDS = { session: 'session', weekly: 'weekly limit' } as const;

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Press = { now: number; before: Snapshot; after: Snapshot; alerts: DemoAlert[]; resets: WindowReset[] };

async function pressRefresh(seed: number, presses = PRESSES): Promise<Press[]> {
  let now = START;
  let alerts: DemoAlert[] = [];
  let resets: WindowReset[] = [];
  const { App } = createMock(
    { now: () => now, rng: mulberry32(seed) },
    { onAlert: (alert) => alerts.push(alert), onReset: (windows) => resets.push(...windows) },
  );
  const log: Press[] = [];
  for (let i = 0; i < presses; i += 1) {
    const before = await App.GetUsage();
    now += BETWEEN_PRESSES_MS;
    alerts = [];
    resets = [];
    await App.Refresh();
    log.push({ now, before, after: await App.GetUsage(), alerts, resets });
  }
  return log;
}

const total = (win: WindowDTO) => (win.tokensIn ?? 0) + (win.tokensOut ?? 0);
const mixTotal = (account: AccountDTO) => account.weeklyMix!.reduce((sum, { tokens }) => sum + tokens, 0);

const changes = (log: Press[]) =>
  log.flatMap(({ now, before, after }, press) =>
    after.accounts.flatMap((account, i) =>
      WINDOWS.map((name) => {
        const [old, next] = [before.accounts[i]![name]!, account[name]!];
        const where = `press ${press + 1}, ${account.id} ${name}, ${old.percent}% to ${next.percent}%`;
        return { where, now, name, press, id: account.id, old, next, isReset: next.resetsAt !== old.resetsAt };
      }),
    ),
  );

describe('Refresh', () => {
  it('raises every bar a little, and never lowers one inside its window', async () => {
    for (const seed of SEEDS) {
      for (const { where, name, old, next, isReset } of changes(await pressRefresh(seed))) {
        if (isReset) continue;
        const added = next.percent - old.percent;
        expect(added, where).toBeGreaterThanOrEqual(1);
        expect(added, where).toBeLessThanOrEqual(MOST_A_PRESS_ADDS[name] + 1);
        expect(next.percent, where).toBeLessThan(100);
      }
    }
  });

  it('resets a window only near 100%: a low number, and a countdown that starts over', async () => {
    const resets = (await Promise.all(SEEDS.map((seed) => pressRefresh(seed))))
      .flatMap(changes)
      .filter(({ isReset }) => isReset);
    for (const { where, now, name, old, next } of resets) {
      expect(old.percent, where).toBeGreaterThanOrEqual(NEAR_FULL);
      expect(next.percent, where).toBeLessThanOrEqual(HIGHEST_START[name]);
      expect(next.percent, where).toBeGreaterThanOrEqual(1);
      expect(Date.parse(next.resetsAt), where).toBe(now + LENGTH_MS[name]);
    }
    for (const name of WINDOWS) expect(resets.some((reset) => reset.name === name), name).toBe(true);
  });

  it('never leaves a bar near 100% for a second press', async () => {
    for (const { where, old, isReset } of changes(await pressRefresh(1))) {
      expect(isReset, where).toBe(old.percent >= NEAR_FULL);
    }
  });

  it('resets the session and the weekly bar on their own', async () => {
    const all = changes(await pressRefresh(2));
    for (const name of WINDOWS) {
      const other = name === 'session' ? 'weekly' : 'session';
      const alone = all.filter(({ isReset, press, id, ...change }) => {
        const partner = all.find((c) => c.press === press && c.id === id && c.name === other)!;
        return isReset && change.name === name && !partner.isReset;
      });
      expect(alone.length, name).toBeGreaterThan(0);
    }
  });

  it('the per-model row resets together with the week it belongs to', async () => {
    const [personal] = (await pressRefresh(3)).map(({ after }) => after.accounts[0]!).slice(-1);
    expect(personal!.weeklyModel!.resetsAt).toBe(personal!.weekly!.resetsAt);
    for (const { before, after } of await pressRefresh(3)) {
      const [old, next] = [before.accounts[0]!, after.accounts[0]!];
      expect(next.weeklyModel!.resetsAt).toBe(next.weekly!.resetsAt);
      const isReset = next.weekly!.resetsAt !== old.weekly!.resetsAt;
      if (isReset) expect(next.weeklyModel!.percent).toBeLessThanOrEqual(HIGHEST_START.weekly);
      else expect(next.weeklyModel!.percent).toBeGreaterThanOrEqual(old.weeklyModel!.percent);
    }
  });
});

describe('every number that shows usage moves together', () => {
  const claude = ({ before, after }: Press) =>
    after.accounts.flatMap((next, i) => (next.provider === 'claude' ? [{ old: before.accounts[i]!, next }] : []));

  const isNew = (name: 'session' | 'weekly', old: AccountDTO, next: AccountDTO) =>
    next[name]!.resetsAt !== old[name]!.resetsAt;

  it('one press adds the same tokens to the session, the week, the mix, and today’s bar', async () => {
    for (const seed of SEEDS) {
      for (const press of await pressRefresh(seed)) {
        for (const { old, next } of claude(press)) {
          const session = total(next.session!);
          const added = session - (isNew('session', old, next) ? 0 : total(old.session!));
          expect(added, next.id).toBeGreaterThan(0);
          expect(total(next.weekly!), next.id).toBe(isNew('weekly', old, next) ? session : total(old.weekly!) + added);
          expect(mixTotal(next), next.id).toBe(total(next.weekly!));
          expect(next.spark!.at(-1), next.id).toBe(session);
        }
      }
    }
  });

  it('a new session is a new day: the other bars move left, and none is lost early', async () => {
    let newDays = 0;
    for (const press of await pressRefresh(1)) {
      for (const { old, next } of claude(press)) {
        const isNewDay = isNew('session', old, next);
        newDays += Number(isNewDay);
        expect(next.spark).toHaveLength(7);
        expect(next.spark!.slice(0, -1), next.id).toEqual(isNewDay ? old.spark!.slice(1) : old.spark!.slice(0, -1));
      }
    }
    expect(newDays).toBeGreaterThan(5);
  });

  it('the week always holds its session and today’s bar, on every press', async () => {
    for (const seed of SEEDS) {
      for (const [i, press] of (await pressRefresh(seed)).entries()) {
        for (const { next } of claude(press)) {
          const where = `seed ${seed}, press ${i + 1}, ${next.id}`;
          expect(total(next.session!), where).toBeLessThanOrEqual(total(next.weekly!));
          expect(next.spark!.at(-1), where).toBeLessThanOrEqual(total(next.weekly!));
        }
      }
    }
  });

  it('the other days stay visible, however often Refresh is pressed', async () => {
    for (const seed of SEEDS) {
      for (const [i, press] of (await pressRefresh(seed)).entries()) {
        for (const { next } of claude(press)) {
          const heights = next.spark!.map((tokens) => Math.round((tokens / Math.max(...next.spark!)) * 14));
          expect(Math.min(...heights.slice(0, -1)), `seed ${seed}, press ${i + 1}, ${next.id}`).toBeGreaterThanOrEqual(3);
        }
      }
    }
  });

  it('a percent always means the same number of tokens', async () => {
    const log = await pressRefresh(4);
    for (const id of ['claude:Personal', 'claude:Work']) {
      for (const name of WINDOWS) {
        const readings = log.map(({ after }) => after.accounts.find((account) => account.id === id)![name]!);
        const lowest = Math.max(...readings.map((win) => total(win) / ((win.percent + 0.5) / 100)));
        const highest = Math.min(...readings.map((win) => total(win) / ((win.percent - 0.5) / 100)));
        expect(lowest, `${id} ${name}`).toBeLessThanOrEqual(highest * (1 + ROUNDING_ERROR));
      }
    }
  });

  it('Simulate 90% raises the session’s tokens and today’s bar with its percent', async () => {
    const mock = createMock({ now: () => START, rng: mulberry32(1) });
    const work = async () => (await mock.App.GetUsage()).accounts[1]!;
    const before = await work();
    mock.simulateCrossing(90);
    const after = await work();
    const added = total(after.session!) - total(before.session!);
    expect(after.session!.percent).toBe(90);
    expect(total(after.session!) / total(before.session!)).toBeCloseTo(90 / before.session!.percent, 0);
    expect(added).toBeGreaterThan(0);
    expect(after.spark!.at(-1)! - before.spark!.at(-1)!).toBe(added);
  });

  it('Simulate 90% never lowers a session that Refresh already took past 90%', async () => {
    let now = START;
    const mock = createMock({ now: () => now, rng: () => 0 });
    mock.simulateCrossing(90);
    now += BETWEEN_PRESSES_MS;
    await mock.App.Refresh();
    const past = (await mock.App.GetUsage()).accounts[1]!.session!;
    expect(past.percent).toBeGreaterThan(90);
    const alerts = mock.simulateCrossing(90);
    expect((await mock.App.GetUsage()).accounts[1]!.session).toEqual(past);
    expect(alerts.map(({ threshold, percent }) => [threshold, percent])).toEqual([[90, past.percent]]);
  });
});

describe('the cue for a new window', () => {
  it('names exactly the bars that started over on each press, and no other press', async () => {
    for (const seed of SEEDS) {
      const log = await pressRefresh(seed);
      const all = changes(log);
      log.forEach(({ resets, after }, press) => {
        const expected = all
          .filter((change) => change.press === press && change.isReset)
          .map(({ id, name: window }) => {
            const { label } = after.accounts.find((account) => account.id === id)!;
            return { account: label, window, isEarly: true };
          });
        expect(resets, `seed ${seed}, press ${press + 1}`).toEqual(expected);
      });
    }
  });

  it('knows a window whose countdown really ended', async () => {
    let now = START;
    const resets: WindowReset[] = [];
    const { App } = createMock({ now: () => now, rng: () => 0 }, { onReset: (windows) => resets.push(...windows) });
    now += 2 * 3_600_000;
    await App.Refresh();
    expect(resets).toEqual([{ account: 'Side projects', window: 'session', isEarly: false }]);
  });

  it('says what happened and why, in two short lines', () => {
    const work = { account: 'Work', window: 'session', isEarly: true } as const;
    const week = { account: 'Personal', window: 'weekly', isEarly: true } as const;
    expect(resetNote([work])).toEqual({
      title: 'New window: Work session',
      reason: 'This demo resets a bar near 100%.',
    });
    expect(resetNote([week]).title).toBe('New window: Personal weekly limit');
    expect(resetNote([work, week]).title).toBe('New windows: 2 bars');
    expect(resetNote([{ ...work, isEarly: false }]).reason).toBe('The countdown ended.');
  });
});

describe('Simulate 90% just after a week starts', () => {
  it('raises the week to hold the session, and still alerts once', async () => {
    let now = START;
    const mock = createMock({ now: () => now, rng: mulberry32(1) });
    const work = async () => (await mock.App.GetUsage()).accounts[1]!;
    const weekEnds = (await work()).weekly!.resetsAt;
    while ((await work()).weekly!.resetsAt === weekEnds) {
      now += BETWEEN_PRESSES_MS;
      await mock.App.Refresh();
    }
    const alerts = mock.simulateCrossing(90);
    const after = await work();
    expect(total(after.session!)).toBeLessThanOrEqual(total(after.weekly!));
    expect(mixTotal(after)).toBe(total(after.weekly!));
    expect(alerts).toHaveLength(1);
  });
});

describe('alerts while Refresh climbs', () => {
  it('fires at 75% and 90%, once each in a window, and again after a reset', async () => {
    let firedAfterReset = 0;
    for (const seed of SEEDS) {
      const log = await pressRefresh(seed);
      const all = changes(log);
      log.forEach(({ alerts }, press) => {
        const expected = all
          .filter((change) => change.press === press)
          .flatMap(({ id, name, old, next, isReset }) => {
            const from = isReset ? 0 : old.percent;
            const crossed = THRESHOLDS.filter((t) => from < t && next.percent >= t).at(-1);
            const label = id.split(':')[1];
            return crossed ? [`${label} ${WINDOW_WORDS[name]} at ${next.percent}%`] : [];
          });
        expect(alerts.map(({ message }) => message.split(' — ')[0]).sort(), `seed ${seed}, press ${press + 1}`).toEqual(
          expected.sort(),
        );
      });
      const firstReset = all.find(({ id, name, isReset }) => id === 'claude:Work' && name === 'session' && isReset)!;
      firedAfterReset += log
        .slice(firstReset.press + 1)
        .flatMap(({ alerts }) => alerts)
        .filter(({ message }) => message.startsWith('Work session at')).length;
    }
    expect(firedAfterReset).toBeGreaterThanOrEqual(SEEDS.length * 2);
  });
});
