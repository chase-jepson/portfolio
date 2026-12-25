import { describe, expect, test } from 'vitest';
import { EMPLOYER, stripAboutShapes, stripAcademyProse, stripAllowedShapes, stripCaptionRatio, stripCareerEmployer, stripConsultingEmployer, stripSearchEmployer } from './allowed-shapes';
import { cat, lettersOnly } from './markers';

const SITE_CASES: [allowed: string, word: string, nearMiss: string][] = [
  ['offer.treez!.isLive', 'treez', 'treezy'],
  ['Es buena onda', 'buena', 'buena suerte'],
  ['Estás en tu casa', 'casa', 'la casa'],
  ['¿Qué ha sido de tu vida?', 'vida', 'la vida'],
  ['mar-CHAN-ta / mar-CHAN-te', 'chan', 'CHAN'],
  ['la Ciudad de México', 'méxico', 'México lindo'],
  ['cerca del Parque México', 'méxico', 'el Parque'],
  ['more common in Mexico', 'mexico', 'Mexico lindo'],
  ['to chat / hang out', 'hang', 'hang up'],
  ['Hang in there!', 'hang', 'Hang on'],
  ['bad vibes, not cool', 'vibes', 'vibes'],
  ['is the standard reply', 'the standard', 'the standard plan'],
  ['Every step in the flow has a match', 'in the flow', 'stay in the flow'],
  ['Is that good news, or', 'good news', 'good news!'],
  ['keep up the good work!', 'the good', 'the good stuff'],
  ['The cure: milk or bread.', 'the cure', 'the cure for it'],
  ['made with sun-grown hybrids', 'sun-grown', 'sun-grown flower'],
  ['filter them in the Product Catalog and', 'product catalog', 'open the Product Catalog'],
  ['The browser refused that file', 'refused', 'She refused'],
  ['Show me the answer', 'show me', 'Show me more'],
  ['a multi-store move', 'multi', 'multi tool'],
  ['software companies and multi-store retailers', 'multi', 'multi-site retailers'],
  ['"Product catalog data"', 'product catalog', '"Product catalog listing"'],
  ['and a 10,000-product catalog from several days', 'product catalog', 'and a 20,000-product catalog'],
  ['over half a second, the limit I approved.', 'the limit', 'the limit I set'],
  ['subcategory: "Multi-Pack"', 'multi', 'Multi-Packs'],
  ['SKU-2020', '2020', 'SKU-20201'],
  ["['2020-07', 0, 1]", '2020', 'in 2020'],
  ['One flow is from 2020, before', '2020', 'since 2020'],
  ["Can't reach - escalated", 'escalated', 'escalated'],
  ["label: 'Verde Light'", 'verde', 'Verde'],
  ['to stimulate worldwide development', 'worldwide', 'shipped worldwide'],
  ["from '../product-catalog/types'", 'product-catalog', 'product-catalog'],
  ['readonly refused?: readonly', 'refused', 'refused'],
  ['V(i.node,`refused`)', 'refused', 'refused to'],
  ['.terminal.refused{color:red}', 'refused', '.refused{color:red}'],
  ["{ type: 'show-me' }", 'show-me', 'show-me-more'],
  ["label: 'Show me', action", 'show me', "title: 'Show me'"],
  ['const multi = [...root]', 'multi', 'const multiple = 1'],
  ["{ low: 'low', good: 'good', high: 'crowded' }", 'good', "good: 'great'"],
  ['RISK_RATINGS[level]) / 10', 'level', 'level 10'],
  ['`New project: ${M(e.store)}`', '${m(', '`New project: M ${e.store}`'],
  ['```astro', 'astro', 'Astro builds it'],
  ['`?inline`: Astro\n * puts a plain import', 'astro', 'Astro builds it'],
];

describe('the triage allow rules remove only their exact use', () => {
  test.each(SITE_CASES)('%s', (allowed, word, nearMiss) => {
    expect(stripAllowedShapes(allowed, true).toLowerCase()).not.toContain(word.toLowerCase());
    expect(stripAllowedShapes(nearMiss, true)).toBe(nearMiss);
    expect(stripAllowedShapes(allowed, false)).toBe(allowed);
  });
});

