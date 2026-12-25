export interface Stop {
  id: string;
  company: string;
  place?: string;
  title: string;
  start: string;
  end: string | 'present';
  line: string;
  demo?: { slug: string; label: string };
}

export const career: readonly Stop[] = [
  {
    id: 'oregon-state',
    company: 'Oregon State University',
    title: 'BS, Supply Chain and Merchandising Management',
    start: '2010',
    end: '2015',
    line: 'I studied supply chain and merchandising: how a store decides what to carry, and how it gets there.',
  },
  {
    id: 'williston-data-analyst',
    company: 'Williston Financial Group',
    place: 'Portland, Oregon',
    title: 'Data Analyst + Executive Assistant to SVP',
    start: '2015-06',
    end: '2017-09',
    line: 'I built SQL reports and real-time dashboards, helped merge legacy systems and kept our software rollout on track with a daily schedule and training materials.',
  },
  {
    id: 'showgrow-inventory-manager',
    company: 'ShowGrow',
    place: 'Long Beach, California',
    title: 'Inventory Manager',
    start: '2018-01',
    end: '2019-07',
    line: 'I managed inventory, built Metabase dashboards to guide buying decisions and trained every new hire on the point-of-sale system.',
  },
  {
    id: 'weedmaps-pos-implementation-specialist',
    company: 'Weedmaps',
    title: 'POS Implementation Specialist II',
    start: '2019-07',
    end: '2021-04',
    line: 'I brought 500+ dispensaries onto a point of sale.',
  },
  {
    id: 'treez-implementation-manager',
    company: 'Treez',
    title: 'Implementation Manager',
    start: '2021-04',
    end: '2022-07',
    line: 'I took stores live, and wrote the training for the people who came next.',
  },
  {
    id: 'treez-senior-business-operations-analyst',
    company: 'Treez',
    title: 'Senior Business Operations Analyst',
    start: '2022-07',
    end: '2024-03',
    line: 'I built Salesforce tools for the teams that launch and look after stores, and one of them danced.',
    demo: { slug: 'weedy', label: 'Meet Weedy' },
  },
  {
    id: 'treez-product-operations-manager',
    company: 'Treez',
    title: 'Product Operations Manager',
    start: '2024-03',
    end: '2025-05',
    line: 'I moved stores’ data between systems, then taught someone else to do it.',
    demo: { slug: 'migration-timeline', label: 'Follow one drink' },
  },
  {
    id: 'treez-product-manager-catalog',
    company: 'Treez',
    title: 'Product Manager, Catalog',
    start: '2025-05',
    end: '2026-05',
    line: 'I ran the rollout that moved stores to a new catalog.',
    demo: { slug: 'catalog-rollout', label: 'Run it yourself' },
  },
  {
    id: 'treez-product-manager-platform-systems-automation',
    company: 'Treez',
    title: 'Product Manager, Platform Systems & Automation (working title)',
    start: '2026-05',
    end: 'present',
    line: 'I design the tools, direct the AI agents that build them, and check the results with code.',
    demo: { slug: 'migration-rules', label: 'Try it' },
  },
];

export const EMPLOYER_MAKES = 'point-of-sale software for cannabis retailers';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function formatWhen(value: string): string {
  const [year, month] = value.split('-');
  return month ? `${MONTHS[Number(month) - 1]} ${year}` : year!;
}

const shortWhen = (value: string) => formatWhen(value).replace(/^([A-Z][a-z]{2})[a-z]+/, '$1');

export const period = ({ start, end }: Pick<Stop, 'start' | 'end'>) =>
  end === 'present' ? `Since ${shortWhen(start)}` : `${shortWhen(start)} – ${shortWhen(end)}`;

export const demoOf = (stop: Pick<Stop, 'demo'>, pages: ReadonlySet<string>) =>
  stop.demo && pages.has(stop.demo.slug) ? stop.demo : undefined;

export interface Employer {
  company: string;
  stops: readonly Stop[];
}

export function byEmployer(stops: readonly Stop[]): readonly Employer[] {
  return stops.reduce<readonly Employer[]>((employers, stop) => {
    const last = employers.at(-1);
    return last?.company === stop.company
      ? [...employers.slice(0, -1), { ...last, stops: [...last.stops, stop] }]
      : [...employers, { company: stop.company, stops: [stop] }];
  }, []);
}
