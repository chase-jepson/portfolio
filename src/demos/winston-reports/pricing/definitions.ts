import type { Definition } from '../shared/chrome';

export const DEFINITIONS: readonly Definition[] = [
  ['Report scope and coverage', [
    ['Products captured', 'Every priced product captured from readable public menus. Each package size counts separately.'],
    ['Licensed stores', 'Every licensed dispensary within 10 miles of Port Alder, whether or not its menu could be read. Derived as: 8 licensed premises found in that radius; plus your store; leaving 9 in this report.'],
    ['Readable and unreadable menus', 'Readable: public menus captured during the report window. A store with no price index has a stated reason - hover it in the table; "not read", "too few for an index" (read, but too few shared products to price the store - its product comparisons still count) and "not comparable" (read, no shared products) are different things. Unreadable menus are missing data, not zero prices or zero activity.'],
    ['Measurable stores', 'Readable stores with enough matched products to compute a price index. 7 of the 8 readable menus in this report; the assortment and brand ranks have their own denominators, listed below.'],
    ['Matched products', 'Products at your store that match a competitor product by brand, product identity, form and package size. 40 of your 69 captured products.'],
    ['Snapshot', 'The window in which menus were captured (Mar 13, 2026). Prices and offers can change after capture.'],
  ]],
  ['Price index and price rank', [
    ['Listed price', "The regular price on the captured menu. A temporary deal seen at capture is shown beside it with the date it was seen; an everyday or menu-wide markdown is the store's real price, so it is used instead and the pre-discount price is shown beside it. Cart-only discounts are not visible. This is the price basis everywhere in the report."],
    ['Matched-market median', "The median competitor price for the exact product. Your price is excluded from each product's median."],
    ['Price index', 'Your price position on identical products. 100 is at the matched-market median, 110 is 10% above, 95 is 5% below. Product level: your price ÷ matched-market median × 100. Report and line level: aggregated across the matched products in scope. Quarantined matches are excluded.'],
    ['Price rank', 'The lowest eligible price index ranks 1. A descriptive market position, not a performance target.'],
    ['Single competitor', 'A matched product carried by one competitor is compared with that store directly; no market median is shown, and it never tops a ranking of the biggest gaps.'],
  ]],
  ['Market-position ranks', [
    ['Why the denominators differ', 'Ranks describe relative market position only. Each rank can have a different denominator because a store can be measurable for one dimension and not another; stores without enough data are excluded rather than scored zero.'],
    ['Price competitiveness', 'Your prices on the products you share with competitors, against the market median for each. Rank 1 is the cheapest store. Yours: Price index 103.8 on 40 shared products (100 = market). You rank 6 of the 7 stores measurable for it.'],
    ['Assortment depth', "How many products you carry in each category, against the typical store. Rank 1 is the deepest menu. Yours: 1.43 times the typical store's product count per category. You rank 1 of the 8 stores measurable for it."],
    ['Assortment breadth', 'How many product categories you carry (flower, vapes, edibles...). Every store carrying all of them shares rank 1. Yours: 7 of 7 categories the widest menu carries. You rank 1 (tied with 5 others) of the 8 stores measurable for it.'],
    ['Brand coverage', 'How many of the brands most stores around you carry, you carry too. Rank 1 stocks the most of them. Yours: 7 of 10 market-standard brands. You rank 7 of the 8 stores measurable for it.'],
  ]],
  ['Your market: map, scatter and table', [
    ['Straight-line distance', 'Direct distance from your address to each competitor, not driving distance.'],
    ['Store colours', 'Each store keeps one colour across the whole report; you are always navy. Unreadable menus are hollow markers.'],
    ['Where they choose to sit', "Horizontal: price level on identical products (cheaper left, pricier right). Vertical: menu size (bigger menus higher). The crosshair is the cohort's median on both axes. Positions, not scores."],
    ['Cheaper / same / pricier counts', "Per-store counts of the identical products where that store is below, at, or above your price, both taken on the same basis as the product's row: out the door where the row is compared out the door, listed otherwise. Head-to-head against you, not against the market: a store can sit above the market median and still be cheaper than you on most of what you both carry."],
    ['Why price index and “vs you” sit on different baselines', 'They answer different questions and neither can be derived from the other. Price index is against the MARKET: that store priced against the median of every other STORE in the cohort, on the products it matches. The cheaper / same / pricier counts are against YOU: only the products you both carry, compared with your price directly. Different denominator, and a smaller basket.'],
    ['Chains in the cohort', 'Every storefront counts in the market median, including each branch of a chain. A shopper can walk into any of them, and a chain uses its pricing and buying power across all its doors, so collapsing them to one vote would hide the pressure you actually face. The only store left out of a median is the store being measured. Operators with several doors are tagged in the store table.'],
    ['Same operator', 'A storefront run by your own operator. It counts in your market median, scores and ranks like any other store, because a shopper can walk to it; only your own store is left out. It is tagged wherever it is listed, and it is not put forward in the overlap panel or as a spotlighted competitor.'],
  ]],
  ['Categories by size and product explorer', [
    ['Category by size', 'Category × package size (“Vapes · 1g”). Lines with fewer than 7 matched products are not shown as lines but remain in the explorer.'],
    ['vs market (the basket index)', "What this slice of your menu costs against what the same slice costs at market medians: the sum of your prices ÷ the sum of the matched-market medians, as a percentage away from 100. Dollar-weighted, so an eighth priced 5% over moves it further than a drink priced 40% over - which is the right answer to “what does a basket cost here”. The same statistic as the snapshot index and the store table's price index, so the three can never disagree."],
    ['Typical item', 'The median gap against the market median across the matched products where you and the market actually differ. Every product counts once, so it answers a different question: “on a typical item, am I dear?”. Products priced at the market to the cent are excluded - in this report 6 of 40 matched products (15%), and with them in, the median simply reports 0% and can no longer see the gap. The median rather than the average, so one mis-matched product cannot carry a category.'],
    ['When the two disagree', 'Marked with * . A store can undercut the market on its expensive products while sitting above it on most of the rest: the basket index then reads cheaper and the typical item reads dearer, and both are true. Neither is the correction of the other - read the below / at / above counts beside them to see which products are which.'],
    ['Market median and range (product level)', 'Computed from competitor prices only; your price can sit outside the range.'],
    ['Below / at / above', 'Counts of the matched products in that category and size where your price is below, at exactly, or above the matched-market median.'],
    ['Low-price availability', 'For each store, how many products on its whole menu - not just the ones it shares with you - list at or below the threshold, and what share of the menu that is. It answers what a store can put in front of a budget, which a single index cannot.'],
  ]],
  ['Discount signals', [
    ['Advertised markdown', 'A product showing both a regular price and a lower current menu price. Only these get a markdown percentage.'],
    ['Share', 'Products with an advertised markdown ÷ captured priced products on that menu.'],
    ['Average depth', "The simple average markdown among that store's marked-down products."],
    ['0% observed', 'A readable menu with priced products and no visible markdowns. Not proof the store never discounts: register, loyalty and cart-level offers are invisible here.'],
    ['No double counting', 'Each store is compared on its regular price. A deal running the day we read a store is shown beside the price but not compared on; only a deal the store runs every day, or a markdown across most of its menu, replaces the price. Discount depth is context, not an additional gap.'],
  ]],
  ['Matching and data quality', [
    ['Exact product matching', 'Conservative matching by brand, product identity, form and package size across differently written menus. Matches can contain errors; verify at the product level before acting.'],
    ['Normalization', 'Names, brands and sizes are normalized to a standard taxonomy before matching (327 of 327 items).'],
    ['Quarantined match groups', '0 ambiguous groups held out of every aggregate number in this report.'],
    ['Ordering channel', "Identifies the public-menu source, not the store's register software."],
  ]],
  ['Written by Winston', [
    ['Which sentences are generated', 'The recommendation headlines and bodies, the two “How Winston reads this market” paragraphs and the per-category notes are written by a model FROM the figures on this page. Which category is worst, which is best and every number in those sentences are computed here, not chosen by the model.'],
    ['What it is never shown', 'The model sees a named list of figures for the section it is writing. It never sees the bundle, the store list or a single product row.'],
    ['What is checked afterwards', 'Every number it writes must appear in the figures it was given, or the sentence is rejected whole and the written-in-advance version is printed instead. The same applies to magnitude adjectives and sales language.'],
  ]],
];
