import { activePrices, demoTime } from '../product-catalog/format';
import { changesBetween, changesOfNew, type Entry } from '../product-catalog/history';
import { emptyProduct, products as startProducts } from '../product-catalog/products';
import type { Product } from '../product-catalog/types';
import type { Version } from './export/columns';
import { choosePreset, startExport, type ExportState } from './export/state';
import { seedEntries } from './log';

export type Feature = 'export' | 'log' | 'drawer';

export const HERO = 'lemon-static';
const VISITOR = 'You';

interface Drawer {
  draft: Product;
  isNew: boolean;
  section: string;
  skuId: string;
  question?: Question;
}

interface Question {
  next?: string;
  feature?: Feature;
  version?: Version;
}

export interface State {
  feature: Feature;
  version: Version;
  products: readonly Product[];
  entries: Readonly<Record<string, readonly Entry[]>>;
  isExportOpen: boolean;
  export: ExportState;
  drawer?: Drawer;
  isLogOpen: boolean;
}

export type Action =
  | { type: 'show'; feature?: Feature; version?: Version }
  | { type: 'open-export' }
  | { type: 'close-export' }
  | { type: 'change-export'; change: (state: ExportState) => ExportState }
  | { type: 'open-product'; id: string }
  | { type: 'add-product' }
  | { type: 'copy-product' }
  | { type: 'edit'; draft: Product }
  | { type: 'section'; id: string }
  | { type: 'sku'; id: string }
  | { type: 'save'; minutes: number; andClose?: boolean }
  | { type: 'close-drawer' }
  | { type: 'discard' }
  | { type: 'stay' }
  | { type: 'open-log' }
  | { type: 'close-log' };

const open = (product: Product, isNew = false): Drawer => ({ draft: product, isNew, section: 'product', skuId: product.skus[0]!.id });
const byId = (products: readonly Product[], id: string) => products.find((product) => product.id === id);

export const startState: State = {
  feature: 'export', version: 'first', products: startProducts, entries: {}, isExportOpen: true, export: startExport, isLogOpen: false,
};

export function hasChanges({ products, drawer }: State): boolean {
  if (!drawer) return false;
  return drawer.isNew || JSON.stringify(byId(products, drawer.draft.id)) !== JSON.stringify(drawer.draft);
}

export const entriesOf = (state: State, product: Product): readonly Entry[] => [
  ...(state.entries[product.id] ?? []),
  ...(byId(startProducts, product.id) ? seedEntries(byId(startProducts, product.id)!) : []),
];

const drawsDrawer = (version: Version, feature: Feature) => version === 'shipped' || feature === 'drawer';

const turnTo = (state: State, version: Version): State =>
  version === state.version ? state : { ...state, version, export: choosePreset(state.export, state.export.preset, version) };

function showFeature(state: State, feature: Feature): State {
  const hero = byId(state.products, HERO)!;
  const base = { ...state, feature, isExportOpen: false, isLogOpen: false, drawer: undefined };
  if (feature === 'export') return { ...base, isExportOpen: true, export: startExport };
  return { ...base, drawer: open(hero), isLogOpen: feature === 'log' };
}

function save(state: State, minutes: number): State {
  const drawer = state.drawer;
  if (!drawer) return state;
  const when = demoTime(minutes);
  const draft = activePrices(drawer.draft);
  const before = byId(state.products, draft.id);
  const groups = before ? changesBetween(before, draft) : changesOfNew(draft);
  const saved = { ...draft, updated: when };
  const mine = state.entries[draft.id] ?? [];
  return {
    ...state,
    products: [saved, ...state.products.filter(({ id }) => id !== draft.id)],
    entries: { ...state.entries, [draft.id]: groups.length > 0 ? [{ id: `${draft.id}-mine-${mine.length + 1}`, when, who: VISITOR, groups }, ...mine] : mine },
    drawer: { ...drawer, draft: saved, isNew: false, question: undefined },
  };
}

const NEW_PRODUCT = '+';
const nextNumber = (products: readonly Product[]) => products.length + 1;

function goTo(state: State, next?: string): State {
  const product = next && byId(state.products, next);
  const drawer = next === NEW_PRODUCT ? open(emptyProduct(`new-${nextNumber(state.products)}`), true) : product ? open(product) : undefined;
  return { ...state, drawer, isLogOpen: false };
}

const ask = (state: State, question: Question): State => (state.drawer ? { ...state, drawer: { ...state.drawer, question } } : state);

const leave = (state: State, next?: string): State => (hasChanges(state) ? ask(state, { next }) : goTo(state, next));

function settle(state: State): State {
  const { drawer } = state;
  const listed = drawer && byId(state.products, drawer.draft.id);
  if (!listed) return goTo(state);
  const skuId = listed.skus.some(({ id }) => id === drawer.skuId) ? drawer.skuId : listed.skus[0]!.id;
  return { ...state, drawer: { ...drawer, draft: listed, isNew: false, skuId, question: undefined } };
}

function goOn(state: State, question?: Question): State {
  if (question?.feature) return showFeature(turnTo(state, question.version ?? state.version), question.feature);
  if (question?.version) return turnTo(settle(state), question.version);
  return goTo(state, question?.next);
}

const isBlank = ({ drawer }: State) => !!drawer?.isNew && JSON.stringify(drawer.draft) === JSON.stringify(emptyProduct(drawer.draft.id));

function showVersion(state: State, version: Version): State {
  if (version === state.version || drawsDrawer(version, state.feature) || !hasChanges(state)) return turnTo(state, version);
  return isBlank(state) ? turnTo(goTo(state), version) : ask(state, { version });
}

function copyOf(product: Product, id: string): Product {
  return { ...product, id, name: `${product.name} (Copy)`, skus: product.skus.map((sku, index) => ({ ...sku, id: `${id}-${index + 1}`, barcodes: [''], externalId: '' })) };
}

export function reduce(state: State, action: Action): State {
  const { drawer } = state;
  const edit = (part: Partial<Drawer>): State => (drawer ? { ...state, drawer: { ...drawer, ...part } } : state);

  switch (action.type) {
    case 'show': {
      const version = action.version ?? state.version;
      if (!action.feature || action.feature === state.feature) return showVersion(state, version);
      if (hasChanges(state) && !isBlank(state)) return ask(state, { feature: action.feature, version: action.version });
      return showFeature(turnTo(state, version), action.feature);
    }
    case 'open-export': return { ...state, isExportOpen: true, export: startExport };
    case 'close-export': return { ...state, isExportOpen: false };
    case 'change-export': return { ...state, export: action.change(state.export) };
    case 'open-product': return drawer?.draft.id === action.id ? state : leave(state, action.id);
    case 'add-product': return leave(state, NEW_PRODUCT);
    case 'copy-product': return drawer ? { ...state, drawer: open(copyOf(drawer.draft, `copy-${nextNumber(state.products)}`), true) } : state;
    case 'edit': return edit({ draft: action.draft });
    case 'section': return edit({ section: action.id });
    case 'sku': return edit({ skuId: action.id });
    case 'save': {
      const saved = save(state, action.minutes);
      return action.andClose ? goOn(saved, drawer?.question) : saved;
    }
    case 'close-drawer': return leave(state);
    case 'discard': return goOn(state, drawer?.question);
    case 'stay': return edit({ question: undefined });
    case 'open-log': return { ...state, isLogOpen: true };
    case 'close-log': return { ...state, isLogOpen: false };
  }
}
