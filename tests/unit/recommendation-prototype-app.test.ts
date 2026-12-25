import { describe, expect, test } from 'vitest';
import { MENU, productOf, shopperOf } from '../../src/demos/recommendation-prototype/data';
import { profileOf } from '../../src/demos/recommendation-prototype/engine/profile';
import { rhythmOf } from '../../src/demos/recommendation-prototype/engine/lanes-history';
import { whyNot } from '../../src/demos/recommendation-prototype/engine/why-not';
import { guideFor } from '../../src/demos/recommendation-prototype/guide';
import {
  DEMO_SHOPPERS,
  START,
  addToCart,
  boardOf,
  contextOf,
  dismiss,
  openCard,
  pickShopper,
  refreshCard,
  removeFromCart,
  startFor,
  toggleSwitch,
  type AppState,
  type SwitchKey,
} from '../../src/demos/recommendation-prototype/state';
import { detailLines, lineToSay, reasonLine, reasonText } from '../../src/demos/recommendation-prototype/words';
import { frameOf, partsOf } from '../../src/demos/recommendation-prototype/view';
import { whyText } from '../../src/demos/recommendation-prototype/words-why';

const shown = (state: AppState) => Object.fromEntries(boardOf(state).slots.map(({ lane, pick }) => [lane, pick.id]));
const withOff = (shopperId: string, ...off: SwitchKey[]) => startFor(shopperId, off);
const guide = (state: AppState) => guideFor(state, shopperOf(state.shopperId).startCart ?? []);

const SAM = startFor('sam');

function why(state: AppState, id: string) {
  const ctx = contextOf(state);
  return whyText(ctx, whyNot(ctx, boardOf(state), id), productOf(id));
}

function cardReason(state: AppState, lane: string) {
  const slot = boardOf(state).slots.find((other) => other.lane === lane)!;
  return reasonLine(contextOf(state), slot.pick.facts, productOf(slot.pick.id));
}

describe('the best moment: Jordan with the guardrails off', () => {
  test('the demo opens on it, with every shopper one press away', () => {
    expect(START).toEqual(startFor('jordan'));
    expect(guide(START).action).toMatchObject({ do: 'switch', value: 'guardrails' });
    expect(DEMO_SHOPPERS.map(({ id }) => id).toSorted()).toEqual(['alex', 'jordan', 'morgan', 'riley', 'sam']);
  });

  const on = startFor('jordan');
  const off = toggleSwitch(on, 'guardrails');

  test('with the guardrails on, Jordan gets two cards, and no vape', () => {
    expect(shown(on)).toEqual({ 'On Sale': 'tin-ginger-drops', 'Replenishment Due': 'top-cedar-balm' });
  });

  test('off, On Sale offers a vape cartridge: nothing it could offer Jordan has a bigger discount', () => {
    const pick = productOf(shown(off)['On Sale']!);
    expect(pick.category).toBe('CARTRIDGE');
    const offerable = MENU.products.filter((p) => p.salePrice !== null && !p.sample && !p.medicalOnly && p.stock > 0);
    const discounts = offerable.map((p) => (p.price - p.salePrice!) / p.price);
    expect((pick.price - pick.salePrice!) / pick.price).toBe(Math.max(...discounts));
    expect(cardReason(off, 'On Sale')).toBe('40% off');
  });

  test('Jordan has never vaped, so the card never says it is a type Jordan uses', () => {
    expect(profileOf(contextOf(off)).methods.has('VAPING')).toBe(false);
    expect(cardReason(on, 'On Sale')).toBe('25% off, and a type they already use');
    expect(cardReason(off, 'On Sale')).not.toContain('already use');
  });

  test('the switch marks the lanes it changed', () => {
    expect(off.changed).toEqual(['On Sale', 'Common Pair', 'Similar']);
  });

  test('Why not, with the guardrails on: the vape is stopped by the method rule', () => {
    expect(why(on, 'car-citrus-510')).toEqual({
      headline: 'On Sale: Jordan hasn’t bought anything to vape in the last 180 days.',
      lines: [],
    });
  });
});

