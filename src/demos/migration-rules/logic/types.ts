export type Field = 'name' | 'sourceCategory' | 'sourceSubCategory' | 'brand';
export type Operator = 'contains' | 'notContains' | 'equals' | 'notEquals' | 'startsWith' | 'endsWith';

export interface Condition {
  readonly field: Field;
  readonly op: Operator;
  readonly value: string;
}

export interface Placement {
  readonly category: string;
  readonly subCategory: string;
}

export interface RuleBody {
  readonly when: readonly Condition[];
  readonly then: Placement;
}

export interface GlobalRule extends RuleBody {
  readonly id: string;
  readonly title: string;
}

export interface OrgRule extends RuleBody {
  readonly id: string;
  readonly isOn: boolean;
}

export interface Answer extends Placement {
  readonly amount: number | null;
  readonly unit: string;
}

export interface Flag {
  readonly kind: 'warning' | 'error' | 'skipped' | 'note';
  readonly field: string;
  readonly message: string;
}

export interface Product {
  readonly id: string;
  readonly name: string;
  readonly brand: string;
  readonly sourceCategory: string;
  readonly sourceSubCategory: string;
  readonly price: number;
  readonly start: Answer | null;
  readonly flags: readonly Flag[];
  readonly correct: (Answer & { readonly price?: number }) | null;
  readonly correctIfNoBulk?: Answer;
  readonly label?: string;
}

export interface Edit {
  readonly category?: string;
  readonly subCategory?: string;
  readonly amount?: number | null;
  readonly price?: number | null;
  readonly isConfirmed?: boolean;
}
export type Edits = Readonly<Record<string, Edit>>;

export interface HistoryStep extends Placement {
  readonly by: 'file' | 'global' | 'org' | 'state' | 'person';
  readonly rule?: number;
  readonly when?: readonly Condition[];
}

export interface Outcome extends Placement {
  readonly product: Product;
  readonly amount: number | null;
  readonly unit: string;
  readonly price: number | null;
  readonly flags: readonly Flag[];
  readonly history: readonly HistoryStep[];
  readonly bansBulk: boolean;
}
