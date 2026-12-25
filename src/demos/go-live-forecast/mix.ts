import { LAST_DAY } from './days';
import type { Model, PerType, ShopType } from './model';
import { promisedPoints, valueAt, type Point } from './series';

export type Mix = PerType;
type Plan = Pick<Model, 'gap' | 'rates'>;

export const NOTHING: Mix = { new: 0, existing: 0 };

const SNAP = 2;
const EPSILON = 1e-9;

const other = (type: ShopType): ShopType => (type === 'new' ? 'existing' : 'new');
export const round1 = (value: number): number => Math.round((value + EPSILON) * 10) / 10;

export function printedSum(model: Model) {
  const terms = (['new', 'existing'] as const).map((type) => ({
    type,
    count: model.promised.filter(([, promised]) => promised === type).length,
    ...model.history[type],
  }));
  return { terms, result: round1(goalOf(model) - model.gap) };
}

export const adds = ({ rates }: Pick<Plan, 'rates'>, mix: Mix): number =>
  rates.new * mix.new + rates.existing * mix.existing;

export const isEnough = (plan: Plan, mix: Mix): boolean => adds(plan, mix) >= plan.gap - EPSILON;
const goalOf = ({ goalByQuarter }: Model): number => goalByQuarter.reduce((a, b) => a + b, 0);
export const yearEndWith = (model: Model, mix: Mix): number => goalOf(model) - model.gap + adds(model, mix);

export function shownYearEnd(model: Model, mix: Mix): number {
  const end = round1(yearEndWith(model, mix));
  return isEnough(model, mix) ? end : Math.min(end, goalOf(model) - 0.1);
}

export const lineEnds = ({ gap, rates }: Plan): PerType => ({ new: gap / rates.new, existing: gap / rates.existing });

const fewest = ({ gap, rates }: Plan, type: ShopType, count: number): number =>
  Math.max(0, Math.ceil((gap - rates[other(type)] * count) / rates[type] - EPSILON));

function withCount(plan: Plan, mix: Mix, type: ShopType, count: number): Mix {
  const wanted: Mix = { ...mix, [type]: count };
  if (!isEnough(plan, wanted)) return wanted;
  const rest = other(type);
  return { ...wanted, [rest]: Math.min(mix[rest], fewest(plan, rest, count)) };
}
export const withNew = (plan: Plan, mix: Mix, count: number): Mix => withCount(plan, mix, 'new', count);
export const withExisting = (plan: Plan, mix: Mix, count: number): Mix => withCount(plan, mix, 'existing', count);

export const most = (plan: Plan): Mix => ({ new: fewest(plan, 'new', 0), existing: fewest(plan, 'existing', 0) });

export function rideLine(plan: Plan, pull: Mix): Mix {
  const inside: Mix = { new: Math.max(0, pull.new), existing: Math.max(0, pull.existing) };
  const reach = adds(plan, inside);
  if (reach < plan.gap - SNAP) return { new: Math.round(inside.new), existing: Math.round(inside.existing) };
  const newShops = Math.min(Math.round((inside.new * plan.gap) / reach), most(plan).new);
  return { new: newShops, existing: fewest(plan, 'existing', newShops) };
}

export function evenMix(plan: Plan): Mix {
  const each = Math.floor(plan.gap / (plan.rates.new + plan.rates.existing));
  const [closest] = [each, each + 1]
    .map((count): Mix => ({ new: count, existing: fewest(plan, 'existing', count) }))
    .toSorted((a, b) => adds(plan, a) - adds(plan, b));
  return closest!;
}

export const lastUsefulDay = ({ medianDaysToLaunch }: Model, type: ShopType): number =>
  LAST_DAY - medianDaysToLaunch[type];

export function mixPoints(model: Model, mix: Mix): Point[] {
  const { today, medianDaysToLaunch, rates } = model;
  const forecast = promisedPoints(model, rates);
  const starts = { new: today + medianDaysToLaunch.new, existing: today + medianDaysToLaunch.existing };
  const lift = (type: ShopType, day: number) => {
    const share = Math.max(0, (day - starts[type]) / (LAST_DAY - starts[type]));
    return rates[type] * mix[type] * share;
  };
  const days = [...new Set([...forecast.map(([day]) => day), starts.new, starts.existing])].toSorted((a, b) => a - b);
  return days.map((day): Point => [day, valueAt(forecast, day)! + lift('new', day) + lift('existing', day)]);
}

const shops = (count: number) => `shop${count === 1 ? '' : 's'}`;

export function mixWords({ new: newShops, existing }: Mix): string {
  if (newShops > 0 && existing > 0) return `${newShops} new and ${existing} existing shops`;
  if (existing > 0) return `${existing} existing ${shops(existing)}`;
  return newShops > 0 ? `${newShops} new ${shops(newShops)}` : 'nothing more';
}

export function sentence(model: Model, mix: Mix): string {
  if (isEnough(model, mix)) return `Sign ${mixWords(mix)}: the forecast reaches the goal.`;
  const end = shownYearEnd(model, mix);
  const short = round1(goalOf(model) - end);
  return `Sign ${mixWords(mix)}: the year ends at ${end.toFixed(1)}, still ${short.toFixed(1)} short.`;
}