describe('every claim in my line above the register is true for the board it describes', () => {
  test('the starting lines count the right cards', () => {
    expect(boardOf(startFor('sam')).slots).toHaveLength(6);
    expect(boardOf(startFor('jordan')).slots).toHaveLength(2);
    expect(boardOf(startFor('morgan')).slots).toHaveLength(3);
    expect(guide(startFor('jordan')).action).toMatchObject({ do: 'switch', value: 'guardrails' });
  });

  test('Alex: the 510 cartridge has the biggest discount of the vapes, and drops to the bottom of On Sale', () => {
    const lanes = boardOf(startFor('alex')).lanes;
    expect(lanes['On Sale'].picks.at(-1)!.id).toBe('car-citrus-510');
    const vapes = MENU.products.filter((p) => p.category === 'CARTRIDGE' && p.salePrice !== null);
    const discountOf = (p: (typeof vapes)[number]) => (p.price - p.salePrice!) / p.price;
    const biggest = vapes.toSorted((a, b) => discountOf(b) - discountOf(a))[0]!;
    expect([biggest.id, discountOf(biggest)]).toEqual(['car-citrus-510', 0.4]);
    expect(vapes.filter((p) => discountOf(p) === 0.4)).toHaveLength(1);
    expect(shown(withOff('alex', 'battery'))['On Sale']).toBe('car-citrus-510');
    expect(cardReason(withOff('alex', 'battery'), 'On Sale')).toBe('40% off, and a type they already use');
  });

  test('Riley: the cookie wins with brand taste, and plain gummies from a brand Riley never bought win without it', () => {
    expect(shown(startFor('riley'))['Common Pair']).toBe('edi-oat-cookie');
    const plain = productOf(shown(withOff('riley', 'brand'))['Common Pair']!);
    const brands = shopperOf('riley').history.map(({ productId }) => productOf(productId).brand);
    expect(plain.subcategory).toBe('Gummy');
    expect(brands).not.toContain(plain.brand);
  });

  test('Sam: the 600 mg line lets in a 500 mg bag, five times the strongest edible Sam has bought', () => {
    const bag = productOf(shown(withOff('sam', 'edible'))['On Sale']!);
    const known = shopperOf('sam').history.map(({ productId }) => productOf(productId)).filter((p) => p.category === 'EDIBLE');
    expect(bag.thcMg).toBe(500);
    expect(bag.thcMg! / Math.max(...known.map((p) => p.thcMg!))).toBe(5);
  });

  test('Sam: trusting any rhythm makes Lemon Parade due, from visits 5 days apart, then 104', () => {
    expect(shown(withOff('sam', 'rhythm'))['Replenishment Due']).toBe('flo-lemon-parade-3g5');
    const visits = profileOf(contextOf(SAM)).visits.get('flo-lemon-parade-3g5')!;
    expect(rhythmOf(visits).gaps).toEqual([5, 104]);
  });

  test('a line that no longer fits the board falls back to counting what is there', () => {
    const changed = addToCart(SAM, 'pre-quarry-1g');
    expect(guide(changed).text).toBe(`${boardOf(changed).slots.length} of 6 lanes have a card for Sam. Every rule is on.`);
    expect(guide(withOff('sam', 'guardrails', 'brand')).text).toMatch(/Off: guardrails, brand taste\.$/);
  });

  test('refresh replaces the starting story with the current card count and rules', () => {
    const refreshed = refreshCard(withOff('jordan', 'guardrails'), 'On Sale');
    expect(shown(refreshed)['On Sale']).toBe('edi-big-batch-gummies');
    expect(guide(refreshed)).toEqual({
      text: `${boardOf(refreshed).slots.length} of 6 lanes have a card for Jordan. Off: guardrails.`,
      action: { do: 'switch', value: 'guardrails', label: 'Turn guardrails back on' },
    });
    expect(guide(refreshCard(SAM, 'On Sale')).text).toBe('6 of 6 lanes have a card for Sam. Every rule is on.');
  });
});

describe('every number in my lines comes from the board it describes', () => {
  const pct = (share: number) => `${Math.round(share * 100)}% off`;
  const discountOf = (id: string) => {
    const p = productOf(id);
    return (p.price - p.salePrice!) / p.price;
  };
  const cases: [string, AppState, (state: AppState) => string[]][] = [
    ['Sam, start: every lane', startFor('sam'), (s) => [boardOf(s).slots.length === 6 ? 'every lane has a card' : 'six']],
    ['Jordan, start: two cards', startFor('jordan'), (s) => [boardOf(s).slots.length === 2 ? 'Two cards' : 'x']],
    ['Morgan, start: three lanes', startFor('morgan'), (s) => [boardOf(s).slots.length === 3 ? 'Three lanes' : 'x']],
    ['Jordan, guardrails off', withOff('jordan', 'guardrails'), (s) => [`at ${pct(discountOf(shown(s)['On Sale']!))}`]],
    ['Alex, battery off', withOff('alex', 'battery'), (s) => [`at ${pct(discountOf(shown(s)['On Sale']!))}`]],
    [
      'Sam, edible line off',
      withOff('sam', 'edible'),
      (s) => {
        const bag = productOf(shown(s)['On Sale']!);
        const ctx = contextOf(s);
        const times = ['', 'one', 'two', 'three', 'four', 'five', 'six'][bag.thcMg! / 100];
        return [`${ctx.rules.edibleMgThreshold} mg`, `${bag.thcMg} mg bag`, `${times} times stronger`];
      },
    ],
    [
      'Sam, rhythm off',
      withOff('sam', 'rhythm'),
      (s) => {
        const { gaps } = rhythmOf(profileOf(contextOf(s)).visits.get(shown(s)['Replenishment Due']!)!);
        return [`${productOf(shown(s)['Replenishment Due']!).name} comes up`, `${gaps[0]} days apart, then ${gaps[1]}`];
      },
    ],
  ];
  for (const [name, state, expected] of cases) {
    test(name, () => {
      const { text } = guide(state);
      for (const part of expected(state)) expect(text).toContain(part);
    });
  }

  test('the bold sentence is part of the line, so it can never go missing', () => {
    const { text, point } = guide(withOff('jordan', 'guardrails'));
    expect(point).toBe('Jordan has never vaped.');
    expect(text).toContain(point);
    expect(guide(withOff('alex', 'battery')).text).toContain(guide(withOff('alex', 'battery')).point);
  });
});

