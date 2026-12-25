import { describe, expect, test } from 'vitest';
import demoLines from '../fixtures/demo-number-lines.json';
import { numberLines } from './helpers/demo-lines';
import { brokenRules, isPrivateDataMissing, privateRules } from './helpers/private-data';
import { highlightText, readCopy, visible } from './helpers/project-copy';

const NUMBER_WORDS = /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|dozen|hundred|thousand|million|half|percent)\b/gi;

function pageText(slug: string): string {
  const { summary, role, roleShort = '', highlights, demoCaption, demoSummary, why, how } = readCopy(slug);
  return visible([summary, role, roleShort, ...highlights.map(highlightText), demoCaption, demoSummary, why, how].join('\n'));
}
const numbersIn = (text: string) =>
  [...new Set([...(text.match(/\d[\d,.]*\d|\d/g) ?? []), ...(text.match(NUMBER_WORDS) ?? []).map((word) => word.toLowerCase())])].sort();

const MAY_SHOW: Readonly<Record<string, readonly string[]>> = {
  'catalog-health-score': ['0', '100', '44', '6', '60', 'six'],
  'catalog-rollout': ['11', '13', '152', '154', '16', '2', '2025', '2026', '240', '90', 'ten', 'two'],
  weedy: ['2.5', '2023', '2024', '2025', '32', '404', '5', '7', 'five', 'two'],
  'launch-automation': ['1', '2026', 'four'],
  'go-live-forecast': ['1', '100', '2', '2023', '31', '45.7', '63', 'two'],
  'prompt-to-product': ['1', '3', '43', '45', 'three', 'two'],
  'bulk-price-update': ['2026', '3', '40', '7', 'two'],
  'help-inside-the-app': ['three', 'two'],
  'sales-demo': ['2', '2024', '2026', '5', '71.00', '84.84', 'two'],
  'distributor-migration': ['2', '25', '9', 'five', 'four', 'nine', 'three', 'two'],
  'migration-rules': ['0', '20', 'five', 'four', 'seven', 'six'],
  'recommendation-prototype': ['6', 'six', 'two'],
  'use-ai': ['5', '5x', '75', '90', 'three'],
  corc: ['3', 'four', 'three', 'two'],
  'chido-guey': ['1,272', '4', '493', '80', '88', 'four', 'three', 'two'],
  'landrace-ops': ['10', '16', '429', '8', 'five', 'two'],
};

describe('every number on a page is one that the page may show', () => {
  test.each(Object.entries(MAY_SHOW))('%s', (slug, allowed) => {
    expect(numbersIn(pageText(slug)).filter((number) => !allowed.includes(number))).toEqual([]);
  });
});

describe('every line with a number in a demo is one that somebody has read', () => {
  test.each(Object.entries(demoLines))('%s', (slug, known) => {
    expect(numberLines(slug).filter((line) => !known.includes(line)), 'new: check the figure, then add the line').toEqual([]);
    expect(known.filter((line) => !numberLines(slug).includes(line)), 'gone: take the line off the list').toEqual([]);
  });
});

describe('the words that have to stay true', () => {
  test('Catalog rollout says who did it above the demo, and why it matters below, without saying it twice', () => {
    const { summary, why, highlights } = readCopy('catalog-rollout');
    expect(summary).toBe("I planned the move to Treez's new product system, and ran every migration myself.");
    expect(why).toMatch(/^Most stores kept their own product list, so a ten-store retailer changed the same price ten times\. In Catalog, it changes once\. I was its product manager\./);
    expect(why).not.toMatch(/planned|migration/);
    expect(why).toContain('In 11 months, active stores using it went from 13% to 90%.');
    expect(highlights.map(highlightText)).toContain('152 of 154 single-store customers on the final schedule, revised after an outage');
    if (!isPrivateDataMissing) expect(brokenRules(pageText('catalog-rollout'), privateRules('catalog-rollout'))).toEqual([]);
  });

  test('Weedy keeps the approved first line and the coworker’s words, and never mentions the reactions', () => {
    const { why, how } = readCopy('weedy');
    expect(why).toMatch(/^Getting our implementation team to keep Salesforce up to date was like pulling teeth\. I couldn’t blame them\./);
    expect(how).toContain('Weedy always brought a smile.');
    expect(pageText('weedy')).not.toMatch(/\bgifs?\b|reaction|danc|\bclips?\b/i);
  });

  test('Distributor Migration says nine days, real use once, who wrote the code, and never solo', () => {
    const { why, how, highlights } = readCopy('distributor-migration');
    expect(highlightText(highlights[0]!)).toBe('9 days from request to production');
    expect(pageText('distributor-migration').match(/real customer migrations/g)).toHaveLength(1);
    expect(why).toContain('directed the AI agents that wrote the code');
    expect(pageText('distributor-migration')).not.toMatch(/\bsolo\b/i);
    expect(how).toMatch(/Claude and Codex wrote the code.*engineer reviewed it/);
  });

  test('the Catalog Migration Service page says that no customer has used it yet', () => {
    expect(readCopy('migration-rules').how).toContain("it's in production. No customer has been migrated with it yet.");
  });

  test('the recommendation engine is a rules-based prototype with no measured impact', () => {
    const { summary, how } = readCopy('recommendation-prototype');
    expect(summary).toMatch(/prototype.*Fixed rules/);
    expect(how).toContain('No store used it, and sales were never measured.');
  });

  test('Use AI and Corc tell one story, in both directions', () => {
    const [useAi, corc] = [readCopy('use-ai'), readCopy('corc')];
    expect(useAi.why).toBe('I built Use AI in less than a day to track my Claude and Codex usage. That little Mac widget inspired [Corc](/work/corc/), which I use in its place today.');
    expect(corc.how).toContain('[Use AI](/work/use-ai/), a widget I built in less than a day.');
    expect(pageText('use-ai')).not.toMatch(/discontinu|retired|no longer/i);
  });

  test('the role lines claim what the text says, no more', () => {
    const roleOf = (slug: string) => readCopy(slug).role;
    expect(roleOf('go-live-forecast')).toBe('Designed + built both charts');
    expect(roleOf('customer-health-score')).toBe('Built the datasets and dashboard, set the weights with the customer success director');
    expect(roleOf('winston-adoption')).toBe('Built the banner and popups, wrote the ideas for the starter tasks');
    expect(roleOf('migration-timeline')).toMatch(/Directed the service.s AI agents$/);
    expect(readCopy('migration-timeline').summary).not.toMatch(/led a/i);
    expect(readCopy('launch-automation').summary).toMatch(/^One form told every team\./);
  });

  test('both Winston pages say what Winston is in their first line', () => {
    for (const slug of ['winston-adoption', 'winston-reports']) expect(readCopy(slug).summary, slug).toMatch(/Winston, Treez's AI teammate/);
  });

  test('the History Log figures that nobody measured stay off the site', () => {
    expect(pageText('prompt-to-product')).not.toMatch(/30 ?%|50 ?%/);
  });

  test('every work page says that its demo is invented', () => {
    for (const slug of Object.keys(demoLines).filter((one) => one !== 'catalog-rollout')) {
      const { demoCaption, demoSummary } = readCopy(slug);
      expect(demoCaption + demoSummary, slug).toMatch(/invented/);
    }
    expect(readCopy('catalog-rollout').demoSummary).toContain('The results of other choices are my best guess.');
  });
});
