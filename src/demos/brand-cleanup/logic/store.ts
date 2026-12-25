import { loadedId, START_BRANDS, type Brand, type CuratedBrand } from '../data/brands';
import { PAST_JOBS, type Job } from '../data/jobs';
import type { Plan } from './match';

export interface Message {
  id: number;
  text: string;
  hasJob?: boolean;
}

export interface State {
  brands: readonly Brand[];
  jobs: readonly Job[];
  message?: Message;
  count: number;
  hasLoaded: boolean;
}

export const START: State = { brands: START_BRANDS, jobs: PAST_JOBS, count: 0, hasLoaded: false };

export type BrandDraft = Pick<Brand, 'name' | 'website' | 'description' | 'logo'>;

export type Action =
  | { type: 'reassign'; from: string; to: string }
  | { type: 'run-plan'; plan: Plan }
  | { type: 'tick'; ms: number; now: string }
  | { type: 'save'; id?: string; draft: BrandDraft }
  | { type: 'delete'; ids: readonly string[] }
  | { type: 'set-active'; ids: readonly string[]; isActive: boolean }
  | { type: 'load-curated'; states: readonly string[]; list: readonly CuratedBrand[] }
  | { type: 'close-message' }
  | { type: 'start-over' };

const JOB_MS = { least: 900, perProduct: 11, most: 2600, inLine: 230 };
const LONG_LINE = 3;

const isWaiting = ({ status }: Job) => status === 'Queued';
const isRunning = ({ status }: Job) => status === 'In Progress';
export const isActiveJob = (job: Job) => isWaiting(job) || isRunning(job);

export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

const say = (state: State, text: string, hasJob?: boolean): State => ({
  ...state,
  count: state.count + 1,
  message: { id: state.count + 1, text, hasJob },
});

function addJob(state: State, from: string, to: string): State {
  const [source, target] = [from, to].map((id) => state.brands.find((brand) => brand.id === id));
  if (!source || !target) return state;
  const job: Job = {
    id: state.jobs.length + 1,
    type: 'Brand Reassignment',
    user: 'Visitor',
    start: '',
    complete: '',
    products: source.products,
    before: source.name,
    after: target.name,
    progress: 0,
    status: 'Queued',
    fromId: from,
    toId: to,
  };
  return { ...state, jobs: [job, ...state.jobs] };
}

function reassign(state: State, from: string, to: string): State {
  const next = addJob(state, from, to);
  const waiting = state.jobs.filter(isActiveJob).length;
  return say(next, waiting === 0 ? 'Reassignment started.' : `Reassignment queued at position ${waiting}.`, true);
}

const withJob = (jobs: readonly Job[], job: Job) => jobs.map((each) => (each.id === job.id ? job : each));

function finishJob(state: State, job: Job, now: string): State {
  const source = state.brands.find(({ id }) => id === job.fromId)!;
  const target = state.brands.find(({ id }) => id === job.toId);
  if (!target) return { ...state, jobs: withJob(state.jobs, { ...job, status: 'Failed', complete: now }) };
  const merged = { ...target, products: target.products + source.products, collections: target.collections + source.collections };
  return {
    ...state,
    brands: state.brands.filter(({ id }) => id !== source.id).map((brand) => (brand.id === target.id ? merged : brand)),
    jobs: withJob(state.jobs, { ...job, progress: 1, status: 'Completed', complete: now }),
  };
}

function tick(state: State, ms: number, now: string): State {
  const job = state.jobs.find(isRunning) ?? state.jobs.findLast(isWaiting);
  if (!job) return state;
  const source = state.brands.find(({ id }) => id === job.fromId);
  if (!source || source.products === 0) {
    return { ...state, jobs: withJob(state.jobs, { ...job, start: job.start || now, complete: now, status: 'Skipped' }) };
  }
  const isLine = state.jobs.filter(isActiveJob).length > LONG_LINE;
  const length = isLine ? JOB_MS.inLine : Math.min(JOB_MS.most, JOB_MS.least + job.products * JOB_MS.perProduct);
  const running: Job = { ...job, status: 'In Progress', start: job.start || now, progress: Math.min(1, job.progress + ms / length) };
  if (running.progress >= 1) return finishJob(state, running, now);
  return { ...state, jobs: withJob(state.jobs, running) };
}

const filled = (brand: Brand, curated: CuratedBrand): Brand => ({
  ...brand,
  website: brand.website || curated.website,
  description: brand.description || curated.description,
  logo: brand.logo ?? curated.logo,
  isCurated: true,
});

