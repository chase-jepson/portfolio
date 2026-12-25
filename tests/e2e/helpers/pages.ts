import { contentEntries, sitePages } from '../../../scripts/site-pages.mjs';
import type { WorkGroup } from '../../../src/data/work-groups';
import type { Highlight } from '../../../src/lib/highlight';
import { byPlace } from '../../../src/lib/work';

export const MISSING_PAGE = '/not-a-page/';

export const ALL_PAGES: string[] = [...sitePages(), MISSING_PAGE];

export interface Entry {
  slug: string;
  number: string;
  data: {
    kind: 'work' | 'project';
    demo: string;
    title: string;
    heading?: string;
    searchTitle?: string;
    org: string;
    order: number;
    group?: WorkGroup;
    summary: string;
    homeOrder?: number;
    links?: { github?: string; appStore?: string; site?: string };
    highlights: Highlight[];
    role: string;
    roleShort?: string;
    hint: string;
    years: string;
  };
}

function entriesOf(kind: Entry['data']['kind']): Entry[] {
  return contentEntries()
    .map(({ slug, ...data }) => ({ slug, data: data as Entry['data'] }))
    .filter(({ data }) => data.kind === kind)
    .toSorted(byPlace)
    .map((entry, index) => ({ ...entry, number: String(index + 1).padStart(2, '0') }));
}

export const PROJECTS = entriesOf('project');
export const WORK = entriesOf('work');
