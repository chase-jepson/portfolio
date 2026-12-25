import { describe, expect, test } from 'vitest';
import cases from '../../src/demos/recommendation-prototype/data/cases.json';
import { MENU, contextFor, withRule } from '../../src/demos/recommendation-prototype/data';
import { boardFor, lanesFor } from '../../src/demos/recommendation-prototype/engine/board';
import { LANES, type Lane, type Rules, type Shopper } from '../../src/demos/recommendation-prototype/engine/types';

interface Scenario {
  id: string;
  customerId: string;
  cart: string[];
  expectedBoard: Record<Lane, string | null>;
  expectedLanes: Record<Lane, string[]>;
}
interface Switch {
  label: string;
  setting: keyof Rules;
  value: boolean | number;
  scenarioId: string;
  expectedBoard: Record<Lane, string | null>;
}

const SCENARIOS = cases.scenarios as Scenario[];
const SWITCHES = cases.demoSwitches as Switch[];
const SHOPPERS = [...MENU.shoppers, ...(cases.testShoppers as Shopper[])];

function contextOf(scenario: Scenario, rules: Rules = MENU.rules) {
  const shopper = SHOPPERS.find(({ id }) => id === scenario.customerId)!;
  return contextFor({ shopper, cart: scenario.cart, rules });
}

const boardIds = (ctx: ReturnType<typeof contextOf>) => {
  const { byLane } = boardFor(ctx);
  return Object.fromEntries(LANES.map((lane) => [lane, byLane[lane]?.id ?? null]));
};

describe('every test cart gives the expected lanes and board', () => {
  for (const scenario of SCENARIOS) {
    test(`${scenario.id}: each lane's ranked list`, () => {
      const lanes = lanesFor(contextOf(scenario));
      for (const lane of LANES) {
        expect(lanes[lane].picks.map(({ id }) => id), lane).toEqual(scenario.expectedLanes[lane]);
      }
    });

    test(`${scenario.id}: one card per lane, one lane per product`, () => {
      expect(boardIds(contextOf(scenario))).toEqual(scenario.expectedBoard);
    });
  }
});

describe('each switch for visitors changes the board as the file says', () => {
  for (const change of SWITCHES) {
    test(change.label, () => {
      const scenario = SCENARIOS.find(({ id }) => id === change.scenarioId)!;
      const before = boardIds(contextOf(scenario));
      const after = boardIds(contextOf(scenario, withRule(MENU.rules, change.setting, change.value)));
      expect(after).toEqual(change.expectedBoard);
      expect(after, 'the switch must change something').not.toEqual(before);
    });
  }
});

describe('the worked examples in lane-rules.md', () => {
  test('Sam: Plum Gummies were due June 8, so they are 7 days overdue', () => {
    const lanes = lanesFor(contextOf(SCENARIOS.find(({ id }) => id === 'sam-flower')!));
    const plum = lanes['Replenishment Due'].picks.find(({ id }) => id === 'edi-plum-gummies')!;
    expect(plum.facts).toMatchObject({ lane: 'Replenishment Due', medianGap: 30, daysOverdue: 7 });
  });

  test('Riley: the cookie scores 2.30 and beats the best gummy at 1.72', () => {
    const lanes = lanesFor(contextOf(SCENARIOS.find(({ id }) => id === 'riley-tonic')!));
    const scores = lanes['Common Pair'].picks.map(({ id, facts }) => [id, facts.lane === 'Common Pair' && facts.score.toFixed(2)]);
    expect(scores).toEqual([
      ['edi-oat-cookie', '2.30'],
      ['edi-peach-gummies', '1.72'],
    ]);
  });
});

describe('the board', () => {
  const sam = SCENARIOS.find(({ id }) => id === 'sam-flower')!;
  const jordan = SCENARIOS.find(({ id }) => id === 'jordan-drops')!;

  test('shows its cards in slot order, and an empty lane disappears', () => {
    expect(boardFor(contextOf(sam)).slots.map(({ lane }) => lane)).toEqual(MENU.rules.slotOrder);
    expect(boardFor(contextOf(jordan)).slots.map(({ lane }) => lane)).toEqual(['On Sale', 'Replenishment Due']);
  });

  test('Similar counts only picks left after another card refreshes', () => {
    const ctx = contextOf(SCENARIOS.find(({ id }) => id === 'riley-tonic')!);
    const before = boardFor(ctx);
    expect(before.slots.find(({ lane }) => lane === 'Similar')?.poolSize).toBe(2);
    const after = boardFor(ctx, { 'Common Pair': 1 });
    expect(after.slots.find(({ lane }) => lane === 'Common Pair')?.pick.id).toBe('edi-plum-gummies');
    expect(after.slots.find(({ lane }) => lane === 'Similar')).toMatchObject({
      pick: { id: 'edi-peach-gummies' },
      poolSize: 1,
    });
  });

  test('a dismissed product leaves for the rest of the sale, and its lane shows the next best', () => {
    const shopper = MENU.shoppers.find(({ id }) => id === 'sam')!;
    const ctx = contextFor({ shopper, cart: sam.cart, dismissed: new Set(['flo-apricot-static-3g5']) });
    const { byLane } = boardFor(ctx);
    expect(byLane['On Sale']?.id).toBe('pil-evening-caps');
    expect(byLane.Similar?.id).toBe('flo-slow-thunder-3g5');
    expect(Object.values(byLane).map((pick) => pick?.id)).not.toContain('flo-apricot-static-3g5');
  });

  test('the purchase limit follows the cart: a 7 g jar stops fitting once Sam has 6.5 g left', () => {
    const shopper = MENU.shoppers.find(({ id }) => id === 'sam')!;
    const full = contextFor({ shopper, cart: sam.cart });
    const lessRoom = contextFor({ shopper, cart: [...sam.cart, 'flo-slow-thunder-3g5', 'pre-tin-whistle-1g', 'pre-quarry-1g'] });
    expect(full.limitLeft).toBe(14);
    expect(lessRoom.limitLeft).toBe(8.5);
    expect(lanesFor(full)['Buy Again'].picks.map(({ id }) => id)).toContain('flo-glass-canyon-7g');
    const moreTaken = contextFor({ shopper, cart: [...lessRoom.cart, 'acc-lighter', 'pre-paper-boat-1g', 'pre-star-ferry-1g'] });
    expect(moreTaken.limitLeft).toBe(6.5);
    expect(lanesFor(moreTaken)['Buy Again'].dropped.get('flo-glass-canyon-7g')).toBe('OVER_LIMIT');
  });
});
