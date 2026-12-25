import type { Filter } from './listings';

export interface Panel {
  list: string;
  category: string;
  title: string;
  search: string;
  page: number;
  product: string;
}
export interface State {
  store: string;
  filter: Filter;
  page: number;
  panel: Panel | null;
}
export const NO_FILTER: Filter = { tab: 'all', isAll: false, search: '', category: '', finding: '', stock: '', sort: 'priority' };
export const START: State = { store: '', filter: NO_FILTER, page: 0, panel: null };
