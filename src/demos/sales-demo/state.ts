import { ringUp, type Receipt, type SaleOf } from './cart';
import type { StoreId } from './data';
import { STARTING_GRAMS, shopperOf, type ShopperId } from './shoppers';

export interface State {
  who: ShopperId;
  store: StoreId;
  isTwisted: boolean;
  grams: number;
  hasCompared: boolean;
}

export type Action =
  | { do: 'pick'; who: ShopperId }
  | { do: 'switch'; store: StoreId }
  | { do: 'twist' }
  | { do: 'weigh'; grams: number };

const fresh = (who: ShopperId): State => ({
  who,
  store: shopperOf(who).store,
  isTwisted: false,
  grams: STARTING_GRAMS,
  hasCompared: false,
});

export const START: State = fresh('friday');

export function next(state: State, action: Action): State {
  if (action.do === 'pick') return fresh(action.who);
  if (action.do === 'switch') return { ...state, store: action.store, hasCompared: true };
  if (action.do === 'weigh') return { ...state, grams: action.grams };
  return { ...state, isTwisted: !state.isTwisted };
}

export function saleNow({ who, isTwisted, grams }: State): SaleOf {
  const { sale, twist } = shopperOf(who);
  if (who === 'weight') return { ...sale, cart: sale.cart.map((line) => (line[0] === 'haze' ? ['haze', grams] : line)) };
  return isTwisted ? { ...sale, ...twist?.change } : sale;
}

export const receiptNow = (state: State, store = state.store): Receipt => ringUp(saleNow(state), store);
