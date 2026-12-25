import type { Listing } from '../market/menus';
import { sliceOf, type Slice } from './counts';
import type { ProductFilter } from './popular';

export type Column = 'name' | 'miles' | 'items' | 'categories' | 'brands';
export interface MarketView {
  column: Column;
  isUp: boolean;
  isAll: boolean;
}
export interface TypesView {
  isTypes: boolean;
  category: string;
}
export interface PopularView extends ProductFilter {
  isProducts: boolean;
  page: number;
  isOpen: boolean;
}
export interface ListView {
  title: string;
  context: string;
  listings: readonly Listing[];
  stores?: readonly string[];
  search: string;
  store: string;
  page: number;
}

export interface State {
  market: MarketView;
  types: TypesView;
  slice: Slice;
  popular: PopularView;
  list: ListView | null;
}

export const START: State = {
  market: { column: 'name', isUp: true, isAll: true },
  types: { isTypes: false, category: 'Flower' },
  slice: sliceOf('Flower'),
  popular: { isProducts: false, search: '', brand: '', category: '', yours: '', page: 0, isOpen: false },
  list: null,
};
