import { describe, expect, test } from 'vitest';
import { career } from '../../src/data/career';
import { site } from '../../src/data/site';
import {
  PERSON_ID,
  creativeWork,
  currentEmployer,
  person,
  personRef,
  profilePage,
  service,
  toJsonLd,
  webPage,
  webSite,
} from '../../src/lib/structured-data';

const ORIGIN = 'https://chasejepson.com';

function people(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.flatMap(people);
  if (!value || typeof value !== 'object') return [];
  const node = value as Record<string, unknown>;
  const own = node['@type'] === 'Person' ? [node] : [];
  return [...own, ...Object.values(node).flatMap(people)];
}

describe('one person', () => {
  test('the @id is the About page with #person', () => {
    expect(PERSON_ID).toBe(`${ORIGIN}/about/#person`);
  });

  test('every builder names the person by that one @id, name, and address', () => {
    const nodes = [
      webSite(),
      webPage({ url: `${ORIGIN}/skills/`, name: 'Skills' }),
      creativeWork({ url: `${ORIGIN}/work/x/`, name: 'X', description: 'An x.', keywords: ['SQL'] }),
      service({ url: `${ORIGIN}/consulting/x/`, name: 'X', description: 'An x.', serviceType: 'X' }),
      profilePage(),
    ];
    for (const node of nodes) {
      const found = people(node);
      expect(found.length, JSON.stringify(node)).toBeGreaterThan(0);
      for (const one of found) {
        expect(one['@id']).toBe(PERSON_ID);
        expect(one.name).toBe(site.name);
        expect(one.url).toBe(`${ORIGIN}/about/`);
      }
    }
  });

  test('only the profile carries the full person: other pages refer to it', () => {
    expect(Object.keys(personRef).sort()).toEqual(['@id', '@type', 'name', 'url']);
    expect(profilePage().mainEntity).toEqual(person());
    expect(person()).toMatchObject(personRef);
  });
});

describe('the profile', () => {
  test('the job title is plain "Product Manager", which the current role is', () => {
    const now = career.find(({ end }) => end === 'present')!;
    expect(now.title).toMatch(/^Product Manager\b/);
    expect(person().jobTitle).toBe('Product Manager');
  });

  test('works for the current company, and is never called a consultant', () => {
    expect(currentEmployer([
      { company: 'Old Co', end: '2020-01' },
      { company: 'Treez Inc.', end: 'present' },
    ])).toBe('Treez');
    const now = career.find(({ end }) => end === 'present')!;
    expect(person().worksFor).toEqual({
      '@type': 'Organization',
      name: now.company.replace(/ Inc\.$/, ''),
      url: 'https://www.treez.io/',
      description: 'Point-of-sale software for cannabis retailers.',
    });
    expect(String(person().jobTitle)).not.toMatch(/consultant/i);
    expect(JSON.stringify(profilePage())).not.toMatch(/independent consultant/i);
  });

  test('describes the person in the approved line of the home page', () => {
    expect(person().description).toBe(site.role);
  });

  test('names the university from the career list, and the country', () => {
    expect(person().alumniOf).toEqual({ '@type': 'CollegeOrUniversity', name: 'Oregon State University' });
    expect(person().homeLocation).toMatchObject({ name: 'Mexico City', address: { addressCountry: 'MX' } });
  });

  test('links only to LinkedIn and GitHub', () => {
    expect(person().sameAs).toEqual([site.linkedin, site.github]);
  });

  test('lists topics, each one a plain phrase', () => {
    const topics = person().knowsAbout as string[];
    expect(topics.length).toBeGreaterThanOrEqual(5);
    expect(new Set(topics).size).toBe(topics.length);
    expect(topics).toEqual(expect.arrayContaining(['Product management', 'Rocketlane', 'Data migration']));
  });

  test('the About page is a profile page about that person', () => {
    expect(profilePage()).toMatchObject({ '@type': 'ProfilePage', url: `${ORIGIN}/about/` });
  });
});

describe('the other page types', () => {
  test('home is a small website node', () => {
    expect(webSite()).toEqual({ '@type': 'WebSite', url: `${ORIGIN}/`, name: site.name, author: personRef });
  });

  test('a project page is a creative work by the person', () => {
    const work = creativeWork({ url: `${ORIGIN}/work/x/`, name: 'X', description: 'An x.', keywords: ['SQL', 'Jira'] });
    expect(work).toEqual({
      '@type': 'CreativeWork',
      url: `${ORIGIN}/work/x/`,
      name: 'X',
      description: 'An x.',
      keywords: 'SQL, Jira',
      author: personRef,
    });
  });

  test('work at the employer says which company that is, and a personal project does not', () => {
    const page = { url: `${ORIGIN}/work/x/`, name: 'X', description: 'An x.', keywords: ['SQL'] };
    expect(creativeWork({ ...page, isAtEmployer: true }).sourceOrganization).toEqual(person().worksFor);
    expect(creativeWork(page)).not.toHaveProperty('sourceOrganization');
  });

  test('a service page is a service that the person provides, with its own @id', () => {
    const offer = service({ url: `${ORIGIN}/consulting/x/`, name: 'X', description: 'An x.', serviceType: 'Setup' });
    expect(offer).toEqual({
      '@type': 'Service',
      '@id': `${ORIGIN}/consulting/x/#service`,
      url: `${ORIGIN}/consulting/x/`,
      name: 'X',
      description: 'An x.',
      serviceType: 'Setup',
      provider: personRef,
    });
  });
});

describe('toJsonLd', () => {
  test('adds the context, and parses back to the same node', () => {
    const node = webPage({ url: `${ORIGIN}/skills/`, name: 'Skills' });
    expect(JSON.parse(toJsonLd(node))).toEqual({ '@context': 'https://schema.org', ...node });
  });

  test('a value can never close the script tag', () => {
    const text = toJsonLd(webPage({ url: `${ORIGIN}/x/`, name: '</script><script>alert(1)</script>' }));
    expect(text).not.toContain('<');
    expect(JSON.parse(text).name).toBe('</script><script>alert(1)</script>');
  });
});
