export interface Box {
  id: string;
  section: string;
  label: string;
  seen: string;
  tick: string;
  check: string;
  trap: { morning: string; proof: string } | null;
}

export const STORE = 'Lantern & Vale';

export const boxes: Box[] = [
  {
    id: 'setup-2',
    section: 'Store setup',
    label: 'State tracking is switched on',
    seen: 'The setting reads “on”.',
    tick: 'Tick it. I can see it.',
    check: 'Set it up again, to be safe',
    trap: null,
  },
  {
    id: 'setup-4',
    section: 'Store setup',
    label: 'The store has synced with the state system',
    seen: 'No sync log in the checklist.',
    tick: 'Assume it ran',
    check: 'Run the sync and paste the log',
    trap: { morning: 'Morning sales never reach the state.', proof: 'The sync log, pasted into the checklist' },
  },
  {
    id: 'prod-2',
    section: 'Products and inventory',
    label: 'The data flow ran',
    seen: 'A green check. Last run: yesterday, 4:10 PM.',
    tick: 'Green means go',
    check: "Run it again on tonight’s export",
    trap: { morning: 'You loaded yesterday’s stock.', proof: 'A recent run time, not just a green light' },
  },
  {
    id: 'prod-4',
    section: 'Products and inventory',
    label: 'Unit count matches the old system and the import sheet',
    seen: 'Import sheet: 4,212 units. New store: 4,188 units. Old system: not counted yet.',
    tick: "Tick it. It’s only 24.",
    check: 'Find the missing 24 units before moving on',
    trap: { morning: 'A shelf of gummies can’t be sold.', proof: 'Three numbers that agree' },
  },
  {
    id: 'open-4',
    section: 'Test the store like a customer',
    label: 'Print a label and scan it',
    seen: "The label prints but doesn’t scan.",
    tick: 'The barcode is probably fine',
    check: 'Fix the label size and print again',
    trap: { morning: 'A line out the door at 9:05.', proof: 'A label that scans' },
  },
];

export const rewrites = [
  { before: 'The flow ran', after: 'The flow ran and shows a recent run time' },
  { before: 'Unit count matches the export', after: 'Unit count matches the old system and the import sheet' },
];
