import { CONSULTING, CONSULTING_PAGES } from '../data/consulting';
import { SHOW_CONSULTING } from '../data/consulting-switch';
import { EMPLOYER_MAKES, byEmployer, career, formatWhen } from '../data/career';
import { site } from '../data/site';
import { getOrdered } from '../lib/projects';
import { JOB_TITLE, absoluteUrl, currentEmployer } from '../lib/structured-data';

const link = (name: string, path: string, note: string) => `- [${name}](${absoluteUrl(path)}): ${note}`;

const [school, ...employers] = byEmployer(career);
const [now, ...before] = employers.toReversed();
const lastRole = ({ company, stops }: (typeof employers)[number]) => `${stops.at(-1)!.title} at ${company}`;
const STATUS: Readonly<Record<string, string>> = {
  'launch-automation': ' Store requests still use the form. The migration and calendar automations are off.',
};
const facts = [
  `- Now: ${JOB_TITLE} at ${currentEmployer()}, which makes ${EMPLOYER_MAKES}. At ${currentEmployer()} since ${formatWhen(now!.stops[0]!.start)}.`,
  `- Before: ${before.map(lastRole).join('; ')}.`,
  `- Education: ${school!.stops[0]!.title}, ${school!.company}.`,
  ...(SHOW_CONSULTING ? [`- Consulting: ${CONSULTING.where} ${CONSULTING.pricing}`] : []),
  `- Contact: ${SHOW_CONSULTING ? `the "Discuss a project" button at ${absoluteUrl('/consulting/')} opens a short form, or ` : ''}LinkedIn, ${site.linkedin}`,
  `- GitHub: ${site.github}`,
  '',
];

const consulting = [
  '## Consulting',
  '',
  link(CONSULTING.h1, '/consulting/', CONSULTING.description),
  ...CONSULTING_PAGES.map(({ slug, name, description }) => link(name, `/consulting/${slug}/`, description)),
  '',
];

export const GET = async () => {
  const work = await getOrdered('work');
  const projects = await getOrdered('project');
  const text = [
    `# ${site.name}`,
    '',
    `> ${site.homeDescription}`,
    '',
    ...facts,
    ...(SHOW_CONSULTING ? consulting : []),
    '## Work at Treez',
    '',
    link('All work', '/work/', 'every demo, by group'),
    ...work.map(({ id, data }) => link(data.title, `/work/${id}/`, data.summary + (STATUS[id] ?? ''))),
    '',
    '## Personal apps',
    '',
    link('Apps', '/projects/', 'the apps I built on my own time'),
    ...projects.map(({ id, data }) => link(data.title, `/work/${id}/`, data.summary)),
    '',
    '## About',
    '',
    link('Search', '/search/', 'every project by software, skill or retail term'),
    link('About', '/about/', 'who I am, my career and how to reach me'),
    link('Résumé', site.resume, 'PDF, two pages'),
    link('AI skills', '/skills/', 'Four Claude Code skills I designed and directed.'),
    '',
  ].join('\n');
  return new Response(text, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
};
