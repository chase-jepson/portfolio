import { CURATED, type CuratedBrand } from '../data/brands';

export const CHECKS = ['name', 'website', 'states', 'description'] as const;
export type Check = typeof CHECKS[number];

export const OPEN_BRAND = 'Tidewick';
const RIGHT_SITE = 'tidewick.example';
export const WRONG_SITE = 'tidewink.example';

export interface SheetState {
  website: string;
  checks: Readonly<Record<Check, boolean>>;
  hasLogo: boolean;
}

export type SheetAction = { type: 'tick'; check: Check } | { type: 'fix-website' } | { type: 'add-logo' } | { type: 'start-over' };

export const SHEET_START: SheetState = {
  website: WRONG_SITE,
  checks: { name: false, website: false, states: false, description: false },
  hasLogo: false,
};

export function verify(state: SheetState, action: SheetAction): SheetState {
  switch (action.type) {
    case 'tick': return { ...state, checks: { ...state.checks, [action.check]: !state.checks[action.check] } };
    case 'fix-website': return { ...state, website: RIGHT_SITE, checks: { ...state.checks, website: false } };
    case 'add-logo': return { ...state, hasLogo: true };
    case 'start-over': return SHEET_START;
  }
}

export const hasAllChecks = ({ checks }: SheetState) => CHECKS.every((check) => checks[check]);
export const isWrongSite = ({ website }: SheetState) => website !== RIGHT_SITE;

export function toneOf(state: SheetState): 'plain' | 'yellow' | 'green' {
  if (!hasAllChecks(state)) return 'plain';
  return state.hasLogo ? 'green' : 'yellow';
}

export const listFrom = ({ website, hasLogo }: SheetState): CuratedBrand[] =>
  CURATED.map((brand) => (brand.name === OPEN_BRAND ? { ...brand, website, logo: hasLogo ? brand.logo : undefined } : brand));

export function noteFor(state: SheetState): string {
  const isWrong = isWrongSite(state);
  if (isWrong && toneOf(state) === 'green') return 'Green, and wrong. The sheet can’t know whether anyone looked.';
  if (isWrong && state.checks.website) return 'That site sells Tidewink gummies. Load it, and stores get that link.';
  if (isWrong) return 'One row left. Is this website really Tidewick’s?';
  switch (toneOf(state)) {
    case 'green': return 'All ten are verified. Ready to load.';
    case 'yellow': return 'No logo yet, so the row stays yellow.';
    case 'plain': return 'That’s them. Tick what the website confirms.';
  }
}
