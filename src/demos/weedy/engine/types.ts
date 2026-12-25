export type Value = string | number | boolean | readonly string[] | null;
export type Values = Readonly<Record<string, Value>>;

export type Condition =
  | { all: readonly Condition[] }
  | { any: readonly Condition[] }
  | {
      field: string;
      is?: Value;
      is_not?: Value;
      in?: readonly Value[];
      filled?: boolean;
      after?: string;
      more_than?: number;
    };

export interface Check {
  rule: string;
  min?: number;
  max?: number;
  error: string;
}

export interface Option {
  id: string;
  label: string;
  show_when?: Condition;
}

export interface Field {
  label: string;
  type: string;
  required?: boolean;
  star?: boolean;
  hide_label?: boolean;
  default?: Value;
  help?: string;
  placeholder?: string;
  options?: string | readonly (string | Option)[];
  source?: string;
  columns?: readonly string[];
  check?: Check;
  show_when?: Condition;
}

export interface Line {
  text?: string;
  picture?: string;
  field?: string;
  style?: string;
  align?: string;
  show_when?: Condition;
}

export interface Route {
  to: string;
  when?: Condition;
}

export interface Screen {
  name: string;
  group: string;
  layout: readonly Line[];
  fields: Readonly<Record<string, Field>>;
  next?: readonly Route[];
  has_back?: boolean;
  next_label?: string;
  email?: { cc: readonly string[]; subject: string | null };
}

export interface Step {
  type: string;
  next: readonly Route[];
  each?: string;
  after?: readonly Route[];
  then?: string;
}

export interface Tool {
  options: Readonly<Record<string, readonly (string | Option)[]>>;
  screens: Readonly<Record<string, Screen>>;
  steps: Readonly<Record<string, Step>>;
}
