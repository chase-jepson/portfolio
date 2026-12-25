import { CURATED, STATE_NAMES } from '../data/brands';
import { hasAllChecks, WRONG_SITE, type SheetState } from './verify';

export function summaryOf(state: SheetState) {
  const { name, website, states, description } = state.checks;
  const rows: readonly (readonly [string, boolean])[] = [
    ['Name Verified', name],
    ['Website Verified', website],
    ['Description Verified', description],
    ['States Verified', states],
    ['Logo Uploaded', state.hasLogo],
    ['Total Completed', hasAllChecks(state)],
  ];
  return rows.map(([label, isDone]) => {
    const count = CURATED.length - (isDone ? 0 : 1);
    return { label, count, percent: Math.round((count / CURATED.length) * 100) };
  });
}

export interface Site {
  name: string;
  website: string;
  description: string;
  states: string;
  logo?: string;
}

const SITES: readonly Site[] = [
  ...CURATED.map(({ states, ...brand }) => ({ ...brand, states: states.map((code) => STATE_NAMES[code]).join(', ') })),
  { name: 'Tidewink', website: WRONG_SITE, description: 'Tiny gummies in a pink tin.', states: 'California', logo: 'tidewink' },
];

export const siteAt = (website: string): Site | undefined => SITES.find((site) => site.website === website);
