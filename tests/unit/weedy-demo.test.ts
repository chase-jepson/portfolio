import { describe, expect, test } from 'vitest';
import { answer, submit } from '../../src/demos/weedy/engine/flow';
import { fill } from '../../src/demos/weedy/engine/replay';
import { ruleAgainst, CASE_FIELDS } from '../../src/demos/weedy/implementation/page';
import { implementation } from '../../src/demos/weedy/implementation/role';
import { REACTIONS } from '../../src/demos/weedy/reactions';
import { CONTACT_JOBS } from '../../src/demos/weedy/ui/contacts';
import { success } from '../../src/demos/weedy/success/role';
import { guideBar } from '../../src/demos/weedy/ui/guide';
import { PATHS, SCENARIOS, scenario } from '../../src/demos/weedy/ui/scenarios';
import { answersFor, startScenario, stepOf, type State } from '../../src/demos/weedy/ui/state';
import { countAnswers, summarize } from '../../src/demos/weedy/ui/summary';
import { rich } from '../../src/demos/weedy/ui/words';

const roles = { implementation, success };
const MAX_SCREENS = 20;
const DAY_OF = { weedy: 'kickoff', typing_cat: 'visit', thank_you: 'handoff', noted: 'remind', computer_kid: 'old-menu' } as const;

function fillAll(id: string) {
  const { role } = scenario(id);
  let state: State = startScenario(roles[role], id);
  const start = state.flow.world;
  let answers = { count: 0, screens: [] as string[] };
  const seen: string[] = [];
  for (let press = 0; press < MAX_SCREENS; press += 1) {
    const { flow } = state;
    seen.push(flow.screen);
    if (flow.screen === 'lead_exists') {
      state = { ...state, flow: { ...flow, ...flow.history.at(-1)!, history: flow.history.slice(0, -1) } };
      continue;
    }
    const step = stepOf(state);
    const filled = fill(flow, answersFor(state));
    const result = submit(filled, state.role.logic);
    expect(result.isAccepted, `${id} on ${flow.screen}: ${JSON.stringify(result.flow.errors)}`).toBe(true);
    const isOver = result.isRestart || result.flow.screen === 'home';
    if (result.flow.screen === 'done' || result.flow.screen.endsWith('_done') || result.isRestart) {
      if (answers.count === 0) answers = countAnswers({ ...filled, history: [...filled.history, filled] }, state.role.logic);
    }
    state = { ...state, flow: result.flow, pointer: step + 1 };
    if (isOver) break;
  }
  expect(state.flow.screen, `${id} ends`).toBe('home');
  return { seen, answers, summary: summarize(start, state.flow.world, state.role.labelFor), world: state.flow.world };
}

describe('"Fill it in for me"', () => {
  test.each(SCENARIOS.filter(({ isByHand }) => !isByHand).map(({ id }) => id))('%s: finishes the job', (id) => {
    const { summary } = fillAll(id);
    const { after } = scenario(id);
    if (after) expect(summary.all.length > 0, 'the closing line fits what happened').toBe(after.isChanged);
    else expect(summary.all.length).toBeGreaterThan(0);
  });

  test('the first job is five answers, seven changes, and one email', () => {
    const { answers, summary } = fillAll('kickoff');
    expect([answers.count, summary.changes, summary.emails]).toEqual([5, 7, 1]);
    expect(answers.screens).toEqual(['Kickoff']);
    expect(summary.items[0]).toMatchObject({ label: 'Status', value: 'Assigned → Kickoff' });
  });

  test('three stores at once get one line each', () => {
    const { items } = fillAll('sisters').summary;
    expect(items.map(({ label, field }) => [label, field])).toEqual([
      ['Blue Umbrella - Mill End', 'row'],
      ['Blue Umbrella - Lantern Hill', 'row'],
      ['Blue Umbrella - Glass Row', 'row'],
    ]);
  });

  test('also works on a job that has no sample path', () => {
    const start = startScenario(implementation, 'kickoff');
    const { flow } = submit(fill(start.flow, { option: 'reminder', case: 'WD-09' }), implementation.logic);
    const state = { ...start, flow };
    expect(answersFor(state)).toEqual({ date: '2030-04-26', note: 'Talked to the owner. All good.' });
    expect(submit(fill(flow, answersFor(state)), implementation.logic).flow.screen).toBe('done');
  });

  test('keeps what the visitor typed when there is no sample path', () => {
    const start = startScenario(implementation, 'kickoff');
    const { flow } = submit(fill(start.flow, { option: 'reminder', case: 'WD-09' }), implementation.logic);
    expect(answersFor({ ...start, flow: answer(flow, 'note', 'Mine') })).toEqual({ date: '2030-04-26' });
  });
});

