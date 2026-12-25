import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { ACCOUNTS, FALL_STARTS, FALLING, STEADY, ticketRows } from '../../src/demos/customer-health-score/data';
import { stepOf } from '../../src/demos/customer-health-score/guide';
import {
  BANDS, CHECK_LINE, PERIOD_DAYS, annualRevenue, flag, belowLine, healthScore, tenDayAverages, usageOf,
} from '../../src/demos/customer-health-score/model';
import { START, STEPS } from '../../src/demos/customer-health-score/state';
import { dashboardRows, stepMarkup } from '../../src/demos/customer-health-score/views';
import { brokenRules, isPrivateDataMissing, privateRules } from './helpers/private-data';

const rows = ticketRows();
const steady = usageOf(rows, 'steady');
const falling = usageOf(rows, 'falling');

describe('value: two accounts worth about the same', () => {
  test('ARR is the three monthly amounts, times 12', () => {
    expect(annualRevenue({ payments: 46, live: 64, booked: 10 })).toBe(1440);
    expect([STEADY, FALLING].map(({ monthly }) => annualRevenue(monthly))).toEqual([1440, 1416]);
  });

  test('both are Tier 1, and a higher tier is always worth more', () => {
    expect([STEADY.tier, FALLING.tier]).toEqual([1, 1]);
    const worth = (tier: number) => ACCOUNTS.filter((account) => account.tier === tier).map(({ monthly }) => annualRevenue(monthly));
    expect(Math.min(...worth(1))).toBeGreaterThan(Math.max(...worth(2)));
    expect(Math.min(...worth(2))).toBeGreaterThan(Math.max(...worth(3)));
  });
});

describe('risk: the difference comes from the register', () => {
  test('only the Business Metrics part differs', () => {
    const parts = Object.keys(STEADY.parts) as (keyof typeof STEADY.parts)[];
    expect(parts.filter((part) => STEADY.parts[part] !== FALLING.parts[part])).toEqual(['business']);
  });

  test('the sample score is the plain average of the four parts, times 10', () => {
    expect(healthScore({ flags: 10, business: 9, adoption: 8, engagement: 7 })).toBe(85);
    expect([STEADY, FALLING].map(({ parts }) => healthScore(parts))).toEqual([85, 65]);
  });

  test('180 daily rows add up to the two 90-day totals', () => {
    expect(rows).toHaveLength(PERIOD_DAYS * 2);
    for (const [key, usage] of [['steady', steady], ['falling', falling]] as const) {
      expect(usage.prior + usage.last).toBe(rows.reduce((sum, row) => sum + row[key], 0));
    }
  });

  test('one account holds steady, and the other loses more than a third of its sales', () => {
    expect(Math.abs(steady.change)).toBeLessThan(0.05);
    expect(falling.change).toBeLessThan(-0.33);
    expect(Math.abs(steady.prior / falling.prior - 1)).toBeLessThan(0.1);
  });

  test('the fall starts on the day the page names, not before', () => {
    const at = rows.findIndex(({ date }) => date === FALL_STARTS);
    const mean = (from: number, to: number) => rows.slice(from, to).reduce((sum, row) => sum + row.falling, 0) / (to - from);
    expect(at).toBeGreaterThan(PERIOD_DAYS);
    expect(mean(at - 14, at) / mean(at - 28, at - 14)).toBeCloseTo(1, 1);
    expect(mean(at + 14, at + 28) / mean(at - 14, at)).toBeLessThan(0.8);
  });

  test('its manager last rated it before the fall', () => {
    expect(FALLING.ratedOn < FALL_STARTS).toBe(true);
    expect(FALLING.rating).toBe('0 - No Risk');
  });

  test('the chart has one point for every ten days', () => {
    const points = tenDayAverages(rows, 'falling');
    expect(points).toHaveLength(18);
    expect(points.at(-1)!).toBeLessThan(points[0]! / 2);
  });
});

