import { describe, expect, test } from 'vitest';
import { productOf, shopperOf } from '../../src/demos/recommendation-prototype/data';
import { guideFor } from '../../src/demos/recommendation-prototype/guide';
import { boardOf, startFor, toggleSwitch, type AppState, type SwitchKey } from '../../src/demos/recommendation-prototype/state';
import { offCount, switchesView } from '../../src/demos/recommendation-prototype/view';

const shown = (state: AppState) => Object.fromEntries(boardOf(state).slots.map(({ lane, pick }) => [lane, pick.id]));
const guide = (state: AppState) => guideFor(state, shopperOf(state.shopperId).startCart ?? []);

function drawn(state: AppState, key: SwitchKey) {
  const label = switchesView(state).split('<label').find((html) => html.includes(`data-id="${key}"`))!;
  const input = label.match(/<input[^>]*>/)![0];
  return {
    isChecked: / checked[ />]/.test(input),
    isDisabled: / disabled[ />]/.test(input),
    note: label.match(new RegExp(`id="note-${key}"[^>]*>([^<]*)<`))![1],
    title: label.match(/title="([^"]*)"/)![1],
  };
}

const SAM = startFor('sam');
const NO_GUARDRAILS = toggleSwitch(SAM, 'guardrails');

describe('the edible line is one of the guardrail’s tests', () => {
  test('the engine: without the guardrails, Sam gets the 500 mg gummies, whatever the edible line says', () => {
    const pick = productOf(shown(NO_GUARDRAILS)['On Sale']!);
    expect(pick).toMatchObject({ category: 'EDIBLE', thcMg: 500 });
    expect(shown(NO_GUARDRAILS)).toEqual(shown(toggleSwitch(NO_GUARDRAILS, 'edible')));
  });

  test('so with the guardrails off, the Edible line switch shows off, and can’t be pressed', () => {
    expect(drawn(NO_GUARDRAILS, 'edible')).toEqual({
      isChecked: false,
      isDisabled: true,
      note: 'Part of the guardrails',
      title: 'Part of the guardrails',
    });
    expect(drawn(NO_GUARDRAILS, 'guardrails')).toMatchObject({ isChecked: false, isDisabled: false });
  });

  test('and the count says three rules are on, not four', () => {
    expect(offCount(SAM)).toBe('5 of 5 on');
    expect(offCount(NO_GUARDRAILS)).toBe('3 of 5 on');
  });

  test('the edible line turned off first is not counted twice', () => {
    const both = toggleSwitch(toggleSwitch(SAM, 'edible'), 'guardrails');
    expect(offCount(both)).toBe('3 of 5 on');
    expect(drawn(both, 'edible')).toMatchObject({ isChecked: false, isDisabled: true });
  });

  test('the guardrails back on: the Edible line is as the visitor left it', () => {
    const back = toggleSwitch(NO_GUARDRAILS, 'guardrails');
    expect(drawn(back, 'edible')).toMatchObject({ isChecked: true, isDisabled: false, note: 'No edible at 200 mg or more, unless they’ve had one' });
    expect(offCount(back)).toBe('5 of 5 on');
    const leftOff = toggleSwitch(toggleSwitch(toggleSwitch(SAM, 'edible'), 'guardrails'), 'guardrails');
    expect(drawn(leftOff, 'edible')).toMatchObject({ isChecked: false, isDisabled: false });
    expect(offCount(leftOff)).toBe('4 of 5 on');
  });

  test('no other switch depends on the guardrails', () => {
    for (const key of ['battery', 'brand', 'rhythm'] as const) {
      expect(drawn(NO_GUARDRAILS, key), key).toMatchObject({ isChecked: true, isDisabled: false });
    }
    expect(drawn(toggleSwitch(SAM, 'edible'), 'edible')).toMatchObject({ isChecked: false, isDisabled: false });
    expect(offCount(toggleSwitch(SAM, 'edible'))).toBe('4 of 5 on');
  });

  test('the guide offers to turn back on a switch that the visitor can press', () => {
    const both = toggleSwitch(toggleSwitch(SAM, 'edible'), 'guardrails');
    expect(guide(both).action).toEqual({ do: 'switch', value: 'guardrails', label: 'Turn guardrails back on' });
    expect(guide(toggleSwitch(toggleSwitch(SAM, 'brand'), 'guardrails')).action).toMatchObject({ value: 'brand' });
  });
});
