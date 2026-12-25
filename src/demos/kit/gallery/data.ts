export interface Product {
  id: string;
  name: string;
  brand: string;
  category: string;
  subcategory: string;
  type: string;
  sizes: readonly string[];
  low: number;
  high: number;
  hasStorePrice?: boolean;
  updated: string;
}

const product = (id: string, name: string, brand: string, category: string, subcategory: string, type: string, sizes: string, low: number, high: number, updated: string): Product => ({
  id, name, brand, category, subcategory, type, sizes: sizes.split(', '), low, high, updated,
});

export const products: readonly Product[] = [
  product('p1', 'Lemon Static', 'Quillbright', 'Flower', 'Pre-Pack', 'Sativa', '3.5 g, 7 g, 14 g, 28 g', 30, 180, '2027-01-15T09:12'),
  { ...product('p2', 'Ginger Spark Soda', 'Night Market', 'Beverage', 'Soda', 'Hybrid', '10 mg, 20 mg, 100 mg', 6, 22, '2027-01-15T09:05'), hasStorePrice: true },
  product('p3', 'Gravel Fox', 'Quillbright', 'Flower', 'Pre-Pack', 'Hybrid', '3.5 g', 50, 50, '2027-01-14T16:40'),
  product('p4', 'Harbor Fog', 'Tidewhistle', 'Cartridge', '510 Thread', 'Hybrid', '0.5 g, 1 g', 25, 45, '2027-01-14T14:18'),
  product('p5', 'Milk Chocolate Moon', 'Little Comet', 'Edible', 'Chocolate', 'Hybrid', '100 mg', 20, 20, '2027-01-14T11:30'),
  product('p6', 'Campfire Pre-Roll', 'Ember Acre', 'Preroll', 'Single', 'Hybrid', '1 g, 2 g (2 x 1 g)', 9, 16, '2027-01-13T15:02'),
  product('p7', 'Slow Tide Balm', 'Slow Tide', 'Topical', 'Balm', 'Hybrid', '250 mg, 500 mg', 28, 44, '2027-01-13T10:47'),
  product('p8', 'First Press Rosin', 'Copper Kettle', 'Extract', 'Rosin', 'Indica', '1 g', 60, 60, '2027-01-12T17:21'),
  product('p9', 'Quiet Hour Capsules', 'Slow Tide', 'Pill', 'Capsule', 'Indica', '100 mg, 300 mg', 24, 58, '2027-01-12T13:15'),
  product('p10', 'Velvet Porch', 'Marrow & Moss', 'Flower', 'Pre-Pack', 'Indica', '3.5 g, 7 g', 28, 50, '2027-01-11T09:33'),
  product('p11', 'Orchard Haze', 'Marrow & Moss', 'Flower', 'Bulk', 'Sativa', '28 g', 95, 95, '2027-01-11T09:20'),
  product('p12', 'Sour Comet Gummies', 'Little Comet', 'Edible', 'Gummy', 'Hybrid', '100 mg - 10 Pack', 18, 18, '2027-01-10T18:05'),
  product('p13', 'Copper Kettle Batter', 'Copper Kettle', 'Extract', 'Batter', 'Hybrid', '1 g', 40, 40, '2027-01-10T12:44'),
  product('p14', 'Night Market Tonic', 'Night Market', 'Beverage', 'Tonic', 'Indica', '5 mg, 10 mg', 5, 8, '2027-01-09T08:50'),
];

export interface Brand {
  id: string;
  name: string;
  products: number;
  isCurated: boolean;
  website: string;
  description: string;
}

export const brands: readonly Brand[] = [
  { id: 'b1', name: 'Copper Kettle', products: 12, isCurated: true, website: 'copperkettle.example', description: 'Small-batch rosin and batter, pressed the day it is picked.' },
  { id: 'b2', name: 'Copper Ketle', products: 2, isCurated: false, website: '', description: '' },
  { id: 'b3', name: 'Ember Acre', products: 31, isCurated: true, website: 'emberacre.example', description: 'Pre-rolls from one family farm, in tins that you can fill again.' },
  { id: 'b4', name: 'Little Comet', products: 24, isCurated: true, website: 'littlecomet.example', description: 'Gummies, chocolate, and mints with a space theme.' },
  { id: 'b5', name: 'Quillbright', products: 47, isCurated: true, website: 'quillbright.example', description: 'Indoor flower in sealed jars, with the harvest date on the lid.' },
];

export const history = [
  { id: 'h1', when: '15 January 2027, 09:12 AM', who: 'Tamsin Rook', what: '3.5 g SKU updated', changes: ['Base Price was updated from $28 to $30'] },
  { id: 'h2', when: '12 January 2027, 04:30 PM', who: 'Tamsin Rook', what: 'Product updated', changes: ['Subcategory was updated from Pre Pack to Pre-Pack'] },
  { id: 'h3', when: '4 January 2027, 10:20 AM', who: 'Ivo Marsh', what: 'Product created', changes: ['Brand was set to Quillbright'] },
];
