import { emptySku, noAttributes } from '../product-catalog/blank';
import type { Product, Sku } from '../product-catalog/types';
import type { Art } from './photos';
import type { ScoreInput } from './score';

interface SizeRow {
  amount: string;
  unit: 'GRAMS' | 'MILLIGRAMS' | 'EACH';
  merch?: string;
  count?: string;
  kind?: 'Sample' | 'Promo';
  isOff?: boolean;
  isChild?: boolean;
  hasPhoto?: boolean;
  description?: string;
  price: string;
}

interface Row {
  id: string;
  name: string;
  brand: string;
  category: string;
  subcategory: string;
  classification?: string;
  effects?: string[];
  flavors?: string[];
  isOff?: boolean;
  updated: string;
  sizes: SizeRow[];
}

const ROWS: readonly Row[] = [
  {
    id: 'ginger-telescope', name: 'Ginger Telescope', brand: 'Slow Tide', category: 'Beverage', subcategory: 'Sparkling Drinks', classification: 'Hybrid',
    effects: ['Uplifted'], flavors: ['Ginger'], updated: '2027-01-15T11:40',
    sizes: [
      { amount: '10', unit: 'MILLIGRAMS', hasPhoto: true, price: '6.00', description: 'Ginger Telescope is a sparkling hybrid beverage from Slow Tide with a crisp ginger bite. Shoppers often pick it for an uplifted afternoon with friends.' },
      { amount: '10', unit: 'MILLIGRAMS', count: '4', price: '20.00', description: 'Four cans in a recyclable carrier, chilled and ready to share. Keep them cold, pour them over ice, and store any extras in the fridge.' },
      { amount: '10', unit: 'MILLIGRAMS', kind: 'Sample', price: '0.01' },
      { amount: '10', unit: 'MILLIGRAMS', count: '12', isOff: true, price: '55.00' },
      { amount: '1', unit: 'EACH', merch: 'Loose can', isChild: true, price: '6.00' },
    ],
  },
  {
    id: 'sunday-static', name: 'Sunday Static', brand: 'Night Orchard', category: 'Preroll', subcategory: 'General Preroll', updated: '2027-01-15T10:15',
    sizes: [{ amount: '1', unit: 'GRAMS', price: '8.00' }],
  },
  {
    id: 'cloud-ladder', name: 'Cloud Ladder', brand: 'Tin Canoe', category: 'Flower', subcategory: 'Prepacked Flower', classification: 'Hybrid',
    effects: ['Relaxed', 'Happy'], flavors: ['Citrus', 'Pine'], updated: '2027-01-14T16:20',
    sizes: [{ amount: '3.5', unit: 'GRAMS', hasPhoto: true, price: '35.00', description: 'Cloud Ladder is a hybrid flower from Tin Canoe with bright citrus and pine notes. Shoppers often pick it for a relaxed evening at home.' }],
  },
  {
    id: 'blue-accordion', name: 'Blue Accordion', brand: 'Lantern Row', category: 'Flower', subcategory: 'Prepacked Flower', classification: 'Indica', updated: '2027-01-14T13:05',
    sizes: [{ amount: '3.5', unit: 'GRAMS', hasPhoto: true, price: '32.00', description: 'Slow cured and hand trimmed, then packed in a glass jar with a humidity pack. A steady favorite with regulars who like a classic smoke.' }],
  },
  {
    id: 'apricot-postcard', name: 'Apricot Postcard', brand: 'Pocket Meadow', category: 'Edible', subcategory: 'Gummies', classification: 'Indica',
    effects: ['Sleepy'], flavors: ['Apricot'], updated: '2027-01-14T09:50',
    sizes: [{ amount: '100', unit: 'MILLIGRAMS', count: '10', price: '18.00', description: 'Apricot Postcard is an indica edible from Pocket Meadow. Each soft gummy tastes like ripe apricot, and many shoppers save it for sleepy Sunday nights.' }],
  },
  {
    id: 'velvet-compass', name: 'Velvet Compass', brand: 'Paper Kite', category: 'Topical', subcategory: 'Other Topicals', classification: 'Hybrid',
    effects: ['Soothed'], updated: '2027-01-13T17:30',
    sizes: [{ amount: '1', unit: 'EACH', merch: '2 oz', hasPhoto: true, price: '28.00', description: 'Velvet Compass from Paper Kite is a cool, soothing cream made with sun-grown hybrids. One of the best loved topicals on the shelf, with a light, clean finish.' }],
  },
  {
    id: 'lemon-radio', name: 'Lemon Radio', brand: 'Quiet Comet', category: 'Cartridge', subcategory: '510 Cartridge', classification: 'Sativa', updated: '2027-01-13T12:10',
    sizes: [{ amount: '1', unit: 'GRAMS', hasPhoto: true, price: '30.00' }],
  },
  {
    id: 'paper-moth-rolling-tray', name: 'Paper Moth Rolling Tray', brand: 'Night Orchard', category: 'Merch', subcategory: 'Rolling Trays', updated: '2027-01-12T15:45',
    sizes: [{ amount: '1', unit: 'EACH', merch: 'One size', hasPhoto: true, price: '15.00', description: 'The Paper Moth Rolling Tray from Night Orchard is printed metal with a raised edge that keeps everything in place. Fun merch for a coffee table.' }],
  },
  {
    id: 'peach-telegraph', name: 'Peach Telegraph', brand: 'Copper Kettle', category: 'Extract', subcategory: 'Live Resin',
    effects: ['Creative'], flavors: ['Peach'], updated: '2027-01-12T10:25',
    sizes: [{ amount: '1', unit: 'GRAMS', hasPhoto: true, price: '45.00', description: 'Peach Telegraph is a hybrid extract from Copper Kettle with a soft peach aroma. Shoppers describe a creative, easygoing mood and a smooth finish.' }],
  },
  {
    id: 'lazy-lighthouse', name: 'Lazy Lighthouse', brand: 'Marble Fox', category: 'Tincture', subcategory: 'Dropper Bottle', classification: 'CBD',
    effects: ['Calm'], updated: '2027-01-11T14:00',
    sizes: [{ amount: '300', unit: 'MILLIGRAMS', hasPhoto: true, price: '40.00', description: 'Lazy Lighthouse by Marble Fox is a calm CBD tincture with a mellow finish.' }],
  },
  {
    id: 'paper-exit-bag', name: 'Paper Exit Bag', brand: 'Paper Kite', category: 'Non-Inv', subcategory: 'Bags', updated: '2027-01-10T09:00',
    sizes: [{ amount: '1', unit: 'EACH', merch: 'One size', price: '0.25' }],
  },
  {
    id: 'pear-lagoon', name: 'Pear Lagoon', brand: 'Slow Tide', category: 'Beverage', subcategory: 'Sparkling Drinks', classification: 'Hybrid',
    effects: ['Happy'], flavors: ['Pear'], isOff: true, updated: '2027-01-08T11:15',
    sizes: [{ amount: '10', unit: 'MILLIGRAMS', hasPhoto: true, price: '6.00', description: 'Pear Lagoon is a sparkling hybrid beverage from Slow Tide.' }],
  },
];

