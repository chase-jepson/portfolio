import { career } from '../data/career';
import { CONSULTING_PAGES } from '../data/consulting';
import { SHOW_CONSULTING } from '../data/consulting-switch';
import { site } from '../data/site';
import { RETAIL, SKILLS, UNLISTED_TOPICS } from '../data/search-topics';
import type { ProjectEntry } from './projects';
import { sentencesOf, withoutMarkdown, type SearchEntry } from './search';

export const TOOLS = [
  'Salesforce', 'SQL', 'Rocketlane', 'Zapier', 'Jira', 'Domo', 'Pendo', 'Snowflake', 'Parabola', 'Google Sheets',
  'Claude', 'Codex', 'SwiftUI', 'Next.js',
] as const;

export const BUTTONS = [
  { kind: 'Software', names: [...TOOLS] as string[] },
  { kind: 'Skills', names: SKILLS.map(({ name }) => name) },
  { kind: 'Retail', names: RETAIL.map(({ name }) => name) },
];

const topicsOf = (id: string) =>
  [...SKILLS, ...RETAIL, ...UNLISTED_TOPICS]
    .filter(({ projects }) => projects.includes(id))
    .map(({ name, words, projects }) => ({ name, words, place: projects.indexOf(id) }));

const notesOn = (id: string) =>
  SHOW_CONSULTING ? CONSULTING_PAGES.flatMap(({ proof }) => proof).filter(({ slug }) => slug === id).map(({ note }) => note) : [];

export const toSearchEntry = ({ id, data, body }: Pick<ProjectEntry, 'id' | 'data' | 'body'>): SearchEntry => ({
  id,
  title: data.title,
  stack: data.stack,
  topics: topicsOf(id),
  lines: [
    ...[data.summary, data.role, withoutMarkdown(body ?? ''), data.demoSummary].flatMap(sentencesOf),
    ...data.highlights.map(({ label }) => label),
    ...data.arch,
    ...notesOn(id).flatMap(sentencesOf),
  ],
});

const UNLISTED = career.find(({ id }) => id === 'weedmaps-pos-implementation-specialist')!.company;

const textsIn = (value: unknown): string[] => {
  if (typeof value === 'string') return value === UNLISTED || /^(\/|https?:)/.test(value) ? [] : sentencesOf(value);
  return value && typeof value === 'object' ? Object.values(value).flatMap(textsIn) : [];
};

const jobs = career.map(({ title, company }) => `${title}, ${company}`);

export const otherPages: readonly SearchEntry[] = [
  { id: site.linkedin, title: 'My LinkedIn profile', stack: [], lines: jobs },
  { id: site.resume, title: 'My résumé', stack: [], lines: jobs },
  ...(SHOW_CONSULTING
    ? CONSULTING_PAGES.map((page) => ({ page, id: `/consulting/${page.slug}/` })).map(({ page, id }) => (
        { id, title: `Consulting: ${page.name}`, stack: [], topics: topicsOf(id), lines: textsIn(page) }))
    : []),
  { id: '/skills/', title: 'AI skills: my Claude Code skills', stack: ['Claude Code'], lines: ['Four Claude Code skills I designed and directed.'] },
  { id: '/about/#career', title: 'About: my career', stack: [], lines: [...jobs, ...career.map(({ line }) => line)] },
];
