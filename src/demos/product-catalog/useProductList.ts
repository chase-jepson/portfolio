import { useState } from 'preact/hooks';
import { pageOf } from '../kit/logic/pages';
import type { Sort } from '../kit/logic/sort';
import { findProducts, optionsOf, sortProducts, type Chosen, type FilterName } from './list';
import type { Product } from './types';

const NEWEST_FIRST: Sort = { key: 'updated', direction: 'descending' };

interface ListOptions {
  pageSize: number;
  startStatus?: string;
}

export function useProductList(products: readonly Product[], { pageSize, startStatus }: ListOptions) {
  const start: Chosen = startStatus ? { Status: [startStatus] } : {};
  const [chosen, setChosen] = useState<Chosen>(start);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState(NEWEST_FIRST);
  const [page, setPage] = useState(1);
  const found = findProducts(products, chosen, query);
  const applied = (Object.entries(chosen) as [FilterName, readonly string[]][]).flatMap(([filter, options]) => options.map((option) => ({ filter, option })));

  return {
    ...pageOf(sortProducts(found, sort), page, pageSize),
    found: found.length,
    chosen,
    applied,
    query,
    sort,
    isAtStart: applied.length === (startStatus ? 1 : 0) && (!startStatus || chosen.Status?.[0] === startStatus),
    optionsOf: (filter: FilterName) => optionsOf(products, filter),
    choose(filter: FilterName, options: readonly string[]) {
      setChosen({ ...chosen, [filter]: options });
      setPage(1);
    },
    search(text: string) {
      setQuery(text);
      setPage(1);
    },
    setSort,
    setPage,
    reset() {
      setChosen(start);
      setPage(1);
    },
    clear() {
      setChosen({});
      setPage(1);
    },
  };
}

export type ProductListState = ReturnType<typeof useProductList>;
