import { STALE_CONTENT_TEXT, type DemoDimension } from './constants';
import { categoryName, categoryPlural } from './category-names';
import { usesStrainType } from './category-kinds';
import { itemsByCategory } from './category-stats';
import { contextOf, type ScoredStore } from './cohort';
import {
  hasImage, hasLongDescription, isComplete, isStale, median, sizeKey, type StoreMetrics,
} from './metrics';
import { count, plain } from './numbers';
import { REVIEW_PERCENT, hasRoomToRaise, matchedSkus, needsReview, type MatchedSku } from './pricing-gap';
import { CATEGORIES, type Category, type MenuItem } from '../fixture/types';
import { formatUnitPriceFromCents } from '../report/lib/format';

export interface CardCopy {
  title: string;
  observation: string;
  action: string;
  moves_kpi: string;
  protects_kpi: string;
  proof_number?: string;
  csv_predicted_count?: number;
}

export interface CardPlan extends CardCopy {
  after: Partial<StoreMetrics>;
}

export interface CopyInput {
  home: ScoredStore;
  cohort: readonly ScoredStore[];
}

const MIN_CATEGORY_SKUS = 5;

type Fields = (item: MenuItem) => boolean;

function worstCategory(items: readonly MenuItem[], flagged: Fields) {
  const rows = itemsByCategory(items).map(([category, list]) => ({
    category, flagged: list.filter(flagged).length, total: list.length,
  }));
  const share = (row: (typeof rows)[number]) => row.flagged / row.total;
  const worst = rows
    .filter((row) => row.total >= MIN_CATEGORY_SKUS)
    .reduce<(typeof rows)[number] | undefined>(
      (best, row) =>
        !best || share(row) > share(best) || (share(row) === share(best) && row.flagged > best.flagged) ? row : best,
      undefined,
    );
  return worst && { ...worst, isAlone: rows.every((row) => row === worst || share(row) < share(worst)) };
}

type Worst = ReturnType<typeof worstCategory>;
const weakestNote = (worst: Worst) =>
  worst && worst.flagged > 0
    ? ` ${worst.isAlone ? 'The weakest category is' : 'One of the weakest categories is'} ` +
      `${categoryPlural(worst.category)}: ${worst.flagged} of ${count(worst.total, 'SKU')}.`
    : '';
const startWith = (worst: Worst) => (worst && worst.flagged > 0 ? `Start with ${categoryPlural(worst.category)}. ` : '');

const missesMetadata: Fields = (i) =>
  i.price === null ||
  [i.thc, i.weight, i.subcategory].some((v) => v.trim() === '') ||
  (usesStrainType(i.category) && i.strainType.trim() === '');
const missesContent: Fields = (i) => !isComplete(i);

const proof = (parts: Array<[string, number]>) =>
  parts.filter(([, n]) => n > 0).map(([label, n]) => `${label}: ${n}.`).join(' ');
const withProof = (text: string) => (text === '' ? {} : { proof_number: text });

function metadata({ home }: CopyInput): CardPlan {
  const items = home.store.scrape.items;
  const gaps = items.filter(missesMetadata).length;
  const worst = worstCategory(items, missesMetadata);
  return {
    title: `Fill in missing details on ${count(gaps, 'SKU')}`,
    observation: `Missing potency, size, strain type, subcategory, or price: ${gaps} of ${count(items.length, 'SKU')}.${weakestNote(worst)}`,
    action:
      `${startWith(worst)}Pull the missing values from the package, the brand's spec sheet, or your POS, ` +
      `then work through the rest.`,
    moves_kpi: 'SKUs with potency, size, strain type, subcategory, and price all filled in',
    protects_kpi: 'Accuracy: every value you add matches the package and the shelf tag',
    ...withProof(proof([['SKUs with a gap today', gaps]])),
    csv_predicted_count: gaps,
    after: { metadataFillRate: 1 },
  };
}

const DESCRIBE_BY: Record<Category, string> = {
  flower: 'aroma, lineage, and effects',
  preroll: 'aroma, flavor, and format',
  vape: 'flavor, effects, and format',
  concentrate: 'aroma, flavor, and texture',
  edible: 'dose, flavor, and format',
  tincture: 'dose, flavor, and how to take it',
  topical: 'dose, scent, and format',
};
const DESCRIBE_ANY = 'what it is, how strong it is, and what to expect';
const describeBy = (category: string | undefined): string => DESCRIBE_BY[category as Category] ?? DESCRIBE_ANY;

