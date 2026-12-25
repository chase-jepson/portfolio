import { ownerOf, START_BRANDS, type Brand } from '../data/brands';
import { extrasLeft, holderOf, misplacedIn } from './owners';
import { isActiveJob, plural, type State } from './store';
import { noteFor, toneOf, OPEN_BRAND, WRONG_SITE, type SheetState } from './verify';

export type Page = 'my-brands' | 'curated' | 'jobs' | 'first-version' | 'sheet';

export const ALL_EXTRAS = 21;
const START_COUNT = 30;
const ONLY_NEW_JERSEY = 'Vesper & Thyme';

export interface MixUp {
  gone: string;
  products: number;
  now: string;
}

export function mixUpsIn(state: State): MixUp[] {
  return state.jobs.flatMap((job) => {
    if (job.status !== 'Completed' || !job.fromId || !job.toId || ownerOf(job.fromId) === ownerOf(job.toId)) return [];
    return [{ gone: job.before, products: job.products, now: holderOf(job.toId, state)?.name ?? job.after }];
  });
}

function troubleIn(state: State): string | undefined {
  const mixUps = mixUpsIn(state);
  const lost = misplacedIn(state);
  const [mixUp] = mixUps;
  const merge = mixUp && (mixUps.length === 1
    ? `${mixUp.gone} is gone, and its ${plural(lost, 'product')} say ${mixUp.now}.`
    : `${plural(mixUps.length, 'wrong merge')}: ${plural(lost, 'product')} carry the wrong name.`);
  const open = state.hasLoaded ? state.brands.find(({ name, isCurated }) => isCurated && name === OPEN_BRAND) : undefined;
  const link = open?.website === WRONG_SITE && (merge
    ? `${OPEN_BRAND}’s link is wrong too.`
    : `${OPEN_BRAND} now links to another company. A new load won’t fix it.`);
  const logo = open && !link && !open.logo && (merge ? `${OPEN_BRAND} has no logo.` : `${OPEN_BRAND} got no logo. Finish its row in Verify.`);
  return [merge, link || logo].filter(Boolean).join(' ') || undefined;
}

function countLine(brands: readonly Brand[]): string {
  const left = brands.filter(({ id }) => START_BRANDS.some((brand) => brand.id === id));
  const bare = left.filter(({ logo }) => !logo).length;
  return `${START_COUNT} records were ${plural(left.length, 'brand')}.${bare > left.length / 2 ? ' Most still have no logo.' : ''}`;
}

export function hintFor(state: State, page: Page, sheet: SheetState): string {
  const extras = extrasLeft(state.brands);
  const active = state.jobs.filter(isActiveJob).length;
  if (page === 'sheet') return noteFor(sheet);
  if (page === 'first-version') return 'My clickable prototype, October 2025. All seven columns shipped.';
  if (active > 1) return `${active} jobs left, one at a time. The real ones take longer.`;
  if (active === 1) return page === 'jobs' ? 'When the job ends, the old brand is gone.' : 'The job is running. Open Reassignment Jobs to watch it.';
  if (page === 'curated' && !state.hasLoaded) {
    return toneOf(sheet) === 'green'
      ? 'Press Load Curated Brands and pick California.'
      : `${OPEN_BRAND} isn’t verified yet. Go back, or load it and see.`;
  }
  const trouble = troubleIn(state);
  if (state.hasLoaded && extras > 0) return 'Only blanks got filled. Merge the duplicates, then load again.';
  if (state.hasLoaded) {
    const isBare = state.brands.some(({ name, isCurated }) => name === ONLY_NEW_JERSEY && !isCurated);
    return trouble ?? `Only blanks got filled.${isBare ? ` ${ONLY_NEW_JERSEY} is listed for New Jersey only.` : ''}`;
  }
  if (extras === 0) return trouble ? `${plural(state.brands.length, 'brand')}. ${trouble}` : countLine(state.brands);
  if (trouble && mixUpsIn({ ...state, jobs: state.jobs.slice(0, 1) }).length > 0) return `${trouble} Reassign has no undo.`;
  if (extras === ALL_EXTRAS) return 'One brand, six spellings. Group the lookalikes, then check before you merge.';
  return `${extras} more to fix. By hand, or with a computer’s help.`;
}
