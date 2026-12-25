import { YEAR, dayOf } from './days';

export type ShopType = 'new' | 'existing';
export type PerType<T = number> = Record<ShopType, T>;

export interface Store {
  type: ShopType;
  signed: string;
  promised?: string;
  live?: string;
  failed?: string;
  liveLater?: string;
  deliveryOnly?: boolean;
}

export interface StoreFile {
  asOf: string;
  goalByQuarter: number[];
  medianDaysToLaunch: PerType;
  stores: Store[];
}

export type Known = 'dated' | 'undated' | 'signedLater';

export interface Model {
  today: number;
  goalByQuarter: number[];
  liveDays: number[];
  promised: [day: number, type: ShopType][];
  openStores: number;
  undatedStores: number;
  history: PerType<{ signed: number; launched: number }>;
  rates: PerType;
  medianDaysToLaunch: PerType;
  gap: number;
  laterLaunches: [day: number, known: Known][];
  signedLater: PerType;
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const isThisYear = (date?: string) => date?.startsWith(`${YEAR}-`) ?? false;

function perType<T>(valueOf: (type: ShopType) => T): PerType<T> {
  return { new: valueOf('new'), existing: valueOf('existing') };
}

function lastYearOf(stores: Store[], type: ShopType) {
  const signed = stores.filter((store) => store.type === type && store.signed.startsWith(`${YEAR - 1}-`));
  return { signed: signed.length, launched: signed.filter((store) => store.live).length };
}

export function buildModel({ asOf, goalByQuarter, medianDaysToLaunch, stores: everyStore }: StoreFile): Model {
  const stores = everyStore.filter((store) => !store.deliveryOnly);
  const open = stores.filter(
    (store) => store.signed <= asOf && !store.live && !(store.failed && store.failed <= asOf),
  );
  const dated = open.filter((store) => isThisYear(store.promised));
  const live = stores.filter((store) => isThisYear(store.live));
  const signedLater = stores.filter((store) => store.signed > asOf);

  const history = perType((type) => lastYearOf(stores, type));
  const rates = perType((type) => history[type].launched / history[type].signed);
  const forecast = live.length + sum(dated.map((store) => rates[store.type]));

  const knownAbout = (store: Store): Known => {
    if (store.signed > asOf) return 'signedLater';
    return store.promised ? 'dated' : 'undated';
  };
  const byDay = (a: [number, unknown], b: [number, unknown]) => a[0] - b[0];

  return {
    today: dayOf(asOf),
    goalByQuarter,
    liveDays: live.map((store) => dayOf(store.live!)).toSorted((a, b) => a - b),
    promised: dated.map((store): [number, ShopType] => [dayOf(store.promised!), store.type]).toSorted(byDay),
    openStores: open.length,
    undatedStores: open.filter((store) => !store.promised).length,
    history,
    rates,
    medianDaysToLaunch,
    gap: sum(goalByQuarter) - forecast,
    laterLaunches: stores
      .filter((store) => store.liveLater)
      .map((store): [number, Known] => [dayOf(store.liveLater!), knownAbout(store)])
      .toSorted(byDay),
    signedLater: perType((type) => signedLater.filter((store) => store.type === type).length),
  };
}