const hasBlankFor = (brand: Brand, curated: CuratedBrand) =>
  (['website', 'description', 'logo'] as const).some((field) => !brand[field] && curated[field]);

function loadCurated(state: State, states: readonly string[], list: readonly CuratedBrand[]): State {
  const wanted = list.filter((curated) => curated.states.some((code) => states.includes(code)));
  const matchOf = ({ name }: CuratedBrand) =>
    state.brands.find((brand) => brand.name === name) ?? state.brands.find((brand) => sameName(brand.name, name));
  const pairs = wanted.map((curated) => ({ curated, match: matchOf(curated) }));
  const changed = pairs.filter(({ curated, match }) => !match?.isCurated || hasBlankFor(match, curated));
  const brands = state.brands.map((brand) => {
    const pair = changed.find(({ match }) => match?.id === brand.id);
    return pair ? filled(brand, pair.curated) : brand;
  });
  const added = changed
    .filter(({ match }) => !match)
    .map(({ curated: { name, website, description, logo } }): Brand => ({
      id: loadedId(name, state.count + 1), name, website, description, logo, products: 0, collections: 0, isActive: true, isCurated: true,
    }));
  const text = changed.length === 0 ? 'No brands synced.' : `${plural(changed.length, 'brand')} synced.`;
  return say({ ...state, brands: [...brands, ...added], hasLoaded: state.hasLoaded || changed.length > 0 }, text);
}

function save(state: State, id: string | undefined, draft: BrandDraft): State {
  const fields = { ...draft, name: draft.name.trim(), website: draft.website.trim(), description: draft.description.trim() };
  const added: Brand = { ...fields, id: `own-${state.count + 1}`, products: 0, collections: 0, isActive: true, isCurated: false };
  const brands = id ? state.brands.map((brand) => (brand.id === id ? { ...brand, ...fields } : brand)) : [...state.brands, added];
  return say({ ...state, brands }, 'Brand saved.');
}

function remove(state: State, ids: readonly string[]): State {
  const gone = state.brands.filter((brand) => ids.includes(brand.id) && brand.products === 0);
  if (gone.length === 0) return say(state, "Reassign this brand's products before deleting it.");
  const brands = state.brands.filter((brand) => !gone.includes(brand));
  return say({ ...state, brands }, gone.length === 1 ? 'Brand deleted.' : 'Brands deleted.');
}

function setActive(state: State, ids: readonly string[], isActive: boolean): State {
  const brands = state.brands.map((brand) => (ids.includes(brand.id) ? { ...brand, isActive } : brand));
  return say({ ...state, brands }, `${ids.length === 1 ? 'Brand' : 'Brands'} ${isActive ? 'activated' : 'deactivated'}.`);
}

function runPlan(state: State, { moves, empty }: Plan): State {
  const cleared: State = { ...state, brands: state.brands.filter(({ id }) => !empty.includes(id)), message: undefined };
  return moves.reduce((next, [from, to]) => addJob(next, from, to), cleared);
}

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'reassign': return reassign(state, action.from, action.to);
    case 'run-plan': return runPlan(state, action.plan);
    case 'tick': return tick(state, action.ms, action.now);
    case 'save': return save(state, action.id, action.draft);
    case 'delete': return remove(state, action.ids);
    case 'set-active': return setActive(state, action.ids, action.isActive);
    case 'load-curated': return loadCurated(state, action.states, action.list);
    case 'close-message': return { ...state, message: undefined };
    case 'start-over': return START;
  }
}

export type RowAction = 'edit' | 'reassign' | 'deactivate' | 'activate' | 'delete';

export function actionsFor(brand: Brand, brandCount: number): RowAction[] {
  const hasProducts = brand.products > 0;
  return [
    'edit',
    ...(hasProducts && brandCount > 1 ? (['reassign'] as const) : []),
    brand.isActive ? 'deactivate' : 'activate',
    ...(hasProducts ? [] : (['delete'] as const)),
  ];
}

export interface DraftErrors {
  name?: string;
  website?: string;
}

const ADDRESS = /^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/\S*)?$/i;

export function draftErrors(brands: readonly Brand[], draft: BrandDraft, id?: string): DraftErrors {
  const before = brands.find((brand) => brand.id === id);
  const isRenamed = !before || !sameName(before.name, draft.name);
  const isTaken = isRenamed && brands.some((brand) => brand.id !== id && sameName(brand.name, draft.name));
  const website = draft.website.trim();
  return {
    name: isTaken ? 'A brand with this name already exists' : undefined,
    website: website && !ADDRESS.test(website) ? 'Enter a valid website URL' : undefined,
  };
}
