import { describe, expect, test } from 'vitest';
import { ringUp, type Block, type SaleOf } from '../../src/demos/sales-demo/cart';
import type { StoreId } from '../../src/demos/sales-demo/data';
import { SHOPPERS, shopperOf, type ShopperId } from '../../src/demos/sales-demo/shoppers';

const FERRY = 'ferry-lane';
const LOOKOUT = 'lookout-road';
const dollars = (cents: number) => cents / 100;

const saleOf = (id: ShopperId, isTwisted = false): SaleOf => {
  const { sale, twist } = shopperOf(id);
  return isTwisted ? { ...sale, ...twist!.change } : sale;
};
const withGrams = (grams: number): SaleOf => ({ ...saleOf('weight'), cart: [['haze', grams], ['lighter', 1]] });

type Answer = { before: number; discounts: Record<string, number>; after: number; tax: number; total: number };
type Row = [name: string, sale: SaleOf, store: StoreId, answer: Answer];

const PUBLISHED: Row[] = [
  ['Vivian', saleOf('rewards'), FERRY, { before: 52, discounts: { 'thank-you-10': 5.2 }, after: 46.8, tax: 9.36, total: 56.16 }],
  ['Vivian, reward', saleOf('rewards', true), FERRY, { before: 52, discounts: { reward: 10 }, after: 42, tax: 8.4, total: 50.4 }],
  ['Miles', saleOf('friday'), FERRY, { before: 83, discounts: { 'flower-friday-20': 12 }, after: 71, tax: 13.84, total: 84.84 }],
  ['Miles', saleOf('friday'), LOOKOUT, { before: 83, discounts: { 'flower-friday-20': 12 }, after: 71, tax: 9.04, total: 71 }],
  ['Lenny, 7 g', saleOf('weight'), LOOKOUT, { before: 51, discounts: { 'thank-you-10': 5.1 }, after: 45.9, tax: 5.85, total: 45.9 }],
  ['Lenny, 6 g', withGrams(6), LOOKOUT, { before: 50, discounts: { 'thank-you-10': 5 }, after: 45, tax: 5.73, total: 45 }],
  ['Preston', saleOf('delivery'), FERRY, { before: 110, discounts: { 'flower-friday-20': 10 }, after: 100, tax: 20, total: 120 }],
  ['Chelsea', saleOf('social'), LOOKOUT, { before: 48, discounts: { 'gummy-pair': 6, 'welcome-15': 1.8 }, after: 40.2, tax: 5.24, total: 40.2 }],
  ['Chelsea, one pack', saleOf('social', true), LOOKOUT, { before: 30, discounts: { 'welcome-15': 4.5 }, after: 25.5, tax: 3.33, total: 25.5 }],
  ['Chelsea', saleOf('social'), FERRY, { before: 48, discounts: { 'gummy-pair': 6, 'welcome-15': 1.8 }, after: 40.2, tax: 8.04, total: 48.24 }],
  ['Vivian', saleOf('medical'), LOOKOUT, { before: 112, discounts: { coupon: 5 }, after: 107, tax: 13.96, total: 107 }],
  ['Michael, matched', saleOf('match', true), FERRY, { before: 60, discounts: { 'thank-you-10': 6 }, after: 54, tax: 9.18, total: 63.18 }],
  ['Michael, before the match', saleOf('match'), FERRY, { before: 60, discounts: { 'welcome-15': 9 }, after: 51, tax: 8.67, total: 59.67 }],
  ['Roxy', saleOf('staff'), LOOKOUT, { before: 74, discounts: { 'team-25': 18.5 }, after: 55.5, tax: 5.91, total: 55.5 }],
  ['Roxy, no team group', saleOf('staff', true), LOOKOUT, { before: 74, discounts: { 'flower-friday-20': 10 }, after: 64, tax: 6.58, total: 64 }],
];

