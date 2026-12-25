import { describe, expect, test } from 'vitest';
import { CURATED, CURATED_STATES, type Brand } from '../../src/demos/brand-cleanup/data/brands';
import { costOf } from '../../src/demos/brand-cleanup/logic/finder';
import { correctPiles, LEVELS, pilesAt, planFor, type Pile, type Plan } from '../../src/demos/brand-cleanup/logic/match';
import { misplacedIn } from '../../src/demos/brand-cleanup/logic/owners';
import { isActiveJob, reducer, START, type State } from '../../src/demos/brand-cleanup/logic/store';

const COMPANIES: Readonly<Record<string, readonly string[]>> = {
  Lanternfig: ['Lanternfig', 'LANTERNFIG', 'Lantern Fig', 'Lanternfgi', 'Lantrenfig', 'Lanternfig Extracts'],
  'Moss Otter': ['Moss Otter', 'moss otter', 'Moss Oter', 'Moss-Otter', 'Moss Otter Farms', 'Moss Otter x Lanternfig'],
  Quillbrook: ['Quillbrook', 'Quilbrook', 'QUILLBROOK', 'Quillbrook Co.'],
  'Quill & Brook': ['Quill & Brook'],
  Tidewick: ['Tidewick', 'Tide Wick', 'Tidewik'],
  Tidewink: ['Tidewink'],
  'Nine Kettles': ['Nine Kettles', '9 Kettles', 'NINE KETTLES'],
  'Dr. Plumhollow': ['Dr. Plumhollow', 'Dr Plumhollow', 'Doctor Plumhollow'],
  'Vesper & Thyme': ['Vesper & Thyme', 'Vesper and Thyme', 'Vesper+Thyme'],
};
const companyByName = (name: string) => Object.keys(COMPANIES).find((company) => COMPANIES[company]!.includes(name)) ?? name;

type Counts = Readonly<Record<string, number>>;
interface Ledger {
  held: Readonly<Record<string, Counts>>;
  home: Readonly<Record<string, string>>;
}

const plus = (a: Counts = {}, b: Counts = {}): Counts =>
  Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((company) => [company, (a[company] ?? 0) + (b[company] ?? 0)]));
const sumOf = (counts: Counts = {}) => Object.values(counts).reduce((sum, count) => sum + count, 0);
const without = <T,>(record: Readonly<Record<string, T>>, id: string) => Object.fromEntries(Object.entries(record).filter(([key]) => key !== id));

const LEDGER_START: Ledger = {
  held: Object.fromEntries(START.brands.map(({ id, name, products }) => [id, { [companyByName(name)]: products }])),
  home: Object.fromEntries(START.brands.map(({ id, name }) => [id, companyByName(name)])),
};

const moved = ({ held, home }: Ledger, from: string, to: string): Ledger => ({ held: { ...without(held, from), [to]: plus(held[to], held[from]) }, home });
const added = ({ held, home }: Ledger, id: string, company: string): Ledger => ({ held: { ...held, [id]: {} }, home: { ...home, [id]: company } });
const removed = ({ held, home }: Ledger, id: string): Ledger => ({ held: without(held, id), home });

const misplacedByHand = ({ held, home }: Ledger) =>
  Object.entries(held).reduce((sum, [id, counts]) => sum + sumOf(without(counts, home[id]!)), 0);

type Line = readonly [gone: string, products: number, kept: string];
const inOrder = (lines: readonly Line[]) => lines.map((line) => line.join(' | ')).toSorted();

function costByHand(piles: readonly Pile[], { held, home }: Ledger): Line[] {
  return piles.flatMap((pile) => {
    const [kept] = pile;
    const all = pile.reduce<Counts>((sum, { id }) => plus(sum, held[id]), {});
    return Object.entries(without(all, home[kept!.id]!)).filter(([, count]) => count > 0).map(([company, count]) => [company, count, kept!.name] as const);
  });
}

const costInDemo = (piles: readonly Pile[], state: State): Line[] =>
  costOf(piles, state).map(({ gone, products, kept }) => [gone, products, kept.name] as const);

const settle = (state: State): State =>
  state.jobs.some(isActiveJob) ? settle(reducer(state, { type: 'tick', ms: 5000, now: 'now' })) : state;
const has = ({ brands }: State, id: string) => brands.some((brand) => brand.id === id);

interface World {
  state: State;
  ledger: Ledger;
}
const WORLD_START: World = { state: START, ledger: LEDGER_START };

