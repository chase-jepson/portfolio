import { readdirSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { CONSULTING, CONSULTING_PAGES, ROCKETLANE, SERVICES, contactMessage, serviceBySlug, servicesFor } from '../../src/data/consulting';
import { SERVICE_LIST } from '../../src/data/services';
import { brokenRules, isPrivateDataMissing, privateRules } from './helpers/private-data';

const MIN_PROOF = 2;
const MAX_PROOF = 4;
const MAX_DESCRIPTION = 160;
const MAX_TITLE = 60;
const projectFiles = readdirSync('src/content/projects');

const wordsOf = (value: unknown): string => JSON.stringify(value);

describe('the consulting pages', () => {
  test('are the six services in order, each at its own id, with Rocketlane under internal implementation', () => {
    expect(SERVICES.map(({ slug, name }) => [slug, name])).toEqual(SERVICE_LIST.map(({ id, name }) => [id, name]));
    expect(CONSULTING_PAGES.map(({ slug }) => slug)).toEqual([
      'retail-operations', 'internal-software-implementation', 'rocketlane-setup', 'customer-implementation',
      'data-migration', 'product-management', 'development',
    ]);
  });

  test('each starts the inquiry form with its own service', () => {
    for (const { slug, inquiry } of SERVICES) expect(inquiry).toBe(slug);
    expect(ROCKETLANE.inquiry).toBe('internal-software-implementation');
  });

  test('each has a title, a description, and a heading of its own', () => {
    for (const key of ['title', 'description', 'h1'] as const) {
      expect(new Set(CONSULTING_PAGES.map((page) => page[key])).size).toBe(CONSULTING_PAGES.length);
    }
  });

  for (const service of CONSULTING_PAGES) {
    describe(service.slug, () => {
      test(`links to ${MIN_PROOF} to ${MAX_PROOF} project pages as proof, each once, and to no retired one`, () => {
        const slugs = service.proof.map(({ slug }) => slug);
        expect(slugs.length).toBeGreaterThanOrEqual(MIN_PROOF);
        expect(slugs.length).toBeLessThanOrEqual(MAX_PROOF);
        expect(new Set(slugs).size).toBe(slugs.length);
        for (const slug of slugs) {
          expect(projectFiles).toContain(`${slug}.md`);
          if (!isPrivateDataMissing) expect(brokenRules(slug, privateRules('retired-pages'))).toEqual([]);
        }
      });

      test('has a search title, a heading, and a short description', () => {
        expect(service.title.length).toBeGreaterThan(10);
        expect(service.h1).not.toBe('');
        expect(`${service.title} · Chase Jepson`.length).toBeLessThanOrEqual(MAX_TITLE);
        expect(service.description.length).toBeLessThanOrEqual(MAX_DESCRIPTION);
      });

      test('answers questions a buyer asks, each ending in a question mark', () => {
        expect(service.questions.length).toBeGreaterThanOrEqual(2);
        for (const { question, answer } of service.questions) {
          expect(question).toMatch(/\?$/);
          expect(answer.length).toBeGreaterThan(0);
        }
      });
    });
  }
});

test('the six services keep their order, names and ids', () => {
  expect(SERVICE_LIST.map(({ id, name }) => [id, name])).toEqual([
    ['retail-operations', 'Retail Operations'],
    ['internal-software-implementation', 'Internal Software Implementation'],
    ['customer-implementation', 'Customer Implementation'],
    ['data-migration', 'Data Migration'],
    ['product-management', 'Product Management'],
    ['development', 'Development'],
  ]);
});

describe('the words', () => {
  const all = wordsOf({ CONSULTING, CONSULTING_PAGES });

  test('use no number but the ones the owner cleared', () => {
    const cleared = [
      'more than 240 customers', '11-week rollout', '152 of 154 single-store customers', 'nine days',
      '185 steps grouped into 25 cards', 'In 11 months', '13% to 90%',
    ];
    for (const claim of cleared) expect(all).toContain(claim);
    const isCleared = (text: string) => cleared.reduce((rest, claim) => rest.replaceAll(claim, ''), text);
    expect(isCleared(all).replaceAll(/"h1"/g, '').match(/\d+/g)).toBeNull();
  });

  test('claim no date or duration in words, beyond the cleared nine days', () => {
    const months = /\b(?:January|February|March|April|June|July|August|September|October|November|December)\b/;
    expect(all).not.toMatch(months);
    expect(all.replaceAll('nine days', '')).not.toMatch(
      /same day|exact day|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|a few|a couple of) (?:days|weeks|months|years|hours)\b/i,
    );
  });

  test('name Treez in every answer about one of its products, and say who wrote the code', () => {
    const answers = CONSULTING_PAGES.flatMap(({ questions }) => questions.map(({ answer }) => answer.join(' ')));
    const [first, ...rest] = answers.filter((text) => /Migration Service|recommendation prototype/.test(text));
    for (const text of [first!, ...rest.filter((text) => !text.startsWith('It should know'))]) expect(text).toContain('Treez');
    const development = serviceBySlug('development');
    expect(development.credit).toContain('AI tools wrote much of the code, under my direction.');
    expect(development.credit).toContain('Treez');
  });

  test.skipIf(isPrivateDataMissing)('leave out what the owner took out, and every vendor the site keeps out', () => {
    expect(brokenRules(all, privateRules('consulting'))).toEqual([]);
  });

  test('say which examples are real, and put the example that a page pictures first', () => {
    const mixed = CONSULTING_PAGES.filter(({ proof }) => proof.some(({ slug }) => ['catalog-rollout', 'migration-timeline'].includes(slug)));
    expect(mixed).toHaveLength(3);
    for (const { credit } of mixed) expect(credit).toMatch(/ real\. The .* invented\./);
    expect(serviceBySlug('product-management').proof[0]!.slug).toBe('bulk-price-update');
  });

  test('credit the colleague who wrote the first query, beside the 240', () => {
    const treez = serviceBySlug('data-migration').story!.find(({ company }) => company === 'Treez')!;
    expect(treez.text).toContain('A colleague wrote the first SQL query');
  });

  test('say that no customer has migrated with the new service, wherever it is offered as proof of a migration', () => {
    expect(wordsOf(serviceBySlug('data-migration').questions)).toContain('No customer has migrated with it yet.');
    expect(wordsOf(serviceBySlug('development').proof)).toContain('No customer has migrated with it yet.');
  });

  test('tell learning at Williston apart from running launches later', () => {
    const [first, ...later] = serviceBySlug('customer-implementation').story!;
    expect(first).toMatchObject({ company: 'Williston Financial Group', part: 'I learned it' });
    expect(first!.text).toContain('I supported');
    for (const { part } of later) expect(part).toContain('I ran the launches');
  });

  test('never call Chase an independent consultant, name no price, and claim no availability', () => {
    expect(all).not.toMatch(/independent consultant/i);
    expect(all).not.toMatch(/[$€£]\s?\d|\d\s?(usd|mxn|per hour|\/h)/i);
    expect(all).not.toMatch(/small number of|available for|availab|capacity|book now|slots? (?:open|left)/i);
  });

  test('name the 2019 employer only as an employer', () => {
    expect(all.replaceAll('"company":"Weedmaps"', '')).not.toMatch(/weedmaps/i);
  });
});

describe('serviceBySlug', () => {
  test('finds a service, and fails loudly for a slug that has none', () => {
    expect(serviceBySlug('data-migration').name).toBe('Data Migration');
    expect(() => serviceBySlug('data-migrations')).toThrow('no consulting service has the slug "data-migrations"');
  });
});

describe('servicesFor', () => {
  test('finds the services that use a work page as proof', () => {
    expect(servicesFor('launch-automation').map(({ slug }) => slug)).toEqual([
      'internal-software-implementation', 'rocketlane-setup',
    ]);
    expect(servicesFor('use-ai')).toEqual([]);
  });
});

describe('contactMessage', () => {
  test('names the service, and the hub asks about a project', () => {
    expect(contactMessage(SERVICES[0])).toContain(SERVICES[0].topic);
    expect(contactMessage()).toMatch(/project/);
    expect(contactMessage()).toContain('chasejepson.com');
  });
});
