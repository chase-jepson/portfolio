import { CAPTURED, LISTINGS, PRODUCTS, STORES, TOWN, YOU, menuOf } from '../market/menus';
import { definitions, fold, sectionHead } from '../shared/chrome';
import { act } from '../shared/html';
import { ENOUGH, TAXED, matches } from './compare';
import { DEFINITIONS } from './definitions';

const READ = STORES.filter(({ menu }) => menu !== 'none').length;
const VERSION = 'Calculation v1.7.0';

const OVERVIEW = [
  fold('Price basis', `<p>Posted menu prices as published by each store; not out-the-door. <b>Listed price</b> is the store's regular menu price.<br><br><b>Deals.</b> A temporary deal running the day we read a store - a weekday special, a brand sale - is shown beside the price, with the date it was seen, but not compared on, because it ends. Where the discount is how the store always prices - a deal it labels everyday, or a markdown across most of its menu - the discounted price is the listed price and the pre-discount price is shown beside it. Discounts a store applies only in the cart, without showing them on its menu, cannot be seen.<br><br><b>Taxes.</b> Taxes, fees and loyalty pricing are not included in listed prices. <b>1 store in this cohort post tax-inclusive prices</b>: their listed prices already contain tax, so they read dearer here than a shopper pays (${TAXED.name.replace('&', '&amp;')}).</p>`),
  fold('Matching', `<p>Across the market Winston formed <b>${PRODUCTS.length}</b> matched groups: <b>${PRODUCTS.length}</b> by the menu provider's catalog ID. <b>${matches(true).length}</b> of your <b>${menuOf(YOU).length}</b> products fall in one of them.</p>`),
  fold('Evidence floor', `<p>A category or line needs <b>${ENOUGH}</b> matched products before Winston will recommend a price change. Readings below that are still shown, marked <span class="pr-thin pr-thin--word">thin</span>, because a small basket is evidence - it is just not enough on its own.</p>`),
  fold('Coverage', `<p>${READ} of ${STORES.length} licensed ${TOWN} menus were readable at capture (captured ${CAPTURED}); 1 could not be read and are excluded from price math. ${VERSION}.</p>`),
  fold("What it can't see", `<p>Menu prices only: no costs, margins, sell-through or in-store deals. <button type="button" class="pr-inline" ${act('connect')}>Connect your POS</button> to let Winston weigh those too.</p>`),
  fold('Key limitations', "<ul><li>Listed prices exclude taxes, fees, delivery charges, loyalty offers and cart-level promotions. Out-the-door estimates add the store's published taxes and checkout specials where its platform exposes them; they are modelled, not cart-verified, and exclude bundle deals, promo codes, fees and till rounding.</li><li>Unreadable menus are missing data, not zero prices or zero activity.</li><li>Product matches and category classifications may contain errors: verify at the product level.</li><li>Ranks describe relative market position and are not performance targets.</li></ul>"),
  fold('Data quality', `<p>${LISTINGS.length} menu items captured · ${LISTINGS.length} normalized to a standard taxonomy · 0 with extracted strain or flavour · 0 ambiguous match groups quarantined from all price math · ${VERSION.toLowerCase()}.</p>`),
].join('');

export const methodSection = `<section id="method">${sectionHead('Method', 'How this report is built')}
  <div class="wn-card wn-method"><p class="wn-sub">How the prices were read, matched and compared. Expand a section to read it.</p>${OVERVIEW}</div>
  <div class="wn-card wn-method"><b class="wn-method__title">Full definitions and calculations</b><p class="wn-sub">Everything above, defined precisely. Expand a group for the exact meaning, calculation, and what is included or excluded. ${VERSION}, captured ${CAPTURED}.</p>${definitions(DEFINITIONS)}</div>
  <footer class="wn-source">captured <time datetime="2026-03-13">${CAPTURED}</time> · Winston by Treez</footer></section>`;