function reassign({ state, ledger }: World, from: string, to: string): World {
  const after = settle(reducer(state, { type: 'reassign', from, to }));
  return { state: after, ledger: has(after, from) ? ledger : moved(ledger, from, to) };
}

function runPlan({ state, ledger }: World, plan: Plan): World {
  const after = settle(reducer(state, { type: 'run-plan', plan }));
  const emptied = plan.empty.reduce(removed, ledger);
  return { state: after, ledger: plan.moves.reduce((now, [from, to]) => (has(after, from) ? now : moved(now, from, to)), emptied) };
}

function load({ state, ledger }: World, states: readonly string[]): World {
  const after = reducer(state, { type: 'load-curated', states, list: CURATED });
  const fresh = after.brands.filter(({ id }) => !has(state, id));
  return { state: after, ledger: fresh.reduce((now, { id, name }) => added(now, id, companyByName(name)), ledger) };
}

function addOwn({ state, ledger }: World, name: string): World {
  const after = reducer(state, { type: 'save', draft: { name, website: '', description: '', logo: undefined } });
  const fresh = after.brands.find(({ id }) => !has(state, id))!;
  return { state: after, ledger: added(ledger, fresh.id, `typed in: ${fresh.id}`) };
}

const rename = ({ state, ledger }: World, id: string, name: string): World => ({
  state: reducer(state, { type: 'save', id, draft: { name, website: '', description: '', logo: undefined } }),
  ledger,
});

function removeEmpty({ state, ledger }: World, id: string): World {
  const after = reducer(state, { type: 'delete', ids: [id] });
  return { state: after, ledger: has(after, id) ? ledger : removed(ledger, id) };
}

const idOf = ({ brands }: State, name: string) => brands.find((brand) => brand.name === name)!.id;
const byName = (world: World, from: string, to: string) => reassign(world, idOf(world.state, from), idOf(world.state, to));
const totalOf = (lines: readonly Line[]) => lines.reduce((sum, [, products]) => sum + products, 0);

describe('what merging the piles as they are costs', () => {
  test('after QUILLBROOK went to Quill & Brook by hand: 18 and 15, not 40 and 55', () => {
    const world = byName(WORLD_START, 'QUILLBROOK', 'Quill & Brook');
    expect(world.state.brands.find(({ name }) => name === 'Quill & Brook')!.products).toBe(40);
    const piles = pilesAt(world.state.brands, 3);
    const lines = costInDemo(piles, world.state);
    expect(lines).toEqual([
      ['Quill & Brook', 18, 'Quillbrook'],
      ['Tidewink', 15, 'Tidewick'],
    ]);
    expect(totalOf(lines)).toBe(33);
    expect(inOrder(lines)).toEqual(inOrder(costByHand(piles, world.ledger)));
  });

  test('a record that holds only another company’s products costs nothing in that company’s pile', () => {
    const typed = addOwn(WORLD_START, 'Quillbrok');
    const world = reassign(typed, idOf(typed.state, 'Quilbrook'), idOf(typed.state, 'Quillbrok'));
    const piles = pilesAt(world.state.brands, 3, new Set([idOf(world.state, 'Quill & Brook'), idOf(world.state, 'Tidewink')]));
    expect(piles.find((pile) => pile.some(({ name }) => name === 'Quillbrok'))!.map(({ name }) => name)).toEqual(['Quillbrook', 'Quillbrok', 'QUILLBROOK']);
    expect(costByHand(piles, world.ledger)).toEqual([]);
    expect(costInDemo(piles, world.state)).toEqual([]);
  });

  test('products that sit under a wrong name already are counted with the rest', () => {
    const world = byName(WORLD_START, 'Tidewink', 'Moss Otter');
    const piles = pilesAt(world.state.brands, 3);
    const lines = costInDemo(piles, world.state);
    expect(inOrder(lines)).toEqual(inOrder([
      ['Quill & Brook', 18, 'Quillbrook'],
      ['Tidewink', 15, 'Moss Otter'],
    ]));
    expect(inOrder(lines)).toEqual(inOrder(costByHand(piles, world.ledger)));
  });
});

function randomFrom(seed: number) {
  let value = seed >>> 0;
  const next = () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(value ^ (value >>> 15), 1 | value);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
  const below = (count: number) => Math.floor(next() * count);
  return { next, below, pick: <T,>(list: readonly T[]): T => list[below(list.length)]! };
}
type Random = ReturnType<typeof randomFrom>;