function content({ home }: CopyInput): CardPlan {
  const items = home.store.scrape.items;
  const noDescription = items.filter((i) => !hasLongDescription(i)).length;
  const noImage = items.filter((i) => !hasImage(i)).length;
  const worst = worstCategory(items, missesContent);
  const noDescriptionNote =
    noDescription === 0
      ? 'Every SKU has a description of 40+ characters.'
      : `${noDescription} of ${count(items.length, 'SKU')} ${noDescription === 1 ? 'has' : 'have'} no description of 40+ characters.`;
  const noImageNote =
    noImage === 0 ? 'Every SKU has an image.' : `${noImage} ${noImage === 1 ? 'has' : 'have'} no image.`;
  const writeStep = noDescription === 0 ? '' : ` Write one or two plain sentences on ${describeBy(worst?.category)}.`;
  const photoStep = noImage === 0 ? '' : ' Add a photo wherever one is missing.';
  const { staleIncompleteSkus: alsoStale, productCount } = home.metrics;
  const refreshNote = alsoStale === 0 ? '' : ` This also refreshes ${count(alsoStale, 'stale SKU')}.`;
  return {
    title:
      noDescription === 0
        ? `Add images to ${count(noImage, 'SKU')} with no image`
        : `Write descriptions for ${count(noDescription, 'SKU')} with a missing or very short description`,
    observation: `${noDescriptionNote} ${noImageNote}${weakestNote(worst)}`,
    action: `${startWith(worst)}${`${writeStep}${photoStep}${refreshNote}`.trim()}`,
    moves_kpi: 'SKUs with a 40+ character description and an image',
    protects_kpi: 'Accuracy: the text and photo match the product on the shelf',
    ...withProof(proof([['Descriptions to write', noDescription], ['Images to add', noImage]])),
    csv_predicted_count: items.filter(missesContent).length,
    after: { descriptionRate: 1, imageRate: 1, contentSkuCount: productCount, staleIncompleteSkus: 0 },
  };
}

const dollars = (cents: number) => formatUnitPriceFromCents(cents);

function reviewFirst(toReview: readonly MatchedSku[]): MatchedSku[] {
  const groups = [...new Set(toReview.map(sizeKey))].map((key) => toReview.filter((sku) => sizeKey(sku) === key));
  const gap = (group: readonly MatchedSku[]) => median(group.map((sku) => Math.abs(sku.percentAbove))) ?? 0;
  return groups.reduce((best, group) =>
    group.length > best.length || (group.length === best.length && gap(group) > gap(best)) ? group : best,
  );
}

function startWithPrices(toReview: readonly MatchedSku[]): string {
  const group = reviewFirst(toReview);
  const { category, type, size, nearby } = group[0] as MatchedSku;
  const prices = group.map((sku) => sku.priceCents);
  const [low, high] = [Math.min(...prices), Math.max(...prices)];
  return (
    `Start with ${categoryPlural(category)}: ${count(group.length, 'SKU')} of ${type}, ${size}, ` +
    `${group.length === 1 ? 'sells' : 'sell'} for ${low === high ? dollars(low) : `${dollars(low)} to ${dollars(high)}`}. ` +
    `The nearby median is ${dollars(nearby.medianCents)} across ${count(nearby.stores, 'store')}.`
  );
}

const PRICE_SIDES = {
  above: {
    isFlagged: needsReview,
    label: 'priced',
    keepOne: 'Keep the higher price if brand or quality earns it. If not, bring it down',
    keepSome: 'Keep a higher price where brand or quality earns it. Bring the others down',
    protects: 'Margin: a higher price stays where brand or quality earns it',
  },
  below: {
    isFlagged: hasRoomToRaise,
    label: 'with room to raise, priced',
    keepOne: 'Keep the low price if it brings shoppers in. If not, raise it',
    keepSome: 'Keep a low price where it brings shoppers in. Raise the others',
    protects: 'Traffic: a low price stays where it brings shoppers in',
  },
};
const sellAt = (n: number) => `${n === 1 ? 'sells' : 'sell'} at least ${REVIEW_PERCENT}%`;

function pricing({ home, cohort }: CopyInput): CardPlan {
  const matched = matchedSkus(home.metrics, contextOf(cohort));
  const above = matched.filter(PRICE_SIDES.above.isFlagged);
  const below = matched.filter(PRICE_SIDES.below.isFlagged);
  const [side, otherSide] = above.length >= below.length ? (['above', 'below'] as const) : (['below', 'above'] as const);
  const [toReview, others] = side === 'above' ? [above, below] : [below, above];
  const words = PRICE_SIDES[side];
  const n = toReview.length;
  const shared = {
    moves_kpi: `SKUs priced ${REVIEW_PERCENT}% or more ${side} the nearby median for their type and size`,
    protects_kpi: words.protects,
    ...withProof(proof([['SKUs compared', matched.length], [`SKUs ${REVIEW_PERCENT}% or more ${side} nearby`, n]])),
  };
  const compared =
    `We compared ${matched.length} of your ${count(home.metrics.productCount, 'SKU')} with nearby SKUs of the same type ` +
    'and package size.';
  if (n === 0) {
    return {
      ...shared,
      title: 'Your prices sit close to nearby stores',
      observation: `${compared} None sells ${REVIEW_PERCENT}% or more above or below the nearby median.`,
      action: 'No price needs a review now. Compare again when you change prices.',
      after: {},
    };
  }
  const decide =
    n === 1
      ? `${words.keepOne} to the nearby median. The estimate assumes you move it.`
      : `${words.keepSome} to the nearby median for their own type and size. The estimate assumes you move all ${n}.`;
  const otherNote = others.length === 0 ? '' : `, and ${others.length} ${sellAt(others.length)} ${otherSide} it`;
  return {
    ...shared,
    title: `Review ${count(n, 'SKU')} ${words.label} ${REVIEW_PERCENT}% or more ${side} nearby stores`,
    observation: `${compared} ${n} of them ${sellAt(n)} ${side} the nearby median${otherNote}.`,
    action: `${startWithPrices(toReview)} ${decide}`,
    csv_predicted_count: n,
    after: {
      comparableSkus: matched.map((sku) => (words.isFlagged(sku) ? { ...sku, priceCents: sku.nearby.medianCents } : sku)),
    },
  };
}

