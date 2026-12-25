export type PaneId = 'a' | 'b' | 'c' | 'd';
export type Provider = 'claude' | 'codex';
export type PaneStatus = 'working' | 'waiting' | 'idle';
export type RotationPhase =
  | 'nominal'
  | 'pending'
  | 'awaitingSafePoint'
  | 'requestingHandoff'
  | 'spinningUp'
  | 'seeding'
  | 'cutover'
  | 'rotated';
export type MessageState = 'queued' | 'delivered' | 'acknowledged';

export interface AccountUsage {
  fiveHourPct: number;
  weekPct: number;
  resetMin: number;
}

export type ResumeStep = { afterMs: number } & (
  | { type: 'line'; text: string; stage?: number }
  | { type: 'status'; status: PaneStatus }
  | { type: 'ctx'; delta: number }
  | { type: 'message'; id: string; to: PaneId; body: string; ackLine?: string; stage?: number }
);

export interface Stage {
  handoff: string[];
  resume: ResumeStep[];
}

export interface PaneSeed {
  id: PaneId;
  provider: Provider;
  label: string;
  account: string;
  ctxPct: number;
  stages?: Stage[];
  startLines: string[];
}

export type TimelineEvent = { atMs: number } & (
  | { type: 'line'; pane: PaneId; text: string; generation?: number; stage?: number }
  | { type: 'status'; pane: PaneId; status: PaneStatus; generation?: number }
  | { type: 'ctx'; pane: PaneId; delta: number; generation?: number }
  | { type: 'usage'; account: string; fiveHourPct: number; weekPct: number; resetMin: number }
  | {
      type: 'rotation';
      pane: PaneId;
      rotationId: string;
      fromGeneration: number;
      phase: Exclude<RotationPhase, 'nominal'>;
      byVisitor?: boolean;
    }
  | { type: 'later'; pane: PaneId }
  | {
      type: 'message';
      id: string;
      from: PaneId;
      to: PaneId;
      body: string;
      state: MessageState;
      generation?: number;
      ackLine?: string;
      stage?: number;
    }
);

export interface Script {
  version: 1;
  durationMs: number;
  accounts: Record<string, AccountUsage>;
  panes: PaneSeed[];
  events: TimelineEvent[];
}

export interface PaneState extends PaneSeed {
  status: PaneStatus;
  generation: number;
  stage: number;
  busyUntilMs: number | null;
  pause: { fromMs: number; dueMs: number; untilMs: number } | null;
  phase: RotationPhase;
  activeRotationId: string | null;
  isAskHidden: boolean;
  lines: string[];
  banner: { text: string; untilMs: number | null } | null;
}

export interface MessageView {
  id: string;
  from: PaneId;
  to: PaneId;
  body: string;
  state: MessageState;
  heldReason: string | null;
  ackLine: string | null;
  ackPending: boolean;
  ackDueMs: number | null;
}

export interface ScheduledEvent {
  owner: PaneId | null;
  event: TimelineEvent;
}

export interface DemoState {
  atMs: number;
  panes: Record<PaneId, PaneState>;
  messages: MessageView[];
  usage: Record<string, AccountUsage>;
  completedRotations: string[];
  agenda: ScheduledEvent[];
}
