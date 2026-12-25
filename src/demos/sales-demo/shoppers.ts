import type { SaleOf } from './cart';
import type { ItemId, StoreId } from './data';

export type ShopperId = 'friday' | 'rewards' | 'weight' | 'delivery' | 'social' | 'medical' | 'match' | 'staff';

export interface Twist {
  label: string;
  undo: string;
  change: Partial<SaleOf>;
  profile?: string;
  putBack?: ItemId;
}

export interface Shopper {
  id: ShopperId;
  name: string;
  compactLabel?: string;
  habit: string;
  store: StoreId;
  time: string;
  profile: string;
  sale: SaleOf;
  twist?: Twist;
}

export const STARTING_GRAMS = 7;
export const SCALE = { min: 1, max: 14 };

const inStore = { order: 'in store', weekday: 'Friday', groups: [], visits: 1, isMedical: false } as const;

export const SHOPPERS: Shopper[] = [
  {
    id: 'friday',
    name: 'Miles Calloway',
    habit: 'Fridays, for the smalls',
    store: 'ferry-lane',
    time: '12:40 PM',
    profile: '14 visits',
    sale: { ...inStore, visits: 14, cart: [['smalls', 1], ['preroll', 2], ['papers', 1]] },
    twist: { label: 'Shop on Saturday instead', undo: 'Go back to Friday', change: { weekday: 'Saturday' } },
  },
  {
    id: 'rewards',
    name: 'Vivian Hargrove',
    compactLabel: 'Points',
    habit: 'Always asks about her points',
    store: 'ferry-lane',
    time: '10:15 AM',
    profile: 'Senior, 140 points',
    sale: { ...inStore, groups: ['senior'], visits: 9, cart: [['balm', 1], ['capsules', 1]] },
    twist: {
      label: 'Use her $10 reward instead',
      undo: 'Keep the 10% discount',
      change: { hasReward: true },
      profile: 'Senior, 40 points',
    },
  },
  {
    id: 'weight',
    name: 'Leonard Steele',
    habit: 'Flower from the open jar',
    store: 'lookout-road',
    time: '11:05 AM',
    profile: 'Veteran',
    sale: { ...inStore, groups: ['veteran'], visits: 22, cart: [['haze', STARTING_GRAMS], ['lighter', 1]] },
  },
  {
    id: 'delivery',
    name: 'Preston Campbell',
    habit: 'Orders from his couch',
    store: 'ferry-lane',
    time: '6:20 PM',
    profile: '6 visits',
    sale: { ...inStore, order: 'delivery', visits: 6, cart: [['fox', 1], ['rosin', 1]] },
    twist: {
      label: 'Take out the rosin',
      undo: 'Put the rosin back in',
      change: { cart: [['fox', 1]] },
      putBack: 'rosin',
    },
  },
  {
    id: 'social',
    name: 'Chelsea Johnson',
    habit: 'First visit, game night',
    store: 'lookout-road',
    time: '4:30 PM',
    profile: 'First visit',
    sale: { ...inStore, visits: 0, cart: [['cherry', 1], ['peach', 1], ['soda', 2]] },
    twist: {
      label: 'Take out one pack of gummies',
      undo: 'Put the gummies back in',
      change: { cart: [['cherry', 1], ['soda', 2]] },
      putBack: 'peach',
    },
  },
  {
    id: 'medical',
    name: 'Vivian Hargrove',
    compactLabel: 'Card',
    habit: 'A medical card and a coupon',
    store: 'lookout-road',
    time: '2:10 PM',
    profile: 'Medical card',
    sale: { ...inStore, isMedical: true, visits: 11, hasCoupon: true, cart: [['softgels', 1], ['drops', 1]] },
    twist: {
      label: 'Try it without her card',
      undo: 'Show her medical card',
      change: { isMedical: false },
      profile: 'No medical card',
    },
  },
  {
    id: 'match',
    name: 'Michael Alexander',
    habit: 'Two profiles, one phone',
    store: 'ferry-lane',
    time: '5:05 PM',
    profile: 'New online account',
    sale: { ...inStore, order: 'pickup', visits: 0, cart: [['fog', 1], ['battery', 1]] },
    twist: {
      label: 'Match his two profiles',
      undo: 'Undo the match',
      change: { visits: 5, groups: ['senior'] },
      profile: 'Senior, 5 visits',
    },
  },
  {
    id: 'staff',
    name: 'Roxy Monroe',
    habit: 'Shops after the shift',
    store: 'lookout-road',
    time: '7:30 PM',
    profile: 'Team member',
    sale: { ...inStore, groups: ['team'], visits: 40, cart: [['porch', 1], ['tote', 1]] },
    twist: {
      label: 'Leave the team group',
      undo: 'Join the team group again',
      change: { groups: [] },
      profile: '40 visits',
    },
  },
];

export const shopperOf = (id: ShopperId): Shopper => SHOPPERS.find((shopper) => shopper.id === id)!;
