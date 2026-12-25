import { expect, test } from 'vitest';
import { shopperOf } from '../../src/demos/recommendation-prototype/data';
import { guideFor } from '../../src/demos/recommendation-prototype/guide';
import { showTab, startFor, toggleSwitch, type AppState } from '../../src/demos/recommendation-prototype/state';

const guide = (state: AppState) => guideFor(state, shopperOf(state.shopperId).startCart ?? []);

test('Morgan: once the Menu is open, the guide stops offering to open it', () => {
  const morgan = startFor('morgan');
  expect(guide(morgan).action).toEqual({ do: 'tab', value: 'menu', label: 'Ask the menu why not' });

  const onMenu = showTab(morgan, 'menu');
  expect(guide(onMenu).text).toBe(guide(morgan).text);
  expect(guide(onMenu).action).toBeNull();

  expect(guide(showTab(onMenu, 'board')).action).toMatchObject({ do: 'tab', value: 'menu' });
});

test('the other shoppers keep their button on the Menu tab', () => {
  expect(guide(showTab(startFor('jordan'), 'menu')).action).toMatchObject({ do: 'switch', value: 'guardrails' });
  expect(guide(showTab(startFor('sam'), 'menu')).action).toMatchObject({ do: 'shopper', value: 'jordan' });
  expect(guide(showTab(toggleSwitch(startFor('jordan'), 'guardrails'), 'menu')).action).toMatchObject({ label: 'Turn it back on' });
});
