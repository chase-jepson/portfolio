export type StoreColumn = 'name' | 'miles' | 'items' | 'index';
export type LineColumn = 'key' | 'matched' | 'yours' | 'market' | 'gap' | 'typical';
export type SizeColumn = 'category' | 'size' | 'stores' | 'gap';

export interface Explorer {
  search: string;
  line: string;
  store: string;
  position: string;
  cap: string;
  sort: string;
  page: number;
  open: string;
}
export interface State {
  isFull: boolean;
  isTaxedIn: boolean;
  stores: { column: StoreColumn; isUp: boolean; isAll: boolean };
  lines: { isSizes: boolean; category: string; column: LineColumn; isUp: boolean; sizeColumn: SizeColumn; isSizeUp: boolean; open: string };
  isLow: boolean;
  explorer: Explorer;
  low: { cap: string; store: string };
}
export const ALL_PRODUCTS: Explorer = { search: '', line: '', store: '', position: '', cap: '', sort: 'name', page: 0, open: '' };
export const START: State = {
  isFull: false,
  isTaxedIn: true,
  stores: { column: 'name', isUp: true, isAll: false },
  lines: { isSizes: false, category: '', column: 'key', isUp: true, sizeColumn: 'category', isSizeUp: true, open: '' },
  isLow: false,
  explorer: ALL_PRODUCTS,
  low: { cap: '10', store: '' },
};
