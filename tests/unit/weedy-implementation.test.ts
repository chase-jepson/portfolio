import { describe, expect, test } from 'vitest';
import paths from '../../src/demos/weedy/data/paths.json';
import { answer, back, isVisible, MISSING, NOT_A_DATE, startFlow, submit, type Flow } from '../../src/demos/weedy/engine/flow';
import { fill, worldBefore, type Path } from '../../src/demos/weedy/engine/replay';
import { changesBetween, newEntries } from '../../src/demos/weedy/engine/world';
import { lists, logic, startWorld } from '../../src/demos/weedy/implementation/logic';
import expected from '../fixtures/weedy/expected.json';

const all = paths as unknown as Record<string, Path>;
type Expected = {
  tool: string;
  try_first?: { screen: string; values: Record<string, never>; stops_on: Record<string, string> }[];
  ends_on: string;
  result: Record<string, unknown>;
};
const wanted = expected.paths as unknown as Record<string, Expected>;
const ids = Object.keys(all).filter((id) => wanted[id]!.tool === 'implementation');

function run(id: string) {
  const path = all[id]!;
  const world = worldBefore(all, id, startWorld(), logic);
  const seen: string[] = [];
  let flow = startFlow(world, logic);
  let isRestart = false;
  for (const { screen, values } of path.answers) {
    expect(flow.screen, `${id} reaches ${screen}`).toBe(screen);
    for (const attempt of (wanted[id]!.try_first ?? []).filter((one) => one.screen === screen)) {
      const cleared = Object.fromEntries(Object.keys(attempt.stops_on).map((field) => [field, null]));
      const stopped = submit(fill(flow, { ...cleared, ...attempt.values }), logic);
      const messages = Object.fromEntries(
        Object.entries(attempt.stops_on).map(([field, words]) => [field, words === 'missing' ? MISSING : words]),
      );
      expect(stopped.isAccepted, `${id} stops on ${screen}`).toBe(false);
      expect(stopped.flow.errors, `${id} on ${screen}`).toEqual(messages);
      expect(stopped.flow.world, 'nothing is saved').toBe(flow.world);
    }
    seen.push(screen);
    const result = submit(fill(flow, values), logic);
    expect(result.isAccepted, `${id} passes ${screen}: ${JSON.stringify(result.flow.errors)}`).toBe(true);
    ({ flow, isRestart } = result);
  }
  return { flow, isRestart, seen, before: world, record: flow.world.records[path.case ?? ''] };
}

test('the empty opening screen has separate choice and lookup messages', () => {
  const flow = startFlow(startWorld(), logic);
  const result = submit(flow, logic);
  expect(result.flow.errors).toEqual({ option: 'Please select a choice.', case: 'A value is required.' });
  expect(result.flow.world).toBe(flow.world);
});

describe('every sample path of the implementation version', () => {
  test.each(ids)('%s goes through its screens and saves what it should', (id) => {
    const { flow, isRestart, record, before } = run(id);
    const { ends_on, result } = wanted[id]!;
    expect(flow.screen).toBe('home');
    expect(isRestart).toBe(ends_on === 'end');
    const { related_updated, reminder, sales_alerted, ...fields } = result;
    if (record) expect(record).toMatchObject(fields);
    if (related_updated) {
      for (const sister of related_updated as string[]) {
        expect(flow.world.records[sister]!.last_activity_note).toBe('Called the builder about all three.');
      }
    }
    if (reminder) expect(newEntries(before, flow.world, all[id]!.case!)[0]).toMatchObject({ type: 'Task', date: reminder });
    if (sales_alerted) expect(flow.world.messages.at(-1)).toMatchObject({ via: 'Slack', to: 'Eli Park' });
  });

  test('together they open all 32 Weedy screens and all 7 helper screens', () => {
    const seen = new Set(ids.flatMap((id) => run(id).seen));
    expect(Object.keys(logic.tool.screens).filter((screen) => !seen.has(screen))).toEqual([]);
    expect(Object.values(logic.tool.screens).filter(({ group }) => group === 'weedy')).toHaveLength(32);
    expect(Object.values(logic.tool.screens).filter(({ group }) => group === 'helper')).toHaveLength(7);
  });
});

describe('recording a kickoff', () => {
  const { before, flow } = run('P01');

  test('five answers change seven things on the case, and send one email', () => {
    const fields = changesBetween(before, flow.world).map(({ record, field }) => `${record} ${field}`);
    const entries = newEntries(before, flow.world, 'WD-01');
    expect(all.P01!.answers[2]!.screen).toBe('kickoff');
    expect(Object.keys(all.P01!.answers[2]!.values)).toHaveLength(5);
    expect(fields.toSorted()).toEqual([
      'WD-01 kickoff_date',
      'WD-01 kickoff_email_sent',
      'WD-01 last_activity',
      'WD-01 last_activity_note',
      'WD-01 probability',
      'WD-01 status',
    ]);
    expect(entries.map(({ type }) => type)).toEqual(['Note', 'Email']);
  });

  test('the email uses the answers just given', () => {
    const email = newEntries(before, flow.world, 'WD-01').find(({ type }) => type === 'Email')!.email!;
    expect(email).toMatchObject({
      to: 'Pat Lindqvist',
      subject: 'Treez Implementation - Marble Otter - Quay Street Kickoff Follow-up',
      cc: ['Nadia Voss', 'Eli Park', 'Noor Haddad'],
    });
    expect(email.body).toContain('6/3/2030');
  });
});

