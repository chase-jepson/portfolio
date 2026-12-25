import type { ColumnKey, Day, LicenseSlot } from './types';

export interface Column {
  readonly key: ColumnKey;
  readonly header: string;
  readonly label: string;
  readonly field: string;
  readonly kind: 'text' | 'email' | 'number' | 'date' | 'choice';
  readonly options?: readonly string[];
  readonly example: string;
  readonly sample?: string;
}

export const TYPES = ['Arms Length', 'Non-Arms Length'];
export const METHODS = ['Cash', 'Check', 'ACH', 'Wire'];
export const LICENSE_TYPES = ['All Types', 'Adult', 'Medical'];
export const SLOTS: readonly LicenseSlot[] = [1, 2, 3];
export const DAYS: readonly { key: Day; name: string }[] = [
  { key: 'sun', name: 'Sunday' },
  { key: 'mon', name: 'Monday' },
  { key: 'tue', name: 'Tuesday' },
  { key: 'wed', name: 'Wednesday' },
  { key: 'thu', name: 'Thursday' },
  { key: 'fri', name: 'Friday' },
  { key: 'sat', name: 'Saturday' },
];

const YES_NO = ['Yes', 'No'];
const isWeekend = (day: Day) => day === 'sun' || day === 'sat';

const text = (key: ColumnKey, label: string, example: string): Column => ({ key, header: label, label, field: label.replace('Distributor ', ''), kind: 'text', example });

const licenseColumns = (slot: LicenseSlot): Column[] => {
  const name = `License ${slot}`;
  const sample = (value: string) => (slot === 1 ? value : '');
  return [
    { key: `type${slot}`, header: `Distributor ${name} Type`, label: `${name} Type`, field: `${name} Type`, kind: 'choice', options: LICENSE_TYPES, example: 'All Types', sample: sample('All Types') },
    { key: `number${slot}`, header: `Distributor ${name} Number`, label: `${name} Number`, field: `${name} Number`, kind: 'text', example: 'EXAMPLE-LIC-001', sample: sample('EXAMPLE-LIC-001') },
    { key: `date${slot}`, header: `Distributor ${name} Expiration Date`, label: `${name} Expiration`, field: `${name} Expiration Date`, kind: 'date', example: '2027-12-31', sample: sample('2027-12-31') },
  ];
};

export const EXAMPLE_NAME = 'DISTRIBUTOR_IMPORT_EXAMPLE';

export const COLUMNS: readonly Column[] = [
  text('id', 'Distributor ID', 'hv-001'),
  { ...text('name', 'Distributor Name', 'Bayline Supply'), sample: EXAMPLE_NAME },
  text('dba', 'Distributor DBA', 'Example Distributor DBA'),
  text('address', 'Distributor Address', '123 Example Street'),
  text('phone', 'Distributor Phone Number', '5550199'),
  { ...text('email', 'Distributor Email', 'orders@example.com'), kind: 'email' },
  { ...text('type', 'Distributor Type', 'Non-Arms Length'), kind: 'choice', options: TYPES },
  { key: 'term', header: 'Distributor Default Payment Term', label: 'Default Payment Term', field: 'Default Payment Term', kind: 'choice', example: 'Net 60' },
  { key: 'lead', header: 'Distributor Lead Time', label: 'Lead Time', field: 'Lead Time', kind: 'number', example: '2' },
  ...DAYS.map(({ key, name }): Column => {
    const label = `Delivery ${name}`;
    return { key, header: `Distributor ${label}`, label, field: label, kind: 'choice', options: YES_NO, example: isWeekend(key) ? 'No' : 'Yes' };
  }),
  { key: 'method', header: 'Distributor Preferred Payment Method', label: 'Preferred Payment Method', field: 'Preferred Payment Method', kind: 'choice', options: METHODS, example: 'ACH' },
  ...SLOTS.flatMap(licenseColumns),
];

export const TEMPLATE_COLUMNS = COLUMNS.filter(({ key }) => key !== 'id');

const byKey = new Map(COLUMNS.map((column) => [column.key, column]));
const byHeader = new Map(COLUMNS.map((column) => [column.header, column]));

export const columnOf = (key: ColumnKey): Column => byKey.get(key)!;
export const columnByHeader = (header: string): Column | undefined => byHeader.get(header);
export const exampleRow = (): string[] => TEMPLATE_COLUMNS.map(({ sample, example }) => sample ?? example);
