import { shopperOf } from './data';
import { SWITCHES, boardOf, isHeldOff, type AppState, type SwitchKey } from './state';

export type Action = { do: 'shopper'; value: string } | { do: 'switch'; value: SwitchKey } | { do: 'tab'; value: 'menu' };
export interface Guide {
  text: string;
  point?: string;
  action: (Action & { label: string }) | null;
}

const START_LINES: Record<string, Guide> = {
  sam: {
    text: 'Sam buys flower and pre-rolls, with gummies about once a month. Each lane is one kind of suggestion. With one flower in the cart, every lane has a card.',
    action: { do: 'shopper', value: 'jordan', label: 'Next: Jordan' },
  },
  jordan: {
    text: 'Jordan uses a tincture and a balm, and has never bought anything to eat, smoke or vape. Two cards. The other lanes, or kinds of suggestion, stay empty on purpose.',
    action: { do: 'switch', value: 'guardrails', label: 'Turn the guardrails off' },
  },
  alex: {
    text: 'Alex only buys pods for one battery. The vape with the biggest discount is a 510 cartridge that doesn’t fit it, so it drops to the bottom of On Sale.',
    action: { do: 'switch', value: 'battery', label: 'Turn the battery check off' },
  },
  riley: {
    text: 'Riley loves one brand. Its cookie is a weaker pair than the gummies, and it still wins Common Pair.',
    action: { do: 'switch', value: 'brand', label: 'Turn brand taste off' },
  },
  morgan: {
    text: 'Morgan’s first visit: no history, so the cart is the only clue. Three lanes have a card.',
    action: { do: 'tab', value: 'menu', label: 'Ask the menu why not' },
  },
};

const SWITCH_POINTS: Record<string, Partial<Record<SwitchKey, string>>> = {
  jordan: { guardrails: 'Jordan has never vaped.' },
  alex: { battery: 'it doesn’t fit the battery Alex uses.' },
};

const SWITCH_LINES: Record<string, Partial<Record<SwitchKey, string>>> = {
  jordan: {
    guardrails:
      'Without the guardrails, Jordan gets a vape cartridge at 40% off, because nothing it could offer has a bigger discount. Jordan has never vaped. That’s why the guardrails run before any ranking.',
  },
  alex: { battery: 'Now the 510 cartridge wins On Sale at 40% off, and it doesn’t fit the battery Alex uses.' },
  riley: { brand: 'Without brand taste, the stronger pair wins: plain gummies from a brand Riley has never bought.' },
  sam: {
    edible: 'With the line at 600 mg, Sam gets a 500 mg bag of gummies, five times stronger than any edible Sam has bought.',
    rhythm: 'Trust any rhythm, and Lemon Parade comes up as due from visits 5 days apart, then 104.',
  },
};

const labelOf = (key: SwitchKey) => SWITCHES.find((rule) => rule.key === key)!.label.toLowerCase();

function generic(state: AppState): Guide {
  const cards = boardOf(state).slots.length;
  const who = shopperOf(state.shopperId).name;
  const off = state.off.map(labelOf);
  const count = cards === 0 ? `No cards for ${who} right now` : `${cards} of 6 lanes have a card for ${who}`;
  const rules = off.length === 0 ? 'Every rule is on.' : `Off: ${off.join(', ')}.`;
  const back = state.off.find((key) => !isHeldOff(state.off, key));
  return {
    text: `${count}. ${rules}`,
    action: back ? { do: 'switch', value: back, label: `Turn ${labelOf(back)} back on` } : null,
  };
}

export function guideFor(state: AppState, startCart: readonly string[]): Guide {
  const isStart = state.cart.length === startCart.length && state.cart.every((id, i) => id === startCart[i]);
  if (!isStart || state.dismissed.length > 0 || Object.keys(state.refresh).length > 0) return generic(state);
  if (state.off.length === 0) {
    const line = START_LINES[state.shopperId];
    if (!line) return generic(state);
    return line.action?.do === 'tab' && state.tab === line.action.value ? { ...line, action: null } : line;
  }
  const [only] = state.off;
  const line = state.off.length === 1 ? SWITCH_LINES[state.shopperId]?.[only!] : undefined;
  if (!line) return generic(state);
  const point = SWITCH_POINTS[state.shopperId]?.[only!];
  return { text: line, ...(point ? { point } : {}), action: { do: 'switch', value: only!, label: 'Turn it back on' } };
}
