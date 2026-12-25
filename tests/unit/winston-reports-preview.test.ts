import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { expect, test } from 'vitest';
import WinstonReportsPreview from '../../src/components/previews/WinstonReportsPreview.astro';
import { YOU } from '../../src/demos/winston-reports/market/menus';
import { fullSizes, indexOf, weighted } from '../../src/demos/winston-reports/pricing/compare';

const rendered = await (await AstroContainer.create()).renderToString(WinstonReportsPreview);
const html = rendered.replace(/ data-astro-cid-\w+/g, '');
const between = (start: string, end: string) => {
  const from = html.indexOf(start) + start.length;
  expect(from, start).toBeGreaterThanOrEqual(start.length);
  return html.slice(from, html.indexOf(end, from)).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
};
const barWidth = (kind: string) => Number(html.slice(html.indexOf(`<i class="${kind}"`)).match(/width:\s*([\d.]+)%/)![1]);

const IDENTICAL = indexOf(YOU, true)!;
const FULL = 100 + weighted(fullSizes(true));

test.each([
  ['identical products', 'full', 'regular', IDENTICAL, '3.8% above market'],
  ['the full menu', 'cut', 'everyday', FULL, '2.5% below market'],
])('on %s, the scene shows the index and the gap of the demo', (_, price, verdict, index, words) => {
  expect(between(`<span class="${price}">`, '</span>')).toBe(index.toFixed(1));
  expect(between(`<p class="${verdict}">`, '</p>')).toBe(words);
  expect(words).toContain(`${Math.abs(index - 100).toFixed(1)}%`);
});

test('both bars use one scale', () => {
  expect(barWidth('over') / barWidth('under')).toBeCloseTo((IDENTICAL - 100) / (100 - FULL), 2);
});
