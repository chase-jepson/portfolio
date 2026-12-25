import type { Product } from '../product-catalog/types';
import { HERO, listings, startPhotos, toScoreInput, type Photos } from './listings';
import { scoreListing, whySizeIsOut, type Result, type Scored } from './score';
import { heroNow, resultOf, type State } from './store';

export type Step = 'open' | 'size' | 'photo' | 'classification' | 'subcategory' | 'length' | 'tags' | 'words' | 'done';
export type Target = Exclude<Step, 'open' | 'done'>;

const isFailing = (result: Scored, ...checks: (keyof Scored['checks'])[]) => checks.some((check) => result.checks[check].passed < result.checks[check].of);
const MENTIONS = ['containsClassification', 'containsEffectAttribute', 'containsBrand', 'containsCategory', 'containsProductName', 'containsFlavorAttribute'] as const;

const SIZE_CHECKS: Partial<Record<Step, readonly (keyof Scored['checks'])[]>> = { photo: ['imageExists'], length: ['lengthOver100'], words: MENTIONS };

export function sizeToFix(step: Step, product: Product, photos: Photos): string | undefined {
  const checks = SIZE_CHECKS[step];
  if (!checks) return undefined;
  const input = toScoreInput(product, photos);
  const at = input.sizes.findIndex((size) => {
    const alone = whySizeIsOut(size) === undefined && scoreListing({ ...input, sizes: [size] });
    return alone && alone.isScored && isFailing(alone, ...checks);
  });
  return product.skus[at]?.id;
}

export function nextStep(result: Scored): Step {
  if (result.checks.imageExists.of === 0) return 'size';
  if (isFailing(result, 'imageExists')) return 'photo';
  if (isFailing(result, 'classificationPresent')) return 'classification';
  if (isFailing(result, 'specificSubcategory')) return 'subcategory';
  if (isFailing(result, 'lengthOver100')) return 'length';
  if (isFailing(result, 'effectAttributePresent', 'flavorAttributePresent')) return 'tags';
  if (isFailing(result, ...MENTIONS)) return 'words';
  return 'done';
}

const isOnlyPhoto = (result: Scored) => result.checks.imageExists.of === 1 && result.score === 44 && !isFailing(result, 'imageExists') && result.tips.length === 11;
const hasEmptyWords = (result: Scored) => !isFailing(result, 'lengthOver100') && MENTIONS.every((check) => result.checks[check].passed === 0);

function photoLine(now: string, result: Scored, hasText: boolean): string {
  const { passed, of } = result.checks.imageExists;
  const missing = of - passed;
  if (passed > 0) return `${now} ${missing} of ${of} sizes ${missing === 1 ? 'has' : 'have'} no photo yet. Each size, or SKU, has its own.`;
  if (result.score === 0 && !hasText) return 'Online, shoppers get a photo, a few words and a label. This listing has none. Start with a photo. Each size, or SKU, has its own.';
  return `${now} It has no photo yet. Each size, or SKU, has its own.`;
}

function heroLine(step: Step, result: Scored, hasText: boolean): string {
  const now = `${result.score}, ${result.band.label}.`;
  switch (step) {
    case 'size': return `${now} No size counts. Activate a size to score its photo and description.`;
    case 'photo': return photoLine(now, result, hasText);
    case 'classification': return isOnlyPhoto(result)
      ? 'One photo: 0 to 44. Photos moved with sales more than any other field. Next, choose a classification.'
      : `${now} Next, choose a classification. My first rubric gave it no points. The sales data put it second.`;
    case 'subcategory': return `${now} Now swap the General subcategory for a specific one.`;
    case 'length': return `${now} Write a description longer than 100 characters.`;
    case 'tags': return hasEmptyWords(result)
      ? `${now} Long enough, but it could describe any product: 9 points for length, none for the words. Now tag an effect and a flavor.`
      : `${now} Now tag an effect and a flavor.`;
    case 'words': return `${now} Now make the description say what it is: the name, the brand, the classification, the category, the effect and the flavor.`;
    default: return 'Every check passes. A score checks what it can count, not what is true: 101 characters of nonsense earn the same 9 points.';
  }
}

const LESSONS: Readonly<Record<string, string>> = {
  'cloud-ladder': 'A complete listing: every check passes.',
  'apricot-postcard': 'Everything is right except the photo, and good writing can’t make up for it.',
  'lemon-radio': 'A photo and the basics, with no words. Only Fair.',
  'blue-accordion': 'A long description that could be about anything. Length earns 9 points, and the words earn none.',
  'ginger-telescope': 'Two sizes count, and the 4 pack has no photo, so the product gets the average. The sample, the retired 12 pack, and the loose can don’t count.',
  'lazy-lighthouse': 'A short description that says the right things. It fails the length check, and still beats a long one that says nothing.',
  'peach-telegraph': 'One blank field costs twice. With no classification, the word “hybrid” in the description has nothing to match.',
  'velvet-compass': 'Word forms count: “soothing” matches the tag Soothed, and “hybrids” matches Hybrid.',
  'paper-moth-rolling-tray': 'The blind spot. A tray has no classification, effect or flavor, so a perfect merch listing stops at 63.',
};

const NO_SCORE: Readonly<Record<Extract<Result, { isScored: false }>['reason'], string>> = {
  'not inventory': 'No score: store supplies aren’t inventory.',
  inactive: 'No score: inactive products get none.',
};

function otherLine({ drawer }: State, id: string): string {
  const { draft, photos } = drawer!;
  const now = resultOf(draft, photos);
  if (!now.isScored) return NO_SCORE[now.reason];
  const found = listings.find((product) => product.id === id)!;
  const start = resultOf(found, startPhotos);
  const mark = `${now.score}, ${now.band.label}.`;
  if (!start.isScored) return `${draft.name} is active now, so it gets a score: ${mark}`;
  const isAsFound = JSON.stringify(toScoreInput(draft, photos)) === JSON.stringify(toScoreInput(found, startPhotos));
  if (isAsFound) return `${now.score}: ${LESSONS[id] ?? now.band.label}`;
  return now.score === start.score ? `${draft.name}: ${mark}` : `${draft.name}: ${start.score} to ${mark}`;
}

export interface Note {
  text: string;
  action?: { label: string; short?: string; step: Step };
}

const FIRST_NAME = 'Sunday Static';

export function noteOf(state: State): Note {
  const open = state.drawer?.draft.id;
  const { name } = state.products.find(({ id }) => id === HERO)!;
  const named = (line: string) => line.replace(FIRST_NAME, () => name);
  if (open && open !== HERO) return { text: otherLine(state, open), action: { label: named('Back to Sunday Static'), step: 'open' } };
  const { product, photos } = heroNow(state);
  const result = resultOf(product, photos);
  if (!result.isScored) return { text: named('Sunday Static is inactive now, so it gets no score.'), action: { label: 'Start over', step: 'done' } };
  const step = nextStep(result);
  const hasText = product.skus.some(({ description }) => description.trim() !== '');
  if (step === 'done') return { text: `${result.score}. ${heroLine(step, result, hasText)}`, action: { label: 'Start over', step } };
  if (!open) {
    const action = { label: named('Open Sunday Static'), short: 'Open', step: 'open' as const };
    return result.score === 0 && step !== 'size'
      ? { text: named('Each ring scores one listing, from 0 to 100. Which one would you fix first? Sunday Static scores 0.'), action }
      : { text: named(`Sunday Static is at ${result.score}. Open it again to keep going.`), action };
  }
  return { text: heroLine(step, result, hasText), action: { label: 'Take me there', step } };
}
