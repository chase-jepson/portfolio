import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { SLIDES } from '../../src/demos/winston-adoption/data/slides';
import { TASKS, shownTasks } from '../../src/demos/winston-adoption/data/tasks';
import { brokenRules, isPrivateDataMissing, privateRules } from './helpers/private-data';
import { findBlocked, isGuardSkipped, loadBlocklist } from './landrace/name-guard';
import { walk } from './landrace/walk';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const ORDINARY = new Set(['treez', 'astro', 'show me', 'flower']);

describe('the starter tasks follow the live page', () => {
  const SCREEN = [
    ['Morning sales report', '', 'Daily, 7 a.m. · Email'],
    ['Competitor price report', '', 'Monthly, on the 1st · Email'],
    ['Reorder shortlist', 'Buyer', 'Before each vendor cutoff · Email and spreadsheet'],
    ['Backstock alert', 'Inventory manager', 'Hourly while you are open · Text'],
    ['Expiring batches', 'Store manager', 'Before weekly promo planning · List in Work'],
    ['Product descriptions', 'Marketing lead', 'Weekly · Drafts in Work'],
    ['Win-back campaign', 'Marketing lead', 'Monthly · Draft in Work, then shopper email'],
    ['Huddle pairings', 'Store manager', 'Before the weekend huddle · Draft in Work'],
  ];

  test('eight tasks, in the page’s order, with its words', () => {
    expect(TASKS.map(({ title, person, when }) => [title, person ?? '', when])).toEqual(SCREEN);
  });

  test('the drafts use the shipped jobs', () => {
    const task = (id: string) => TASKS.find((item) => item.id === id)!.request;
    expect(task('reorder')).toMatch(/units on hand.*sales pace/i);
    expect(task('huddle')).toMatch(/two in-stock.*30 days/i);
  });

  test('the last four wait for an OK, and the first two are for you', () => {
    expect(TASKS.map(({ needsOk }) => needsOk)).toEqual([false, false, false, false, true, true, true, true]);
    expect(TASKS.filter(({ group }) => group === 'For you').map(({ title }) => title)).toEqual(['Morning sales report', 'Competitor price report']);
  });

  test('four show at first, and all eight after "Show all 8"', () => {
    expect(shownTasks(TASKS, false)).toHaveLength(4);
    expect(shownTasks(TASKS, true)).toEqual(TASKS);
  });

  test('no request names a point of sale', () => {
    for (const { title, request } of TASKS) {
      expect(request, title).not.toMatch(/treez|point of sale/i);
    }
  });

  test.skipIf(isPrivateDataMissing)('no request breaks the private rules', () => {
    for (const { title, request } of TASKS) expect(brokenRules(request, privateRules('winston-adoption-tasks')), title).toEqual([]);
  });
});

describe('the slides', () => {
  test.skipIf(isPrivateDataMissing)('no slide breaks the private rules', () => {
    for (const { id, name, headline, subline, button, question } of SLIDES) {
      expect(brokenRules([name, headline, subline, button, question].join(' '), privateRules('winston-adoption-slides')), id).toEqual([]);
    }
  });

  test('the vendor example ranks discounts, and the pricing and general slides use their December themes', () => {
    const vendor = SLIDES.find(({ id }) => id === 'vendor')!;
    expect(vendor.subline).toMatch(/discounts/);
    expect(vendor.question).toMatch(/discounts/);
    expect(SLIDES.find(({ id }) => id === 'pricing')?.look).toBe('navy');
    expect(SLIDES.find(({ id }) => id === 'hello')?.look).toBe('cream');
  });

  test('every slide has a question for Winston, except the general one, which opens Winston', () => {
    expect(SLIDES.filter(({ question }) => question === '').map(({ id }) => id)).toEqual(['hello']);
  });

  test('every example has three rows or a short conversation, and says it is invented', () => {
    for (const { id, example } of SLIDES) {
      expect(example.rows.length, id).toBeGreaterThanOrEqual(2);
      expect(example.about, id).toMatch(/invented|might ask/);
    }
  });
});

describe.skipIf(isGuardSkipped())('no real names in anything a visitor can read', () => {
  test('the demo, its page, and its project text', () => {
    const blocklist = loadBlocklist();
    const files = [
      ...walk(join(ROOT, 'src/demos/winston-adoption')),
      ...walk(join(ROOT, 'src/pages/demos/winston-adoption')),
      join(ROOT, 'src/content/projects/winston-adoption.md'),
    ];
    const found = files.flatMap((file) =>
      findBlocked(readFileSync(file, 'utf8'), blocklist, 'prose').filter((name) => !ORDINARY.has(name)).map((name) => `${file}: ${name}`),
    );
    expect(found).toEqual([]);
  });

  test('the invented store, people, and vendors, with the stricter rules for names', () => {
    const blocklist = loadBlocklist();
    const names = ['Wickerby', 'Robin', ...SLIDES.flatMap(({ example }) => example.rows.map(([name]) => name))];
    expect(names.flatMap((name) => findBlocked(name, blocklist, 'name')).filter((name) => !ORDINARY.has(name))).toEqual([]);
  });
});