describe('Why not this one?', () => {
  test('a refreshed pick can leave another lane with no card to compare against', () => {
    const added = addToCart(startFor('alex'), 'tin-mint-drops');
    expect(shown(added)['On Sale']).toBe('tin-ginger-drops');
    const refreshed = refreshCard(added, 'On Sale');
    expect(shown(refreshed)).not.toHaveProperty('Similar');
    expect(why(refreshed, 'tin-ginger-drops')).toEqual({
      headline: 'On Sale: After the refresh, I’m showing Pocket All-in-One.',
      lines: ['Similar: I left this lane empty to avoid repeating a pick.'],
    });
  });

  test('a rule answers in words, with the numbers that decided it', () => {
    expect(why(SAM, 'flo-red-comet-3g5').headline).toBe(
      'Similar: At 34%, it’s more than 5 points above the strongest flower Sam knows (24%).',
    );
    expect(why(SAM, 'edi-big-batch-gummies').headline).toBe(
      'On Sale: At 500 mg, it’s stronger than any edible Sam has bought. The line is 200 mg.',
    );
    expect(why(SAM, 'flo-porch-light-28g').headline).toBe('Similar: It uses 28 g of the purchase limit, and Sam has 14 g left.');
    expect(why(startFor('morgan'), 'pre-quarry-1g').headline).toBe('Common Pair: Morgan knows no preroll to compare its strength with.');
    expect(why(SAM, 'top-clove-rub').headline).toBe('On Sale: It’s for medical shoppers only, and Sam shops adult use.');
  });

  test('a product that passed every rule lost to a better one, and says which', () => {
    expect(why(startFor('alex'), 'car-citrus-510')).toEqual({
      headline: 'On Sale: It passed every rule, and Pocket All-in-One ranks higher.',
      lines: ['Similar: It passed every rule, and Dusk Pod ranks higher.'],
    });
    expect(why(SAM, 'acc-lighter-gold').headline).toBe(
      'Accessory Attach: It passed every rule. The lane shows one version of each product: Lighter.',
    );
  });

  test('the cart, the board, and products no lane looks at', () => {
    expect(why(SAM, 'flo-harbor-fog-3g5').headline).toBe('It’s already in the cart.');
    expect(why(SAM, 'acc-grinder').headline).toBe('It’s on the board, in Accessory Attach.');
    expect(why(startFor('jordan'), 'acc-grinder')).toEqual({
      headline: 'No lane looks at it for this sale.',
      lines: ['Jordan hasn’t bought it in two years, it has no sale price, and nothing in the cart leads to it.'],
    });
  });
});

describe('the words read right', () => {
  test('a and an, and no article for a plural', () => {
    expect(lineToSay('Accessory Attach', productOf('acc-rolling-papers'))).toBe('Need rolling papers for that?');
    expect(lineToSay('Accessory Attach', productOf('acc-grinder'))).toBe('Need a grinder for that?');
    const riley = startFor('riley');
    const pair = boardOf(riley).slots.find(({ lane }) => lane === 'Common Pair')!;
    expect(detailLines(contextOf(riley), pair.pick.facts, productOf(pair.pick.id))).toEqual(['People who buy a drink often add one.']);
    const fromEdible = { ...pair.pick.facts, fromId: 'edi-sea-salt-chocolate' } as typeof pair.pick.facts;
    expect(detailLines(contextOf(riley), fromEdible, productOf(pair.pick.id))).toEqual(['People who buy an edible often add one.']);
  });

  test('an unknown strain type says so, instead of "It’s unknown"', () => {
    expect(reasonText(contextOf(SAM), 'PAIR_CLASSIFICATION_TOO_FAR', productOf('pre-linen-1g'))).toBe(
      'Its strain type is unknown, so it can’t be matched to the cart for this pair.',
    );
    expect(reasonText(contextOf(SAM), 'PAIR_CLASSIFICATION_TOO_FAR', productOf('pre-star-ferry-1g'))).toBe(
      'It’s sativa, too far from the cart’s strain type for this pair.',
    );
  });

  test('my lines say what a lane is, at the first two shoppers a visitor meets', () => {
    expect(guide(startFor('sam')).text).toContain('Each lane is one kind of suggestion');
    expect(guide(startFor('jordan')).text).toContain('kinds of suggestion');
  });
});

