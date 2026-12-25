import { describe, expect, test } from 'vitest';
import { RACE_SIZES, fastLane, isSameAnswer, makeMenu, race, slowLane } from '../../src/demos/recommendation-prototype/race';

describe('the speed-fix toy', () => {
  test('both ways give the same answer, in full and in order, at every size a visitor can pick', () => {
    for (let size = RACE_SIZES.min; size <= 3000; size += RACE_SIZES.step) {
      const menu = makeMenu(size);
      const fast = fastLane(menu);
      expect(isSameAnswer(slowLane(menu), fast), `${size} products`).toBe(true);
      expect(fast.length, 'the checks leave out real products').toBeGreaterThan(size * 0.2);
      expect(fast.length).toBeLessThan(size * 0.6);
    }
  });

  test('the list is sorted by discount, biggest first, and keeps only products in stock and on sale', () => {
    const menu = makeMenu(1000);
    const fast = fastLane(menu);
    const price = new Map(menu.prices.map((row) => [row.id, row]));
    const stock = new Map(menu.stock.map((row) => [row.id, row.units]));
    const offs = fast.map((id) => (price.get(id)!.regular - price.get(id)!.now) / price.get(id)!.regular);
    expect(offs).toEqual(offs.toSorted((a, b) => b - a));
    expect(fast.every((id) => stock.get(id)! > 0 && price.get(id)!.now < price.get(id)!.regular)).toBe(true);
  });

  test('a list that differs in one place is not the same answer', () => {
    const fast = fastLane(makeMenu(1000));
    const swapped = [fast[1]!, fast[0]!, ...fast.slice(2)];
    expect(isSameAnswer(fast, swapped)).toBe(false);
    expect(isSameAnswer(fast, fast.slice(1))).toBe(false);
  });

  test('a race reports both times from its clock', () => {
    let now = 0;
    const result = race(1000, () => (now += 5));
    expect(result).toMatchObject({ size: 1000, fastMs: 5, slowMs: 5, isSame: true });
  });

  test('the same size always races the same invented menu', () => {
    expect(makeMenu(2000)).toEqual(makeMenu(2000));
  });
});
