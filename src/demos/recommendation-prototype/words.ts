import { strongestKnown } from './engine/checks';
import { methodOf, priceNow, profileOf, type Profile } from './engine/profile';
import type { Classification, Context, Facts, Lane, Product, Reason } from './engine/types';

const CATEGORY: Record<string, string> = {
  FLOWER: 'flower',
  PREROLL: 'preroll',
  EDIBLE: 'edible',
  BEVERAGE: 'drink',
  PILL: 'capsule',
  TINCTURE: 'tincture',
  TOPICAL: 'topical',
  CARTRIDGE: 'cartridge',
  EXTRACT: 'extract',
  ACCESSORY: 'accessory',
};
export const categoryName = (category: string) => CATEGORY[category] ?? category.toLowerCase();

export const CATEGORY_HEADINGS: [string, string][] = [
  ['FLOWER', 'Flower'],
  ['PREROLL', 'Prerolls'],
  ['CARTRIDGE', 'Vapes'],
  ['EXTRACT', 'Extracts'],
  ['EDIBLE', 'Edibles'],
  ['BEVERAGE', 'Drinks'],
  ['PILL', 'Capsules'],
  ['TINCTURE', 'Tinctures'],
  ['TOPICAL', 'Topicals'],
  ['ACCESSORY', 'Accessories'],
];

const METHOD: Record<string, string> = {
  SMOKING: 'anything to smoke',
  VAPING: 'anything to vape',
  INGESTING: 'anything to eat or drink',
  SUBLINGUAL: 'a tincture',
  TOPICAL: 'a topical',
};

const CLASS: Record<Classification, string> = {
  SATIVA: 'sativa',
  'S/I': 'sativa-leaning',
  HYBRID: 'hybrid',
  'I/S': 'indica-leaning',
  INDICA: 'indica',
};
export const className = (classification: Classification | null) => (classification ? CLASS[classification] : 'unknown');

export function withArticle(word: string): string {
  if (word === 'flower' || word.endsWith('s')) return word;
  return /^[aeiou]/i.test(word) ? `an ${word}` : `a ${word}`;
}

export const money = (amount: number) => `$${amount.toFixed(2)}`;
export const percent = (share: number) => `${Math.round(share * 100)}%`;
const days = (count: number) => `${Math.round(count)} ${Math.round(count) === 1 ? 'day' : 'days'}`;
const grams = (count: number) => `${count} g`;

export function lineToSay(lane: Lane, product: Product, otherSize = false): string {
  const lines: Record<Lane, string> = {
    'Buy Again': otherSize ? `You’ve tried another size. Want to try ${product.name}?` : `You’ve had ${product.name} before. Want it again?`,
    'Replenishment Due': `Running low on ${product.name}? Want to restock?`,
    'On Sale': `${product.name} is on sale right now.`,
    'Common Pair': `${product.name} goes well with what’s in the cart.`,
    Similar: `${product.name} is close to what you picked.`,
    'Accessory Attach': `Need ${withArticle((product.accessoryType ?? 'accessory').toLowerCase())} for that?`,
  };
  return lines[lane];
}

const SIMILAR: Record<string, string> = {
  subcategory: 'same type',
  classification: 'same strain type',
  size: 'same size',
  onSale: 'on sale',
  brand: 'same brand',
};

export function reasonLine(ctx: Context, facts: Facts, product: Product): string {
  const name = (id: string) => ctx.byId.get(id)!.name;
  switch (facts.lane) {
    case 'Buy Again':
      return facts.isOtherSize ? 'Another size of one they bought' : 'Bought before';
    case 'Replenishment Due':
      return `Usually every ${days(facts.medianGap)}, last bought ${days(facts.lastDaysAgo)} ago`;
    case 'On Sale': {
      const knowsType = profileOf(ctx).methods.has(methodOf(product.category, ctx.rules.methodGroups) ?? '');
      const fit = facts.needsBattery ? ', for a battery they don’t own' : knowsType ? ', and a type they already use' : '';
      return `${percent(facts.discount)} off${fit}`;
    }
    case 'Common Pair':
      return facts.basis === 'sales pattern'
        ? 'Often bought together'
        : `Pairs well with the ${categoryName(ctx.byId.get(facts.fromId)!.category)}`;
    case 'Similar': {
      const matches = facts.matches.map((key) => SIMILAR[key]!);
      const text = matches.length > 0 ? matches.join(', ') : `same category as ${name(facts.cartItemId)}`;
      return text.charAt(0).toUpperCase() + text.slice(1);
    }
    case 'Accessory Attach':
      return `Works with ${facts.forIds.map(name).join(' and ')}`;
  }
}

