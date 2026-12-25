import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { WORK_GROUPS } from './data/work-groups';
import { curlAll } from './lib/curly';
import { MAX_LEADS, isLeadOfLabel } from './lib/lead-line';
import { HOME_COUNT } from './lib/home-features';
import { PUBLIC_REPO } from './lib/public-repo';

const highlight = z.union([
  z.strictObject({ value: z.string(), label: z.string(), lead: z.string().optional() }),
  z.strictObject({
    countTo: z.number(),
    format: z.string().includes('{n}').optional(),
    label: z.string(),
    lead: z.string().optional(),
  }),
]).refine(isLeadOfLabel, 'a lead is the start of its own label');

const fields = z.strictObject({
  order: z.number(),
  title: z.string(),
  searchTitle: z.string().optional(),
  heading: z.string().optional(),
  org: z.string(),
  kind: z.enum(['work', 'project']),
  homeOrder: z.number().int().min(1).max(HOME_COUNT).optional(),
  group: z.enum(WORK_GROUPS).optional(),
  summary: z.string(),
  hint: z.string(),
  role: z.string(),
  roleShort: z.string().optional(),
  stack: z.array(z.string()).min(1),
  years: z.string(),
  links: z
    .strictObject({
      github: z.url().regex(PUBLIC_REPO, 'link only to a public copy: see src/lib/public-repo.ts').optional(),
      appStore: z.url().optional(),
      site: z.url().optional(),
    })
    .default({}),
  highlights: z
    .array(highlight)
    .length(4)
    .refine((all) => all.filter(({ lead }) => lead !== undefined).length <= MAX_LEADS, 'the line above the demo has room for two results'),
  demo: z.string(),
  demoSize: z.enum(['standard', 'tall', 'full']),
  demoCaption: z.string(),
  demoSummary: z.string(),
  status: z.enum(['in-progress', 'prototype']).optional(),
  roles: z
    .array(z.enum(['cannabis-retail', 'data-analytics', 'ai-devtools', 'implementation']))
    .min(1),
  arch: z.array(z.string()).min(2),
});

const projects = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/projects' }),
  schema: fields
    .refine(({ kind, group }) => kind === 'project' || group, 'a work entry needs a group')
    .refine(
      ({ title, heading }) => heading === undefined || heading.replaceAll('\u00ad', '') === title,
      'a heading is the title with soft hyphens, nothing else',
    )
    .transform(curlAll),
});

export const collections = { projects };
