import { career } from '../../../src/data/career';
import { cat } from './markers';

const ASTRO_EVENTS = [
  'after-preparation', 'after-swap', 'before-preparation', 'before-swap', 'end', 'hydrate', 'hydration-error',
  'idle', 'load', 'media', 'only', 'page-load', 'unmount', 'visible',
];
const FRAMEWORK_SHAPES = [
  /astro-(?:island|slot|static-slot|retry|cid-[a-z0-9]+)/gi,
  new RegExp(`astro:(?:(?:${ASTRO_EVENTS.join('|')})(?![a-z])|\\$\\{\\w+\\})`, 'gi'),
  /data-astro-[a-z-]+/gi,
  /dataset\.astroPrefetch/g,
  /\.astro_astro_type_script_index_\d+_lang\./g,
  /_astro\//g,
  /self\.Astro/g,
  /\bAstro\[/g,
];
const EMOJI_FONT_STACK = /"(?:Apple Color|Segoe UI|Noto Color) Emoji"/g;
const SITE_SHAPES = [
  /Mexico City/g, /America\/Mexico_City/g,
  /\bTreez\b/g, /\bmulti-state\b/g,
  /\bk-multi(?:--outlined)?\b/g, /\bShow me a video\b/g,
  /\bpc-multi(?:__(?:box|chips|label))?\b/g, /--k-text-multi-label\b/g,
  /\bwa-product--treez\b/g, /\bShow me my empty searches\b/g, /\bShow me who to call\b/g,
  /órale/g,
  /\btreez\b/gi,
  /\bbuena onda\b/gi, /\bestás en tu casa\b/gi, /\bde tu vida\b/g, /\bmar-CHAN-ta \/ mar-CHAN-te\b/g,
  /\b(?:Ciudad de|Parque) México\b/g, /\b(?:[Ii]n|of) Mexico\b/g,
  /\bhang out\b/gi, /\bHang in there\b/g, /\b(?:[Gg]ood|bad) vibes\b/g, /\bthe standard (?:look|reply|message)\b/g,
  /\b(?:In the flow you tick|step in the flow|changes in the flow)\b/g, /\b(?:other good news|Is that good news)\b/g,
  /\b(?:the good jar|keep up the good work)\b/g, /\bThe cure: milk or bread\b/g, /\bwith sun-grown hybrids\b/g,
  /\bfilter them in the Product Catalog\b/g, /\b(?:the import|see it|browser|was) refused\b/g,
  /\bShow me the (?:word|answer)\b/g, /\bmulti-store\b/gi,
  /\bSKU-2020\b/g, /(?<=['"`])2020-(?=\d)/g, /\b(?:from 2020|Copyright 2020|The 2020 flow)\b/g,
  /\bMulti-Pack\b/g, /\bCan['’]t reach - escalated\b/g, /\bVerde Light\b/g, /\bverde-light\b/g,
  /\bstimulate worldwide\b/g, /\bworldwide, non-exclusive\b/g,
  /\/product-catalog\//g, /\brefused(?=\??\s*[:=])/g, /\.\.\.refused\b/g, /(['"`])refused\1/g, /\.terminal\.refused\b/g,
  /(?<=['"`])show-me(?=['"`])/g, /(?<=label:\s?['"`])Show me(?=['"`])/g, /\bconst multi = /g, /\bmulti\?\.parentElement\b/g,
  /\bgood:\s?['"`]good['"`]/g, /RISK_RATINGS\[level\]\) \/ 10/g,
  /(?<=`New project: )\$\{[\w$]+\(/g,
  /```astro\b/g, /\bAstro(?=[\s*]+(?:puts|adds|front matter)\b)/g,
  /\b10,000-product catalog\b/g, /\bthe limit I approved\b/g,
  /\bthe daily rollout schedule\b/g,
  /"Product catalog data"/g,
];

const ABOUT_SHAPES = [
  /\bPortland\b/gi, /\bAmsterdam\b/gi, /\bPuerto[- ]Escondido\b/gi, /\bMexico\b/gi,
  /\b(?:2017–2020|2020–2021)\b/g, /\bShow me the shot\b/g,
];

const strip = (text: string, shapes: RegExp[]) => shapes.reduce((acc, shape) => acc.replace(shape, ' '), text);

export function stripAllowedShapes(text: string, isSitePage: boolean): string {
  return strip(text, [...FRAMEWORK_SHAPES, EMOJI_FONT_STACK, ...(isSitePage ? SITE_SHAPES : [])]);
}

const COMPLIANCE_SHAPES = [
  /\bTHCa(?= (?:x 0\.877|times 0\.877|decarboxylates|at \d|alone is not|as if|flower is a|because|24\.0%|22\.0%|loses|number is wrong|\(358\.48\))|, reflecting|-dominant)/g,
  /\bDelta-9-THC\b/g, /(?<=0\.877 \+ )delta-9\b/g,
  /\bcannabinoid(?= (?:number on a flower COA|profiles)\b)/g,
  /\b[Tt]he lab(?= (?:arc covers|calculation is authoritative|issues a corrected COA)\b)/g,
];

export function stripAcademyProse(file: string, text: string): string {
  const bundle = /^dist\/_astro\/AcademyDemo\.[\w-]+\.js$/.test(file);
  if (bundle || file === 'src/demos/landrace/academy/content/retail.ts') {
    text = text.replace(/\bmulti-packs?\b/g, ' ');
  }
  if (bundle || file === 'src/demos/landrace/academy/content/compliance.ts' ||
      /^(?:dist|public)\/demos\/landrace\/academy\/compliance\.vtt$/.test(file)) {
    return strip(text, COMPLIANCE_SHAPES);
  }
  return text;
}

export function stripCaptionRatio(file: string, text: string): string {
  return file === 'dist/demos/landrace/academy/compliance.vtt'
    ? text.replace(cat('ratio of molecular weig', 'hts works out to 0.8773.'), ' ')
    : text;
}

export const stripAboutShapes = (text: string) => strip(text, ABOUT_SHAPES);

export const EMPLOYER = career.find(({ id }) => id.endsWith('-pos-implementation-specialist'))!.company.toLowerCase();
const CAREER_SHAPES = [
  new RegExp(`\\bstop-${EMPLOYER}-pos-implementation-specialist\\b`, 'gi'),
  new RegExp(`(?<=<span class="name"[^>]*>)${EMPLOYER}(?=</span>)`, 'gi'),
];
export const stripCareerEmployer = (text: string) => strip(text, CAREER_SHAPES);

const CONSULTING_EMPLOYER = new RegExp(`(?<=<h3 class="employer"[^>]*>)${EMPLOYER}(?=</h3>)`, 'gi');
export const stripConsultingEmployer = (text: string) => strip(text, [CONSULTING_EMPLOYER]);

const SEARCH_JOB = new RegExp(`(?<="POS Implementation Specialist II, )${EMPLOYER}(?=")`, 'gi');
export const stripSearchEmployer = (text: string) => strip(text, [SEARCH_JOB]);