function missingCategory({ home, cohort }: CopyInput) {
  const rows = CATEGORIES.filter((c) => !home.metrics.categories[c]).map((category) => ({
    category,
    carriers: cohort.filter((s) => s.metrics.categories[category]).length,
  }));
  return rows.reduce<{ category: string; carriers: number } | undefined>(
    (best, row) => (row.carriers > 0 && (!best || row.carriers > best.carriers) ? row : best),
    undefined,
  );
}

function breadth(input: CopyInput): CardPlan {
  const { home, cohort } = input;
  const brands = home.metrics.brandCount;
  const nearbyBrands = median(cohort.map((s) => s.metrics.brandCount)) ?? 0;
  const brandNote = `You carry ${count(brands, 'brand')}. The nearby median is ${plain(nearbyBrands)}.`;
  const missing = missingCategory(input);
  const kpis = {
    moves_kpi: 'Categories carried and brands carried',
    protects_kpi: 'Sell-through on the SKUs you already carry',
  };
  if (!missing) {
    return {
      ...kpis,
      title: `Widen your brand mix: ${count(brands, 'brand')} vs a nearby median of ${plain(nearbyBrands)}`,
      observation: brandNote,
      action: 'Bring in a few new brands. Cut your slowest SKUs to make room.',
      proof_number: `Brands carried: ${brands}. Nearby median: ${plain(nearbyBrands)}.`,
      after: { brandCount: Math.max(brands, nearbyBrands) },
    };
  }
  const plural = categoryPlural(missing.category);
  const pronoun = plural === categoryName(missing.category) ? 'it' : 'them';
  const of = `${missing.carriers} of ${count(cohort.length, 'nearby store')}`;
  const carry = missing.carriers === 1 ? 'carries' : 'carry';
  return {
    ...kpis,
    title: `Add ${plural}: ${of} ${carry} ${pronoun}`,
    observation:
      `${of} ${carry} ${plural}. You do not.` +
      (brands < nearbyBrands ? ` ${brandNote}` : ''),
    action: `Add a few ${categoryName(missing.category)} SKUs from brands you already buy. Cut your slowest SKU in a crowded category to make room.`,
    proof_number: `Nearby stores carrying ${plural}: ${missing.carriers} of ${cohort.length}.`,
    after: { categories: { ...home.metrics.categories, [missing.category]: 1 } },
  };
}

function freshness({ home }: CopyInput): CardPlan {
  const complete = home.store.scrape.items.filter(isComplete);
  const { staleCompleteSkus: stale, staleIncompleteSkus: others } = home.metrics;
  const worst = worstCategory(complete, isStale);
  const othersNote =
    others === 0
      ? ''
      : ` ${count(others, 'more stale SKU')} still ${others === 1 ? 'needs' : 'need'} a photo or a longer description.`;
  return {
    title: `Refresh stale descriptions and photos on ${count(stale, 'SKU')}`,
    observation:
      `On ${stale} of the ${count(complete.length, 'SKU')} with a photo and a description of 40+ characters, neither one ` +
      `has changed in ${STALE_CONTENT_TEXT} or more.${weakestNote(worst)}${othersNote}`,
    action:
      `${startWith(worst)}Check each one against the product on your shelf. Rewrite text that no longer fits, ` +
      `and replace photos that show an old package. The estimate assumes you update ${stale === 1 ? 'it' : `all ${stale}`}.`,
    moves_kpi: `SKUs with a description or photo changed in the last ${STALE_CONTENT_TEXT}`,
    protects_kpi: 'Trust: what shoppers read and see is what they get',
    ...withProof(
      proof([
        ['SKUs with a photo and a full description', complete.length],
        [`Unchanged for ${STALE_CONTENT_TEXT} or more`, stale],
      ]),
    ),
    csv_predicted_count: stale,
    after: { staleCompleteSkus: 0 },
  };
}

export const CARD_COPY: Record<DemoDimension, (input: CopyInput) => CardPlan> = {
  menu_details: metadata,
  descriptions_and_photos: content,
  menu_prices: pricing,
  menu_breadth: breadth,
  menu_freshness: freshness,
};
