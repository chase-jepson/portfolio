export type LicenseSlot = 1 | 2 | 3;

export type Day = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';

export type ColumnKey =
  | 'id' | 'name' | 'dba' | 'address' | 'phone' | 'email' | 'type' | 'term' | 'lead'
  | Day
  | 'method'
  | `type${LicenseSlot}` | `number${LicenseSlot}` | `date${LicenseSlot}`;

export type Values = Readonly<Record<ColumnKey, string>>;

export interface Row {
  readonly line: number;
  readonly values: Values;
}

export interface License {
  readonly id: string;
  readonly type: string;
  readonly number: string;
  readonly expirationDate: string;
  readonly isActive: boolean;
}

export interface Distributor {
  readonly id: string;
  readonly name: string;
  readonly dba: string | null;
  readonly address: string | null;
  readonly phone: string | null;
  readonly email: string | null;
  readonly type: string;
  readonly paymentTerm: string;
  readonly leadTimeDays: number | null;
  readonly deliveryDays: readonly string[];
  readonly preferredPaymentMethod: string | null;
  readonly isActive: boolean;
  readonly licenses: readonly License[];
}

export interface Store {
  readonly id: string;
  readonly idPrefix: string;
  readonly name: string;
  readonly shortname: string;
  readonly status: 'Ready' | 'Needs attention' | 'Unavailable';
  readonly reason?: string;
  readonly terms: readonly string[];
  readonly distributors: readonly Distributor[];
}

export type Action = 'create' | 'update' | 'unchanged';
