import { STORES, isYou, menuOf } from '../market/menus';
import { sectionHead } from '../shared/chrome';
import { each, esc } from '../shared/html';
import { swatch } from '../shared/stores';
import { markdowns } from './compare';
import { chartHueOf, hueOf } from './words';

const rows = markdowns();
const shows = rows.filter(({ down }) => down > 0).toSorted((a, b) => b.share - a.share);
const none = rows.filter(({ down }) => down === 0).map(({ store }) => store.name);
const partial = STORES.find(({ menu }) => menu === 'partial')!;
const EARLIER = 44;

const row = ({ store, share, depth }: (typeof rows)[number]) => `<span class="pr-who${isYou(store) ? ' pr-who--you' : ''}">${swatch(store, 9, hueOf(store))}<span>${esc(store.name)}${isYou(store) ? ' (you)' : ''}</span>${share === 1 ? `<em class="wn-pill pr-deal">STOREWIDE −${depth}% ON 100%</em>` : ''}</span>
  <span class="pr-share"><i class="${isYou(store) ? 'pr-pin--you' : ''}" style="--hue:${chartHueOf(store) ?? 0};width:${(share * 100).toFixed(2)}%"></i></span><b>${(share * 100).toFixed(1)}%</b><span class="pr-muted">−${depth}% avg</span>`;

export const discountsSection = `<section id="discounts">${sectionHead('Discount signals', 'Who shows markdowns, and how deep', 'Share of each readable menu showing an advertised markdown at capture, and the average advertised depth on those items. A store running one markdown depth across essentially its whole menu is tagged as a storewide promotion, with the share it covers, because that is a deal running today rather than how the store normally prices. The price index above compares regular prices, except where a markdown is how the store always prices, so depth here is context, not an additional gap. Register, loyalty and cart-level discounts are not visible here.')}
  <div class="wn-card pr-discounts"><div class="wn-scroll"><div class="pr-shares">${each(['Store', 'Menu on advertised markdown', 'Share', 'Avg depth'], (label) => `<span class="wn-label">${label}</span>`)}${each(shows, row)}</div></div>
  <p class="wn-fine">${none.length} readable menus showed no advertised markdowns at capture: ${none.map(esc).join(', ')}. 1 menu was only partly read, so no markdown share is stated for it: ${partial.name} (${menuOf(partial).length} items read, ${EARLIER} a few days earlier). A menu showing no markdowns may still discount at the register or in ways this capture does not expose: read 0% as “none observed,” not “none offered.”</p></div></section>`;