const TYPED_NAMES = ['Quilbrok', 'Tidewikk', 'Moss Ottr', 'Nine Kettels', 'Plain Kite', 'Lanternfigg'];
const STEPS = ['reassign', 'reassign', 'reassign', 'load', 'load', 'merge piles', 'clean', 'type in', 'rename', 'delete'] as const;

const somePulled = (brands: readonly Brand[], random: Random) =>
  new Set(brands.filter(() => random.next() < 0.08).map(({ id }) => id));

function step(world: World, random: Random): { world: World; did: string } {
  const { state } = world;
  const kind = random.pick(STEPS);
  const full = state.brands.filter(({ products }) => products > 0);
  if (kind === 'reassign' && full.length > 0 && state.brands.length > 1) {
    const from = random.pick(full);
    const to = random.pick(state.brands.filter((brand) => brand !== from));
    return { world: reassign(world, from.id, to.id), did: `reassign ${from.name} to ${to.name}` };
  }
  if (kind === 'load') {
    const states = CURATED_STATES.filter(() => random.next() < 0.5);
    const chosen = states.length > 0 ? states : [random.pick(CURATED_STATES)];
    return { world: load(world, chosen), did: `load ${chosen.join()}` };
  }
  if (kind === 'merge piles') {
    const level = random.below(LEVELS.length);
    const piles = pilesAt(state.brands, level, somePulled(state.brands, random));
    const foretold = totalOf(costInDemo(piles, state));
    const after = runPlan(world, planFor(piles));
    expect(misplacedByHand(after.ledger), `the forecast before a merge at level ${level}`).toBe(foretold);
    return { world: after, did: `merge the piles at level ${level}` };
  }
  if (kind === 'clean') return { world: runPlan(world, planFor(correctPiles(state.brands))), did: 'clean' };
  if (kind === 'type in') {
    const name = random.pick(TYPED_NAMES);
    if (state.brands.some((brand) => brand.name === name)) return { world, did: 'nothing' };
    return { world: addOwn(world, name), did: `type in ${name}` };
  }
  if (kind === 'rename') {
    const brand = random.pick(state.brands);
    const name = `Renamed ${state.count + 1}`;
    return { world: rename(world, brand.id, name), did: `rename ${brand.name} to ${name}` };
  }
  const empty = state.brands.filter(({ products }) => products === 0);
  if (kind === 'delete' && empty.length > 0) {
    const brand = random.pick(empty);
    return { world: removeEmpty(world, brand.id), did: `delete ${brand.name}` };
  }
  return { world, did: 'nothing' };
}

const RUNS = 400;
const STEPS_A_RUN = 9;

test(`the demo's count equals the ledger after merges and loads in any order (${RUNS} random runs)`, () => {
  let panels = 0;
  let withCost = 0;
  let afterWrongMerge = 0;
  for (let seed = 1; seed <= RUNS; seed += 1) {
    const random = randomFrom(seed);
    let world = WORLD_START;
    const path: string[] = [];
    for (let turn = 0; turn < STEPS_A_RUN; turn += 1) {
      const next = step(world, random);
      world = next.world;
      path.push(next.did);
      const { state, ledger } = world;
      const where = `seed ${seed}: ${path.join(', ')}`;
      expect(Object.keys(ledger.held).toSorted(), where).toEqual(state.brands.map(({ id }) => id).toSorted());
      for (const { id, products, name } of state.brands) expect(sumOf(ledger.held[id]), `${name}, ${where}`).toBe(products);
      expect(misplacedIn(state), where).toBe(misplacedByHand(ledger));
      for (let level = 0; level < LEVELS.length; level += 1) {
        const piles = pilesAt(state.brands, level, somePulled(state.brands, random));
        const byHand = costByHand(piles, ledger);
        expect(inOrder(costInDemo(piles, state)), `level ${level}, ${where}`).toEqual(inOrder(byHand));
        panels += 1;
        if (byHand.length > 0) withCost += 1;
        if (misplacedByHand(ledger) > 0) afterWrongMerge += 1;
      }
    }
  }
  expect(panels).toBe(RUNS * STEPS_A_RUN * LEVELS.length);
  expect(withCost).toBeGreaterThan(panels / 2);
  expect(afterWrongMerge).toBeGreaterThan(panels / 2);
});
