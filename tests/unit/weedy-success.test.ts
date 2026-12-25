import { describe, expect, test } from 'vitest';
import paths from '../../src/demos/weedy/data/paths.json';
import { answer, back, MISSING, optionsOf, startFlow, submit } from '../../src/demos/weedy/engine/flow';
import { fill, type Path } from '../../src/demos/weedy/engine/replay';
import type { World } from '../../src/demos/weedy/engine/world';
import { DEMO, logic, startWorld } from '../../src/demos/weedy/success/logic';
import expected from '../fixtures/weedy/expected.json';

const all = paths as unknown as Record<string, Path>;
type Expected = {
  tool: string;
  try_first?: { screen: string; values: Record<string, never>; stops_on: Record<string, string> }[];
  ends_on: string;
  result: Record<string, unknown>;
};
const wanted = expected.paths as unknown as Record<string, Expected>;
const ids = Object.keys(all).filter((id) => wanted[id]!.tool === 'success');

function worldFor(id: string): World {
  const path = all[id]!;
  const world = path.starts_after ? run(path.starts_after).flow.world : startWorld();
  return { ...world, today: path.today, records: { ...world.records, [DEMO]: { ...world.records[DEMO], ...path.demo } } };
}

function run(id: string) {
  const attempts = [...(wanted[id]!.try_first ?? [])];
  const seen: string[] = [];
  let flow = startFlow(worldFor(id), logic);
  let isRestart = false;
  for (const { screen, values, press } of all[id]!.answers) {
    expect(flow.screen, `${id} reaches ${screen}`).toBe(screen);
    seen.push(screen);
    if (press === 'back') {
      flow = back(flow);
      continue;
    }
    for (const attempt of attempts.filter((one) => one.screen === screen)) {
      const cleared = Object.fromEntries(Object.keys(attempt.stops_on).map((field) => [field, null]));
      const stopped = submit(fill(flow, { ...cleared, ...attempt.values }), logic);
      const messages = Object.fromEntries(
        Object.entries(attempt.stops_on).map(([field, words]) => [field, words === 'missing' ? MISSING : words]),
      );
      expect(stopped.flow.errors, `${id} on ${screen}`).toEqual(messages);
    }
    const result = submit(fill(flow, values), logic);
    expect(result.isAccepted, `${id} passes ${screen}: ${JSON.stringify(result.flow.errors)}`).toBe(true);
    ({ flow, isRestart } = result);
  }
  return { flow, isRestart, seen, record: flow.world.records[all[id]!.account ?? '']! };
}

describe('every sample path of the customer success version', () => {
  test.each(ids)('%s goes through its screens and saves what it should', (id) => {
    const { flow, isRestart, record } = run(id);
    const { ends_on, result } = wanted[id]!;
    expect(flow.screen).toBe('home');
    expect(isRestart).toBe(ends_on === 'end');
    const { activity_title, new_contact, moved_contact, store_request, reminder_on, ...fields } = result;
    expect(record).toMatchObject(fields);
    const [entry] = flow.world.activity[String(record.id)] ?? [];
    if (activity_title) expect(entry!.title).toBe(activity_title);
    if (store_request) expect(entry!.title).toBe(store_request);
    if (reminder_on) expect(flow.world.activity['Nadia Voss']![0]).toMatchObject({ type: 'Task', date: reminder_on });
    const people = Object.values(flow.world.records).filter(({ kind, name }) => kind === 'contact' && name === (new_contact ?? moved_contact));
    if (new_contact || moved_contact) expect(people.map(({ account }) => account)).toEqual([record.id]);
  });

  test('together they open every screen of the file', () => {
    const seen = new Set(ids.flatMap((id) => run(id).seen));
    expect(Object.keys(logic.tool.screens).filter((screen) => !seen.has(screen))).toEqual([]);
  });
});

describe('the menu', () => {
  const menu = (world: World) =>
    optionsOf(logic.tool.screens.home!.fields.option!, startFlow(world, logic), logic).map(({ id }) => id);

  test('has six options, and the last one is already picked', () => {
    expect(menu(startWorld())).toEqual(['log_activity', 'handoff_survey', 'reminder', 'account', 'store_request', 'refresh']);
    expect(startFlow(startWorld(), logic).answers.home!.option).toBe('refresh');
  });

  test('shows the retired option only with the November 2022 menu', () => {
    const world = startWorld();
    const old = { ...world, records: { ...world.records, [DEMO]: { menu: 'november_2022' } } };
    expect(menu(old)).toContain('churn_notes');
  });

  test('a finished survey leaves the list', () => {
    const { flow } = run('CS4');
    const again = submit(answer(flow, 'option', 'handoff_survey'), logic).flow;
    expect(again.errors).toEqual({ survey_case: MISSING });
  });

  test('a lead has no way forward', () => {
    const lead = { ...startFlow(startWorld(), logic), screen: 'lead_exists' };
    expect(submit(lead, logic)).toMatchObject({ isAccepted: false });
  });
});
