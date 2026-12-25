import type { Snapshot } from './types';
import type { WindowName } from './usage';

export type WindowReset = { account: string; window: WindowName; isEarly: boolean };

const WINDOWS: WindowName[] = ['session', 'weekly'];
const WINDOW_NAMES = { session: 'session', weekly: 'weekly limit' } as const;

export function findResets(before: Snapshot, after: Snapshot, now: number): WindowReset[] {
  return after.accounts.flatMap(({ label, ...account }, i) =>
    WINDOWS.flatMap((window) => {
      const oldReset = before.accounts[i]?.[window]?.resetsAt;
      if (!oldReset || oldReset === account[window]?.resetsAt) return [];
      return [{ account: label, window, isEarly: Date.parse(oldReset) > now }];
    }),
  );
}

export function resetNote(resets: WindowReset[]): { title: string; reason: string } {
  const [{ account, window }] = resets;
  return {
    title:
      resets.length === 1
        ? `New window: ${account} ${WINDOW_NAMES[window]}`
        : `New windows: ${resets.length} bars`,
    reason: resets.some(({ isEarly }) => isEarly) ? 'This demo resets a bar near 100%.' : 'The countdown ended.',
  };
}
