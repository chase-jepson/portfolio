import { activePrices, demoTime } from '../product-catalog/format';
import type { Product } from '../product-catalog/types';
import type { CardState } from './Badge';
import { HERO, listings, startPhotos, toScoreInput, type Photos } from './listings';
import { scoreListing, type Result } from './score';

export type View = 'catalog' | 'data';

export interface Drawer {
  draft: Product;
  photos: Photos;
  section: string;
  skuId: string;
  question?: { next?: string };
}

export interface State {
  view: View;
  products: readonly Product[];
  photos: Photos;
  drawer?: Drawer;
  card: CardState;
  savingId?: string;
}

export type Action =
  | { type: 'view'; view: View }
  | { type: 'open'; id: string }
  | { type: 'edit'; draft: Product }
  | { type: 'photos'; skuId: string; photos: readonly string[] }
  | { type: 'section'; id: string }
  | { type: 'sku'; id: string }
  | { type: 'save'; minutes: number; andClose?: boolean }
  | { type: 'saved' }
  | { type: 'close' }
  | { type: 'discard' }
  | { type: 'stay' }
  | { type: 'card'; card: CardState }
  | { type: 'start-over' };

export const startState: State = { view: 'catalog', products: listings, photos: startPhotos, card: 'closed' };

const byId = (products: readonly Product[], id: string) => products.find((product) => product.id === id);
const photosOf = (photos: Photos, product: Product): Photos =>
  Object.fromEntries(product.skus.flatMap((sku) => (photos[sku.id]?.length ? [[sku.id, photos[sku.id]!]] : [])));
const open = (product: Product, photos: Photos): Drawer => ({ draft: product, photos: photosOf(photos, product), section: 'product', skuId: product.skus[0]!.id });

export const resultOf = (product: Product, photos: Photos): Result => scoreListing(toScoreInput(product, photos));

export function heroNow({ products, photos, drawer }: State): { product: Product; photos: Photos } {
  if (drawer?.draft.id === HERO) return { product: drawer.draft, photos: drawer.photos };
  return { product: byId(products, HERO)!, photos };
}

export function hasChanges({ products, photos, drawer }: State): boolean {
  if (!drawer) return false;
  const saved = byId(products, drawer.draft.id)!;
  return JSON.stringify(saved) !== JSON.stringify(drawer.draft) || JSON.stringify(photosOf(photos, saved)) !== JSON.stringify(photosOf(drawer.photos, drawer.draft));
}

function save(state: State, minutes: number): State {
  const { drawer } = state;
  if (!drawer) return state;
  const saved = { ...activePrices(drawer.draft), updated: demoTime(minutes) };
  const others = Object.fromEntries(Object.entries(state.photos).filter(([skuId]) => !saved.skus.some((sku) => sku.id === skuId)));
  return {
    ...state,
    products: [saved, ...state.products.filter(({ id }) => id !== saved.id)],
    photos: { ...others, ...drawer.photos },
    drawer: { ...drawer, draft: saved, question: undefined },
    savingId: saved.id,
  };
}

function goTo(state: State, next?: string): State {
  const product = next ? byId(state.products, next) : undefined;
  return { ...state, drawer: product && open(product, state.photos), card: 'closed' };
}

const leave = (state: State, next?: string): State =>
  state.drawer && hasChanges(state) ? { ...state, drawer: { ...state.drawer, question: { next } }, card: 'closed' } : goTo(state, next);

export function reduce(state: State, action: Action): State {
  const { drawer } = state;
  const edit = (part: Partial<Drawer>): State => (drawer ? { ...state, drawer: { ...drawer, ...part } } : state);

  switch (action.type) {
    case 'view': return { ...state, view: action.view };
    case 'open': return drawer?.draft.id === action.id ? state : leave(state, action.id);
    case 'edit': return edit({ draft: action.draft });
    case 'photos': return drawer ? edit({ photos: { ...drawer.photos, [action.skuId]: action.photos } }) : state;
    case 'section': return edit({ section: action.id });
    case 'sku': return edit({ skuId: action.id });
    case 'save': {
      const saved = save(state, action.minutes);
      return action.andClose ? goTo(saved, drawer?.question?.next) : saved;
    }
    case 'saved': return { ...state, savingId: undefined };
    case 'close': return leave(state);
    case 'discard': return goTo(state, drawer?.question?.next);
    case 'stay': return edit({ question: undefined });
    case 'card': return { ...state, card: action.card };
    case 'start-over': return { ...startState, view: state.view };
  }
}
