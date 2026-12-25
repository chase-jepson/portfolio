export interface Phase {
  number: number;
  name: string;
  previewDay: number;
  plannedDay: number;
  liveDay: number;
  group: 'small' | 'full-size';
}

export const PHASES: readonly Phase[] = [
  { number: 1, name: 'A few small stores', previewDay: -18, plannedDay: 0, liveDay: 0, group: 'small' },
  { number: 2, name: '24-hour, late-night stores', previewDay: -11, plannedDay: 7, liveDay: 7, group: 'small' },
  { number: 3, name: 'Small Eastern stores', previewDay: -4, plannedDay: 14, liveDay: 14, group: 'small' },
  { number: 4, name: 'Eastern, first Pacific', previewDay: 3, plannedDay: 21, liveDay: 21, group: 'full-size' },
  { number: 5, name: 'Eastern, Mountain, Pacific', previewDay: 10, plannedDay: 28, liveDay: 28, group: 'full-size' },
  { number: 6, name: 'Pacific, larger catalogs', previewDay: 17, plannedDay: 35, liveDay: 42, group: 'full-size' },
  { number: 7, name: 'Eastern and Pacific', previewDay: 24, plannedDay: 42, liveDay: 42, group: 'full-size' },
  { number: 8, name: 'Pacific, largest catalogs', previewDay: 31, plannedDay: 49, liveDay: 49, group: 'full-size' },
  { number: 9, name: 'Pacific', previewDay: 38, plannedDay: 57, liveDay: 57, group: 'full-size' },
  { number: 10, name: 'Pacific, outside software', previewDay: 59, plannedDay: 77, liveDay: 77, group: 'full-size' },
];

export type Basis = 'measured' | 'estimate' | 'update';
export interface Point {
  date: string;
  stores: number;
  basis: Basis;
}

export const POINTS: readonly Point[] = [
  { date: '2025-04-30', stores: 13, basis: 'measured' },
  { date: '2025-05-31', stores: 24, basis: 'estimate' },
  { date: '2025-06-30', stores: 31, basis: 'measured' },
  { date: '2025-08-31', stores: 42, basis: 'measured' },
  { date: '2025-09-30', stores: 46, basis: 'measured' },
  { date: '2025-10-31', stores: 65, basis: 'measured' },
  { date: '2025-11-30', stores: 71, basis: 'measured' },
  { date: '2025-12-02', stores: 74, basis: 'measured' },
  { date: '2025-12-31', stores: 76, basis: 'measured' },
  { date: '2026-02-04', stores: 82, basis: 'measured' },
  { date: '2026-03-31', stores: 90, basis: 'update' },
];

export const WAVES = [
  { from: -139, to: -18, name: 'Customers with several stores', short: 'Chains' },
  { from: -18, to: 77, name: 'My ten-phase rollout', short: 'Rollout' },
  { from: 77, to: 196, name: 'The rest, one by one', short: 'The rest' },
] as const;

export const FIRST_DAY = -18;
export const LAST_DAY = 77;
export const OUTAGE_DAY = 34;
export const STOCK_DAY = 35;
export const STOCK_LIVE_DAY = 56;
export const STOCK_ASKED_DAY = 7;

export const CAPTIONS: readonly { day: number; title: string; text: string }[] = [
  {
    day: -18,
    title: 'The previews start.',
    text: 'Every store gets time to look around first.',
  },
  {
    day: 0,
    title: 'Phase 1 is live.',
    text: 'Small on purpose. I had to turn their preview notice off by hand.',
  },
  {
    day: 7,
    title: 'Phase 2 is live.',
    text: 'The unusual hours went early. One store misses its stock counts.',
  },
  { day: 14, title: 'Phase 3 is live.', text: 'Small stores on Eastern time. No server needs resizing.' },
  { day: 21, title: 'Phase 4 is live.', text: 'The first full-size group.' },
  {
    day: 28,
    title: 'Phase 5 is live.',
    text: 'One night, three time zones. The work follows closing time westward.',
  },
  {
    day: 34,
    title: 'We called the night off.',
    text: 'Phase 6 waits one week and moves together with phase 7.',
  },
  {
    day: 35,
    title: 'We chose the read-only list.',
    text: 'AI work pauses, and the stock counts come first.',
  },
  {
    day: 42,
    title: 'Phases 6 and 7 are live.',
    text: 'Two groups in one night, the largest of the rollout.',
  },
  { day: 49, title: 'Phase 8 is live.', text: 'The largest catalogs. Several servers got resized first.' },
  {
    day: STOCK_LIVE_DAY,
    title: 'Stock counts are back.',
    text: 'Product List shows stock. “Edit Product” opens Catalog.',
  },
  {
    day: 57,
    title: 'Phase 9 is live.',
    text: 'One night later than usual, because of a public holiday.',
  },
  {
    day: 77,
    title: 'Phase 10 is live.',
    text: 'The last group, with stores whose outside software needed an update.',
  },
];

export const STEPS = [0, 7, 28, OUTAGE_DAY, STOCK_DAY, 42, 56, LAST_DAY] as const;

export type DecisionId = 'outage' | 'stock';
export interface Option {
  id: string;
  label: string;
  effort?: string;
  result: string;
  isReal: boolean;
}
export interface Decision {
  id: DecisionId;
  day: number;
  title: string;
  prompt: string;
  options: readonly Option[];
}

export const DECISIONS: readonly Decision[] = [
  {
    id: 'outage',
    day: OUTAGE_DAY,
    title: 'The cloud is down.',
    prompt:
      'A major cloud outage has frozen the data I copy from. It’s afternoon, and a group of stores is due to switch tonight. What do you do?',
    options: [
      {
        id: 'go',
        label: 'Go ahead tonight',
        result:
          'The stores would open with prices and products that are a day old. Every fix would then happen on live registers.',
        isReal: false,
      },
      {
        id: 'wait',
        label: 'Wait until 10 pm, then decide',
        result:
          'The night team would sit on standby, and the stores wouldn’t know if their system will change by morning.',
        isReal: false,
      },
      {
        id: 'hold',
        label: 'Call it off, double up next week',
        result:
          'We told the stores that same afternoon, in the app. A week later, two phases moved together, on our largest night.',
        isReal: true,
      },
    ],
  },
  {
    id: 'stock',
    day: STOCK_DAY,
    title: 'Stock counts are missing.',
    prompt:
      'The old product page showed how much stock a store has. Catalog doesn’t, and we knew. Now customer success says it fills every call. Which fix do you choose?',
    options: [
      {
        id: 'reuse',
        label: 'Bring back the old page, read-only',
        effort: 'The quickest',
        result:
          'Live in three weeks. It wasn’t the full answer, but stores saw their counts. A colleague had the idea, one engineer built it, and we paused AI work.',
        isReal: true,
      },
      {
        id: 'search',
        label: 'Show counts through the search service',
        effort: 'Medium effort',
        result: 'The counts would appear, but with no link from a product to its stock records.',
        isReal: false,
      },
      {
        id: 'sync',
        label: 'Sync live stock into Catalog',
        effort: 'The longest',
        result: 'The best long-term answer, and far too late for the stores that are already live.',
        isReal: false,
      },
    ],
  },
];
