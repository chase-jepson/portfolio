import { expect, test } from 'vitest';
import type { StoreId } from '../../src/demos/sales-demo/data';
import { printed } from '../../src/demos/sales-demo/rows';
import type { ShopperId } from '../../src/demos/sales-demo/shoppers';
import { START, next, type State } from '../../src/demos/sales-demo/state';

const pick = (who: ShopperId) => next(START, { do: 'pick', who });
const twisted = (who: ShopperId) => next(pick(who), { do: 'twist' });
const at = (state: State, store: StoreId) => next(state, { do: 'switch', store });
const DASH = '–';

const REFUSED: [string, State][] = [
  ['Vivian without her card', twisted('medical')],
  ['Vivian at Ferry Lane', at(pick('medical'), 'ferry-lane')],
  ['Lenny at Ferry Lane', at(pick('weight'), 'ferry-lane')],
  ['Preston at Lookout Road', at(pick('delivery'), 'lookout-road')],
];

test.each(REFUSED)('%s: nothing is charged, so no price stands', (_name, state) => {
  const { items, total } = printed(state);
  expect(total).toBeNull();
  expect(items.filter(({ amount, isNotCharged }) => amount !== DASH && !isNotCharged)).toEqual([]);
});

test('Vivian without her card: the softgels are off the menu, and the drops are not charged', () => {
  expect(printed(twisted('medical')).items).toEqual([
    { key: 'item-softgels', name: 'Daylight Softgels', detail: 'not for sale', amount: DASH, isStruck: true },
    { key: 'item-drops', name: 'Rest Stop Drops', detail: '300 mg', amount: '42.00', isNotCharged: true },
  ]);
});

test('under the delivery minimum, the prices stay, because their sum is the reason', () => {
  const { items, sums, total } = printed(twisted('delivery'));
  expect(total).toBeNull();
  expect(items.map(({ amount, isNotCharged }) => [amount, isNotCharged])).toEqual([
    ['50.00', undefined],
    [DASH, undefined],
  ]);
  expect(sums[0]).toMatchObject({ key: 'subtotal', amount: '40.00' });
});

test('a cart that can be sold strikes nothing', () => {
  for (const who of ['friday', 'medical', 'delivery'] as const) {
    expect(printed(pick(who)).items.some(({ isStruck, isNotCharged }) => isStruck || isNotCharged), who).toBe(false);
  }
});
