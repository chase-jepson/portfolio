import { STORES, YOU, isYou, menuOf } from '../market/menus';
import { act, each } from '../shared/html';
import { icon } from '../shared/icons';
import { sectionHead } from '../shared/chrome';
import { ENOUGH, categoryLines, fullCategories, fullSizes, indexOf, markdowns, matches, mostMatched, storeRows, weighted, type FullRow, type Tally } from './compare';
import type { State } from './state';
import { gapBar, gapText } from './words';

const MINE = menuOf(YOU).length;
const ENOUGH_ITEMS = 10;

const card = (kind: string, name: Parameters<typeof icon>[0], tag: string, title: string, text: string, button: string) =>
  `<div class="wn-card wn-insight${kind}"><div class="wn-insight__tag">${icon(name, 19)}<span>${tag}</span></div><h3>${title}</h3><p>${text}</p>${button}</div>`;
const jump = (label: string, action: string) => `<button class="wn-button" type="button" ${action}>${label}${icon('down', 15)}</button>`;

const talk = card(' pr-talk', 'talk', 'Talk to Winston', 'This gets sharper the more you tell Winston', 'Public menus only: no costs, sell-through, or intent. Tell Winston what you want to win. Connect your Treez POS and recommendations weigh margin and velocity too.',
  `<div class="pr-talk__foot"><button type="button" class="pr-connect" ${act('connect')}>${icon('plug', 15)}Connect your POS</button></div>`);

function discountCard(): string {
  const rows = markdowns();
  const mine = rows.find(({ store }) => isYou(store))!;
  const most = rows.toSorted((a, b) => b.share - a.share)[0]!;
  return card(' pr-posture', 'percent', 'Discount posture', 'How your markdowns read next to theirs', `${Math.round(mine.share * 100)}% of your menu carries an advertised markdown, against ${Math.round(most.share * 100)}% at ${most.store.name}, the heaviest discounter in the cohort. Advertised prices already feed the index above, so this is about how the menu reads, not an additional price gap.`, jump('See the markdowns', act('go', 'discounts')));
}

export const fullLabel = (category: string) => (category === 'Concentrates' ? 'EXTRACT' : category);
export const biggestFirst = (rows: readonly FullRow[]) => rows.toSorted((a, b) => b.items - a.items || fullLabel(a.category).localeCompare(fullLabel(b.category), 'en'));

function fullCards(isTaxedIn: boolean): string {
  const sizes = fullSizes(isTaxedIn);
  const rows = biggestFirst(fullCategories(sizes));
  const gap = weighted(sizes);
  const big = rows.filter(({ items }) => items >= ENOUGH_ITEMS);
  const small = rows.filter(({ items }) => items < ENOUGH_ITEMS).map(({ category }) => fullLabel(category));
  const worst = big.toSorted((a, b) => b.gap - a.gap)[0]!;
  const best = big.toSorted((a, b) => a.gap - b.gap)[0]!;
  const opening = Math.abs(gap) < 1
    ? `No across-the-board problem: your full menu sits within ${Math.abs(gap).toFixed(1)}% of market.`
    : `Your full menu reads ${Math.abs(gap).toFixed(1)}% ${gap < 0 ? 'below' : 'above'} market by type and size, across ${MINE} of your ${MINE} products.`;
  return card(' pr-move', 'target', 'Price moves', 'Tune the outliers, not the whole menu', `${opening} Of your categories with ${ENOUGH_ITEMS}+ products, the widest gap sits in ${worst.category}: ${worst.gap.toFixed(1)}% above market across ${worst.items} products, with ${worst.above} of its ${worst.sizes.length} sizes priced above. Start there. ${small.slice(0, -1).join(', ')} and ${small.at(-1)} have fewer products and are not compared here.`, jump('See its sizes', act('sizes-of', worst.category)))
    + card(' pr-keep', 'check', 'Keep &amp; tell', 'Protect the advantages you already have', `${best.category} is already ${Math.abs(best.gap).toFixed(1)}% below market across ${best.items} products in ${best.sizes.length} sizes, and you carry the deepest menu in the market. Worth knowing before cutting further.`, jump('See its sizes', act('sizes-of', best.category)));
}

const counts = ({ below, same, above }: Tally) => `<b class="pr-below">${below} ↓</b> <b>${same}</b> · <b class="pr-above">${above} ↑</b>`;
const tile = (action: string, name: string, gap: number, evidence: string, tally: Tally) =>
  `<button type="button" class="pr-tile" ${action}><span class="pr-tile__head"><b>${name}</b>${gapText(gap)}</span><span class="pr-tile__bar">${gapBar(gap)}</span><span class="pr-tile__note">${evidence} · ${counts(tally)}</span></button>`;

