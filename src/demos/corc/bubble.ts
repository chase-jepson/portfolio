import type { DesktopState } from './desktop';
import { visibleBanner } from './reducer';
import type { DemoState } from './types';

const CLAUDE_PANES = ['a', 'c'] as const;
type ClaudePane = (typeof CLAUDE_PANES)[number];

export type Notice =
  | { kind: 'ask'; pane: ClaudePane; pct: number }
  | { kind: 'done'; pane: ClaudePane }
  | null;

export type Question =
  | { kind: 'field' }
  | { kind: 'thinking'; question: number }
  | { kind: 'answer'; question: number }
  | null;

export type QuestionEvent =
  | { type: 'clickFrog' }
  | { type: 'clickAway' }
  | { type: 'escape' }
  | { type: 'pick'; question: number }
  | { type: 'answer' }
  | { type: 'askAnother' };

export function questionReducer(current: Question, event: QuestionEvent): Question {
  switch (event.type) {
    case 'clickFrog':
      if (!current) return { kind: 'field' };
      return current.kind === 'thinking' ? current : null;
    case 'clickAway':
      return current?.kind === 'field' ? null : current;
    case 'escape':
      return null;
    case 'pick':
      return { kind: 'thinking', question: event.question };
    case 'answer':
      return current?.kind === 'thinking' ? { kind: 'answer', question: current.question } : current;
    case 'askAnother':
      return { kind: 'field' };
  }
}

function fromStory(state: DemoState, desktop: DesktopState): Notice {
  const panes = CLAUDE_PANES.map((id) => ({ id, pane: state.panes[id] }));
  const asking = panes.find(({ pane }) => pane.phase === 'pending' && !pane.isAskHidden);
  if (asking) return { kind: 'ask', pane: asking.id, pct: asking.pane.ctxPct };
  if (!desktop.isMinimized) return null;
  const [latest] = panes
    .filter(({ pane }) => pane.phase === 'rotated' && visibleBanner(pane, state.atMs) !== null)
    .sort((x, y) => (y.pane.banner?.untilMs ?? 0) - (x.pane.banner?.untilMs ?? 0));
  return latest ? { kind: 'done', pane: latest.id } : null;
}

export function nextNotice(current: Notice, state: DemoState, desktop: DesktopState): Notice {
  const next = fromStory(state, desktop);
  const isSame = current?.kind === next?.kind && current?.pane === next?.pane;
  return isSame ? current : next;
}

export function askWords(label: string, pct: number): string {
  return `Pane "${label}" is almost full (${pct}%). Rotate it to a fresh session now?`;
}

export function doneWords(label: string): string {
  return `Pane "${label}" rotated. A fresh session took over from the handoff.`;
}

const TALKING_MS_PER_WORD = 40;
const TALKING_MIN_MS = 1_000;
const TALKING_MAX_MS = 4_000;

export function talkingMs(answer: string): number {
  const ms = answer.split(/\s+/).length * TALKING_MS_PER_WORD;
  return Math.min(TALKING_MAX_MS, Math.max(TALKING_MIN_MS, ms));
}
