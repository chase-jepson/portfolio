export type SectionId = 'image' | 'description' | 'productDetails' | 'attributes';

export type CheckId =
  | 'imageExists'
  | 'lengthOver100'
  | 'containsClassification'
  | 'containsEffectAttribute'
  | 'containsBrand'
  | 'containsCategory'
  | 'containsProductName'
  | 'containsFlavorAttribute'
  | 'classificationPresent'
  | 'specificSubcategory'
  | 'effectAttributePresent'
  | 'flavorAttributePresent';

export interface Section {
  id: SectionId;
  label: string;
  weight: number;
  isPerSize: boolean;
}

export interface Check {
  id: CheckId;
  section: SectionId;
  label: string;
  share: number;
  tip: string;
}

export const SECTIONS: readonly Section[] = [
  { id: 'image', label: 'Image', weight: 44, isPerSize: true },
  { id: 'description', label: 'Description', weight: 23, isPerSize: true },
  { id: 'productDetails', label: 'Product Details', weight: 21, isPerSize: false },
  { id: 'attributes', label: 'Attributes', weight: 12, isPerSize: false },
];

export const CHECKS: readonly Check[] = [
  { id: 'imageExists', section: 'image', label: 'Has a photo', share: 100, tip: "Add a product photo. It’s worth more than anything else on this list." },
  { id: 'lengthOver100', section: 'description', label: 'Longer than 100 characters', share: 40, tip: 'Write a longer description. Aim for more than 100 characters.' },
  { id: 'containsClassification', section: 'description', label: 'Mentions the classification', share: 20, tip: "Say whether it’s indica, sativa or hybrid in the description." },
  { id: 'containsEffectAttribute', section: 'description', label: 'Mentions a tagged effect', share: 15, tip: "Mention one of the product’s effect tags in the description." },
  { id: 'containsBrand', section: 'description', label: 'Mentions the brand', share: 10, tip: 'Name the brand in the description.' },
  { id: 'containsCategory', section: 'description', label: 'Mentions the category', share: 5, tip: 'Say what kind of product it is in the description.' },
  { id: 'containsProductName', section: 'description', label: 'Mentions the product name', share: 5, tip: "Use the product’s name in the description." },
  { id: 'containsFlavorAttribute', section: 'description', label: 'Mentions a tagged flavor', share: 5, tip: "Mention one of the product’s flavor tags in the description." },
  { id: 'classificationPresent', section: 'productDetails', label: 'Has a classification', share: 75, tip: 'Choose a classification, such as indica, sativa or hybrid.' },
  { id: 'specificSubcategory', section: 'productDetails', label: 'Has a specific subcategory', share: 25, tip: 'Swap the General or Other subcategory for a specific one.' },
  { id: 'effectAttributePresent', section: 'attributes', label: 'Has an effect tag', share: 67, tip: 'Add at least one effect tag.' },
  { id: 'flavorAttributePresent', section: 'attributes', label: 'Has a flavor tag', share: 33, tip: 'Add at least one flavor tag.' },
];

export const TIP_ORDER: readonly SectionId[] = ['productDetails', 'description', 'image', 'attributes'];

export interface Band {
  label: 'Needs Work' | 'Fair' | 'Strong';
  min: number;
  max: number;
  hex: string;
}

export const BANDS: readonly Band[] = [
  { label: 'Needs Work', min: 0, max: 59, hex: '#ef4444' },
  { label: 'Fair', min: 60, max: 89, hex: '#f59e0b' },
  { label: 'Strong', min: 90, max: 100, hex: '#6EAD3E' },
];

export const NOT_INVENTORY = 'Non-Inv';
export const LONG_DESCRIPTION = 100;
