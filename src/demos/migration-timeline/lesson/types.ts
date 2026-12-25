export type Cell = string | number | null;

export interface Table {
  columns: string[];
  rows: Cell[][];
}

export type StepKind = 'source' | 'columns' | 'filter' | 'ifelse' | 'join' | 'stack' | 'dedupe' | 'sort';

export interface Step {
  name: string;
  kind: StepKind;
  setting: string;
  rows: number;
  at: [column: number, row: number];
  from: number[];
  sql: string[];
  word?: string;
}

export interface StepChange {
  setting?: string;
  word?: string;
  rows?: number;
  off?: boolean;
}

export interface Option {
  label: string;
  sql: string;
  isRight: boolean;
  feedback: string;
  result: Table;
  changes?: Record<number, StepChange>;
}

export interface Exercise {
  id: number;
  title: string;
  part: string;
  isNew?: boolean;
  story: string;
  task: string;
  hint: string;
  steps: Step[];
  focus: number;
  before: string;
  blank: string;
  after: string;
  options: Option[];
}