const BY_HAND: Row[] = [
  ['Miles on Saturday', saleOf('friday', true), FERRY, { before: 83, discounts: {}, after: 83, tax: 16.24, total: 99.24 }],
  ['Vivian', saleOf('rewards'), LOOKOUT, { before: 52, discounts: { 'thank-you-10': 5.2 }, after: 46.8, tax: 6.1, total: 46.8 }],
  ['Chelsea, one pack', saleOf('social', true), FERRY, { before: 30, discounts: { 'welcome-15': 4.5 }, after: 25.5, tax: 5.1, total: 30.6 }],
  ['Roxy', saleOf('staff'), FERRY, { before: 74, discounts: { 'team-25': 18.5 }, after: 55.5, tax: 8.94, total: 64.44 }],
  ['Lenny, 13 g', withGrams(13), LOOKOUT, { before: 93, discounts: { 'thank-you-10': 9.3 }, after: 83.7, tax: 10.78, total: 83.7 }],
  ['Lenny, 14 g', withGrams(14), LOOKOUT, { before: 86, discounts: { 'thank-you-10': 8.6 }, after: 77.4, tax: 9.96, total: 77.4 }],
];

describe('ringUp', () => {
  test.each([...PUBLISHED, ...BY_HAND])('%s', (_name, sale, store, answer) => {
    const { before, discounts, after, tax, total, block } = ringUp(sale, store);
    expect(block).toBeNull();
    expect({
      before: dollars(before),
      discounts: Object.fromEntries(discounts.map(({ id, amount }) => [id, dollars(amount)])),
      after: dollars(after),
      tax: dollars(tax),
      total: dollars(total),
    }).toEqual(answer);
  });

  const REFUSED: [string, SaleOf, StoreId, Block][] = [
    ['Lenny at Ferry Lane: sealed packs only', saleOf('weight'), FERRY, 'sealed-packs-only'],
    ['Vivian at Ferry Lane: no medical program', saleOf('medical'), FERRY, 'no-medical-program'],
    ['Vivian without her card at Ferry Lane: still no medical program', saleOf('medical', true), FERRY, 'no-medical-program'],
    ['Vivian without her card', saleOf('medical', true), LOOKOUT, 'medical-only'],
    ['Preston with only the flower: $40, and delivery needs $50', saleOf('delivery', true), FERRY, 'under-minimum'],
    ['Preston at Lookout Road: no delivery', saleOf('delivery'), LOOKOUT, 'no-delivery'],
    ['Preston with only the flower at Lookout Road: no delivery', saleOf('delivery', true), LOOKOUT, 'no-delivery'],
  ];
  test.each(REFUSED)('%s', (_name, sale, store, block) => {
    expect(ringUp(sale, store).block).toBe(block);
  });

  test('the same cart in the other state keeps its prices and discounts', () => {
    for (const { sale } of SHOPPERS) {
      const [ferry, lookout] = [ringUp(sale, FERRY), ringUp(sale, LOOKOUT)];
      expect(lookout.lines).toEqual(ferry.lines);
      expect(lookout.discounts).toEqual(ferry.discounts);
      expect(lookout.after).toBe(ferry.after);
    }
  });

  test('a discount says which items it covers, unless it covers them all', () => {
    const covers = (id: ShopperId, isTwisted = false) =>
      ringUp(saleOf(id, isTwisted), FERRY).discounts.map(({ on }) => on);
    expect(covers('friday')).toEqual(['the smalls']);
    expect(covers('social')).toEqual(['the gummies', 'the sodas']);
    expect(covers('medical')).toEqual(['the softgels']);
    expect(covers('staff', true)).toEqual(['the jar']);
    expect(covers('rewards')).toEqual(['']);
    expect(covers('rewards', true)).toEqual(['']);
  });

  test('a discount for some items still names them when the cart holds nothing else', () => {
    expect(ringUp(saleOf('delivery', true), FERRY).discounts).toEqual([
      { id: 'flower-friday-20', name: 'Flower Friday 20%', amount: 1000, on: 'the jar' },
    ]);
    const twoPacks: SaleOf = { ...saleOf('social'), visits: 1, cart: [['cherry', 1], ['peach', 1]] };
    expect(ringUp(twoPacks, FERRY).discounts).toEqual([{ id: 'gummy-pair', name: 'Gummy Pair', amount: 600, on: 'the gummies' }]);
  });
});