describe('what the score could not see', () => {
  const names = (accounts: readonly { name: string }[]) => accounts.map(({ name }) => name);

  test('the falling account is above the line until a person flags it', () => {
    expect(names(belowLine(ACCOUNTS))).not.toContain(FALLING.name);
    expect(names(belowLine(ACCOUNTS)).length).toBeGreaterThan(0);
    const flagged = ACCOUNTS.map((account) => (account === FALLING ? flag(account) : account));
    expect(names(belowLine(flagged))).toContain(FALLING.name);
  });

  test('the below-50 filter shows only the scores below 50', () => {
    expect(names(dashboardRows({ ...START, isBelowLine: true }))).toEqual(['Brasswick & Daughters']);
    expect(dashboardRows({ ...START, isBelowLine: false })).toHaveLength(ACCOUNTS.length);
  });

  test('once flagged, it leaves the table of accounts above the line', () => {
    const skipped = (isFlagged: boolean) => stepMarkup({ ...START, step: 'missed', isFlagged }).markup.split('Tier 1, above')[1]!;
    expect(skipped(false)).toContain(`data-account="${FALLING.name}"`);
    expect(skipped(true)).not.toContain(`data-account="${FALLING.name}"`);
  });

  test('a flag changes the rating, its part, and the band, and leaves the sales alone', () => {
    const flagged = flag(FALLING);
    expect(flagged).toMatchObject({ rating: '3 - High Risk', band: 'Critical', parts: { business: FALLING.parts.business } });
    expect(healthScore(flagged.parts)).toBe(42.5);
    expect(FALLING.rating).toBe('0 - No Risk');
  });
});

describe('the guide on the dashboard', () => {
  test('asks for a health label only while both Tier 1 customers are in the table', () => {
    for (const tier of ['', '1', '2', '3'] as const) {
      for (const isBelowLine of [false, true]) {
        const state = { ...START, tier, isBelowLine };
        const { text, go } = stepOf(state);
        const isPairShown = dashboardRows(state).filter((account) => account.tier === 1).length === 2;
        const where = `tier "${tier}", below the line: ${isBelowLine}`;
        expect(go.action, where).toBe(isPairShown ? 'value' : 'clear');
        expect(text.includes('Open a health label'), where).toBe(isPairShown);
        expect(text.split(' ').length, where).toBeLessThanOrEqual(15);
      }
    }
  });
});

describe('the words', () => {
  const page = readFileSync('src/content/projects/customer-health-score.md', 'utf8');
  const states = STEPS.flatMap(({ id }) => [false, true].map((isFlagged) => ({ ...START, step: id, isFlagged })));
  const demo = states.map((state) => `${JSON.stringify(stepOf(state))} ${stepMarkup(state).markup}`).join(' ');

  test('the page keeps to its word limits', () => {
    const count = (text: string) => text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
    const between = (from: string, to: string) => page.slice(page.indexOf(from) + from.length, to ? page.indexOf(to) : undefined);
    expect(count(between('\nsummary: ', '\nhint:'))).toBeLessThanOrEqual(18);
    expect(count(between('demoCaption: >-', 'demoSummary:'))).toBeLessThanOrEqual(15);
    expect(count(between('demoSummary: >-', '\nroles:'))).toBeLessThanOrEqual(70);
    expect(count(between('## Why it matters', '## How it works'))).toBeLessThanOrEqual(40);
    expect(count(between('## How it works', ''))).toBeLessThanOrEqual(90);
    const guides = [...states, { ...START, step: 'risk' as const, samePart: 'flags' }, { ...START, step: 'usage' as const, picked: 'falling' as const }];
    for (const state of guides) expect(count(stepOf(state).text), stepOf(state).text).toBeLessThanOrEqual(15);
  });

  test('three band names, and no line between them', () => {
    expect(BANDS).toEqual(['Healthy', 'At Risk', 'Critical']);
    expect(CHECK_LINE).toBe(50);
    for (const text of [demo, page]) expect(text).not.toMatch(/(healthy|at risk|critical) (starts?|from|below|above|under|over) \d/i);
  });

  test('no weight of the real score is on the page or in the demo', () => {
    for (const text of [demo, page]) expect(text).not.toMatch(/\d+ ?% of the (score|points)|weight\w* [^.]{0,40}\d+ ?%|half (of )?the (possible )?(score|points)/i);
  });

  test('nothing says the score predicted churn', () => {
    expect(demo).not.toMatch(/predict/i);
    expect(page).toContain('no proof that it predicted churn');
  });

  test.skipIf(isPrivateDataMissing)('the page and the demo break no private rule', () => {
    for (const text of [demo, page]) expect(brokenRules(text, privateRules('customer-health-score'))).toEqual([]);
    expect(brokenRules(page, privateRules('customer-health-score-page'))).toEqual([]);
  });

  test('the first manager in each text is named in full', () => {
    const body = page.slice(page.indexOf('## Why it matters'));
    expect(body.indexOf('customer success manager')).toBeGreaterThan(-1);
    expect(body.indexOf('customer success manager') + 'customer success '.length).toBe(body.indexOf('manager'));
  });

  test('the demo says what is reconstructed, invented, and different from the real score', () => {
    expect(demo).toContain('Reconstructed');
    expect(demo).toContain('Invented data');
    expect(demo).toContain('The real score weighed them differently');
  });
});
