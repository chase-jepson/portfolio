import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { parse } from 'yaml';
import cases from '../../src/demos/weedy/data/cases.json';
import implementationJson from '../../src/demos/weedy/data/implementation.json';
import successJson from '../../src/demos/weedy/data/success.json';
import type { Line, Tool } from '../../src/demos/weedy/engine/types';

const implementation = implementationJson as unknown as Tool;
const success = successJson as unknown as Tool;

test('the text version says what is rebuilt, what is a guess, and what is invented', () => {
  const frontmatter = readFileSync('src/content/projects/weedy.md', 'utf8').split('---\n')[1]!;
  const { demoCaption, demoSummary } = parse(frontmatter);
  expect(demoCaption).toContain('invented');
  expect(demoSummary).toContain('I rebuilt it from saved screens and guessed some messages. Everything in the cases is invented.');
});

const lineOf = (tool: Tool, screen: string, start: string): Line =>
  tool.screens[screen]!.layout.find(({ text }) => text?.startsWith(start))!;

describe('the implementation screens match the saved version 66', () => {
  test('row 1: colors and alignment on the good and bad launch screens', () => {
    expect(lineOf(implementation, 'bad_launch', "We're sorry").text).toContain('{rating|green}');
    expect(lineOf(implementation, 'good_launch', "We're happy").text).toContain('{rating|green bold}');
    expect(lineOf(implementation, 'good_launch', 'Tell us more')).toMatchObject({
      text: 'Tell us more about what made this Launch with {store|yellow bold} go so smoothly.',
      align: 'center',
    });
  });

  test('row 2: five titles have their own gray', () => {
    const gray = Object.entries(implementation.screens).filter(([, { layout }]) => layout.some(({ style }) => style === 'title_444'));
    expect(gray.map(([id]) => id)).toEqual(['kickoff', 'implementation', 'live', 'payments_implementation', 'payments_live']);
  });

  test('rows 3 and 4: four centered sentences, and one title that is not bold', () => {
    const centered = [['home', 'High,'], ['churn_case', 'This action'], ['on_hold_related', '{related'], ['recorded_call', 'Wrong gong']];
    for (const [screen, start] of centered) expect(lineOf(implementation, screen!, start!).align, screen).toBe('center');
    expect(lineOf(implementation, 'recorded_call', 'Gong Call').style).toBe('title_plain');
  });

  test('rows 5 and 6: labels that the real tool did not show', () => {
    const hidden = Object.entries(implementation.screens).flatMap(([screen, { fields }]) =>
      Object.entries(fields).filter(([, field]) => field.hide_label).map(([name]) => `${screen}.${name}`),
    );
    expect(hidden.toSorted()).toEqual([
      'case_activity.activity_table',
      'email.message',
      'implementation_email.message',
      'intro_email.message',
      'kickoff_email.message',
      'live_email.message',
      'on_hold.related_cases',
      'pick_subscription.subscription',
    ]);
  });

  test('row 7: the related cases box has a star, and still lets Next through', () => {
    expect(implementation.screens.on_hold!.fields.related).toMatchObject({ star: true });
    expect(implementation.screens.on_hold!.fields.related!.required).toBeUndefined();
  });

  test('row 8: four screens say Finish, and All Done says Next', () => {
    const finish = Object.entries(implementation.screens).filter(([, screen]) => screen.next_label === 'Finish').map(([id]) => id);
    expect(finish).toEqual(['handoff_survey', 'projected_date', 'log_activity', 'reminder']);
    expect(implementation.screens.done!.next_label).toBe('Next');
  });

  test('row 10: each risk level is on its own line', () => {
    expect(lineOf(implementation, 'churn_risk', '**No Risk').text).toMatch(/^\*\*No Risk:\*\*\nA smooth/);
    expect(lineOf(implementation, 'churn_risk', '**Churn Risk Levels').text!.split('\n')).toHaveLength(5);
  });

  test('row 13: every case has an invented license number', () => {
    expect(cases.cases.filter(({ license_number }) => !/^DEMO-\d{4}$/.test(license_number))).toEqual([]);
  });

  test('the original typos are still there', () => {
    expect(implementation.screens.good_launch!.fields.story!.label).toBe('Go Live Success Success Story');
    expect(lineOf(implementation, 'survey', 'Please tell').text).toContain('about the your recent go live');
    expect(implementation.screens.survey!.fields.customer_ready!.label).toMatch(/^3\.How/);
  });
});

test('row 14: in the customer success version, a lead has no Next button', () => {
  const lead = success.screens.lead_exists!;
  expect(lead.has_back).toBe(true);
  expect(lead.next_label).toBeUndefined();
});

test.each([['implementation', implementation], ['success', success]])('every route of the %s version leads somewhere', (_, tool) => {
  const places = new Set([...Object.keys(tool.screens), ...Object.keys(tool.steps), 'end', 'return']);
  const routes = [...Object.values(tool.screens), ...Object.values(tool.steps)].flatMap(({ next }) => next ?? []);
  expect(routes.map(({ to }) => to).filter((to) => !places.has(to))).toEqual([]);
});
