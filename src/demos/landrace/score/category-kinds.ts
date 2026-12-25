const PERCENT_DOSE_CATEGORIES: ReadonlySet<string> = new Set(['flower', 'preroll', 'vape', 'concentrate']);

export const isPercentDose = (category: string) => PERCENT_DOSE_CATEGORIES.has(category);
export const usesStrainType = isPercentDose;
