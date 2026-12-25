import { readFileSync, readdirSync } from 'node:fs';
import { parse } from 'yaml';
import { finalText, type Highlight } from '../../../src/lib/highlight';

const FOLDER = 'src/content/projects';

export interface ProjectCopy {
  title: string;
  summary: string;
  role: string;
  roleShort?: string;
  highlights: Highlight[];
  demoCaption: string;
  demoSummary: string;
  why: string;
  how: string;
}

export const projectSlugs = () => readdirSync(FOLDER).filter((file) => file.endsWith('.md')).map((file) => file.slice(0, -3));

export function readCopy(slug: string): ProjectCopy {
  const [, front = '', ...rest] = readFileSync(`${FOLDER}/${slug}.md`, 'utf8').split('---\n');
  const [why = '', how = ''] = rest.join('---\n').split('## How it works');
  return { ...(parse(front) as Omit<ProjectCopy, 'why' | 'how'>), why: why.replace('## Why it matters', '').trim(), how: how.trim() };
}

export const visible = (markdown: string) => markdown.replace(/\]\([^)]*\)/g, ']').replace(/[*`[\]]/g, ' ');
export const wordCount = (text: string) => visible(text).split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
export const highlightText = (highlight: Highlight) => `${finalText(highlight)} ${highlight.label}`;
