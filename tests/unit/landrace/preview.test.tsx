import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { renderToString } from 'preact-render-to-string';
import { expect, test } from 'vitest';
import LandracePreview from '../../../src/components/previews/LandracePreview.astro';
import market from '../../../src/demos/landrace/fixture/market.json';
import type { MarketFixture } from '../../../src/demos/landrace/fixture/types';
import { DemoReportView } from '../../../src/demos/landrace/report/DemoReportView';
import { buildReport } from '../../../src/demos/landrace/score/build-report';
import { REPORT_NOW } from '../../../src/demos/landrace/score/constants';
import { buildScrapePayload } from '../../../src/demos/landrace/score/scrape-payload';

const STORE = 'store-01';
const fixture = market as MarketFixture;
const report = buildReport(fixture, STORE, new Date(REPORT_NOW));
const { homeName, competitors } = buildScrapePayload(fixture, STORE);
const products = competitors.reduce((sum, { totalProducts }) => sum + totalProducts, 0);

const textOf = (html: string) =>
  html
    .replace(/<style[\s\S]*?<\/style>/g, '')
    .replace(/<!--.*?-->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');
const all = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].map(([, value]) => value);

const html = await (await AstroContainer.create()).renderToString(LandracePreview);
const text = textOf(html);
const demo = textOf(
  renderToString(<DemoReportView report={report} activeTab="summary" onSelectTab={() => {}} />),
);

test('the home page preview shows the first store’s own report', () => {
  const gauge = demo.match(/(\d+) (\S+ vs nearby median) (median \d+) (best nearby \d+)/)!;
  const [, score, delta, median, best] = gauge;
  const [rank] = demo.match(/You (rank|are tied for) #\d+ of \d+/)!;
  expect(all(html, /class="score"[^>]*--to:(\d+)/g)).toEqual([score]);
  for (const shown of [delta, median, best, rank]) expect(text).toContain(shown);
});

test('its small bars are the report’s dimensions, in order', () => {
  const shown = [...text.matchAll(/(Details|Descriptions|Pricing|Breadth|Freshness) (\d+)/g)];
  expect(shown).toHaveLength(report.dimensions.length);
  for (const [index, [, name, score]] of shown.entries()) {
    const { label, home_score } = report.dimensions[index]!;
    expect(label!.toLowerCase()).toContain(name!.toLowerCase());
    expect(score).toBe(String(Math.round(home_score!)));
  }
  expect(all(html, /--score:([\d.]+)%/g).map(Number)).toEqual([
    report.overall_score,
    ...report.dimensions.map((dimension) => dimension.home_score),
  ]);
});

test('its scan reads that store’s menus', () => {
  expect(text).toContain(`Read ${competitors.length} menus near ${homeName} · ${products} products`);
  const last = competitors.slice(-5);
  for (const { name, totalProducts, sampleRows } of last) {
    expect(text).toContain(name);
    expect(text).toContain(`${totalProducts} ✓ ${sampleRows[0]!.name}`);
  }
});
