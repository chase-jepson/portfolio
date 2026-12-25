import { describe, expect, test } from 'vitest';
import type { StoreId } from '../../src/demos/sales-demo/data';
import { SHOPPERS, shopperOf, type ShopperId } from '../../src/demos/sales-demo/shoppers';
import { START, next, receiptNow, type Action, type State } from '../../src/demos/sales-demo/state';
import { demoView } from '../../src/demos/sales-demo/view';
import { money, noteFor } from '../../src/demos/sales-demo/words';

const pick = (who: ShopperId) => next(START, { do: 'pick', who });
const after = (state: State, action: Action) => noteFor(next(state, action), state, action.do);
const to = (store: StoreId): Action => ({ do: 'switch', store });
const twist: Action = { do: 'twist' };
const LOOKOUT = to('lookout-road');
const FERRY = to('ferry-lane');

test('the demo opens on Miles at Ferry Lane, and says what to try', () => {
  expect(START).toMatchObject({ who: 'friday', store: 'ferry-lane', hasCompared: false });
  expect(noteFor(START)).toEqual({
    head: 'The bargain hunter',
    line: 'Miles buys smalls, the small buds that cost less, on Fridays. Switch the state, and watch the total.',
  });
});

test('the main moment: the same cart is $13.84 less, and the line says why', () => {
  expect(after(START, LOOKOUT)).toEqual({
    head: '$13.84 less',
    line: 'Same items, same prices, same discount. In Elkmoor, the tax is already in the price.',
  });
  expect(after(next(START, LOOKOUT), FERRY)).toEqual({
    head: '$13.84 more',
    line: 'Same items, same prices, same discount. Marisol adds the tax at checkout.',
  });
});

test('the line names what stays: no discount on a Saturday, a reward, or two discounts', () => {
  const same = (state: State, action: Action) => after(state, action).line.split('. ')[0];
  expect(same(next(START, twist), LOOKOUT)).toBe('Same items, same prices');
  expect(same(next(pick('rewards'), twist), LOOKOUT)).toBe('Same items, same prices, same reward');
  expect(same(pick('social'), FERRY)).toBe('Same items, same prices, same discounts');
});

test.each([
  ['friday', '$14.40 more'],
  ['rewards', '$5.76 less'],
  ['social', '$14.70 less'],
  ['match', '$3.51 more'],
  ['staff', '$8.50 more'],
] as const)('%s: the button makes it %s', (who, head) => {
  expect(after(pick(who), twist).head).toBe(head);
  expect(after(next(pick(who), twist), twist).head).toBe(head.replace(/more|less/, (word) => (word === 'more' ? 'less' : 'more')));
});

describe('a store that can’t ring it up says why, and says so again when it can', () => {
  test.each([
    ['weight', FERRY, 'only allows sealed packs', LOOKOUT, 'flower sold by weight'],
    ['medical', FERRY, 'has no medical program', LOOKOUT, 'has a medical program'],
    ['delivery', LOOKOUT, 'doesn’t allow delivery', FERRY, 'allows delivery'],
    ['medical', twist, 'without a medical card', twist, 'Her medical card opens'],
    ['delivery', twist, 'delivery needs $50', twist, 'his cart is $100'],
  ] as const)('%s', (who, stop, reason, undo, lifted) => {
    expect(after(pick(who), stop).line).toContain(reason);
    expect(after(next(pick(who), stop), undo).line).toContain(lifted);
  });

  test('the button still answers while the state is what stops the sale', () => {
    expect(after(next(pick('medical'), FERRY), twist).line).toMatch(/^With a card or without one/);
    expect(after(next(pick('delivery'), LOOKOUT), twist).line).toMatch(/^One item or two/);
  });
});

test('Lenny’s scale: the seventh gram adds $0.90, and 14 g costs less than 13 g', () => {
  const at = (grams: number) => after(pick('weight'), { do: 'weigh', grams });
  expect(at(6)).toEqual({ head: '$8 a gram', line: 'The seventh gram would add only $0.90.' });
  expect(at(7)).toEqual({ head: '$7 a gram', line: 'The seventh gram added only $0.90, because all seven now cost less.' });
  expect(at(14)).toEqual({ head: '$6 a gram', line: '14 g costs $6.30 less than 13 g. All of it gets the lower price.' });
  expect([1, 3, 4, 6, 7, 13, 14].map((grams) => at(grams).head)).toEqual(
    [9, 9, 8, 8, 7, 7, 6].map((price) => `$${price} a gram`),
  );
});

test('the amounts inside the sentences come from the register', () => {
  expect(after(next(pick('social'), twist), twist).line).toBe(
    'Two packs make a pair and save $6.00. Welcome 15% would save $5.40, so the pair wins.',
  );
  const delivery = [next(pick('delivery'), twist), pick('delivery')] as const;
  expect(delivery.map((state) => money(receiptNow(state).after))).toEqual(['40.00', '100.00']);
  expect(after(pick('delivery'), twist).line).toContain(`$${receiptNow(delivery[0]).after / 100} after the discount`);
  expect(after(delivery[0], twist).line).toContain(`$${receiptNow(delivery[1]).after / 100} after the discount`);
  expect(receiptNow(next(pick('rewards'), twist)).total).toBeLessThan(receiptNow(pick('rewards')).total);
});

test('every shopper has a surprise of their own, and starts fresh when picked again', () => {
  for (const { id } of SHOPPERS) {
    const start = pick(id);
    const surprised = next(start, id === 'weight' ? { do: 'weigh', grams: 6 } : twist);
    const [before, now] = [receiptNow(start), receiptNow(surprised)];
    expect([now.total, now.block], id).not.toEqual([before.total, before.block]);
    expect(next(surprised, { do: 'pick', who: id })).toEqual(start);
    expect(shopperOf(id).store).toBe(start.store);
  }
});

test('the line over the shoppers counts the visits and their stories', () => {
  const heads = SHOPPERS.map(({ id }) => noteFor(next(START, { do: 'pick', who: id })).head);
  expect(new Set(heads).size).toBe(SHOPPERS.length);
  expect(demoView(START)).toContain(`<legend>${SHOPPERS.length} visits, ${new Set(heads).size} stories. Pick one</legend>`);
});