function tiles({ isFull, isTaxedIn }: State): string {
  if (isFull) return each(biggestFirst(fullCategories(fullSizes(isTaxedIn))), (row) => tile(act('sizes-of', row.category), fullLabel(row.category), row.gap, `${row.items} products · ${row.sizes.length} size${row.sizes.length > 1 ? 's' : ''}`, row));
  return each(mostMatched(categoryLines(isTaxedIn)), (row) => tile(act('drill', row.key), row.key, row.gap, `${row.matched}${row.matched < ENOUGH ? ' (small sample)' : ''} matched`, row));
}

function meter(isTaxedIn: boolean): string {
  const rows = storeRows(isTaxedIn).flatMap(({ index }) => (index === null ? [] : [index]));
  const [low, high] = [Math.min(...rows), Math.max(...rows)];
  const place = ((indexOf(YOU, isTaxedIn)! - low) / (high - low)) * 100;
  const read = STORES.filter(({ menu }) => menu !== 'none').length;
  return `<div><div class="pr-meter__ends"><span>Value end</span><span>Premium end</span></div><div class="pr-meter"><i style="left:${place.toFixed(2)}%"></i></div><p class="wn-fine">Price level across the ${rows.length} menus with enough shared products to place on the index (of ${read} read). A position, not a score.</p></div>`;
}

function reading({ isFull, isTaxedIn }: State): string {
  const at = isFull ? weighted(fullSizes(isTaxedIn)) : indexOf(YOU, isTaxedIn)! - 100;
  const level = Math.abs(at) < 1 ? 'you sit right at the market median' : `you average out ${Math.abs(at).toFixed(1)}% ${at > 0 ? 'above' : 'below'} the market median`;
  const gaps = isFull ? fullSizes(isTaxedIn).map(({ gap }) => gap) : matches(isTaxedIn).map(({ yours, market }) => yours.price - market);
  const [below, same, above] = [gaps.filter((gap) => gap < 0).length, gaps.filter((gap) => gap === 0).length, gaps.filter((gap) => gap > 0).length];
  const shape = isFull
    ? `Across your full menu - ${MINE} of your ${MINE} products, compared by type and size - ${level}. By size: ${below} below the market, ${same} at it, ${above} above.`
    : `Across ${gaps.length} matched products, ${level}. The shape: ${below} below the market median, ${same} at it, ${above} above.`;
  const [stance, place] = isFull ? ['broad and mid-priced', 'mid-market'] : ['broad and premium-priced', 'premium'];
  return `<p>${shape}</p><p>You read as <b>${stance}</b>: the deepest menu in the market at a ${place} price level. Right or wrong depends on the position you choose.</p>${isFull || !isTaxedIn ? '' : meter(isTaxedIn)}`;
}

export function insightsView(state: State): string {
  const { isFull, isTaxedIn } = state;
  const leftOut = isTaxedIn ? '' : ' · tax-inclusive menus left out';
  const basis = isFull
    ? `Based on <b>your full menu, by type and size</b>${isTaxedIn ? '' : ', tax-inclusive menus left out'}.`
    : `Based on <b>identical products</b>${isTaxedIn ? ' - switch the snapshot to Full menu for the whole-menu reading.' : ', tax-inclusive menus left out.'}`;
  return `${sectionHead('Insights', isFull ? 'One move, not thirty' : 'No price moves needed', 'Starting points, not verdicts. Tell Winston your strategy and these re-rank.')}<p class="pr-basis pr-basis--next">${basis}</p>
  <div class="wn-cards">${isFull ? fullCards(isTaxedIn) : discountCard()}${talk}</div>
  <div class="wn-card pr-reading"><div class="wn-label">How Winston reads this market</div><div class="pr-reading__text">${reading(state)}</div>
    <div class="pr-reading__more"><div class="wn-label">By category · ${isFull ? 'full menu, by type and size' : 'identical products only'}${leftOut}</div><div class="pr-tiles">${tiles(state)}</div>
    <p class="wn-fine">${isFull
    ? "Your products against competitors' products of the same type and size, weighted by your product count. ↓ sizes below market · at · ↑ above. Click a category for its sizes."
    : 'vs the market median on identical products, computed per item then aggregated. ↓ you cheaper · dot at market · ↑ you pricier. Click a category to see it by size.'}</p></div></div>`;
}
