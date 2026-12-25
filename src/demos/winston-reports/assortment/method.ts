import { CAPTURED } from '../market/menus';
import { folds, sectionHead, type Term } from '../shared/chrome';

const OVERVIEW: readonly Term[] = [
  ['Menu and price basis', 'We use full captured menus. Price ranges use the listed package price when available, otherwise the posted menu price. We do not analyze discounts or estimate checkout prices.'],
  ['Matching', 'An item does not need a competitor match to count. For product popularity, listings are grouped only when product identity and package information agree.'],
  ['Comparison minimum', 'Competitors need a complete usable capture and at least 30 distinct menu items. Your store stays included regardless of size. Smaller menus remain labeled in Your Market.'],
  ['Coverage', 'Each comparison shows its eligible store count. Missing subcategory, package, or price information can prevent a benchmark; known items stay visible.'],
  ["What it can't see", 'Public menus do not establish sales, customer demand, stock quantities, or which assortment is right for your store.'],
  ['Key limitations', 'This is a capture-time snapshot. Menus change, and unconfirmed product matches do not prove a product is absent.'],
  ['Data quality', 'Other and Unknown keep unclassified items visible. Incomplete captures and missing details are flagged rather than treated as zero selection.'],
  ['Inferred subcategories', `Some subcategories are inferred rather than stated. Flower with no shake, smalls, ground or infused cue counts as whole flower. A pre-roll that names no infusion (no "infused", rosin, kief, bubble hash and the like) counts as a plain joint or blunt. Where nearly all of a brand's identified products in a category are one form, its other products in that category take that form. A product whose name states a different format (a syrup or tea filed under Edibles, for example) is never inferred and stays Unknown. Stated product details always take precedence over these defaults.`],
];
const DEFINITIONS: readonly Term[] = [
  ['Report scope and coverage', "A menu item is a distinct product/package variant on one store's captured menu. Duplicate records count once; this is not inventory quantity. The 30-item competitor minimum is applied before all comparisons. Counts include unpriced items and items unique to a store. Incomplete or unavailable menus do not enter benchmarks."],
  ['Depth and ranked menu coverage', 'Depth is total menu items. Ranked menu coverage compares how many items each eligible menu, including yours, carries in each category. Other does not count toward it.'],
  ['Your market: map, scatter and cards', "The map includes excluded stores; the scatter compares eligible menus. Distances are straight-line. The scatter's horizontal axis is ranked coverage and its vertical axis is total items; its lines mark competitor medians. Cards identify the closest eligible menu, highest item count, and widest coverage. A store may lead multiple measures."],
  ['Categories, subcategories and price ranges', 'Typical competitor is the median item count across eligible competitors, excluding you and including supported zeros. Displayed typical counts are rounded; calculations use precise medians. Vs median = (your count − median) ÷ median × 100. A zero median with positive home count has no defined percentage; both counts at zero show 0%. No usable benchmark shows a dash.', 'Unknown or partial classification does not establish absence. Package options come from the selected category and subcategory. Price comparisons keep comparable package sizes and, for pre-rolls, known infusion status. Dollar ranges include their lower boundary and exclude their upper boundary.'],
  ['Most-carried brands and products', "Competitors carrying it counts each eligible competitor with at least one item in the selection once. Brand/product share divides that count by the eligible competitor count. Competitor listings sums each store's distinct listings, so the same product at two stores counts twice. Product grouping preserves package distinctions; unconfirmed identities stay separate."],
  ['Matching and data quality', "Categories follow captured source information. Subcategories use explicit category text and product-name cues where available; where none is stated, flower defaults to whole flower, pre-rolls to non-infused, and a single-form brand's products to that form (see Inferred subcategories). Inferred classifications are marked as assumed or inferred in the data. Other is an unclassified broad category; Unknown is an unstated subcategory. These items stay in full-menu counts. Missing or conflicting package details are excluded only from affected price comparisons."],
  ['Written by Winston', 'Insights summarize the calculated assortment differences and supporting counts. They describe deeper or shallower selection without prescribing purchases, removals, or price changes.'],
];

export const methodSection = () => `<section id="method">
  ${sectionHead('Method', 'How this report is built')}
  <div class="wn-card wn-method"><p class="wn-sub">How menus were read, grouped, and compared. Expand a section to read it.</p>${folds(OVERVIEW)}</div>
  <div class="wn-card wn-method"><b class="wn-method__title">Full definitions and calculations</b><p class="wn-sub">Everything above, defined precisely. Expand a group for the calculation and what is included or excluded.</p><p class="wn-sub">Calculation: Ranked menu coverage · captured ${CAPTURED}</p>${folds(DEFINITIONS)}</div>
  <footer class="wn-source">Source: source URL unavailable · captured <time datetime="2026-03-13">${CAPTURED}</time> · Winston by Treez</footer>
</section>`;
