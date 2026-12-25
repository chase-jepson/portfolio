import type { Flow } from '../../weedy/engine/flow';
import type { Beat, ToolId } from '../model/beats';
import { START, type Desk } from '../model/desk';
import type { StepId } from '../model/steps';
import { START_ZAP, type ZapView } from '../tools/zap-editor';
import type { View } from '../tools/window';

export type Stage = 'form' | 'desk' | 'zap' | 'call';

export type Phase = 'todo' | 'playing' | 'quiet' | 'search' | 'lists' | 'done';

export interface State {
  stage: Stage;
  step: StepId;
  phase: Phase;
  desk: Desk;
  flow: Flow;
  canSend: boolean;
  trail: readonly Beat[];
  news: string;
  focus: ToolId;
  side: ToolId;
  changed: readonly ToolId[];
  hour: number;
  checked: readonly ToolId[];
  wrongWord: string | null;
  isElsewhere: boolean;
  zap: ZapView;
  hasNames: boolean;
}

export const startState = (flow: Flow): State => ({
  stage: 'form',
  step: 'ask',
  phase: 'todo',
  desk: START,
  flow,
  canSend: false,
  trail: [],
  news: '',
  focus: 'salesforce',
  side: 'jira',
  changed: [],
  hour: 0,
  checked: [],
  wrongWord: null,
  isElsewhere: false,
  zap: START_ZAP,
  hasNames: false,
});

export const lookAt = (state: State, tool: ToolId): State => ({ ...state, focus: tool, side: tool === 'salesforce' ? state.side : tool });

export function viewOf({ desk, step, phase, trail }: State): View {
  const isAgain = step === 'move' || (step === 'break' && desk.salesforce.migrationStatus !== 'Done');
  return { desk, step, trail, isLive: phase === 'todo' || (phase === 'done' && isAgain) };
}
