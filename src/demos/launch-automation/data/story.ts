export const STORE = {
  caseId: 'LA-01',
  caseNumber: '00027316',
  name: 'Wrenfold - Larkhill',
  type: 'Existing Shop Onboarding',
  address: 'wrenfold-larkhill',
  city: 'Larkhill',
  state: 'CA',
  timezone: 'Pacific',
  notes: 'Copy the settings from the Harborview store.',
  recordId: 'SUB-DEMO-0117',
} as const;

export const PEOPLE = { manager: 'Robin Vale', engineer: 'Theo Marsh', specialist: 'Kit Moreno' } as const;

export const TICKETS = { request: 'OPS-2041', migration: 'MIG-DEMO-07' } as const;

export const DATES = {
  request: '2024-05-22',
  delivery: '2024-06-03',
  change: '2024-06-07',
  goLive: '2024-06-18',
  busyGoLive: '2024-06-25',
} as const;

export interface Launch {
  store: string;
  short: string;
  goLive: string;
}

export const OTHER_LAUNCHES: readonly Launch[] = [
  { store: 'Velvet Teapot', short: 'Velvet', goLive: '2024-06-11' },
  { store: 'Tin Comet', short: 'Comet', goLive: '2024-06-13' },
  { store: 'Copper Finch', short: 'Finch', goLive: '2024-06-25' },
];

export const OWN_SHORT = { short: 'Larkhill' } as const;

export const CALENDAR = { first: '2024-06-10', weeks: 3, days: 5 } as const;

export const PHASES = [
  'Sales handoff',
  'Kickoff',
  'Check-in call',
  'Store system',
  'Configuration call',
  'Integrations',
  'Training',
  'Final checks',
  'Go live',
  'After launch',
] as const;

export const REQUEST_STATUSES = ['In Queue', 'In Progress', 'External Review', 'Done'] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const MIGRATION_STATUSES = ['Backlog', 'Preparation', 'In progress', 'Ready', 'Blocked', 'Done'] as const;
export type MigrationStatus = (typeof MIGRATION_STATUSES)[number];

export const MISSING_WORD: MigrationStatus = 'Done';
export const ACCEPTED_AT_FIRST: readonly string[] = MIGRATION_STATUSES.filter((status) => status !== MISSING_WORD);