export function detailLines(ctx: Context, facts: Facts, product: Product): string[] {
  const who = ctx.shopper.name;
  switch (facts.lane) {
    case 'Buy Again':
      return [`${who} bought ${facts.isOtherSize ? 'this product, in another size,' : 'it'} ${facts.visits === 1 ? 'once' : `${facts.visits} times`}. The last time was ${days(facts.lastDaysAgo)} ago.`];
    case 'Replenishment Due':
      return [`${facts.visits} visits, about ${days(facts.medianGap)} apart. It was due ${facts.daysOverdue < 0.5 ? 'today' : `${days(facts.daysOverdue)} ago`}.`];
    case 'On Sale':
      return [`Regular ${money(product.price)}, now ${money(priceNow(product))}.`];
    case 'Common Pair':
      return [
        facts.basis === 'sales pattern'
          ? `People who buy ${withArticle(categoryName(ctx.byId.get(facts.fromId)!.category))} often add one.`
          : 'Added by hand. The sales data doesn’t show this pair.',
      ];
    case 'Similar':
      return [`Compared with ${ctx.byId.get(facts.cartItemId)!.name}, the last item in the cart.`];
    case 'Accessory Attach':
      return product.accessoryType === 'Battery' ? [`It fits the ${product.vapePlatform} cartridge in the cart.`] : [];
  }
}

function strengthText(ctx: Context, profile: Profile, product: Product): string {
  const who = ctx.shopper.name;
  if (product.category === 'EDIBLE') {
    return `At ${product.thcMg} mg, it’s stronger than any edible ${who} has bought. The line is ${ctx.rules.edibleMgThreshold} mg.`;
  }
  const kind = `${product.infused ? 'infused ' : ''}${categoryName(product.category)}`;
  return `At ${product.thcPercent}%, it’s more than ${ctx.rules.percentHeadroom} points above the strongest ${kind} ${who} knows (${strongestKnown(profile, product)}%).`;
}

export function reasonText(ctx: Context, reason: Reason, product: Product): string {
  const who = ctx.shopper.name;
  const profile = profileOf(ctx);
  const visits = profile.visits.get(product.id) ?? [];
  const texts: Record<Reason, () => string> = {
    SAMPLE: () => 'It’s a sample, so it’s never suggested.',
    IN_CART: () => 'It’s already in the cart.',
    DISMISSED: () => 'You dismissed it for the rest of this sale.',
    OUT_OF_STOCK: () => 'It’s out of stock.',
    HIDDEN: () => 'It’s hidden from the menu.',
    MEDICAL_ONLY: () => `It’s for medical shoppers only, and ${who} shops adult use.`,
    OVER_LIMIT: () => `It uses ${grams(product.limitGrams)} of the purchase limit, and ${who} has ${grams(ctx.limitLeft)} left.`,
    NEW_TO_INFUSED: () => `It’s infused, and ${who} hasn’t bought an infused product in the last ${ctx.rules.familiarDays} days.`,
    NEW_METHOD: () =>
      `${who} hasn’t bought ${METHOD[methodOf(product.category, ctx.rules.methodGroups) ?? ''] ?? 'one'} in the last ${ctx.rules.familiarDays} days.`,
    UNKNOWN_CLASSIFICATION: () => 'Its strain type is unknown, and the rules don’t guess.',
    CLASSIFICATION_TOO_FAR: () =>
      `It’s ${className(product.classification)}, more than ${ctx.rules.maxClassificationSteps} steps from anything ${who} knows.`,
    TOO_STRONG: () => strengthText(ctx, profile, product),
    NO_STRENGTH_TO_COMPARE: () => `${who} knows no ${categoryName(product.category)} to compare its strength with.`,
    NOT_A_REAL_SALE: () => 'Its sale price isn’t below the regular price.',
    TOO_FEW_VISITS: () =>
      `${who} has bought it ${visits.length === 1 ? 'once' : `${visits.length} times`}. A rhythm needs ${ctx.rules.replenishmentMinVisits}.`,
    IRREGULAR: () => `${who}’s visits for it are too uneven to call a rhythm.`,
    NOT_DUE: () => `It isn’t due yet. ${who} bought it ${days(visits.at(-1) ?? 0)} ago.`,
    PAIR_CLASSIFICATION_TOO_FAR: () =>
      product.classification === null
        ? 'Its strain type is unknown, so it can’t be matched to the cart for this pair.'
        : `It’s ${className(product.classification)}, too far from the cart’s strain type for this pair.`,
  };
  return texts[reason]();
}
