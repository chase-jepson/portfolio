import {
  ACK_AFTER_ROTATED_MS,
  BUSY_AFTER_MESSAGE_MS,
  DELIVERED_AFTER_MS,
  MAX_LINES,
  PAUSE_AFTER_QUEUED_MS,
  PAUSE_MS,
} from './constants';
import { HELD_REASON, isRunning } from './rotation';
import type { DemoState, MessageState, MessageView, PaneId, PaneState, TimelineEvent } from './types';

const MESSAGE_RANK: Record<MessageState, number> = { queued: 0, delivered: 1, acknowledged: 2 };

export type MessageEvent = Extract<TimelineEvent, { type: 'message' }>;

export function appendLine(pane: PaneState, text: string): string[] {
  return [...pane.lines, text].slice(-MAX_LINES);
}

export function messagesOf(state: DemoState, pane: PaneId): MessageView[] {
  return state.messages.filter((m) => m.from === pane || m.to === pane);
}

function withMessage(state: DemoState, id: string, change: Partial<MessageView>): DemoState {
  return {
    ...state,
    messages: state.messages.map((m) => (m.id === id ? { ...m, ...change } : m)),
  };
}

function acknowledge(state: DemoState, message: MessageView, atMs: number): DemoState {
  const next = withMessage(state, message.id, {
    state: 'acknowledged',
    heldReason: null,
    ackPending: false,
    ackDueMs: null,
  });
  if (message.ackLine === null) return next;
  const recipient = next.panes[message.to];
  const acted: PaneState = {
    ...recipient,
    lines: appendLine(recipient, message.ackLine),
    busyUntilMs: atMs + BUSY_AFTER_MESSAGE_MS,
  };
  return { ...next, panes: { ...next.panes, [recipient.id]: acted } };
}

function planPause(state: DemoState, { atMs, to }: MessageEvent): DemoState['panes'] {
  const fromMs = atMs + PAUSE_AFTER_QUEUED_MS;
  const pause = { fromMs, dueMs: atMs + DELIVERED_AFTER_MS, untilMs: fromMs + PAUSE_MS };
  const pane = { ...state.panes[to], pause };
  return { ...state.panes, [to]: pane };
}

export function applyMessage(state: DemoState, event: MessageEvent): DemoState {
  const existing = state.messages.find((m) => m.id === event.id);
  const isHeld = isRunning(state.panes[event.to]);
  const wantsAck = event.state === 'acknowledged';
  if (!existing) {
    const created: MessageView = {
      id: event.id,
      from: event.from,
      to: event.to,
      body: event.body,
      state: isHeld ? 'queued' : event.state,
      heldReason: isHeld ? HELD_REASON : null,
      ackLine: event.ackLine ?? null,
      ackPending: isHeld && wantsAck,
      ackDueMs: null,
    };
    const panes = created.state === 'queued' && !isHeld ? planPause(state, event) : state.panes;
    return { ...state, panes, messages: [...state.messages, created] };
  }
  if (MESSAGE_RANK[event.state] <= MESSAGE_RANK[existing.state]) return state;
  if (isHeld) {
    return withMessage(state, event.id, {
      heldReason: existing.state === 'delivered' ? existing.heldReason : HELD_REASON,
      ackPending: existing.ackPending || wantsAck,
    });
  }
  if (wantsAck && existing.ackDueMs !== null) return state;
  if (wantsAck) return acknowledge(state, existing, event.atMs);
  return withMessage(state, event.id, { state: event.state, heldReason: null });
}

export function settleAcks(state: DemoState, tMs: number): DemoState {
  return state.messages
    .filter((m) => m.ackDueMs !== null && m.ackDueMs <= tMs)
    .reduce(
      (next, m) =>
        isRunning(next.panes[m.to])
          ? withMessage(next, m.id, { ackPending: true, ackDueMs: null })
          : acknowledge(next, m, m.ackDueMs!),
      state,
    );
}

export function holdQueuedMessages(messages: MessageView[], pane: PaneId): MessageView[] {
  return messages.map((m) =>
    m.to === pane && m.state === 'queued' ? { ...m, heldReason: HELD_REASON } : m,
  );
}

export function releaseHeldMessages(
  messages: MessageView[],
  pane: PaneId,
  atMs: number,
): MessageView[] {
  return messages.map((m) => {
    if (m.to !== pane || (m.heldReason === null && !m.ackPending)) return m;
    return {
      ...m,
      state: 'delivered',
      heldReason: null,
      ackPending: false,
      ackDueMs: atMs + ACK_AFTER_ROTATED_MS,
    };
  });
}
