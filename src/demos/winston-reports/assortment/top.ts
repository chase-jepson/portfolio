import { NEARBY, TOWN, YOU, menuOf } from '../market/menus';
import { median, unique } from '../market/math';
import { sectionHead } from '../shared/chrome';
import { act, each } from '../shared/html';
import { icon } from '../shared/icons';
import { insight } from './counts';
import { rounded } from './words';

const mine = menuOf(YOU);
const TILES: readonly (readonly [number, string, string])[] = [
  [mine.length, 'products on your menu', 'Full captured menu'],
  [median(NEARBY.map((store) => menuOf(store).length)), 'menu items at a typical competitor', `Median across ${NEARBY.length} competitor menus`],
  [NEARBY.length, 'competitor menus compared', 'Minimum 30 distinct menu items'],
  [unique(mine.map(({ product }) => product.brand)).length, 'brands on your menu', 'Where a brand was identified'],
];

export const snapshot = `<section id="snapshot" class="wn-top"><div class="wn-eyebrow">Snapshot · ${TOWN}</div><h1>Competitive Assortment</h1><div class="wn-store">${YOU.name} · ${TOWN}</div>
  <p class="wn-intro">Winston reads every public menu it can access in your market to show how your assortment compares with nearby dispensaries. Explore categories, subcategories, and price ranges to see where you offer fewer or more choices, and discover the brands and products most widely carried nearby.</p>
  <div class="wn-tiles">${each(TILES, ([value, label, note]) => `<div class="wn-card wn-tile"><b>${value}</b><span>${label}</span><small>${note}</small></div>`)}</div>
  <p class="wn-fine">Competitor comparisons require at least 30 distinct captured menu items. Your store is always retained. Smaller menus remain visible in Your Market.</p></section>`;

const STAND_OUT = ['Flower', 'Pre-rolls'];
const percent = (share: number) => `${Math.round(share * 100)}%`;

function card(category: string): string {
  const { yours, typical, share, typicalShare, middle } = insight(category);
  const name = category.toLowerCase();
  return `<div class="wn-card wn-insight"><div class="wn-insight__tag">${icon('grid', 19)}<span>Deeper selection</span></div><h3>You offer a deeper selection in ${name}</h3>
    <p>Your ${name} category contains ${yours} items. A typical competitor carries about ${rounded(typical)}. You have about ${rounded(yours - typical)} more items than the competitor median.</p>
    <p>This category accounts for about ${percent(share)} of your menu, compared with a median ${percent(typicalShare)} at competitor stores. The middle half of competitor menus carries about ${rounded(middle[0])} to ${rounded(middle[1])} items in this category.</p>
    <button class="wn-button" type="button" ${act('browse', category)}>Explore ${name}${icon('open', 15)}</button></div>`;
}

export const insights = `<section id="insights">${sectionHead('Insights', 'Where your assortment stands out', 'A closer look at where you offer fewer or more choices than a typical competitor.')}
  <div class="wn-cards">${each(STAND_OUT, card)}</div></section>`;
