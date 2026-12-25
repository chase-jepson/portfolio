import type { AuditRow, Finding, Tab } from './listings';

export const LABELS: Readonly<Record<Finding, string>> = {
  'missing-image': 'Missing product photo',
  'category-image': 'Category image only',
  'missing-description': 'Missing description',
  'short-description': 'Short description',
  'duplicate-description': 'Description reused across brands',
  'missing-effects': 'Effect tags not set',
  'category-review': 'Review category',
};
export const isGapTag = (finding: Finding) => ['missing-image', 'category-image', 'missing-description'].includes(finding);
export const tagText = (finding: Finding) => `${LABELS[finding]}${finding === 'missing-effects' ? ' · enrichment' : ''}`;

export const WHY: Readonly<Record<Finding, string>> = {
  'missing-image': 'No product image was present in the captured ecommerce field. Confirm the live product page before adding an accurate photo.',
  'category-image': 'The captured image is a category placeholder rather than a product photo. Check whether the live listing has an accurate product image.',
  'missing-description': 'The captured description was empty. Check the live product page, then add useful and accurate product information if needed.',
  'short-description': 'The captured description contains fewer than 40 characters after whitespace is normalized. Check whether it answers a shopper’s questions; length alone does not determine quality.',
  'duplicate-description': 'The same normalized description of at least 40 characters appears under more than one brand in this capture. It may be intentional; check whether the wording accurately describes this product.',
  'missing-effects': 'The captured effects field was empty. Effect information may still appear in the description. Confirm which customer-facing tags are appropriate and supported before adding them.',
  'category-review': 'The source did not supply a recognized product category. This listing remains visible under Unknown so you can confirm the right category; it has not been assumed to be non-cannabis.',
};

export const TABS: Readonly<Record<Tab, { label: string; about: string; more?: string; column?: string }>> = {
  all: { label: 'All findings', about: 'Review missing content, details that need a closer look, and optional effect tags. Each row is one store listing and can have more than one finding.' },
  details: { label: 'Product details', column: 'Listed price', about: 'Review the basic details shoppers use to identify and compare products. Check unknown categories, missing brands and prices, or choose All products to inspect every captured listing.' },
  attributes: { label: 'Attributes', column: 'Effects / classification', about: 'See the captured effect tags, classification, and THC and CBD information that help shoppers understand a product. Missing effect tags are enrichment opportunities, not missing essential content. Other attributes are shown as captured.' },
  descriptions: { label: 'Descriptions', column: 'Captured description', about: 'Find empty descriptions, descriptions under 40 characters, and identical wording reused across brands. Open Details to read the full captured text; these checks do not establish whether the copy is accurate.', more: 'Length alone does not determine quality.' },
  images: { label: 'Images', column: 'Captured images', about: 'Find listings without a product photo, including those using a category image. Open Details to inspect the captured images; image presence alone does not establish clarity or accuracy.' },
};

export const FINDING_CHOICES: readonly (readonly [value: string, label: string, tabs: readonly Tab[]])[] = [
  ['', 'All findings', ['all', 'details', 'attributes', 'descriptions', 'images']],
  ['priority', 'In-stock content gaps', ['all']],
  ['gaps', 'Photo / description gaps', ['all']],
  ['missing-image', 'Missing product photo', ['all', 'images']],
  ['category-image', 'Category image only', ['all', 'images']],
  ['missing-description', 'Missing description', ['all', 'descriptions']],
  ['short-description', 'Short description', ['all', 'descriptions']],
  ['duplicate-description', 'Reused descriptions', ['all', 'descriptions']],
  ['missing-effects', 'Effect tags not set', ['all', 'attributes']],
  ['category-review', 'Review category', ['all', 'details']],
  ['missing-brand', 'Missing brand', ['all', 'details']],
  ['missing-price', 'Missing price', ['all', 'details']],
];

export const dollars = (value: number) => `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const stockText = ({ stock }: AuditRow) => (stock === null ? 'Unknown' : stock > 0 ? `${stock} in stock` : '0 · Out of stock');
export const NOT_CAPTURED = 'Not captured';
export const EMPTY = 'Empty source field';
export const CAPTURED_AT = 'Mar 13, 2026, 9:37 AM UTC';
export const listings = (count: number) => `${count} listing${count === 1 ? '' : 's'}`;
