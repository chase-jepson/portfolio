import { renderToString } from 'preact-render-to-string';
import { describe, expect, test } from 'vitest';
import { SummaryCards } from '../../../src/demos/landrace/app/SummaryCards';
import { PICKABLE_IDS } from '../../../src/demos/landrace/fixture/generate';
import market from '../../../src/demos/landrace/fixture/market.json';
import type { MarketFixture } from '../../../src/demos/landrace/fixture/types';
import { byDistance, competitorsOf } from '../../../src/demos/landrace/report/lib/derive';
import { formatScore, type ReportPayload } from '../../../src/demos/landrace/report/lib/report';
import { buildReport } from '../../../src/demos/landrace/score/build-report';
import { REPORT_NOW } from '../../../src/demos/landrace/score/constants';

const reportFor = (id: string) => buildReport(market as MarketFixture, id, new Date(REPORT_NOW));
const decode = (html: string) =>
  html.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const textOf = (html: string) => decode(html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

const render = (report: ReportPayload) => renderToString(<SummaryCards report={report} />);
const CARD = 'data-testid="summary-card"';
const cardsOf = (report: ReportPayload) =>
  render(report).split(CARD).slice(1).map((html) => textOf(`<li ${html.split('</li>')[0]}`));

describe('summary cards', () => {
  test.each(PICKABLE_IDS)('%s: six cards tell the story in order, with the numbers of the report', (id) => {
    const report = reportFor(id);
    const cards = cardsOf(report);
    const [rank, best, worst] = report.headline_insights!;
    const top = report.improvements[0]!;
    const rival = byDistance(competitorsOf(report.leaderboard))[0]!;
    expect(cards).toHaveLength(6);
    expect(cards[0]).toContain(report.home_store.name);
    expect(cards[0]).toContain(`Rank ${report.rank} of ${report.leaderboard.length}`);
    expect(cards[0]).toContain(formatScore(report.overall_score));
    for (const [index, insight] of [rank!, best!, worst!].entries()) {
      expect(cards[index + 1]).toContain(insight.headline);
      expect(cards[index + 1]).toContain(insight.detail);
    }
    expect(cards[4]).toContain(top.title);
    expect(cards[4]).toContain(top.impact_label);
    expect(cards[5]).toContain(rival.name);
    expect(cards[5]).toContain(`${rival.miles!.toFixed(1)} miles away`);
    expect(cards[5]).toContain(formatScore(rival.overall_score!));
  });

  test.each(PICKABLE_IDS)('%s: the numbers beside the bars are the ones in the sentence', (id) => {
    const report = reportFor(id);
    const cards = cardsOf(report);
    for (const index of [2, 3]) {
      const [, mine, nearby] = /You score ([\d.]+) against a nearby median of ([\d.]+)/.exec(cards[index]!)!;
      expect(cards[index]).toMatch(new RegExp(`You ${mine} .*Nearby median ${nearby} `));
    }
  });

  test.each(PICKABLE_IDS)('%s: names exactly the dimensions where the rival scores higher', (id) => {
    const report = reportFor(id);
    const home = report.leaderboard.find((row) => row.is_home)!;
    const rival = byDistance(competitorsOf(report.leaderboard))[0]!;
    const card = cardsOf(report)[5]!;
    const isPricingLeftOut = card.includes('Pricing is left out');
    const judged = report.dimensions.filter(({ key }) => !(isPricingLeftOut && key === 'menu_prices'));
    const higher = judged.filter(({ key }) => rival.dimensions![key!]! > home.dimensions![key!]!).map(({ label }) => label!);
    const listed = card.slice(card.indexOf('They score higher')).replace('Pricing is left out', '');
    expect(listed).toContain(higher.length === 0 ? `none of the ${judged.length} dimensions` : `${higher.length} of ${judged.length} dimensions`);
    expect(report.dimensions.filter(({ label }) => listed.toLowerCase().includes(label!.toLowerCase())).map((d) => d.label)).toEqual(higher);
  });

  test.each(PICKABLE_IDS)('%s: one h1, a heading per card, and no broken or forbidden words', (id) => {
    const html = render(reportFor(id));
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.match(/<h2/g)).toHaveLength(5);
    const text = textOf(html);
    expect(text).not.toMatch(/NaN|Infinity|undefined|null|\[object Object\]/);
    expect(text.replace(/average distance from the nearby price/gi, '')).not.toMatch(/\bpts\b|top quartile|\bleader\b|\b(average|avg|mean)\b/i);
  });

  test.each(PICKABLE_IDS)('%s: every card that talks about fresh or stale content says where the dates come from', (id) => {
    const NOTE = "Edit dates are invented. The live product can't see them.";
    const cards = cardsOf(reportFor(id));
    for (const [index, card] of cards.entries()) {
      const claims = /fresh|stale/i.test(card.replace(NOTE, ''));
      expect(card.split(NOTE).length - 1, `card ${index + 1}`).toBe(claims ? 1 : 0);
    }
    if (id === 'store-05') expect(cards.filter((card) => card.includes(NOTE)).length).toBeGreaterThanOrEqual(3);
  });

  test('a rival that scores higher nowhere gets a true sentence', () => {
    const report = reportFor('store-01');
    const zero = Object.fromEntries(report.dimensions.map(({ key }) => [key, 0]));
    const leaderboard = report.leaderboard.map((row) => (row.is_home ? row : { ...row, dimensions: zero }));
    expect(cardsOf({ ...report, leaderboard })[5]).toMatch(/They score higher on none of the \d dimensions\./);
  });
});
