export const SECTION_WEIGHTS = [
  { label: 'Image', guess: 40, data: 44 },
  { label: 'Description', guess: 25, data: 23 },
  { label: 'Product Details', guess: 15, data: 21 },
  { label: 'Attributes', guess: 20, data: 12 },
] as const;

export type Decision = 'kept' | 'saved for later' | 'dropped';

export const FIELD_LINKS: readonly { field: string; index: number; decision: Decision }[] = [
  { field: 'Has a photo', index: 100, decision: 'kept' },
  { field: 'Has a classification', index: 75, decision: 'kept' },
  { field: 'Description over 100 characters', index: 65, decision: 'kept' },
  { field: 'Description mentions the classification', index: 54, decision: 'kept' },
  { field: 'Description mentions the brand', index: 33, decision: 'kept' },
  { field: 'Description mentions a tagged effect', index: 30, decision: 'kept' },
  { field: 'Has an effect tag', index: 26, decision: 'kept' },
  { field: 'Description mentions the category', index: 22, decision: 'kept' },
  { field: 'Has two or more photos', index: 18, decision: 'saved for later' },
  { field: 'Description mentions the subcategory', index: 18, decision: 'dropped' },
  { field: 'Description mentions the product name', index: 17, decision: 'kept' },
  { field: 'Description mentions a tagged flavor', index: 13, decision: 'kept' },
  { field: 'Has a flavor tag', index: 4, decision: 'kept' },
  { field: 'Has a specific subcategory', index: 4, decision: 'kept' },
  { field: 'Has a brand', index: -6, decision: 'dropped' },
];
