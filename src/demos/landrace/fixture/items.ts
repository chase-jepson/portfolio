import { CATEGORY_SHARE, PERCENT_CATEGORIES, TEMPLATES, type ProductTemplate } from './catalog';
import type { QualityProfile } from './profiles';
import { chance, floatBetween, intBetween, pick, shuffle, weightedPick, type Rng } from './prng';
import { CATEGORIES, type Category, type MenuItem, type Source } from './types';
import {
  AROMAS, BRANDS, EDIBLE_NOTES, EXTRACT_NOTES, FLOWER_NOTES, STRAIN_ENDINGS, STRAIN_STEMS,
  TIER_PRICE_FACTOR, TINCTURE_NOTES, TOPICAL_NOTES, type BrandSpec,
} from './words';

export const MIN_ITEMS_PER_CATEGORY = 3;
export const MAX_EMPTY_BRAND_SHARE = 0.03;
const DEDUPE_TRIES = 8;
const FRESH_AGE_DAYS = [5, 165] as const;
const STALE_AGE_DAYS = [200, 900] as const;
const STRAIN_TYPES: readonly { value: string; weight: number }[] = [
  { value: 'Indica', weight: 30 },
  { value: 'Sativa', weight: 25 },
  { value: 'Hybrid', weight: 45 },
];

