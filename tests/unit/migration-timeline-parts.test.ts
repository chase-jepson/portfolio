import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { parse } from 'yaml';
import { CALLS, collection, hitByAccident, newPrice, oldPrice, PACKAGES } from '../../src/demos/migration-timeline/clearance/tags';
import { addressFor, nextPart, openFrom, PARTS, partOf } from '../../src/demos/migration-timeline/exercises';
import { categoryOf, caught, DRAFT, EXCEPTION, FIRST_FILE, NEXT_FILE, TRAP_ID } from '../../src/demos/migration-timeline/rule/rule';
import { CARDS, STEPS } from '../../src/demos/migration-timeline/map/world';
import { SERVICES } from '../../src/data/consulting';
import { finalText, type Highlight } from '../../src/lib/highlight';
import { brokenRules, isPrivateDataMissing, privateRules } from './helpers/private-data';

describe('the address of each part', () => {
  test('opens it, from the demo’s own address or the page around it', () => {
    for (const { id } of PARTS) expect(openFrom(`?open=${id}`)).toBe(id);
    expect(openFrom('', '?ref=x&open=clearance')).toBe('clearance');
    expect(partOf(openFrom('?open=second-review')!)).toBe('map');
  });

  test('ignores one that names no part', () => {
    expect(openFrom('?open=nothing', '')).toBeUndefined();
    expect(openFrom('')).toBeUndefined();
  });

  test('keeps the rest of the address, and the map needs none', () => {
    const href = 'https://chasejepson.com/work/migration-timeline/?ref=x&open=clearance#how';
    expect(addressFor('launch-night', href)).toBe('/work/migration-timeline/?ref=x&open=launch-night#how');
    expect(addressFor('map', href)).toBe('/work/migration-timeline/?ref=x#how');
  });

  test('the parts lead from one to the next, across the three chapters', () => {
    expect(PARTS.map(({ id }) => nextPart(id)?.id)).toEqual(['clearance', 'launch-night', 'lost-products', 'teach-a-rule', undefined]);
    expect([...new Set(PARTS.map(({ chapter }) => chapter))]).toEqual(['parabola', 'snowflake', 'service']);
  });

  test('every link on the site to a part names a real one', () => {
    const page = readFileSync('src/content/projects/migration-timeline.md', 'utf8');
    const links = [...page.matchAll(/\?open=([\w-]+)#demo\)/g)].map(([, id]) => id!);
    const answers = SERVICES.flatMap(({ questions }) => questions).flatMap(({ link }) => link?.href ?? []);
    const proof = answers.flatMap((href) => /^\/work\/migration-timeline\/\?open=([\w-]+)#demo$/.exec(href)?.[1] ?? []);
    expect(links).toHaveLength(5);
    expect(proof).toHaveLength(1);
    for (const id of [...links, ...proof]) expect(openFrom(`?open=${id}`), id).toBe(id);
  });
});

describe('the clearance discount', () => {
  test('the old system prices one package, and a collection of products prices all three', () => {
    expect(PACKAGES.map(oldPrice)).toEqual([5, 20, 20]);
    expect(collection(PACKAGES)).toEqual(['Plum Gummies']);
    expect(PACKAGES.map((each) => newPrice(each, PACKAGES))).toEqual([5, 5, 5]);
    expect(hitByAccident(PACKAGES).map(({ id }) => id)).toEqual(['PKG-B', 'PKG-C']);
  });

  test('without a tagged package, nothing changes', () => {
    const fresh = PACKAGES.filter(({ tag }) => !tag);
    expect(hitByAccident(fresh)).toEqual([]);
  });

  test('only leaving it behind is right', () => {
    expect(CALLS.filter(({ isRight }) => isRight).map(({ id }) => id)).toEqual(['leave']);
  });
});

describe('the rule', () => {
  const rule = [...DRAFT, EXCEPTION];
  const wrong = (when: Parameters<typeof caught>[1], file = FIRST_FILE) => file.filter((product) => categoryOf(product, when) !== product.right).map(({ id }) => id);

  test('before it, every pre-roll is filed as flower', () => {
    expect(FIRST_FILE.filter((product) => categoryOf(product, null) !== product.right)).toHaveLength(4);
  });

  test('the first draft catches one jar by mistake, and the exception lets it go', () => {
    expect(caught(FIRST_FILE, DRAFT)).toHaveLength(5);
    expect(wrong(DRAFT)).toEqual([TRAP_ID]);
    expect(wrong(rule)).toEqual([]);
  });

  test('the same rule gets the next file right, which the draft would not', () => {
    expect(wrong(rule, NEXT_FILE)).toEqual([]);
    expect(caught(NEXT_FILE, rule)).toHaveLength(2);
    expect(wrong(DRAFT, NEXT_FILE)).toEqual(['b2']);
  });
});

describe('the project page', () => {
  const [, front = '', body = ''] = readFileSync('src/content/projects/migration-timeline.md', 'utf8').split('---\n', 3);
  const page = parse(front) as { title: string; highlights: Highlight[]; demoSummary: string; demoCaption: string; summary: string };
  const highlights = page.highlights.map((highlight) => `${finalText(highlight)} ${highlight.label}`);

  test('counts the cards and steps that the map draws', () => {
    expect(highlights[0]).toBe(`${STEPS.length} steps in my inventory template, in ${CARDS.length} cards`);
    expect(page.demoSummary).toContain(`all ${STEPS.length} steps in ${CARDS.length} cards`);
  });

  test('credits the first query, and says who ran the moves', () => {
    expect(body).toContain('A colleague wrote the first SQL query, using my tables. I extended it and ran every Catalog migration myself.');
    expect(body).not.toContain('most of the moves');
  });

  test('credits the engineers, and says that the service has moved no customer yet', () => {
    expect(body).toContain('Platform engineers built and approved the first infrastructure. It’s in production. No customer has migrated through it yet.');
    expect(highlights[3]).toBe('0 customers migrated through the new service, now in production');
  });

  test('claims the handoff only for the months that both records agree on', () => {
    expect(highlights[2]).toBe('100% of checklists opened by the specialist I trained, April–July 2025');
    expect(body).toContain('By spring 2025, every new migration from another system was assigned to them.');
  });

  test('stays short: Chase’s ceilings for a project page', () => {
    const words = (text: string) => text.replaceAll(/\]\([^)]*\)/g, ']').match(/[^\s*[\]]*\w[^\s*[\]]*/g)!.length;
    const [why, how] = body.split('## Why it matters')[1]!.split('## How it works');
    expect(words(why!)).toBeLessThanOrEqual(40);
    expect(words(how!)).toBeLessThanOrEqual(90);
    expect(words(page.demoCaption)).toBeLessThanOrEqual(15);
    expect(words(page.summary)).toBeLessThanOrEqual(18);
    expect(words(page.demoSummary)).toBeLessThanOrEqual(70);
  });

  test.skipIf(isPrivateDataMissing)('breaks no private rule', () => {
    expect(brokenRules(`${front}\n${body}`, privateRules('migration-timeline'))).toEqual([]);
  });
});
