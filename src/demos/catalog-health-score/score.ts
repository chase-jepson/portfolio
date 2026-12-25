import { BANDS, CHECKS, LONG_DESCRIPTION, NOT_INVENTORY, SECTIONS, TIP_ORDER, type Band, type CheckId, type SectionId } from './rubric';

export interface ScoreSize {
  status: string;
  is_sample: boolean;
  is_promo: boolean;
  is_child: boolean;
  has_photo: boolean;
  description: string | null;
}

export interface ScoreInput {
  name: string;
  brand: string | null;
  category: string;
  subcategory: string | null;
  classification: string | null;
  effects: readonly string[];
  flavors: readonly string[];
  status: string;
  sizes: readonly ScoreSize[];
}

export interface CheckResult {
  passed: number;
  of: number;
}

export interface Tip {
  check: CheckId;
  text: string;
}

export interface Scored {
  isScored: true;
  score: number;
  band: Band;
  sections: Record<SectionId, number>;
  checks: Record<CheckId, CheckResult>;
  tips: readonly Tip[];
}

export type Result = Scored | { isScored: false; reason: 'inactive' | 'not inventory' };

const MIN_WORD = 4;
const PREFIX_SHARE = 0.75;
const GENERIC = /\b(general|other)\b/i;

const isBlank = (value: string | null | undefined): value is null | undefined | '' => !value || value.trim() === '';
const longWords = (text: string) => text.split(' ').filter((word) => word.length >= MIN_WORD);

function isSameStart(one: string, two: string): boolean {
  const letters = Math.max(MIN_WORD, Math.floor(PREFIX_SHARE * Math.min(one.length, two.length)));
  return one.slice(0, letters) === two.slice(0, letters);
}

export function mentions(description: string | null, term: string | null): boolean {
  if (isBlank(description) || isBlank(term)) return false;
  const text = description.toLowerCase();
  const wanted = term.toLowerCase();
  if (text.includes(wanted)) return true;
  const termWords = longWords(wanted);
  if (termWords.length === 0) return false;
  const textWords = longWords(text);
  return termWords.every((word) => textWords.some((each) => isSameStart(word, each)));
}

export const bandOf = (score: number): Band => BANDS.find(({ min, max }) => score >= min && score <= max)!;

const countsToward = (size: ScoreSize) => whySizeIsOut(size) === undefined;

type SizeChecks = Partial<Record<CheckId, boolean>>;

function sizeChecks(listing: ScoreInput, { has_photo, description }: ScoreSize): SizeChecks {
  const says = (term: string | null) => mentions(description, term);
  return {
    imageExists: has_photo,
    lengthOver100: (description ?? '').length > LONG_DESCRIPTION,
    containsClassification: says(listing.classification),
    containsEffectAttribute: listing.effects.some(says),
    containsBrand: says(listing.brand),
    containsCategory: says(listing.category),
    containsProductName: says(listing.name),
    containsFlavorAttribute: listing.flavors.some(says),
  };
}

const productChecks = ({ classification, subcategory, effects, flavors }: ScoreInput): SizeChecks => ({
  classificationPresent: !isBlank(classification),
  specificSubcategory: !isBlank(subcategory) && !GENERIC.test(subcategory),
  effectAttributePresent: effects.length > 0,
  flavorAttributePresent: flavors.length > 0,
});

const sectionScore = (section: SectionId, results: SizeChecks) =>
  CHECKS.filter((check) => check.section === section && results[check.id]).reduce((sum, { share }) => sum + share, 0);

const average = (values: readonly number[]) => (values.length === 0 ? 0 : Math.round(values.reduce((sum, value) => sum + value, 0) / values.length));

export function scoreListing(listing: ScoreInput): Result {
  if (listing.category === NOT_INVENTORY) return { isScored: false, reason: 'not inventory' };
  if (listing.status !== 'active') return { isScored: false, reason: 'inactive' };

  const perSize = listing.sizes.filter(countsToward).map((size) => sizeChecks(listing, size));
  const product = productChecks(listing);
  const sections = Object.fromEntries(
    SECTIONS.map(({ id, isPerSize }) => [id, isPerSize ? average(perSize.map((results) => sectionScore(id, results))) : sectionScore(id, product)]),
  ) as Record<SectionId, number>;
  const checks = Object.fromEntries(
    CHECKS.map(({ id, section }) => {
      const isPerSize = SECTIONS.find((each) => each.id === section)!.isPerSize;
      const results = isPerSize ? perSize.map((each) => each[id]) : [product[id]];
      return [id, { passed: results.filter(Boolean).length, of: results.length }];
    }),
  ) as Record<CheckId, CheckResult>;
  const score = Math.round(SECTIONS.reduce((sum, { id, weight }) => sum + sections[id] * weight, 0) / 100);
  const tips = TIP_ORDER.flatMap((section) => CHECKS.filter((check) => check.section === section))
    .filter(({ id }) => checks[id].passed < checks[id].of || checks[id].of === 0)
    .map(({ id, tip }) => ({ check: id, text: tip }));

  return { isScored: true, score, band: bandOf(score), sections, checks, tips };
}

export function scoreOfSize(listing: ScoreInput, index: number): number | undefined {
  const size = listing.sizes[index];
  if (!size || !countsToward(size)) return undefined;
  const result = scoreListing({ ...listing, sizes: [size] });
  return result.isScored ? result.score : undefined;
}

export function whySizeIsOut(size: ScoreSize): string | undefined {
  if (size.status !== 'active') return 'Inactive';
  if (size.is_sample) return 'Sample';
  if (size.is_promo) return 'Promo';
  if (size.is_child) return 'From a pack';
  return undefined;
}