describe('the About rules apply only where the About scan uses them', () => {
  test.each([
    ['born in a suburb of Portland.', 'portland'],
    ['{id:`puerto-escondido`,name:`Puerto Escondido`}', 'puerto'],
    ['California · 2017–2020', '2020'],
    ['<button>Show me the shot</button>', 'show me'],
    ['<h3 id="chapter-mexico">3. Mexico</h3>', 'mexico'],
    ['A trip to Amsterdam', 'amsterdam'],
  ])('%s', (allowed, word) => {
    expect(stripAboutShapes(allowed).toLowerCase()).not.toContain(word);
    expect(stripAllowedShapes(allowed, true).toLowerCase()).toContain(word);
  });
});

describe('the 2019 employer may appear only in its career entry', () => {
  const name = EMPLOYER;
  const shown = name[0]!.toUpperCase() + name.slice(1);
  const leaks = (html: string) => lettersOnly(stripCareerEmployer(html)).includes(name);

  test('its id and the timeline part that prints the company are removed', () => {
    const entry = [
      `<span class="name" data-astro-cid-x>${shown}</span>`,
      `<div id="stop-${name}-pos-implementation-specialist"></div>`,
    ].join('');
    expect(leaks(entry)).toBe(false);
  });

  test.each([
    `<p>I worked at ${shown}.</p>`,
    `<span class="name">${shown} Retail</span>`,
    `<span class="title">${shown}</span>`,
    `<span class="mark" aria-hidden="true">${shown}</span>`,
    `<p class="employer-place">${shown}</p>`,
    `<p class="where" data-astro-cid-x>${shown}</p>`,
    `<div id="stop-${name}-sales"></div>`,
  ])('any other use still counts: %s', (html) => {
    expect(leaks(html)).toBe(true);
  });
});

test('the approved line about a daily schedule is allowed only in its own words', () => {
  expect(stripAllowedShapes('the daily rollout schedule', true).trim()).toBe('');
  expect(stripAllowedShapes('The Daily', true)).toBe('The Daily');
});

test('a consulting page may name the 2019 employer only as a heading of its career list', () => {
  const name = EMPLOYER;
  const leaks = (html: string) => lettersOnly(stripConsultingEmployer(html)).includes(name);
  expect(leaks(`<h3 class="employer" data-astro-cid-x>${name}</h3>`)).toBe(false);
  expect(leaks(`<h3 class="employer">${name} Retail</h3>`)).toBe(true);
  expect(leaks(`<h3>${name}</h3>`)).toBe(true);
  expect(leaks(`<p>I worked at ${name}.</p>`)).toBe(true);
});

test('the search data may name the 2019 employer only at the end of the job itself', () => {
  const name = EMPLOYER;
  const leaks = (data: string) => lettersOnly(stripSearchEmployer(data)).includes(name);
  expect(leaks(`"lines":["POS Implementation Specialist II, ${name}"]`)).toBe(false);
  expect(leaks(`"POS Implementation Specialist II, ${name} Retail"`)).toBe(true);
  expect(leaks(`"title":"${name}"`)).toBe(true);
  expect(leaks(`"I worked at ${name}."`)).toBe(true);
});

test('lesson terminology is allowed only in its teaching context', () => {
  const compliance = 'src/demos/landrace/academy/content/compliance.ts';
  const retail = 'src/demos/landrace/academy/content/retail.ts';
  const bundle = 'dist/_astro/AcademyDemo.abc-12.js';
  const prose = 'THCa x 0.877 + delta-9';
  expect(stripAcademyProse(compliance, prose)).toBe('  x 0.877 +  ');
  expect(stripAcademyProse(retail, prose)).toBe(prose);
  expect(stripAcademyProse(bundle, 'multi-pack')).toBe(' ');
  expect(stripAcademyProse(retail, 'multi-packs')).toBe(' ');
  expect(stripAcademyProse('dist/_astro/Other.abc-12.js', prose)).toBe(prose);
  const other = 'THCa flower shop at the lab with a cannabinoid brand and multi-store data';
  expect(stripAcademyProse(bundle, other)).toBe(other);
});

test('only the exact molecular mass statement in the compliance captions is exempt', () => {
  const caption = 'dist/demos/landrace/academy/compliance.vtt';
  const term = cat('weig', 'hts');
  const phrase = 'ratio of molecular ' + term + ' works out to 0.8773.';
  expect(stripCaptionRatio(caption, phrase + term)).toBe(' ' + term);
  expect(stripCaptionRatio(caption, 'scoring ' + term)).toBe('scoring ' + term);
  expect(stripCaptionRatio('dist/demos/landrace/academy/retail.vtt', phrase)).toBe(phrase);
});