describe('the register', () => {
  test('adding re-ranks the board, and the live limit check refuses what does not fit', () => {
    const added = addToCart(SAM, 'pre-quarry-1g');
    expect(added.cart).toEqual(['flo-harbor-fog-3g5', 'pre-quarry-1g']);
    expect(added.notice).toEqual({ kind: 'done', text: 'Added Quarry Preroll. The board re-ranked for the new cart.' });
    expect(added.changed.length).toBeGreaterThan(0);

    expect(addToCart(SAM, 'flo-porch-light-28g').notice).toEqual({
      kind: 'error',
      text: 'Can’t add Porch Light: it needs 28 g, and Sam has 14 g left on the purchase limit.',
    });
    expect(addToCart(SAM, 'flo-glass-canyon-3g5').notice?.text).toBe('Can’t add Glass Canyon: it’s out of stock.');
    expect(addToCart(SAM, 'top-clove-rub').notice?.text).toBe('Can’t add Clove Rub: it’s for medical shoppers only.');
    expect(addToCart(SAM, 'flo-porch-light-28g').cart).toEqual(SAM.cart);
  });

  test('removing the last item leaves an empty cart, and Morgan’s board empties with it', () => {
    const empty = removeFromCart(startFor('morgan'), 'flo-harbor-fog-3g5');
    expect(empty.cart).toEqual([]);
    expect(boardOf(empty).slots).toEqual([]);
  });

  test('dismiss takes a product out for the rest of the sale; a new shopper starts a new sale', () => {
    const dismissed = dismiss(SAM, 'On Sale');
    expect(dismissed.dismissed).toEqual(['flo-apricot-static-3g5']);
    expect(shown(dismissed)['On Sale']).toBe('pil-evening-caps');
    expect(pickShopper(dismissed, 'sam').dismissed).toEqual([]);
  });

  test('refresh steps through the lane’s next best, then wraps around', () => {
    const steps = [1, 2, 3, 4].reduce<AppState[]>((all) => [...all, refreshCard(all.at(-1)!, 'On Sale')], [SAM]);
    expect(steps.map((state) => shown(state)['On Sale'])).toEqual([
      'flo-apricot-static-3g5',
      'pil-evening-caps',
      'edi-sea-salt-chocolate',
      'flo-glass-canyon-7g',
      'flo-apricot-static-3g5',
    ]);
    expect(boardOf(SAM).slots.find(({ lane }) => lane === 'Common Pair')!.poolSize).toBe(1);
  });

  test('a new shopper keeps the switches as the visitor left them', () => {
    expect(pickShopper(toggleSwitch(SAM, 'guardrails'), 'jordan').off).toEqual(['guardrails']);
  });
});


describe('the September board', () => {
  test('the card shows product facts and a ring, with dismissal kept off the board', () => {
    const { board } = partsOf(frameOf(SAM));
    expect(board).toContain('22% THC');
    expect(board).toContain('>I/S<');
    expect(board).toContain('>3.5g<');
    expect(board).toContain('View details for Moon Garden');
    expect(board).not.toContain('data-do="dismiss"');
    const count = boardOf(SAM).slots.find((slot) => slot.lane === 'On Sale')!.poolSize;
    expect(board).toContain('Refresh On Sale, 1 of ' + count);
    expect(partsOf(frameOf(refreshCard(SAM, 'On Sale'))).board).toContain('Refresh On Sale, 2 of ' + count);
  });

  test('the drawer explains the pick, and only an exact repeat claims the shopper had it', () => {
    const { panel } = partsOf(frameOf(openCard(SAM, 'Buy Again')));
    expect(panel).toContain('Recommendation Details');
    expect(panel).toContain('Talking point');
    expect(panel).toContain('Why it matches');
    expect(panel).toContain('Product details');
    expect(panel).toContain('<dt>Category</dt><dd>FLOWER · Pre-Pack</dd>');
    expect(panel).toContain('<dt>Cannabinoids</dt><dd>22% THC</dd>');
    expect(panel).toContain('<dt>Size</dt><dd>3.5g</dd>');
    expect(panel).toContain('Dismiss Moon Garden for this sale');
    const other = lineToSay('Buy Again', productOf('flo-night-orchard-3g5'), true);
    expect(other).toContain('another size');
    expect(other).not.toContain('had Moon Garden');
  });
});
