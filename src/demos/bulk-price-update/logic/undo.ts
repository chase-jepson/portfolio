import type { PriceChange } from './apply';
import { findTier, priceOf, setPrices, type Catalog } from './catalog';

export type UndoGroup = 'reverts' | 'changed' | 'tier-gone';

export function undoGroup(catalog: Catalog, change: PriceChange): UndoGroup {
  if (priceOf(catalog, change) !== change.imported) return 'changed';
  const isTierGone = typeof change.before === 'string' && !findTier(catalog, change.before)?.isActive;
  return isTierGone ? 'tier-gone' : 'reverts';
}

export interface UndoResult {
  readonly catalog: Catalog;
  readonly outcomes: Readonly<Record<string, UndoGroup>>;
}

export function undoImport(catalog: Catalog, changes: readonly PriceChange[]): UndoResult {
  const outcomes = Object.fromEntries(changes.map((change) => [change.id, undoGroup(catalog, change)]));
  const back = changes.filter(({ id }) => outcomes[id] === 'reverts');
  return { catalog: setPrices(catalog, back.map(({ productId, skuId, store, before }) => ({ productId, skuId, store, value: before }))), outcomes };
}

export function countGroups(groups: readonly UndoGroup[]) {
  const count = (group: UndoGroup) => groups.filter((each) => each === group).length;
  return { reverts: count('reverts'), changed: count('changed'), 'tier-gone': count('tier-gone') };
}

export function undoSummary(groups: readonly UndoGroup[]): string {
  const { reverts, changed, 'tier-gone': tierGone } = countGroups(groups);
  const parts = [
    reverts > 0 && `Reverted ${reverts} price changes.`,
    changed > 0 && `Skipped ${changed} that changed after the import.`,
    tierGone > 0 && `Skipped ${tierGone} whose price tier is deleted or inactive.`,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' ') : 'No price changes to revert.';
}