describe('the menu of days', () => {
  test('every "next" leads to a real day', () => {
    const ids = SCENARIOS.map(({ id }) => id);
    expect(SCENARIOS.filter(({ next, path }) => (next && !ids.includes(next)) || !PATHS[path])).toEqual([]);
  });

  test('each GIF that Weedy showed is on the last screen of its day', () => {
    for (const [id, day] of Object.entries(DAY_OF)) {
      const { seen } = fillAll(day);
      const tool = roles[scenario(day).role].logic.tool;
      expect(tool.screens[seen.at(-1)!]!.layout.map(({ picture }) => picture), id).toContain(id);
    }
    expect([...Object.keys(DAY_OF), ...CONTACT_JOBS.map(({ id }) => id)].toSorted()).toEqual(REACTIONS.map(({ id }) => id).toSorted());
  });

  test('nothing around the tool gives the reactions away', () => {
    const words = SCENARIOS.map((one) => {
      const { markup } = guideBar({ role: one.role, scenario: one, text: one.hint, help: 'Fill it in for me' });
      return [markup, one.label, one.after?.text ?? ''].join(' ');
    });
    expect(words.filter((text) => /\bgifs?\b|reaction|\d\/\d/i.test(text))).toEqual([]);
  });
});

describe('typing over the case page', () => {
  const record = implementation.startWorld().records;
  const change = (id: string, values: Record<string, string | null>) => ruleAgainst(record[id]!, { ...record[id]!, ...values })?.message;

  test('moving to Kickoff by hand sends you to Weedy', () => {
    const words = 'Please use Weedy to update the Status and Kickoff Date once you have completed the Kickoff meeting.';
    expect(change('WD-01', { status: 'Kickoff' })).toBe(words);
    expect(change('WD-01', { kickoff_date: '2030-04-25' })).toBe(words);
  });

  test('a skipped step names the steps that are allowed', () => {
    expect(change('WD-10', { status: 'Live' })).toBe('Please update the Status to Assigned or On Hold.');
    expect(change('WD-01', { status: 'Live' })).toBe('Please update the Status to Kickoff or On Hold.');
    expect(change('WD-02', { status: 'Live' })).toBe('Please update the Status to Implementation or On Hold.');
    expect(change('WD-05', { status: 'Kickoff' })).toBe('Please update the Status to Closed.');
    expect(change('WD-09', { status: 'Closed' })).toBe('Set TreezPay status to Live before Closing');
  });

  test('other boxes save without a word', () => {
    expect(change('WD-01', { description: 'New words' })).toBeUndefined();
    expect(change('WD-01', { status: 'On Hold' })).toBeUndefined();
  });
});

test('every field that Weedy writes has a name in plain words', () => {
  const names = new Set(CASE_FIELDS.map(({ name }) => name));
  const written = SCENARIOS.filter(({ role, isByHand }) => role === 'implementation' && !isByHand).flatMap(({ id }) =>
    fillAll(id).summary.all.filter(({ kind }) => kind === 'field'),
  );
  const unnamed = written.filter(({ field, label }) => label === field);
  expect(unnamed).toEqual([]);
  expect(written.some(({ field }) => names.has(field!))).toBe(true);
});

test('screen text shows styles, and never a tag from a record', () => {
  expect(rich("I'm **Weedy**!\nHi {store|yellow bold}", { store: '<b>x</b>' }).markup).toBe(
    'I&#39;m <b class="w-name">Weedy</b>!<br>Hi <span class="w-yellow w-bold">&lt;b&gt;x&lt;/b&gt;</span>',
  );
});
