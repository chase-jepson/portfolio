import { gate, guardrail } from './checks';
import { brandScore, priceNow, stepsBetween, type Profile } from './profile';
import { asFlag, onePerFamily, rankBy, sift } from './rank';
import type { Context, LaneResult, PairRow, Pick, Product, Reason } from './types';

const fits = (product: Product, side: PairRow['from']) =>
  product.category === side.category && (side.subcategory === undefined || product.subcategory === side.subcategory);

function closestCartSteps(ctx: Context, items: readonly Product[], row: PairRow, product: Product): number | null {
  const known = items.filter((item) => fits(item, row.from) && item.classification !== null);
  if (known.length === 0) return null;
  if (product.classification === null) return Infinity;
  return Math.min(...known.map((item) => stepsBetween(ctx.rules.classificationOrder, item.classification, product.classification)!));
}

export function commonPair(ctx: Context, profile: Profile): LaneResult {
  const items = ctx.cart.map((id) => ctx.byId.get(id)!);
  const rows = ctx.rules.pairs.filter((row) => items.some((item) => fits(item, row.from)));
  const ownerOf = (product: Product) =>
    rankBy(rows.filter((row) => fits(product, row.to)), (row) => [-row.strength])[0];
  const candidates = ctx.products.filter((product) => ownerOf(product) !== undefined);
  const dropped = new Map<string, Reason>();
  const kept = sift(
    candidates,
    dropped,
    (product) => gate(ctx, product),
    (product) => guardrail(ctx, profile, product),
    (product) => {
      const row = ownerOf(product)!;
      if (row.maxClassificationSteps === undefined) return null;
      const steps = closestCartSteps(ctx, items, row, product);
      return steps !== null && steps > row.maxClassificationSteps ? 'PAIR_CLASSIFICATION_TOO_FAR' : null;
    },
  );
  const scoreOf = (product: Product) => ownerOf(product)!.strength * (1 + brandScore(ctx, profile, product.brand));

  const rowPicks = rows.map((row) => {
    const own = kept.filter((product) => ownerOf(product) === row);
    const ranked = rankBy(own, (product) => [
      row.preferNotInfused ? asFlag(!product.infused) : 0,
      row.cheapestFirst ? priceNow(product) : 0,
      -scoreOf(product),
    ]);
    const fromId = items.find((item) => fits(item, row.from))!.id;
    const picks: Pick[] = onePerFamily(ctx, ranked).map((product) => ({
      id: product.id,
      facts: { lane: 'Common Pair', rowId: row.id, basis: row.basis, fromId, score: scoreOf(product) },
    }));
    return { rowId: row.id, picks };
  });
  const scoreOfPick = ({ facts }: Pick) => (facts.lane === 'Common Pair' ? facts.score : 0);
  const best = rowPicks.flatMap(({ picks }) => picks.slice(0, 1));
  return {
    lane: 'Common Pair',
    picks: rankBy(best, (pick) => [-scoreOfPick(pick)]),
    candidates: new Set(candidates.map(({ id }) => id)),
    dropped,
    rows: rowPicks,
  };
}