export const HERO = 'sunday-static';

export const ART_OF: Readonly<Record<string, Art>> = {
  Flower: 'jar', Preroll: 'tube', Edible: 'pouch', Cartridge: 'cart', Tincture: 'bottle', Beverage: 'can', Extract: 'jar', Topical: 'jar', Merch: 'tray', 'Non-Inv': 'pouch',
};
const artOf = (category: string): Art => ART_OF[category] ?? 'pouch';

export type Photos = Readonly<Record<string, readonly string[]>>;

const skuOf = (row: SizeRow, id: string): Sku => ({
  ...emptySku(id),
  kind: row.kind,
  merchandiseSize: row.merch ?? '',
  amount: row.amount,
  unit: row.unit,
  count: row.count ?? '1',
  description: row.description ?? '',
  price: row.price,
  isActive: !row.isOff,
});

export const listings: readonly Product[] = ROWS.map((row) => ({
  id: row.id,
  name: row.name,
  brand: row.brand,
  category: row.category,
  subcategory: row.subcategory,
  classification: row.classification ?? '',
  strain: '',
  attributes: { ...noAttributes, Effects: row.effects ?? [], Flavor: row.flavors ?? [] },
  isActive: !row.isOff,
  updated: row.updated,
  skus: row.sizes.map((size, at) => skuOf(size, `${row.id}-${at + 1}`)),
}));

export const startPhotos: Photos = Object.fromEntries(
  ROWS.flatMap((row) => row.sizes.flatMap((size, at) => (size.hasPhoto ? [[`${row.id}-${at + 1}`, [`${artOf(row.category)}-1`]]] : []))),
);

const CHILD_SIZES: ReadonlySet<string> = new Set(ROWS.flatMap((row) => row.sizes.flatMap((size, at) => (size.isChild ? [`${row.id}-${at + 1}`] : []))));

export const newPhoto = (product: Product, photos: readonly string[]) =>
  `${artOf(product.category)}-${Math.max(0, ...photos.map((photo) => Number(photo.split('-')[1]) || 0)) + 1}`;

export const toScoreInput = (product: Product, photos: Photos): ScoreInput => ({
  name: product.name,
  brand: product.brand,
  category: product.category,
  subcategory: product.subcategory,
  classification: product.classification || null,
  effects: product.attributes.Effects,
  flavors: product.attributes.Flavor,
  status: product.isActive ? 'active' : 'inactive',
  sizes: product.skus.map((sku) => ({
    status: sku.isActive ? 'active' : 'inactive',
    is_sample: sku.kind === 'Sample',
    is_promo: sku.kind === 'Promo',
    is_child: CHILD_SIZES.has(sku.id),
    has_photo: (photos[sku.id] ?? []).length > 0,
    description: sku.description || null,
  })),
});
