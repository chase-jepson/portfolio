import type { Board } from './board';
import type { Context, Lane, Reason } from './types';

export type Fate =
  | { lane: Lane; kind: 'stopped'; reason: Reason }
  | { lane: Lane; kind: 'empty' }
  | { lane: Lane; kind: 'refreshed'; shownId: string }
  | { lane: Lane; kind: 'ranked'; winnerId: string }
  | { lane: Lane; kind: 'family'; shownId: string };

export type Answer =
  | { kind: 'in-cart' }
  | { kind: 'shown'; lane: Lane }
  | { kind: 'unseen' }
  | { kind: 'stopped'; fate: Extract<Fate, { kind: 'stopped' }>; fates: Fate[] }
  | { kind: 'ranked'; fate: Exclude<Fate, { kind: 'stopped' }>; fates: Fate[] };

function fateIn(ctx: Context, board: Board, lane: Lane, id: string): Fate {
  const result = board.lanes[lane];
  const reason = result.dropped.get(id);
  if (reason) return { lane, kind: 'stopped', reason };
  const winnerId = board.slots.find((slot) => slot.lane === lane)?.pick.id;
  if (!winnerId) return { lane, kind: 'empty' };
  const ranked = result.rows ? result.rows.flatMap(({ picks }) => picks) : result.picks;
  if (ranked.some((pick) => pick.id === id)) {
    if (winnerId !== board.byLane[lane]?.id) return { lane, kind: 'refreshed', shownId: winnerId };
    return { lane, kind: 'ranked', winnerId };
  }
  const familyId = ctx.byId.get(id)!.familyId;
  const shownId = ranked.find((pick) => ctx.byId.get(pick.id)!.familyId === familyId)?.id ?? winnerId;
  return { lane, kind: 'family', shownId };
}

export function whyNot(ctx: Context, board: Board, id: string): Answer {
  if (ctx.cart.includes(id)) return { kind: 'in-cart' };
  const shown = board.slots.find((slot) => slot.pick.id === id);
  if (shown) return { kind: 'shown', lane: shown.lane };
  const looked = ctx.rules.lanePrecedence.filter((lane) => board.lanes[lane].candidates.has(id));
  if (looked.length === 0) return { kind: 'unseen' };
  const fates = looked.map((lane) => fateIn(ctx, board, lane, id));
  const passed = fates.filter((fate) => fate.kind !== 'stopped');
  if (passed.length > 0) return { kind: 'ranked', fate: passed[0]!, fates };
  return { kind: 'stopped', fate: fates[0] as Extract<Fate, { kind: 'stopped' }>, fates };
}
