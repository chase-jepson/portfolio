import data from '../data/stores.json';
import { nameKey } from './check-rows';
import { findTerms } from './terms';
import type { Distributor, Store } from './types';

export const TODAY = data.today;
export const ORGANIZATION = data.organization;

export const freshStores = (): Store[] => data.stores as Store[];

const changed = (stores: readonly Store[], id: string, change: (store: Store) => Store) => stores.map((store) => (store.id === id ? change(store) : store));

export const addTerm = (stores: readonly Store[], storeId: string, term: string): Store[] =>
  changed(stores, storeId, (store) => (findTerms(store.terms, term).length > 0 ? store : { ...store, terms: [...store.terms, term] }));

export const replaceStore = (stores: readonly Store[], next: Store): Store[] => changed(stores, next.id, () => next);

export const editDistributor = (stores: readonly Store[], storeId: string, distributorId: string, edit: Partial<Distributor>): Store[] =>
  changed(stores, storeId, (store) => ({
    ...store,
    distributors: store.distributors.map((distributor) => (distributor.id === distributorId ? { ...distributor, ...edit } : distributor)),
  }));

export const findByName = (store: Store, name: string) => store.distributors.filter((distributor) => nameKey(distributor.name) === nameKey(name));
