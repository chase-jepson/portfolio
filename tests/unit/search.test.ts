import { describe, expect, test } from 'vitest';
import { contentEntries } from '../../scripts/site-pages.mjs';
import { plain, search, sentencesOf, withoutMarkdown, wordsOf, type SearchEntry } from '../../src/lib/search';

const entry = (id: string, stack: string[], lines: string[] = [], title = id): SearchEntry => ({ id, title, stack, lines });
const ENTRIES = [
  entry('mentions', ['Domo'], ['I moved the forecast out of Salesforce.', 'It works.']),
  entry('built', ['Salesforce Flow', 'MySQL'], ['A form asks five questions.']),
  entry('neither', ['Go'], ['A widget. It can go anywhere, and Zapping is not a tool.']),
];
const ids = (query: string) => search(ENTRIES, query).map(({ id }) => id);

describe('search', () => {
  test('lists what was built with the tool before what only mentions it, and says why', () => {
    expect(search(ENTRIES, 'salesforce')).toEqual([
      { id: 'built', reason: { kind: 'stack', items: ['Salesforce Flow'] } },
      { id: 'mentions', reason: { kind: 'line', text: 'I moved the forecast out of Salesforce.' } },
    ]);
  });
  test('needs every word, in any order', () => {
    expect(ids('flow salesforce')).toEqual(['built']);
    expect(ids('salesforce parabola')).toEqual([]);
  });
  test('in a sentence, a word may have an ending, but it is never a part of another word', () => {
    const all = [entry('x', [], ['My teammate posted two forecasts in Slack. AI helped, and it works.'])];
    const found = (query: string) => search(all, query).length;
    expect(['forecast', 'forecasts', 'post', 'AI', 'ai'].map(found)).toEqual([1, 1, 1, 1, 1]);
    expect(['team', 'pos', 'cast', 'it'].map(found)).toEqual([0, 0, 0, 0]);
  });
  test('puts what is about it before what was built with it, in the order of the topic', () => {
    const about = (id: string, place: number) => ({ ...entry(id, []), topics: [{ name: 'AI tools', words: [], place }] });
    const all = [entry('built', ['AI tools']), about('second', 1), about('first', 0)];
    expect(search(all, 'AI tools').map(({ id }) => id)).toEqual(['first', 'second', 'built']);
  });
  test('two topics answer a long title, but one topic per word is no answer', () => {
    const topics = [{ name: 'Data analysis', words: ['analytics'] }, { name: 'Product management', words: ['product manager'] }, { name: 'Teams', words: ['team lead'] }];
    const all = [{ ...entry('x', ['Salesforce']), topics }];
    expect(search(all, 'data and analytics product manager')).toEqual([{ id: 'x', reason: { kind: 'topic', items: ['Data analysis', 'Product management'] } }]);
    expect(search(all, 'analytics team')).toEqual([]);
    expect(search(all, 'salesforce analytics')).toEqual([{ id: 'x', reason: { kind: 'stack', items: ['Salesforce'] } }]);
  });
  test('the words of a sentence result stand in one sentence, and small words don’t count', () => {
    const all = [entry('one', [], ['A point of sale.']), entry('two', [], ['It gives a point.', 'We had a sale of the year.'])];
    expect(search(all, 'point of sale').map(({ id }) => id)).toEqual(['one']);
    expect(wordsOf('head of implementation')).toEqual(['implementation']);
    expect(wordsOf('head of')).toEqual(['head', 'of']);
  });
  test('finds a tool by its start, and the capitals at the end of a tool', () => {
    expect(ids('sales')).toEqual(['built']);
    expect(ids('sql')).toEqual(['built']);
    expect(ids('force')).toEqual([]);
    const tools = [entry('a', ['Zapier']), entry('b', ['Rocketlane']), entry('c', ['FastAPI', 'Next.js'])];
    const found = (query: string) => search(tools, query).map(({ id }) => id);
    expect([found('api'), found('etl'), found('nextjs')]).toEqual([['c'], [], ['c']]);
  });
  test('says "built with" first only when the tools cover the whole search', () => {
    const topics = [{ name: 'Automation', words: ['no-code'] }];
    const all = [entry('codex', ['Codex'], ['There is no server.', 'No undo.']), { ...entry('flow', ['Zapier']), topics }];
    expect(search(all, 'no code')).toEqual([{ id: 'flow', reason: { kind: 'topic', items: ['Automation'] } }]);
  });
  test('finds plurals, other spellings, and a role at any level', () => {
    const all = [entry('x', ['Postgres'], ['One SKU has a tax and a delivery.'])];
    for (const query of ['SKUs', 'taxes', 'deliveries', 'PostgreSQL', 'senior sku']) expect(search(all, query).length, query).toBe(1);
  });
  test('a short word counts only as a whole tool', () => {
    expect(ids('go')).toEqual(['neither']);
    expect(ids('sa')).toEqual([]);
  });
  test('ignores case, accents, curly quotes and stray marks', () => {
    expect(plain('RÉSUMÉ’s')).toBe("resume's");
    expect(ids('  SALESFORCE, ')).toEqual(['built', 'mentions']);
    expect(wordsOf('Next.js, C#.')).toEqual(['next.js', 'c#']);
  });
  test('an empty search has no results', () => {
    for (const query of ['', '  ', '?!', '...']) expect(ids(query)).toEqual([]);
  });
});

test('Markdown and headings stay out of the sentences', () => {
  const body = '## Why it matters\n\n**Try:** [a rule](/work/x/?open=rule#demo). I used `Zapier`.\n';
  expect(sentencesOf(withoutMarkdown(body))).toEqual(['Try: a rule.', 'I used Zapier.']);
});

test('every tool that a project page lists finds that project', () => {
  const all = contentEntries().map(({ slug, title, stack }: { slug: string; title: string; stack: string[] }) => entry(slug, stack, [], title));
  expect(all.length).toBeGreaterThan(20);
  for (const { id, stack } of all) {
    for (const tool of stack) expect(search(all, tool).map((result) => result.id), tool).toContain(id);
  }
});
