export const CATEGORIES = [
  'Global', 'Beverage', 'Cartridge', 'CBD', 'Edible', 'Extract', 'Flower', 'Merch', 'Misc', 'Non-inv', 'Pill', 'Preroll', 'Tincture', 'Topical',
] as const;
export type Category = (typeof CATEGORIES)[number];

export type RuleList = 'include' | 'exclude';
export interface Rule {
  filter: string;
  values: readonly string[];
}
export interface Draft {
  id?: string;
  name: string;
  category: Category;
  hasCategory: boolean;
  isDirty: boolean;
  include: readonly Rule[];
  exclude: readonly Rule[];
}

export interface Collection {
  id: string;
  name: string;
  updated: string;
  type: 'Automated' | 'Manual';
  category: Category;
  include: readonly Rule[];
  exclude: readonly Rule[];
}

const BRANDS: readonly (readonly [string, Category])[] = [
  ['Quillbright', 'Flower'], ['Marrow & Moss', 'Flower'], ['Ember Acre', 'Preroll'], ['Little Comet', 'Edible'], ['Night Market', 'Beverage'],
  ['Tidewhistle', 'Cartridge'], ['Copper Kettle', 'Extract'], ['Slow Tide', 'Topical'],
];

export const FILTERS: Record<string, readonly string[]> = {
  Brand: BRANDS.map(([brand]) => brand),
  Subcategory: ['Pre-Pack', 'Gummies', 'Chocolate', 'Single', 'Multi-Pack', 'All-in-One', 'Live Resin'],
  Classification: ['Indica', 'Sativa', 'Hybrid', 'CBD'],
};

export const EMPTY_RULE: Rule = { filter: '', values: [] };
export const EMPTY_DRAFT: Draft = { name: '', category: 'Global', hasCategory: false, isDirty: false, include: [EMPTY_RULE], exclude: [EMPTY_RULE] };

const rule = (filter: string, value: string): Rule => ({ filter, values: [value] });

const FIRST: readonly (readonly [string, string, Collection['type'], Category, Rule])[] = [
  ['Flower Friday', 'Dec 16, 2026', 'Automated', 'Flower', rule('Subcategory', 'Pre-Pack')],
  ['Staff Picks', 'Dec 8, 2026', 'Manual', 'Global', EMPTY_RULE],
  ['Sativa Shelf', 'Nov 20, 2026', 'Automated', 'Global', rule('Classification', 'Sativa')],
  ['Weekend Pre-Rolls', 'Nov 20, 2026', 'Automated', 'Preroll', rule('Brand', 'Ember Acre')],
  ['Little Comet Gummies', 'Nov 20, 2026', 'Automated', 'Edible', rule('Brand', 'Little Comet')],
  ['Gift Shop', 'Nov 13, 2026', 'Manual', 'Global', EMPTY_RULE],
  ['CBD Corner', 'Oct 16, 2026', 'Automated', 'Global', rule('Classification', 'CBD')],
  ['All-in-One Pens', 'Oct 9, 2026', 'Automated', 'Cartridge', rule('Subcategory', 'All-in-One')],
  ['Chocolate', 'Oct 2, 2026', 'Automated', 'Edible', rule('Subcategory', 'Chocolate')],
];
const KINDS = ['Best Sellers', 'Value', 'New', 'Loyalty', 'Register', 'Online', 'Clearance'];

export const COLLECTIONS: readonly Collection[] = [
  ...FIRST.map(([name, updated, type, category, include]): Collection => ({ id: name, name, updated, type, category, include: [include], exclude: [EMPTY_RULE] })),
  ...KINDS.flatMap((kind, month) => BRANDS.map(([brand, category], index): Collection => ({
    id: `${brand}-${kind}`,
    name: `${brand} ${kind}`,
    updated: `${['Sep', 'Aug', 'Jul', 'Jun', 'May', 'Apr', 'Mar'][month]} ${28 - index * 3}, 2026`,
    type: 'Automated',
    category,
    include: [rule('Brand', brand)],
    exclude: [EMPTY_RULE],
  }))),
];

export const PAGE_SIZE = 20;

export const searchCollections = (all: readonly Collection[], query: string) =>
  all.filter(({ name }) => name.toLowerCase().includes(query.trim().toLowerCase()));

export const isComplete = ({ filter, values }: Rule) => filter !== '' && values.length > 0;

export const canSave = (draft: Draft) => draft.isDirty && draft.name.trim() !== '' && draft.include.some(isComplete);

const DAY_FORMAT = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

export function saveDraft(all: readonly Collection[], draft: Draft, now: Date): Collection[] {
  const saved: Collection = {
    id: draft.id ?? `new-${all.length}`,
    name: draft.name.trim(),
    updated: DAY_FORMAT.format(now),
    type: 'Automated',
    category: draft.category,
    include: draft.include,
    exclude: draft.exclude,
  };
  return [saved, ...all.filter(({ id }) => id !== saved.id)];
}

export const draftOf = ({ id, name, category, include, exclude }: Collection): Draft => ({ id, name, category, hasCategory: true, isDirty: false, include, exclude });
