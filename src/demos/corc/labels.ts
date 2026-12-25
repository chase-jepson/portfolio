import { shownStatus } from './rotation';
import type { DemoState, MessageState, MessageView, PaneStatus } from './types';

const MINUTES_PER_HOUR = 60;

export const STATUS_WORDS: Record<PaneStatus, string> = {
  working: 'Working',
  waiting: 'Waiting',
  idle: 'Idle',
};

export function agentSummary(state: DemoState): string {
  const shown = Object.values(state.panes).map((pane) => shownStatus(pane, state.atMs));
  return (Object.keys(STATUS_WORDS) as PaneStatus[])
    .map((status) => ({ status, count: shown.filter((each) => each === status).length }))
    .filter(({ count }) => count > 0)
    .map(({ status, count }, index) => {
      const noun = index > 0 ? '' : count === 1 ? 'agent ' : 'agents ';
      return `${count} ${noun}${STATUS_WORDS[status].toLowerCase()}`;
    })
    .join(' · ');
}

const MESSAGE_WORDS: Record<MessageState, string> = {
  queued: 'Waiting',
  delivered: 'Delivered',
  acknowledged: 'Confirmed',
};

export function formatElapsed(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < MINUTES_PER_HOUR) return `${minutes}m`;
  const rest = String(minutes % MINUTES_PER_HOUR).padStart(2, '0');
  return `${Math.floor(minutes / MINUTES_PER_HOUR)}h ${rest}m`;
}

export function formatReset(minutes: number): string {
  return `${Math.floor(minutes / MINUTES_PER_HOUR)}h ${minutes % MINUTES_PER_HOUR}m`;
}

export function messageStatus(message: MessageView): string {
  const word = MESSAGE_WORDS[message.state];
  return message.heldReason ? `${word} · ${message.heldReason}` : word;
}

export function rotatedLabel(count: number): string {
  return count === 1 ? 'Rotated once' : `Rotated ${count} times`;
}

export function rotationNote(generation: number): string {
  return generation === 0
    ? "An agent’s context fills up as it works. A rotation moves the task to a fresh session."
    : 'A rotation hands the task to a fresh session, with an almost empty context.';
}

export function splitHandoffLine(line: string): { field: string; text: string } {
  const colon = line.indexOf(': ');
  if (colon === -1) return { field: '', text: line };
  return { field: line.slice(0, colon + 1), text: line.slice(colon + 2) };
}
