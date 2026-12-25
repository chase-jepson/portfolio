import { describe, expect, test } from 'vitest';
import { logicOf, openForm, sendForm } from '../../src/demos/launch-automation/request/form';
import { pickTool } from '../../src/demos/launch-automation/request/tool';
import weedy from '../../src/demos/weedy/data/implementation.json';
import { isEmpty } from '../../src/demos/weedy/engine/conditions';
import { answer, findErrors, isVisible, MISSING, startFlow, type Flow, type Logic } from '../../src/demos/weedy/engine/flow';
import type { Tool } from '../../src/demos/weedy/engine/types';
import * as implementation from '../../src/demos/weedy/implementation/logic';
import * as success from '../../src/demos/weedy/success/logic';

const SPACES = ['   ', ' ', '\t', ' \n '];
const TYPED = ['text', 'long_text'];

describe('a box that holds only spaces is empty', () => {
  test.each(SPACES)('%j counts as empty', (value) => {
    expect(isEmpty(value)).toBe(true);
  });

  test('words, a zero and an unticked box still count as answers', () => {
    for (const value of [' a ', 'x', 0, false, ['one']]) expect(isEmpty(value), JSON.stringify(value)).toBe(false);
    for (const value of [undefined, null, '', []]) expect(isEmpty(value), JSON.stringify(value)).toBe(true);
  });

  test('the launch request: a Treez URL of three spaces stops the form, and nothing goes out', () => {
    const logic = logicOf(pickTool(weedy as unknown as Tool));
    const ready = answer(answer(openForm(logic), 'request', 'new'), 'timezone', 'Pacific');
    expect(sendForm(ready, logic).request).not.toBeNull();

    const sent = sendForm(answer(ready, 'store_address', '   '), logic);
    expect(sent.request).toBeNull();
    expect(sent.flow.errors).toEqual({ store_address: MISSING });
  });

  const tools: [string, Logic, Flow][] = [
    ['implementation', implementation.logic, startFlow(implementation.startWorld(), implementation.logic)],
    ['success', success.logic, startFlow(success.startWorld(), success.logic)],
  ];

  test.each(tools)('Weedy for %s: no required box takes spaces for an answer', (_, logic, start) => {
    const boxes = Object.entries(logic.tool.screens).flatMap(([screen, { fields }]) =>
      Object.entries(fields).filter(([, field]) => field.required && TYPED.includes(field.type)).map(([name]) => ({ screen, name })),
    );
    const seen = boxes.filter(({ screen, name }) => {
      const flow: Flow = { ...start, screen, answers: { [screen]: { [name]: '   ' } } };
      if (!isVisible(flow, logic, screen, name)) return false;
      expect(Object.keys(findErrors(flow, logic)), `${screen}.${name}`).toContain(name);
      return true;
    });
    expect(seen.length).toBeGreaterThan(boxes.length / 2);
    expect(boxes.length).toBeGreaterThan(15);
  });
});
