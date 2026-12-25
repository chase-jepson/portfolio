import type { Series } from './model';

export const STEPS = [
  { id: 'dashboard', name: 'Dashboard' },
  { id: 'value', name: 'Value' },
  { id: 'risk', name: 'Risk' },
  { id: 'usage', name: 'Usage' },
  { id: 'rows', name: 'Source' },
  { id: 'missed', name: 'Blind spot' },
] as const;
export type StepId = (typeof STEPS)[number]['id'];

export interface State {
  step: StepId;
  tier: '' | '1' | '2' | '3';
  isBelowLine: boolean;
  samePart: string | null;
  picked: Series | null;
  isFlagged: boolean;
}

export const START: State = {
  step: 'dashboard', tier: '', isBelowLine: false, samePart: null, picked: null, isFlagged: false,
};
