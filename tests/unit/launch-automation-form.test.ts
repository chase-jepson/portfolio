import { describe, expect, test } from 'vitest';
import { STORE } from '../../src/demos/launch-automation/data/story';
import { DEFAULT_REQUEST } from '../../src/demos/launch-automation/model/desk';
import { fillForm, LISTS, logicOf, openForm, sendForm } from '../../src/demos/launch-automation/request/form';
import { pickTool } from '../../src/demos/launch-automation/request/tool';
import weedyCases from '../../src/demos/weedy/data/cases.json';
import weedy from '../../src/demos/weedy/data/implementation.json';
import { answer, back, isVisible, screenOf } from '../../src/demos/weedy/engine/flow';
import type { Tool } from '../../src/demos/weedy/engine/types';

const logic = logicOf(pickTool(weedy as unknown as Tool));
const open = () => openForm(logic);
const choose = (type: string) => answer(open(), 'request', type);
const shown = (flow: ReturnType<typeof open>) =>
  screenOf(flow, logic).layout.flatMap(({ field }) => (field && isVisible(flow, logic, flow.screen, field) ? [screenOf(flow, logic).fields[field]!.label] : []));

describe('the request form', () => {
  test('opens on Weedy’s Instance Management screen, for the store in the story', () => {
    expect(open().screen).toBe('store_request');
    expect(shown(open())).toEqual(['Instance Request']);
  });

  test('the case and the store are not on the Weedy page', () => {
    expect(weedyCases.cases.map(({ number }) => number)).not.toContain(STORE.caseNumber);
    expect(weedyCases.cases.map(({ id }) => id)).not.toContain(STORE.caseId);
    expect(weedyCases.cases.map(({ store }) => store)).not.toContain(STORE.name);
    expect(weedyCases.cases.map(({ city }) => city)).not.toContain(STORE.city);
  });

  test.each([
    ['new', ['Instance Request', 'Due Date', 'Account Name', 'Treez URL', 'City', 'State', 'Timezone', 'Central Catalog Enabled', 'Central Discounts Enabled', 'Additional Notes']],
    ['pause', ['Instance Request', 'Due Date', 'Account Name', 'Treez URL']],
    ['unpause', ['Instance Request', 'Due Date', 'Account Name', 'Treez URL']],
    ['deactivate', ['Instance Request', 'Due Date', 'Account Name', 'Treez URL']],
    ['reactivate', ['Instance Request', 'Due Date', 'Treez URL', 'Additional Notes']],
  ])('%s: shows its own boxes', (type, labels) => {
    expect(shown(choose(type))).toEqual(labels);
  });

  test('fills in what Salesforce knows, and stops on the time zone', () => {
    const flow = choose('new');
    expect(flow.answers.store_request).toMatchObject({ store_name: 'Wrenfold - Larkhill', store_address: 'wrenfold-larkhill', city: 'Larkhill', state: 'CA', due_date: '2024-05-22' });
    const sent = sendForm(flow, logic);
    expect(sent.request).toBeNull();
    expect(sent.flow.errors).toEqual({ timezone: 'Complete this field.' });
  });

  test('the two checkboxes are not required', () => {
    const flow = answer(choose('new'), 'timezone', 'Pacific');
    expect(sendForm(flow, logic).request?.answers.map(([label]) => label)).toEqual(['Account Name', 'Treez URL', 'City', 'State', 'Timezone']);
  });

  test('"Fill it in for me" sends the request that the later steps start from', () => {
    expect(sendForm(fillForm(open()), logic).request).toEqual(DEFAULT_REQUEST);
  });

  test.each(['pause', 'unpause', 'deactivate', 'reactivate'])('"Fill it in for me" keeps the chosen request: %s', (type) => {
    const cleared = answer(answer(choose(type), 'store_name', null), 'due_date', null);
    expect(sendForm(fillForm(cleared), logic).request).toMatchObject({ type, dueDate: '2024-06-03', store: 'Wrenfold - Larkhill', address: 'wrenfold-larkhill' });
  });

  test('"Fill it in for me" keeps every box that the visitor changed, and fills only the rest', () => {
    const typed = { store_name: 'Tamarack Shop', due_date: '2024-05-30', notes: 'Two registers.' };
    const flow = Object.entries(typed).reduce((now, [field, value]) => answer(now, field, value), choose('new'));
    const filled = fillForm(flow);
    expect(filled.answers.store_request).toMatchObject({ ...typed, timezone: 'Pacific', shared_catalog: true });
    expect(sendForm(filled, logic).request).toMatchObject({ type: 'new', store: 'Tamarack Shop', dueDate: '2024-05-30' });
    expect(sendForm(fillForm(answer(flow, 'due_date', 'soon')), logic).request).toMatchObject({ store: 'Tamarack Shop', dueDate: '2024-06-03' });
    expect(fillForm(answer(choose('pause'), 'store_name', '  ')).answers.store_request).toMatchObject({ store_name: 'Wrenfold - Larkhill' });
  });

  test('"Fill it in for me" on the opening screen still picks the store request', () => {
    expect(fillForm(answer(back(open()), 'option', 'reassign')).answers.home).toMatchObject({ option: 'store_request', case: STORE.caseId });
  });

  test('a store that comes back picks one of its old addresses', () => {
    const flow = answer(answer(choose('reactivate'), 'reactivate_due_date', '2024-06-03'), 'old_address', LISTS.old_addresses![0]!.id);
    expect(sendForm(flow, logic).request).toMatchObject({ type: 'reactivate', dueDate: '2024-06-03', store: 'Wrenfold - Larkhill', address: 'wrenfold-larkhill' });
  });

  test('Previous goes back to the opening screen, and another job there leads nowhere', () => {
    const home = back(open());
    expect(home.screen).toBe('home');
    expect(sendForm(home, logic).flow.screen).toBe('store_request');
    expect(sendForm(answer(home, 'option', 'reassign'), logic)).toMatchObject({ isElsewhere: true, request: null });
  });
});
