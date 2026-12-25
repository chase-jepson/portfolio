import type { AccountDTO, Config, Snapshot, WindowDTO } from './types';

export type AlertWindow = 'session' | 'weekly';

export type DemoAlert = {
  window: AlertWindow;
  threshold: number;
  percent: number;
  message: string;
};

export type Fired = ReadonlySet<string>;

const WINDOWS: AlertWindow[] = ['session', 'weekly'];
const WINDOW_NAMES = { session: 'session', weekly: 'weekly limit' } as const;
const MINUTE_MS = 60_000;

export const firedKey = (id: string, window: AlertWindow, threshold: number, resetsAt: string) =>
  [id, window, threshold, resetsAt].join('|');

function humanUntil(resetsAt: string, now: number): string {
  const ms = Date.parse(resetsAt) - now;
  if (ms <= 0) return 'moments';
  const minutes = Math.floor(ms / MINUTE_MS);
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}

function newlyReached(
  account: AccountDTO, name: AlertWindow, win: WindowDTO, thresholds: number[], fired: Fired,
): number[] {
  return thresholds
    .filter((t) => win.percent >= t && !fired.has(firedKey(account.id, name, t, win.resetsAt)))
    .sort((a, b) => a - b);
}

export function checkAlerts(
  snapshot: Snapshot, cfg: Config, fired: Fired, now: number,
): { alerts: DemoAlert[]; fired: Fired } {
  const alerts: DemoAlert[] = [];
  const nextFired = new Set(fired);
  for (const account of snapshot.accounts) {
    for (const name of WINDOWS) {
      const win = account[name];
      if (!cfg.alerts[name] || !win) continue;
      const reached = newlyReached(account, name, win, cfg.alerts.thresholds, fired);
      const threshold = reached.at(-1);
      if (threshold === undefined) continue;
      for (const t of reached) nextFired.add(firedKey(account.id, name, t, win.resetsAt));
      alerts.push({
        window: name,
        threshold,
        percent: win.percent,
        message: `${account.label} ${WINDOW_NAMES[name]} at ${win.percent}% — resets in ${humanUntil(win.resetsAt, now)}`,
      });
    }
  }
  return { alerts: alerts.toSorted((a, b) => a.percent - b.percent), fired: nextFired };
}

export function strongestAlert(shown: DemoAlert | undefined, next: DemoAlert): DemoAlert {
  return shown && shown.percent > next.percent ? shown : next;
}
