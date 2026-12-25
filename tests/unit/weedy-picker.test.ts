import { expect, test } from 'vitest';
import { guideBar } from '../../src/demos/weedy/ui/guide';
import { SCENARIOS } from '../../src/demos/weedy/ui/scenarios';

const [first] = SCENARIOS;
const { markup } = guideBar({ role: first!.role, scenario: first!, text: first!.hint, help: null });
const options = [...markup.matchAll(/<option value="([^"]*)"[^>]*>([^<]*)<\/option>/g)].map(([, id, text]) => ({ id, text }));
const decoded = (text: string) => text.replaceAll('&#39;', '’').replaceAll('&amp;', '&');

test('each day in the Try list leads with its task, then names the version', () => {
  expect(options).toHaveLength(SCENARIOS.length);
  for (const { id, label, role } of SCENARIOS) {
    const short = role === 'implementation' ? 'Implementation' : 'Customer success';
    expect(decoded(options.find((option) => option.id === id)!.text), id).toBe(`${label} · ${short}`);
  }
});

test('the group still names the role, so the list also works as the switch on a phone', () => {
  const groups = [...markup.matchAll(/<optgroup label="([^"]*)"/g)].map(([, label]) => label!);
  expect(groups.length).toBeGreaterThan(1);
  for (const group of groups) expect(group).toMatch(/^(Implementation manager|Customer success manager): /);
});