describe('the branches between the paths', () => {
  const open = (option: string, id: string, world = startWorld()) =>
    submit(fill(startFlow(world, logic), { option, case: id }), logic).flow;

  test('Previous brings the answers back, and stops at the opening screen', () => {
    const kickoff = submit(answer(open('update_status', 'WD-01'), 'new_status', 'advance'), logic).flow;
    const status = back(answer(kickoff, 'activity_note', 'Typed'));
    expect([status.screen, status.answers.update_status!.new_status]).toEqual(['update_status', 'advance']);
    const home = back(status);
    expect([home.screen, home.answers.home!.case]).toEqual(['home', 'WD-01']);
    expect(back(home)).toBe(home);
  });

  test('a closed case has no next status, and picking it changes nothing', () => {
    const start = startWorld();
    const closed = { ...start, records: { ...start.records, 'WD-05': { ...start.records['WD-05'], status: 'Closed' } } };
    const done = submit(answer(open('update_status', 'WD-05', closed), 'new_status', 'advance'), logic).flow;
    expect(done.screen).toBe('done');
    expect(done.world).toEqual(closed);
  });

  test('without Send, the email box is ticked but no email is in the timeline', () => {
    const { flow } = run('P33');
    expect(flow.world.records['WD-01']!.kickoff_email_sent).toBe(true);
    expect(flow.world.activity['WD-01']!.filter(({ type }) => type === 'Email')).toEqual([]);
  });

  test('only an earlier launch date needs no reason', () => {
    const start = worldBefore(all, 'P02', startWorld(), logic);
    const status = submit(fill(startFlow(start, logic), { option: 'update_status', case: 'WD-01' }), logic).flow;
    const screen = submit(answer(status, 'new_status', 'advance'), logic).flow;
    const values = { store_address: 'x', delivery_date: '2030-05-06', created_email: 'skip', activity_note: 'x' };
    const stopsOn = (date: string) => Object.keys(submit(fill(screen, { ...values, projected_go_live: date }), logic).flow.errors);
    expect(stopsOn('2030-06-02')).toEqual([]);
    expect(stopsOn('2030-06-04')).toEqual(['delay_reason']);
  });

  test('a kickoff can not be in the future', () => {
    const kickoff = submit(answer(open('update_status', 'WD-01'), 'new_status', 'advance'), logic).flow;
    const stopsOn = (kickoff_date: string) =>
      submit(fill(kickoff, { kickoff_date, follow_up_email: 'skip', activity_note: 'x' }), logic).flow.errors.kickoff_date;
    expect([stopsOn('2030-04-23'), stopsOn('2030-04-26')]).toEqual([undefined, undefined]);
    expect(stopsOn('2030-04-22')).toBe('Kickoff date must be within the last 4 days');
    expect(stopsOn('2030-04-27')).toBe('Kickoff date must be within the last 4 days');
    expect(stopsOn('soon')).toBe(NOT_A_DATE);
  });

  test('clearing the launch date does not ask why it moved', () => {
    const screen = open('projected', 'WD-03');
    const asks = (date: string | null) => isVisible(answer(screen, 'date', date), logic, 'projected_date', 'delay_reason');
    expect([asks('2030-05-07'), asks('2030-05-08'), asks(null)]).toEqual([false, true, false]);
  });

  test('a reason typed before the date went back is not saved', () => {
    const live = submit(answer(open('update_status', 'WD-04'), 'new_status', 'advance'), logic).flow;
    const late = fill(live, { actual_date: '2030-04-24', late_reason: 'Rain', congrats_email: 'skip', activity_note: 'x' });
    const moved: Flow = {
      ...late,
      world: { ...late.world, records: { ...late.world.records, 'WD-04': { ...late.world.records['WD-04'], projected_go_live: '2030-04-24' } } },
    };
    let flow = submit(moved, logic).flow;
    flow = submit(flow, logic).flow;
    flow = submit(answer(flow, 'license', 'found'), logic).flow;
    flow = submit(flow, logic).flow;
    flow = submit(answer(flow, 'action', 'done'), logic).flow;
    expect(flow.world.records['WD-04']).toMatchObject({ status: 'Live', late_reason: null });
  });

  test('adding a tool after removing one does not bring the first one back', () => {
    const press = (flow: Flow, values: Record<string, never>) => submit(fill(flow, values), logic).flow;
    let flow = open('integrations', 'WD-02');
    for (const [action, name] of [['add', 'Loyalty'], ['remove', 'Loyalty'], ['add', 'Payroll']]) {
      flow = press(flow, { action } as never);
      flow = press(flow, (action === 'add' ? { integration: name } : { integrations: [name] }) as never);
    }
    expect(flow.world.records['WD-02']!.integrations).toEqual(['Payroll']);
  });

  test('assigning with nothing ticked stops on the next screen, where Previous still works', () => {
    const screen = submit(answer(startFlow(startWorld(), logic), 'option', 'assign_store'), logic).flow;
    const stuck = submit(answer(screen, 'manager', 'Sam Okoro'), logic).flow;
    expect(lists(stuck).picked_cases).toEqual([]);
    expect(stuck.errors).toEqual({ first_case: MISSING });
    expect(back(stuck).screen).toBe('home');
  });
});
