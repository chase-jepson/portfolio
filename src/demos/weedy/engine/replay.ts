import { answer, startFlow, submit, type Flow, type Logic } from './flow';
import type { Values } from './types';
import type { World } from './world';

export interface Path {
  case?: string;
  account?: string;
  name: string;
  today: string;
  starts_after?: string;
  demo?: Values;
  answers: readonly { screen: string; values: Values; press?: string }[];
}

export const fill = (flow: Flow, values: Values): Flow =>
  Object.entries(values).reduce((filled, [field, value]) => answer(filled, field, value), flow);

export function worldBefore(paths: Readonly<Record<string, Path>>, id: string, start: World, logic: Logic): World {
  const path = paths[id]!;
  const before = path.starts_after;
  if (!before) return { ...start, today: path.today };
  const earlier = worldBefore(paths, before, start, logic);
  return { ...play(paths[before]!, earlier, logic).world, today: path.today };
}

export function play(path: Path, world: World, logic: Logic): Flow {
  return path.answers.reduce((flow, step) => {
    if (flow.screen !== step.screen) throw new Error(`${path.name}: expected ${step.screen}, got ${flow.screen}`);
    return submit(fill(flow, step.values), logic).flow;
  }, startFlow(world, logic));
}
