export type Group = 'For you' | 'For your team';

export interface StarterTask {
  id: string;
  group: Group;
  title: string;
  person?: string;
  needsOk: boolean;
  when: string;
  request: string;
}

export const TASKS: readonly StarterTask[] = [
  {
    id: 'morning-sales',
    group: 'For you',
    title: 'Morning sales report',
    needsOk: false,
    when: 'Daily, 7 a.m. · Email',
    request: 'At 7 a.m. each day, email me yesterday’s net sales, tickets and basket size. Compare them with the same weekday last week.',
  },
  {
    id: 'competitor-prices',
    group: 'For you',
    title: 'Competitor price report',
    needsOk: false,
    when: 'Monthly, on the 1st · Email',
    request: 'On the first of each month, email me the changes worth checking on nearby menus.',
  },
  {
    id: 'reorder',
    group: 'For your team',
    title: 'Reorder shortlist',
    person: 'Buyer',
    needsOk: false,
    when: 'Before each vendor cutoff · Email and spreadsheet',
    request: 'Email me a reorder shortlist before each vendor cutoff. Include units on hand, sales pace and what to order.',
  },
  {
    id: 'backstock',
    group: 'For your team',
    title: 'Backstock alert',
    person: 'Inventory manager',
    needsOk: false,
    when: 'Hourly while you are open · Text',
    request: 'Check every hour we’re open. Text me if the floor is out of a product we still have in backstock.',
  },
  {
    id: 'expiring',
    group: 'For your team',
    title: 'Expiring batches',
    person: 'Store manager',
    needsOk: true,
    when: 'Before weekly promo planning · List in Work',
    request: 'Before weekly promo planning, list batches close to expiry and suggest a markdown for me to approve.',
  },
  {
    id: 'descriptions',
    group: 'For your team',
    title: 'Product descriptions',
    person: 'Marketing lead',
    needsOk: true,
    when: 'Weekly · Drafts in Work',
    request: 'Each week, draft the missing menu descriptions in groups of five for me to approve.',
  },
  {
    id: 'win-back',
    group: 'For your team',
    title: 'Win-back campaign',
    person: 'Marketing lead',
    needsOk: true,
    when: 'Monthly · Draft in Work, then shopper email',
    request: 'Each month, draft an email for my approval to bring back regulars we haven’t seen in 90 days.',
  },
  {
    id: 'huddle',
    group: 'For your team',
    title: 'Huddle pairings',
    person: 'Store manager',
    needsOk: true,
    when: 'Before the weekend huddle · Draft in Work',
    request: 'For the weekend huddle, suggest two in-stock pairings based on baskets from the last 30 days.',
  },
];

export const FIRST_SHOWN = 4;
export const GROUPS: readonly Group[] = ['For you', 'For your team'];

export function shownTasks(tasks: readonly StarterTask[], isAll: boolean): StarterTask[] {
  return isAll ? [...tasks] : tasks.slice(0, FIRST_SHOWN);
}
