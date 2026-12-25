import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkAlerts, strongestAlert, type DemoAlert, type Fired } from '../../src/demos/use-ai/shim/alerts';
import { createSnapshot, createUsage, defaultConfig } from '../../src/demos/use-ai/shim/fixture';
import { installMock } from '../../src/demos/use-ai/shim/install';
import { createMock, type ShimHooks } from '../../src/demos/use-ai/shim/mock-app';
import type { Config, Snapshot } from '../../src/demos/use-ai/shim/types';
import type { Env } from '../../src/demos/use-ai/shim/usage';

const NOW = Date.parse('2026-12-20T15:00:00Z');

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const envFor = (seed = 1): Env => ({ now: () => NOW, rng: mulberry32(seed) });

function withSessionPercent(snap: Snapshot, id: string, percent: number): Snapshot {
  const next = structuredClone(snap);
  next.accounts.find((a) => a.id === id)!.session!.percent = percent;
  return next;
}

const offs: (() => void)[] = [];
function track(off: () => void) {
  offs.push(off);
  return off;
}
function listen(mock: ReturnType<typeof createMock>, name: string, cb: (...a: never[]) => void) {
  return track(mock.runtime.EventsOn(name, cb as (...a: unknown[]) => void));
}

afterEach(() => {
  offs.splice(0).forEach((off) => off());
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('use-ai mock App', () => {
  it('GetUsage resolves a snapshot with 3 accounts', async () => {
    const snap = await createMock(envFor()).App.GetUsage();
    expect(snap.accounts).toHaveLength(3);
  });

  it('SaveConfig round-trips', async () => {
    const { App } = createMock(envFor());
    const cfg = await App.GetConfig();
    await App.SaveConfig({ ...cfg, theme: 'harbor-light', display: { ...cfg.display, sparkline: false } });
    expect((await App.GetConfig()).theme).toBe('harbor-light');
    const snap = await App.GetUsage();
    expect(snap.theme).toBe('harbor-light');
    expect(snap.display.sparkline).toBe(false);
  });

  it('GetConfig returns a copy', async () => {
    const { App } = createMock(envFor());
    const first = await App.GetConfig();
    first.theme = 'mutated';
    first.alerts.thresholds.push(1);
    expect(await App.GetConfig()).toEqual(defaultConfig());
  });

  it('SaveConfig emits "usage" with the new theme to subscribers', async () => {
    const { App, runtime } = createMock(envFor());
    const seen: Snapshot[] = [];
    track(runtime.EventsOn('usage', (s) => seen.push(s as Snapshot)));
    await App.SaveConfig({ ...(await App.GetConfig()), theme: 'harbor-light' });
    expect(seen).toHaveLength(1);
    expect(seen[0]!.theme).toBe('harbor-light');
  });

  it('EventsOn returns an unsubscribe function', async () => {
    const { App, runtime } = createMock(envFor());
    const cb = vi.fn();
    const off = track(runtime.EventsOn('usage', cb));
    await App.Refresh();
    off();
    await App.Refresh();
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it('Refresh emits "usage" and changes at least one percent', async () => {
    const { App, runtime } = createMock(envFor());
    const before = await App.GetUsage();
    const seen: Snapshot[] = [];
    track(runtime.EventsOn('usage', (s) => seen.push(s as Snapshot)));
    await App.Refresh();
    expect(seen).toHaveLength(1);
    const pcts = (s: Snapshot) => s.accounts.flatMap((a) => [a.session!.percent, a.weekly!.percent]);
    expect(pcts(seen[0]!)).not.toEqual(pcts(before));
  });

  it('OpenSettings emits "open-settings"', async () => {
    const { App, runtime } = createMock(envFor());
    const cb = vi.fn();
    track(runtime.EventsOn('open-settings', cb));
    await App.OpenSettings();
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it('SetCollapsed adds then removes an id and emits', async () => {
    const { App, runtime } = createMock(envFor());
    const seen: Snapshot[] = [];
    track(runtime.EventsOn('usage', (s) => seen.push(s as Snapshot)));
    await App.SetCollapsed('claude:Work', true);
    expect((await App.GetUsage()).collapsed).toEqual(['claude:Work']);
    await App.SetCollapsed('claude:Work', false);
    expect((await App.GetUsage()).collapsed).toEqual([]);
    expect(seen.map((s) => s.collapsed)).toEqual([['claude:Work'], []]);
  });

  it('SetCollapsed and SaveConfig keep the percents', async () => {
    const { App } = createMock(envFor());
    const before = await App.GetUsage();
    await App.SetCollapsed('codex:Side projects', true);
    expect((await App.GetUsage()).accounts).toEqual(before.accounts);
  });

  it('ToggleAlwaysOnTop returns false then true and calls onPinChange', async () => {
    const onPinChange = vi.fn();
    const { App } = createMock(envFor(), { onPinChange });
    expect(await App.ToggleAlwaysOnTop()).toBe(false);
    expect(await App.ToggleAlwaysOnTop()).toBe(true);
    expect(onPinChange.mock.calls).toEqual([[false], [true]]);
  });

  it('Get/SetLaunchAtLogin round-trip', async () => {
    const { App } = createMock(envFor());
    expect(await App.GetLaunchAtLogin()).toBe(false);
    await App.SetLaunchAtLogin(true);
    expect(await App.GetLaunchAtLogin()).toBe(true);
  });

  it('HideWindow, Quit, and WindowSetSize call their hooks', async () => {
    const hooks = { onHide: vi.fn(), onQuit: vi.fn(), onWindowSize: vi.fn(), onShow: vi.fn() } satisfies ShimHooks;
    const mock = createMock(envFor(), hooks);
    await mock.App.HideWindow();
    await mock.App.Quit();
    mock.runtime.WindowSetSize(300, 420);
    mock.showWindow();
    expect(hooks.onHide).toHaveBeenCalledTimes(1);
    expect(hooks.onQuit).toHaveBeenCalledTimes(1);
    expect(hooks.onWindowSize).toHaveBeenCalledWith(300, 420);
    expect(hooks.onShow).toHaveBeenCalledTimes(1);
  });
});

describe('use-ai alerts', () => {
  const cfg = defaultConfig();
  const quiet = { ...cfg, alerts: { ...cfg.alerts, weekly: false } };
  const base = createSnapshot(createUsage(envFor()), cfg, NOW);
  const NONE: Fired = new Set();
  const at = (percent: number, snap = base) => withSessionPercent(snap, 'claude:Work', percent);
  const check = (snap: Snapshot, fired: Fired = NONE, config = quiet) =>
    checkAlerts(snap, config, fired, NOW);

  it('a big jump alerts once, for the highest threshold', () => {
    const { alerts } = check(at(92));
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({ window: 'session', threshold: 90, percent: 92 });
  });

  it('takes the highest threshold in any order', () => {
    const unsorted = { ...quiet, alerts: { ...quiet.alerts, thresholds: [90, 75] } };
    expect(check(at(92), NONE, unsorted).alerts.map((a) => a.threshold)).toEqual([90]);
  });

  it('landing exactly on a threshold counts, one below does not', () => {
    expect(check(at(75)).alerts.map((a) => a.threshold)).toEqual([75]);
    expect(check(at(74)).alerts).toEqual([]);
  });

  it('alerts once per threshold in the same window, even after a dip', () => {
    const first = check(at(80));
    const dip = check(at(20), first.fired);
    const again = check(at(80), dip.fired);
    expect(first.alerts).toHaveLength(1);
    expect(again.alerts).toEqual([]);
    expect(check(at(90), again.fired).alerts.map((a) => a.threshold)).toEqual([90]);
  });

  it('a new window can alert again', () => {
    const first = check(at(80));
    const next = at(80);
    next.accounts.find((a) => a.id === 'claude:Work')!.session!.resetsAt = '2026-12-21T09:00:00.000Z';
    expect(check(next, first.fired).alerts).toHaveLength(1);
  });

  it('keeps accounts with the same label apart', () => {
    const first = check(withSessionPercent(base, 'claude:Personal', 80));
    const both = withSessionPercent(withSessionPercent(base, 'claude:Personal', 80), 'codex:Side projects', 80);
    expect(first.alerts).toHaveLength(1);
    expect(check(both, first.fired).alerts).toHaveLength(1);
  });

  it('an alert type that is off never alerts, and is not marked as seen', () => {
    const off = { ...quiet, alerts: { ...quiet.alerts, session: false } };
    const skipped = check(at(92), NONE, off);
    expect(skipped.alerts).toEqual([]);
    expect(check(at(92), skipped.fired).alerts).toHaveLength(1);
  });

  it("uses the real app's words", () => {
    const work = (window: 'session' | 'weekly', percent: number, minutes: number) => {
      const snap = structuredClone(base);
      const account = snap.accounts.find((a) => a.id === 'claude:Work')!;
      account.session!.percent = 0;
      account.weekly!.percent = 0;
      account[window] = { percent, resetsAt: new Date(NOW + minutes * 60_000).toISOString() };
      return checkAlerts({ ...snap, accounts: [account] }, cfg, NONE, NOW).alerts.map((a) => a.message);
    };
    expect(work('session', 90, 241)).toEqual(['Work session at 90% — resets in 4h 1m']);
    expect(work('session', 76, 14)).toEqual(['Work session at 76% — resets in 14m']);
    expect(work('weekly', 78, 43 * 60)).toEqual(['Work weekly limit at 78% — resets in 43h 0m']);
    expect(work('session', 90, 0)).toEqual(['Work session at 90% — resets in moments']);
    expect(work('session', 90, 0.5)).toEqual(['Work session at 90% — resets in 0m']);
  });

  it('lists alerts in ascending percent, so the highest one shows last', () => {
    const snap = structuredClone(base);
    snap.accounts.forEach((a, i) => {
      a.session = { percent: 80 - i * 10, resetsAt: new Date(NOW + 3_600_000).toISOString() };
    });
    const percents = checkAlerts(snap, { ...cfg, alerts: { ...cfg.alerts, thresholds: [10] } }, NONE, NOW).alerts.map(
      (a) => a.percent,
    );
    expect(percents.length).toBeGreaterThan(1);
    expect(percents).toEqual([...percents].sort((a, b) => a - b));
  });
});

describe('strongestAlert', () => {
  const alert = (percent: number): DemoAlert => ({ window: 'session', threshold: 75, percent, message: `at ${percent}%` });

  it('keeps a higher alert that is on screen when a lower one arrives', () => {
    expect(strongestAlert(alert(90), alert(80)).percent).toBe(90);
  });

  it('takes a higher or equal alert, and takes any alert when none is on screen', () => {
    expect(strongestAlert(alert(80), alert(90)).percent).toBe(90);
    expect(strongestAlert(alert(90), alert(90)).percent).toBe(90);
    expect(strongestAlert(undefined, alert(80)).percent).toBe(80);
  });
});

describe('use-ai mock alerts', () => {
  it('says nothing on Refresh about a threshold that a window had passed when the page loaded', async () => {
    const onAlert = vi.fn();
    const mock = createMock({ now: () => NOW, rng: () => 0.7 }, { onAlert });
    expect((await mock.App.GetUsage()).accounts[1]!.weekly!.percent).toBe(80);
    await mock.App.Refresh();
    expect((await mock.App.GetUsage()).accounts[1]!.weekly!.percent).toBeGreaterThan(80);
    expect(onAlert).not.toHaveBeenCalled();
  });

  it('a lower threshold alerts as soon as it is saved, like the real app', async () => {
    const onAlert = vi.fn();
    const mock = createMock({ now: () => NOW, rng: () => 0 }, { onAlert });
    const cfg = await mock.App.GetConfig();
    await mock.App.SaveConfig({ ...cfg, alerts: { ...cfg.alerts, thresholds: [60] } });
    expect(onAlert.mock.calls.map(([a]) => a.window)).toEqual(['weekly']);
  });

  it('simulateCrossing(90) alerts on every call', () => {
    const onAlert = vi.fn();
    const mock = createMock(envFor(), { onAlert });
    const first = mock.simulateCrossing(90);
    const second = mock.simulateCrossing(90);
    for (const alerts of [first, second]) {
      expect(alerts).toHaveLength(1);
      expect(alerts[0]).toMatchObject({
        window: 'session',
        threshold: 90,
        percent: 90,
        message: 'Work session at 90% — resets in 4h 2m',
      });
    }
    expect(onAlert).toHaveBeenCalledTimes(2);
  });
});

describe('use-ai simulateCrossing limits', () => {
  it('returns none when session alerts are off', async () => {
    const mock = createMock(envFor());
    const cfg = await mock.App.GetConfig();
    await mock.App.SaveConfig({ ...cfg, alerts: { ...cfg.alerts, session: false } });
    expect(mock.simulateCrossing(90)).toEqual([]);
  });

  it('returns none when the threshold is not configured', async () => {
    const mock = createMock(envFor());
    const cfg = await mock.App.GetConfig();
    await mock.App.SaveConfig({ ...cfg, alerts: { ...cfg.alerts, thresholds: [75] } });
    expect(mock.simulateCrossing(90)).toEqual([]);
  });
});

describe('use-ai mock SaveConfig errors', () => {
  type Edit = (c: Config) => Config;
  const cases: [string, Edit, string][] = [
    ['pollSeconds 10', (c) => ({ ...c, pollSeconds: 10 }), 'pollSeconds must be >= 30 (got 10) to stay polite to the API'],
    ['pollSeconds 0 (empty field)', (c) => ({ ...c, pollSeconds: 0 }), 'pollSeconds must be >= 30 (got 0) to stay polite to the API'],
    ['empty thresholds', (c) => ({ ...c, alerts: { ...c.alerts, thresholds: [] } }), 'alerts.thresholds must not be empty'],
    ['threshold 0', (c) => ({ ...c, alerts: { ...c.alerts, thresholds: [75, 0] } }), 'alert threshold 0 out of range 1-100'],
    ['threshold 101', (c) => ({ ...c, alerts: { ...c.alerts, thresholds: [101] } }), 'alert threshold 101 out of range 1-100'],
    ['bad quiet start', (c) => ({ ...c, alerts: { ...c.alerts, quietHours: { enabled: true, start: '', end: '07:00' } } }), 'invalid quiet-hours time "" (want HH:MM)'],
    ['bad quiet end', (c) => ({ ...c, alerts: { ...c.alerts, quietHours: { enabled: true, start: '22:00', end: '25:00' } } }), 'invalid quiet-hours time "25:00" (want HH:MM)'],
    ['bad ping time', (c) => ({ ...c, pings: { ...c.pings, times: ['03:00', '9am'] } }), 'invalid ping time "9am" (want HH:MM)'],
    ['bad timezone', (c) => ({ ...c, pings: { ...c.pings, timezone: 'Mars/Base' } }), 'invalid timezone "Mars/Base": unknown time zone Mars/Base'],
  ];

  it.each(cases)('rejects %s with the real text and keeps the config', async (_n, edit, text) => {
    const { App } = createMock(envFor());
    const before = await App.GetConfig();
    await expect(App.SaveConfig(edit(before))).rejects.toBe(text);
    expect(await App.GetConfig()).toEqual(before);
  });

  it('ignores a bad quiet-hours time while quiet hours are off', async () => {
    const { App } = createMock(envFor());
    const c = await App.GetConfig();
    await expect(
      App.SaveConfig({ ...c, alerts: { ...c.alerts, quietHours: { enabled: false, start: '', end: '' } } }),
    ).resolves.toBeUndefined();
  });

  it('accepts 30 and values above 3600, like the real app', async () => {
    const { App } = createMock(envFor());
    const c = await App.GetConfig();
    await App.SaveConfig({ ...c, pollSeconds: 30 });
    await App.SaveConfig({ ...c, pollSeconds: 7200 });
    expect((await App.GetConfig()).pollSeconds).toBe(7200);
  });

  it('keeps accounts and collapsed from the live config', async () => {
    const { App } = createMock(envFor());
    const c = await App.GetConfig();
    await App.SaveConfig({ ...c, accounts: [], collapsed: ['x'], theme: 'harbor-light' });
    const after = await App.GetConfig();
    expect(after.accounts).toEqual(c.accounts);
    expect(after.collapsed).toEqual([]);
    expect(after.theme).toBe('harbor-light');
  });
});

describe('use-ai mock listener errors', () => {
  it('a throwing "usage" listener stops neither the poll, the other listeners, nor the caller', async () => {
    vi.useFakeTimers({ now: NOW });
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const mock = createMock({ now: () => Date.now(), rng: mulberry32(3) });
    const good = vi.fn();
    listen(mock, 'usage', () => {
      throw new Error('bad listener');
    });
    listen(mock, 'usage', good);
    await expect(mock.App.Refresh()).resolves.toBeUndefined();
    await expect(mock.App.SaveConfig({ ...(await mock.App.GetConfig()), theme: 'harbor-light' })).resolves.toBeUndefined();
    expect(good).toHaveBeenCalledTimes(2);
    expect(vi.getTimerCount()).toBe(1);
    expect(err).toHaveBeenCalledTimes(2);
  });

  it('each listener gets its own copy of the snapshot', async () => {
    const mock = createMock(envFor());
    const seen: Snapshot[] = [];
    listen(mock, 'usage', (s: Snapshot) => {
      s.theme = 'mutated';
    });
    listen(mock, 'usage', (s: Snapshot) => seen.push(s));
    await mock.App.Refresh();
    expect(seen[0]!.theme).toBe('claude-dark');
  });
});

describe('use-ai mock polling', () => {
  it('emits a fresh "usage" when the soonest window elapses, then stops after unsubscribe', async () => {
    vi.useFakeTimers({ now: NOW });
    const env: Env = { now: () => Date.now(), rng: mulberry32(3) };
    const { App, runtime } = createMock(env);
    const first = await App.GetUsage();
    const soonest = Math.min(...first.accounts.map((a) => Date.parse(a.session!.resetsAt)));
    const seen: Snapshot[] = [];
    const off = track(runtime.EventsOn('usage', (s) => seen.push(s as Snapshot)));

    vi.advanceTimersByTime(soonest - NOW - 1000);
    expect(seen).toHaveLength(0);
    vi.advanceTimersByTime(2000);
    expect(seen).toHaveLength(1);
    for (const a of seen[0]!.accounts) expect(Date.parse(a.session!.resetsAt)).toBeGreaterThan(Date.now());
    const [before, after] = [first.accounts[2]!, seen[0]!.accounts[2]!];
    expect(before.session!.percent).toBeGreaterThanOrEqual(20);
    expect(after.session!.percent).toBeLessThanOrEqual(8);
    expect(after.weekly!.percent).toBeGreaterThan(before.weekly!.percent);
    expect(after.weekly!.resetsAt).toBe(before.weekly!.resetsAt);

    off();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('does not start a timer without a "usage" subscriber', () => {
    vi.useFakeTimers({ now: NOW });
    createMock({ now: () => Date.now(), rng: mulberry32(3) });
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('installMock', () => {
  it('sets win.go.main.App and win.runtime', () => {
    const win: Parameters<typeof installMock>[0] = {};
    const backend = installMock(win, undefined, envFor());
    expect(win.go?.main.App).toBe(backend.App);
    expect(win.runtime).toBe(backend.runtime);
  });

  it('defaults to the live clock, read at use time', async () => {
    vi.useFakeTimers({ now: NOW });
    const win: Parameters<typeof installMock>[0] = {};
    installMock(win);
    const snap = await win.go!.main.App.GetUsage();
    expect(snap.updatedAt).toBe(new Date(NOW).toISOString());
  });
});
