import type { Table } from './types';

export const products: Table = {
  columns: ['product_id', 'product_name', 'brand_id', 'category', 'size', 'status', 'deleted_on'],
  rows: [
    [101, 'Velvet Canoe', 1, 'Flower', '3.5g', 'active', null],
    [102, 'Plum Gummies', 3, 'Edible', '10pk', 'active', null],
    [103, 'Static Plum', 2, 'Preroll', '1g', 'inactive', null],
    [104, 'Grape Zeppelin', 4, 'Vape', '0.5g', 'active', null],
    [105, 'House Lighter', null, 'Merch', 'one size', 'active', null],
    [106, 'Sleep Drops', 3, 'Tincture', '1oz', 'active', '2026-03-02'],
    [107, 'Twiggy Lane', 1, 'Flower', '1g', 'active', null],
    [108, 'Canvas Tote', null, 'Merch', 'one size', 'inactive', null],
  ],
};
