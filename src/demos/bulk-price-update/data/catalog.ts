import type { Catalog, Product, Sku } from '../logic/catalog';

type Extra = Partial<Pick<Sku, 'kind' | 'status' | 'stores'>>;

const sku = (id: string, size: string, amount: string, uom: string, base: number | null, extra: Extra = {}) => ({
  id, size, amount, uom, base, kind: 'regular' as const, status: 'active' as const, stores: {}, ...extra,
});

type Draft = Omit<Product, 'skus'> & { skus: ReturnType<typeof sku>[] };

const PRODUCTS: Draft[] = [
  { id: 'PRD-1001', name: 'Lemon Static', brand: 'Quillbright', category: 'Flower', subcategory: 'Pre-Pack', classification: 'Sativa', tier: null, skus: [
    sku('SKU-2001', '3.5 g', '3.5', 'grams', 3000),
    sku('SKU-2002', '7 g', '7', 'grams', 5500),
    sku('SKU-2003', '14 g', '14', 'grams', 10000, { stores: { 'Weir Street': 9500 } }),
    sku('SKU-2004', '28 g', '28', 'grams', 18000),
  ] },
  { id: 'PRD-1002', name: 'Midnight Orchard', brand: 'Quillbright', category: 'Flower', subcategory: 'Pre-Pack', classification: 'Indica', tier: 'Everyday Flower', skus: [
    sku('SKU-2005', '3.5 g', '3.5', 'grams', null),
    sku('SKU-2006', '7 g', '7', 'grams', null),
    sku('SKU-2007', '14 g', '14', 'grams', null),
  ] },
  { id: 'PRD-1003', name: 'Harbor Fog', brand: 'Tidewhistle', category: 'Cartridge', subcategory: '510 Thread', classification: 'Hybrid', tier: null, skus: [
    sku('SKU-2008', '0.5 g', '0.5', 'grams', 2500),
    sku('SKU-2009', '1 g', '1', 'grams', 4500, { stores: { 'Lookout Road': 4000 } }),
  ] },
  { id: 'PRD-1004', name: 'Sour Cherry Gummies', brand: 'Little Comet', category: 'Edible', subcategory: 'Gummy', classification: 'Hybrid', tier: null, skus: [
    sku('SKU-2010', '100 mg', '100', 'milligrams', 1800),
    sku('SKU-2011', '200 mg', '200', 'milligrams', 3000),
    sku('SKU-2012', '100 mg - Sample', '100', 'milligrams', 1, { kind: 'sample' }),
  ] },
  { id: 'PRD-1005', name: 'Peach Fizz Gummies', brand: 'Little Comet', category: 'Edible', subcategory: 'Gummy', classification: 'Sativa', tier: null, skus: [
    sku('SKU-2013', '100 mg', '100', 'milligrams', 1800),
    sku('SKU-2014', '200 mg', '200', 'milligrams', 3000),
  ] },
  { id: 'PRD-1006', name: 'Campfire Pre-Roll', brand: 'Ember Acre', category: 'Preroll', subcategory: 'Single', classification: 'Hybrid', tier: 'House Pre-Roll', skus: [
    sku('SKU-2015', '1 g', '1', 'grams', null),
    sku('SKU-2016', '2 g', '2', 'grams', null),
  ] },
  { id: 'PRD-1007', name: 'Copper Kettle Live Resin', brand: 'Copper Kettle', category: 'Extract', subcategory: 'Live Resin', classification: 'Hybrid', tier: null, skus: [
    sku('SKU-2017', '1 g', '1', 'grams', 4000, { stores: { 'Ferry Lane': 4200, 'Weir Street': 3800 } }),
  ] },
  { id: 'PRD-1008', name: 'Amber Pane Shatter', brand: 'Copper Kettle', category: 'Extract', subcategory: 'Shatter', classification: 'Sativa', tier: null, skus: [
    sku('SKU-2018', '1 g', '1', 'grams', 2200),
    sku('SKU-2019', '0.5 g', '0.5', 'grams', 1200),
  ] },
  { id: 'PRD-1009', name: 'Open Jar Haze', brand: 'Marrow & Moss', category: 'Flower', subcategory: 'Sold by Weight', classification: 'Sativa', tier: 'Glass Jar', isSoldByWeight: true, skus: [
    sku('SKU-2020', '1 g', '1', 'grams', null),
  ] },
  { id: 'PRD-1010', name: 'Night Market Tincture', brand: 'Night Market', category: 'Tincture', subcategory: 'Dropper', classification: 'Hybrid', tier: null, skus: [
    sku('SKU-2021', '500 mg', '500', 'milligrams', 3500),
    sku('SKU-2022', '1000 mg', '1000', 'milligrams', 6000, { stores: { 'Weir Street': 6400 } }),
  ] },
  { id: 'PRD-1011', name: 'Slow Tide Balm', brand: 'Slow Tide', category: 'Topical', subcategory: 'Balm', classification: 'Hybrid', tier: null, skus: [
    sku('SKU-2023', '250 mg', '250', 'milligrams', 2800),
    sku('SKU-2024', '500 mg', '500', 'milligrams', 4400),
  ] },
  { id: 'PRD-1012', name: 'Wickerby House Pre-Roll', brand: 'Wickerby', category: 'Preroll', subcategory: 'Single', classification: 'Hybrid', tier: null, skus: [
    sku('SKU-2025', '1 g', '1', 'grams', 1000),
    sku('SKU-2026', '1.5 g', '1.5', 'grams', 1400),
  ] },
  { id: 'PRD-1013', name: 'Velvet Porch', brand: 'Marrow & Moss', category: 'Flower', subcategory: 'Pre-Pack', classification: 'Indica', tier: 'Summer Special', skus: [
    sku('SKU-2027', '3.5 g', '3.5', 'grams', null),
    sku('SKU-2028', '7 g', '7', 'grams', null),
  ] },
  { id: 'PRD-1014', name: 'Northlight', brand: 'Tidewhistle', category: 'Cartridge', subcategory: '510 Thread', classification: 'Indica', tier: null, skus: [
    sku('SKU-2029', '1 g', '1', 'grams', 5000),
    sku('SKU-2030', '0.5 g', '0.5', 'grams', 2800),
    sku('SKU-2031', '1 g - Promo', '1', 'grams', 100, { kind: 'promo' }),
  ] },
  { id: 'PRD-1015', name: 'Canvas Tote', brand: 'Counter Goods', category: 'Merch', subcategory: 'Bag', classification: '', tier: null, skus: [
    sku('SKU-2032', 'One Size', '1', 'each', 2000),
    sku('SKU-2033', 'Large', '1', 'each', 2400, { status: 'inactive' }),
  ] },
  { id: 'PRD-1016', name: 'Ginger Spark Soda', brand: 'Night Market', category: 'Beverage', subcategory: 'Soda', classification: 'Hybrid', tier: null, skus: [
    sku('SKU-2034', '10 mg', '10', 'milligrams', 600),
    sku('SKU-2035', '20 mg', '20', 'milligrams', 900),
    sku('SKU-2036', '100 mg', '100', 'milligrams', 2200, { stores: { 'Lookout Road': 2100 } }),
  ] },
  { id: 'PRD-1017', name: 'Quiet Hour Capsules', brand: 'Slow Tide', category: 'Pill', subcategory: 'Capsule', classification: 'Indica', tier: null, skus: [
    sku('SKU-2037', '100 mg', '100', 'milligrams', 2400),
    sku('SKU-2038', '300 mg', '300', 'milligrams', 5800),
    sku('SKU-2039', '100 mg - Promo', '100', 'milligrams', 100, { kind: 'promo' }),
  ] },
];

export const CATALOG: Catalog = {
  stores: ['Ferry Lane', 'Lookout Road', 'Weir Street'],
  tiers: [
    { name: 'Everyday Flower', isActive: true },
    { name: 'Top Shelf Flower', isActive: true },
    { name: 'House Pre-Roll', isActive: true },
    { name: 'Two for Eighty', isActive: true },
    { name: 'Glass Jar', isActive: true, isBulk: true },
    { name: 'Summer Special', isActive: true },
    { name: 'Old Clearance', isActive: false },
  ],
  products: PRODUCTS.map((product) => ({
    ...product,
    skus: product.skus.map((each) => ({ ...each, name: `${product.name} - ${each.size}` })),
  })),
};