export interface ItemContext {
  storeNumber: number;
  storeId: string;
  source: Source;
  profile: QualityProfile;
  brandPool: readonly BrandSpec[];
  featuredBrand?: string;
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function buildBrandPool(rng: Rng, categories: readonly Category[], size: number): BrandSpec[] {
  const shuffled = shuffle(rng, BRANDS);
  const covering = [
    ...new Set(categories.flatMap((c) => shuffled.filter((b) => b.focus.includes(c)).slice(0, 2))),
  ];
  const rest = shuffled.filter((b) => !covering.includes(b));
  return [...covering, ...rest].slice(0, Math.max(size, covering.length));
}

function splitCounts(rng: Rng, profile: QualityProfile): Map<Category, number> {
  const base = new Map(profile.categories.map((c) => [c, MIN_ITEMS_PER_CATEGORY] as const));
  const extra = profile.itemCount - MIN_ITEMS_PER_CATEGORY * profile.categories.length;
  const entries = profile.categories.map((c) => ({ value: c, weight: CATEGORY_SHARE[c] }));
  return Array.from({ length: Math.max(extra, 0) }).reduce<Map<Category, number>>((counts) => {
    const category = weightedPick(rng, entries);
    return new Map(counts).set(category, (counts.get(category) ?? 0) + 1);
  }, base);
}

function productName(rng: Rng, tpl: ProductTemplate): string {
  const { naming } = tpl;
  const stem =
    naming.kind === 'strain'
      ? `${pick(rng, STRAIN_STEMS)} ${pick(rng, STRAIN_ENDINGS)}`
      : pick(rng, naming.names);
  return naming.label === '' ? stem : `${stem} ${naming.label}`;
}

function describe(rng: Rng, category: Category): string {
  const [a, b] = shuffle(rng, AROMAS);
  if (category === 'flower' || category === 'preroll') {
    return `${capitalize(a as string)} and ${b} aroma. ${pick(rng, FLOWER_NOTES)}`;
  }
  if (category === 'vape' || category === 'concentrate') {
    return `${capitalize(a as string)} and ${b} terpene profile. ${pick(rng, EXTRACT_NOTES)}`;
  }
  if (category === 'tincture') return pick(rng, TINCTURE_NOTES);
  if (category === 'topical') return pick(rng, TOPICAL_NOTES);
  return pick(rng, EDIBLE_NOTES);
}

function thcText(rng: Rng, tpl: ProductTemplate): string {
  if (tpl.thcPct) return `${floatBetween(rng, tpl.thcPct[0], tpl.thcPct[1]).toFixed(1)}%`;
  return `${tpl.thcMg}mg`;
}

function cbdText(rng: Rng, tpl: ProductTemplate): string {
  const isPercent = PERCENT_CATEGORIES.includes(tpl.category);
  if (tpl.cbdMg) return `${tpl.cbdMg.toFixed(1)}mg`;
  if (!chance(rng, isPercent ? 0.15 : 0.25)) return '';
  return isPercent ? `${floatBetween(rng, 0.1, 1.4).toFixed(1)}%` : `${floatBetween(rng, 0.5, 5).toFixed(1)}mg`;
}

function shelfPrice(rng: Rng, tpl: ProductTemplate, brand: BrandSpec, profile: QualityProfile): number {
  const raw =
    tpl.basePrice * profile.priceFactor * TIER_PRICE_FACTOR[brand.tier] * floatBetween(rng, 0.96, 1.04);
  const rounded = raw >= 12 ? Math.round(raw) : Math.round(raw * 2) / 2;
  return Math.max(rounded, 3);
}

function strainTypeFor(rng: Rng, category: Category): string {
  const type = weightedPick(rng, STRAIN_TYPES);
  return PERCENT_CATEGORIES.includes(category) ? type : '';
}

type Draft = Omit<MenuItem, 'id' | 'externalId' | 'imageUrl' | 'contentAgeDays' | 'source'> & { hasImage: boolean };

function pickPositions(rng: Rng, total: number, share: number): Set<number> {
  const indexes = shuffle(rng, Array.from({ length: total }, (_, i) => i));
  return new Set(indexes.slice(0, Math.floor(total * share)));
}

function draftItem(rng: Rng, tpl: ProductTemplate, brand: BrandSpec, profile: QualityProfile): Draft {
  const keep = (rate: number, value: string) => (chance(rng, rate) ? value : '');
  return {
    name: productName(rng, tpl),
    brand: brand.name,
    category: tpl.category,
    subcategory: keep(profile.fillSubcategory, tpl.subcategory),
    strainType: keep(profile.fillStrain, strainTypeFor(rng, tpl.category)),
    thc: keep(profile.fillThc, thcText(rng, tpl)),
    cbd: cbdText(rng, tpl),
    price: shelfPrice(rng, tpl, brand, profile),
    weight: keep(profile.fillWeight, tpl.weight),
    description: keep(profile.descriptionRate, describe(rng, tpl.category)),
    hasImage: chance(rng, profile.imageRate),
  };
}

function brandFor(rng: Rng, pool: readonly BrandSpec[], category: Category): BrandSpec {
  const fits = pool.filter((b) => b.focus.includes(category));
  return pick(rng, fits.length > 0 ? fits : pool);
}

interface SizeKey {
  group: string;
  grams: number | null;
}

function gramsOf(weight: string): number | null {
  const match = /^(?:(\d+) x )?(\d+(?:\.\d+)?)g$/.exec(weight);
  return match ? Number(match[1] ?? 1) * Number(match[2]) : null;
}

const floorToShelfStep = (dollars: number) =>
  dollars >= 12 ? Math.floor(dollars) : Math.floor(dollars * 2) / 2;

function enforceBulkDiscount(drafts: readonly Draft[], keys: readonly SizeKey[]): Draft[] {
  const prices = drafts.map((d) => d.price as number);
  const groups = new Set(keys.map((k) => k.group));
  for (const group of groups) {
    const members = keys.map((k, i) => ({ ...k, i })).filter((m) => m.group === group && m.grams !== null);
    const sizes = [...new Set(members.map((m) => m.grams as number))].sort((a, b) => a - b);
    let smallerMin = Infinity;
    for (const grams of sizes) {
      const atSize = members.filter((m) => m.grams === grams);
      for (const m of atSize) {
        const cap = Math.max(floorToShelfStep(grams * smallerMin - 0.01), 3);
        prices[m.i] = Math.min(prices[m.i] as number, cap);
      }
      smallerMin = Math.min(smallerMin, ...atSize.map((m) => (prices[m.i] as number) / grams));
    }
  }
  return drafts.map((d, i) => ({ ...d, price: prices[i] as number }));
}

const hasContent = (item: MenuItem) => item.description !== '' || item.imageUrl !== '';

export function withContentAges(rng: Rng, items: readonly MenuItem[], staleRate: number): MenuItem[] {
  const ids = items.filter(hasContent).map((item) => item.id);
  const stale = new Set(shuffle(rng, ids).slice(0, Math.round(ids.length * staleRate)));
  return items.map((item) => {
    if (!hasContent(item)) return item;
    const [min, max] = stale.has(item.id) ? STALE_AGE_DAYS : FRESH_AGE_DAYS;
    return { ...item, contentAgeDays: intBetween(rng, min, max) };
  });
}

export function buildItems(rng: Rng, ctx: ItemContext): MenuItem[] {
  const counts = splitCounts(rng, ctx.profile);
  const seen = new Set<string>();
  const built: Draft[] = [];
  const sizeKeys: SizeKey[] = [];
  for (const category of CATEGORIES) {
    const templates = TEMPLATES.filter((t) => t.category === category);
    const entries = templates.map((t) => ({ value: t, weight: t.freq }));
    for (let i = 0; i < (counts.get(category) ?? 0); i += 1) {
      const tpl = weightedPick(rng, entries);
      const featured = ctx.featuredBrand && category === 'flower' && i === 0
        ? BRANDS.find((b) => b.name === ctx.featuredBrand)
        : undefined;
      const brand = featured ?? brandFor(rng, ctx.brandPool, category);
      let draft = draftItem(rng, tpl, brand, ctx.profile);
      for (let t = 0; t < DEDUPE_TRIES && seen.has(`${draft.brand}|${draft.name}|${tpl.weight}`); t += 1) {
        draft = draftItem(rng, tpl, brand, ctx.profile);
      }
      seen.add(`${draft.brand}|${draft.name}|${tpl.weight}`);
      built.push(draft);
      sizeKeys.push({ group: `${category}|${tpl.subcategory}`, grams: gramsOf(tpl.weight) });
    }
  }
  const drafts = enforceBulkDiscount(built, sizeKeys);
  const emptyBrandAt = pickPositions(rng, drafts.length, MAX_EMPTY_BRAND_SHARE);
  const nullPriceAt = pickPositions(rng, drafts.length, ctx.profile.nullPriceRate);
  const usedExternal = new Set<string>();
  return drafts.map(({ hasImage, ...draft }, index) => {
    const id = `${ctx.storeId}-${String(index + 1).padStart(3, '0')}`;
    let externalId = '';
    do {
      externalId = `ext-${ctx.storeNumber}-${intBetween(rng, 0, 36 ** 6 - 1).toString(36).padStart(6, '0')}`;
    } while (usedExternal.has(externalId));
    usedExternal.add(externalId);
    return {
      id,
      name: draft.name,
      brand: emptyBrandAt.has(index) ? '' : draft.brand,
      category: draft.category,
      subcategory: draft.subcategory,
      strainType: draft.strainType,
      thc: draft.thc,
      cbd: draft.cbd,
      price: nullPriceAt.has(index) ? null : draft.price,
      weight: draft.weight,
      description: draft.description,
      imageUrl: hasImage ? `https://example.com/img/${id}.jpg` : '',
      contentAgeDays: null,
      externalId,
      source: ctx.source,
    };
  });
}
