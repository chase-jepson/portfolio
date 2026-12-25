import { buyAgain, replenishment } from './lanes-history';
import { accessoryAttach, onSale, similar } from './lanes-menu';
import { commonPair } from './lane-pair';
import { profileOf } from './profile';
import { rankBy } from './rank';
import { LANES, type Context, type Lane, type LaneResult, type Pick } from './types';

export function lanesFor(ctx: Context): Record<Lane, LaneResult> {
  const profile = profileOf(ctx);
  return {
    'Buy Again': buyAgain(ctx, profile),
    'Replenishment Due': replenishment(ctx, profile),
    'On Sale': onSale(ctx, profile),
    'Common Pair': commonPair(ctx, profile),
    Similar: similar(ctx, profile),
    'Accessory Attach': accessoryAttach(ctx),
  };
}

export interface Slot {
  lane: Lane;
  pick: Pick;
  poolSize: number;
}

export interface Board {
  lanes: Record<Lane, LaneResult>;
  byLane: Record<Lane, Pick | null>;
  slots: Slot[];
}

const scoreOf = ({ facts }: Pick) => (facts.lane === 'Common Pair' ? facts.score : 0);

function bestOf(result: LaneResult, skip: ReadonlySet<string>): Pick[] {
  if (!result.rows) return result.picks.filter(({ id }) => !skip.has(id));
  const rowBests = result.rows.flatMap(({ picks }) => picks.filter(({ id }) => !skip.has(id)).slice(0, 1));
  return rankBy(rowBests, (pick) => [-scoreOf(pick)]);
}

function baseCards(ctx: Context, lanes: Record<Lane, LaneResult>): Record<Lane, Pick | null> {
  const taken = new Set<string>();
  const byLane = Object.fromEntries(LANES.map((lane) => [lane, null])) as Record<Lane, Pick | null>;
  for (const lane of ctx.rules.lanePrecedence) {
    const pick = bestOf(lanes[lane], taken)[0] ?? null;
    if (pick) taken.add(pick.id);
    byLane[lane] = pick;
  }
  return byLane;
}

export function boardFor(ctx: Context, refresh: Partial<Record<Lane, number>> = {}): Board {
  const lanes = lanesFor(ctx);
  const byLane = baseCards(ctx, lanes);
  const shown = new Set<string>();
  const slots: Slot[] = [];
  for (const lane of ctx.rules.slotOrder) {
    if (!byLane[lane]) continue;
    const elsewhere = new Set(LANES.filter((other) => other !== lane).map((other) => byLane[other]?.id ?? ''));
    const pool = bestOf(lanes[lane], elsewhere).slice(0, ctx.rules.refreshPoolSize);
    const open = pool.filter(({ id }) => !shown.has(id));
    const pick = open[(refresh[lane] ?? 0) % open.length]!;
    shown.add(pick.id);
    slots.push({ lane, pick, poolSize: open.length });
  }
  return { lanes, byLane, slots };
}
