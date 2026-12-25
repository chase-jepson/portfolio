import { renderToString } from 'preact-render-to-string';
import { describe, expect, test } from 'vitest';
import { PICKABLE_IDS } from '../../../src/demos/landrace/fixture/generate';
import market from '../../../src/demos/landrace/fixture/market.json';
import type { FixtureStore, MarketFixture, MenuItem } from '../../../src/demos/landrace/fixture/types';
import { SummaryCards } from '../../../src/demos/landrace/app/SummaryCards';
import { DemoReportView } from '../../../src/demos/landrace/report/DemoReportView';
import { DEMO_TABS, type DemoTabId } from '../../../src/demos/landrace/report/ReportTabs';
import { CompetitorDetail } from '../../../src/demos/landrace/report/components/CompetitorDetail';
import { categoryLabel } from '../../../src/demos/landrace/report/lib/derive';
import type { ReportPayload } from '../../../src/demos/landrace/report/lib/report';
import { buildReport } from '../../../src/demos/landrace/score/build-report';
import { selectCohort } from '../../../src/demos/landrace/score/cohort';
import { REPORT_NOW } from '../../../src/demos/landrace/score/constants';
import { THIN_PRICE_ADVICE, thinPriceNote } from '../../../src/demos/landrace/score/pricing-gap';

const fixture = market as MarketFixture;
const storeOf = (id: string) => fixture.stores.find((s) => s.id === id) as FixtureStore;
const reportFor = (id: string) => buildReport(fixture, id, new Date(REPORT_NOW));
const textOf = (html: string) => html.replace(/<!--.*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

const middle = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const half = s.length >> 1;
  return s.length % 2 ? s[half]! : (s[half - 1]! + s[half]!) / 2;
};
const isSameProduct = (a: MenuItem, b: MenuItem) =>
  a.category === b.category && a.subcategory === b.subcategory && a.weight === b.weight;
function compared(s: FixtureStore, nearby: FixtureStore[]) {
  return s.scrape.items
    .filter((i) => i.price !== null && i.subcategory !== '' && i.weight !== '')
    .flatMap((i) => {
      const sellers = nearby
        .map((n) => n.scrape.items.filter((o) => o.price !== null && isSameProduct(i, o)).map((o) => o.price as number))
        .filter((prices) => prices.length > 0);
      if (sellers.length < 3) return [];
      const nearbyPrice = middle(sellers.flat());
      const price = i.price as number;
      return [{ ...i, price, nearbyPrice, stores: sellers.length, gap: (100 * (price - nearbyPrice)) / nearbyPrice }];
    });
}
const averageGap = (rows: { gap: number }[]) => rows.reduce((sum, r) => sum + Math.abs(r.gap), 0) / rows.length;
const dollars = (n: number) => `$${n.toFixed(2)}`;
function atNearbyPrices(id: string) {
  const nearbyPrice = new Map(compared(storeOf(id), selectCohort(fixture, id)).map((r) => [r.id, r.nearbyPrice]));
  const reprice = (s: FixtureStore): FixtureStore => ({
    ...s, scrape: { ...s.scrape, items: s.scrape.items.map((i) => ({ ...i, price: nearbyPrice.get(i.id) ?? i.price })) },
  });
  const stores = fixture.stores.map((s) => (s.id === id ? reprice(s) : s));
  return buildReport({ ...fixture, stores }, id, new Date(REPORT_NOW));
}

describe('every price claim compares the same type and size, checked against the menus', () => {
  test.each(PICKABLE_IDS)('%s: the score, the inputs, and the counts', (id) => {
    const rows = compared(storeOf(id), selectCohort(fixture, id));
    const dimension = reportFor(id).dimensions.find((d) => d.key === 'menu_prices')!;
    const distance = averageGap(rows);
    expect(dimension.evidence.compared_sku_count).toBe(rows.length);
    expect(dimension.evidence.left_out_sku_count).toBe(storeOf(id).scrape.items.length - rows.length);
    const off = (shown: unknown, exact: number) => Math.abs((shown as number) - exact);
    expect(off(dimension.evidence.price_distance_pct, distance)).toBeLessThanOrEqual(0.0501);
    expect(off(dimension.home_score, Math.max(0, 100 - 4 * distance))).toBeLessThanOrEqual(0.0501);
  });

  const cards = PICKABLE_IDS.flatMap((id) => reportFor(id).improvements.filter((i) => i.dimension === 'menu_prices').map((card) => ({ id, card })));

  test('four stores have a pricing card: three with high prices, and one with room to raise', () => {
    const roomToRaise = cards.filter(({ card }) => card.title!.includes('room to raise')).map(({ id }) => id);
    expect(cards.map(({ id }) => id)).toEqual(['store-01', 'store-03', 'store-04', 'store-05']);
    expect(roomToRaise).toEqual(['store-03']);
  });

  test.each(cards)('$id: the card counts, the products it names, and their nearby price', ({ id, card }) => {
    const rows = compared(storeOf(id), selectCohort(fixture, id));
    const [above, below] = [rows.filter((r) => r.gap >= 10), rows.filter((r) => r.gap <= -10)];
    const isHigh = above.length >= below.length;
    const [toReview, others] = isHigh ? [above, below] : [below, above];
    const [side, otherSide] = isHigh ? ['above', 'below'] : ['below', 'above'];
    expect(card.title).toBe(
      `Review ${toReview.length} SKUs ${isHigh ? '' : 'with room to raise, '}priced 10% or more ${side} nearby stores`,
    );
    expect(card.csv_predicted_count).toBe(toReview.length);
    expect(card.observation).toContain(`We compared ${rows.length} of your ${storeOf(id).scrape.items.length} SKUs`);
    const otherNote = others.length === 0 ? '' : `, and ${others.length} ${others.length === 1 ? 'sells' : 'sell'} at least 10% ${otherSide} it`;
    expect(card.observation).toContain(`${toReview.length} of them sell at least 10% ${side} the nearby median${otherNote}.`);
    const [, category, n, type, size] = /^Start with ([a-z-]+): (\d+) SKUs? of (.+?), (.+?), sells? for /.exec(card.action!)!;
    const named = toReview.filter((r) => r.subcategory === type && r.weight === size);
    expect(categoryLabel(named[0]!.category).toLowerCase()).toBe(category);
    expect(named).toHaveLength(Number(n));
    const prices = named.map((r) => r.price);
    const [low, high] = [Math.min(...prices), Math.max(...prices)];
    expect(card.action).toContain(`sell for ${low === high ? dollars(low) : `${dollars(low)} to ${dollars(high)}`}.`);
    expect(card.action).toContain(`The nearby median is ${dollars(named[0]!.nearbyPrice)} across ${named[0]!.stores} stores.`);
    const groupSizes = toReview.map((r) => toReview.filter((o) => isSameProduct(o, r)).length);
    expect(Math.max(...groupSizes)).toBe(named.length);
  });

  test.each(PICKABLE_IDS)('%s: every price gap in every comparison panel, and a count where it is thin', (id) => {
    const nearby = selectCohort(fixture, id);
    const report = reportFor(id);
    const cell = (s: FixtureStore, category: string) => {
      const gaps = compared(s, nearby).filter((r) => r.category === category).map((r) => r.gap);
      if (gaps.length === 0) return '-';
      const pct = Math.round(middle(gaps)) + 0;
      return `${pct > 0 ? '+' : ''}${pct}%${gaps.length < 5 ? ` (${gaps.length} SKU${gaps.length === 1 ? '' : 's'})` : ''}`;
    };
    for (const row of report.leaderboard.filter((r) => !r.is_home)) {
      const html = renderToString(<CompetitorDetail row={row} homeSummary={report.home_summary} />);
      const theirs = storeOf(row.dispensary_id!);
      const shown = [...html.matchAll(/<tr class="border-t.*?<\/tr>/gs)].map(([tr]) => textOf(tr).trim());
      expect(html).not.toMatch(/\(\d SKUs?\)/);
      const categories = Object.keys({ ...row.category_breakdown, ...report.home_summary!.category_breakdown });
      expect(shown).toHaveLength(categories.length);
      for (const category of categories) {
        const count = (s: FixtureStore) => s.scrape.items.filter((i) => i.category === category).length;
        expect(shown).toContain(
          [categoryLabel(category), count(theirs), count(storeOf(id)), cell(theirs, category), cell(storeOf(id), category)].join(' '),
        );
      }
    }
  });
});

describe('the report says how it compares prices', () => {
  const summary = (id: string) => textOf(renderToString(<DemoReportView report={reportFor(id)} activeTab="summary" onSelectTab={() => {}} />));

  test.each(PICKABLE_IDS)('%s: the scoring note states the rule once, and how many SKUs it covers here', (id) => {
    const text = summary(id);
    const rows = compared(storeOf(id), selectCohort(fixture, id));
    const rule =
      'Each price is compared with the nearby median for the same product type and package size. ' +
      'Pricing starts at 100 and loses 4 points for every 1% of average distance from the nearby price, up or down: ' +
      'too high loses shoppers, and too low gives away margin. ' +
      `A SKU counts only when at least 3 nearby stores sell its match: here, ${rows.length} of your ${storeOf(id).scrape.items.length} SKUs.`;
    expect(text.split(rule)).toHaveLength(2);
    expect(JSON.stringify(reportFor(id)) + text).not.toMatch(/not by package size|package sizes first|median price/i);
  });

  test.each(PICKABLE_IDS)('%s: a reader who follows the note gets the score that the report shows', (id) => {
    const [, start, points] = /Pricing starts at (\d+) and loses (\d+) points for every 1% of average distance from the nearby price, up or down/.exec(summary(id))!;
    const rows = compared(storeOf(id), selectCohort(fixture, id));
    const { home_score: shown } = reportFor(id).dimensions.find((d) => d.key === 'menu_prices')!;
    expect(Math.abs(shown! - (Number(start) - Number(points) * averageGap(rows)))).toBeLessThanOrEqual(0.0501);
  });

  test.each([
    ['store-04', 'gap', 'Your biggest gap: Pricing', () => reportFor('store-04')],
    ['store-03', 'strength', 'Your strongest area: Pricing', () => atNearbyPrices('store-03')],
  ] as const)('%s: a %s in pricing says how many SKUs it rests on', (id, _, headline, report) => {
    const insight = report().headline_insights!.find((i) => i.headline.endsWith('Pricing'))!;
    const rows = compared(storeOf(id), selectCohort(fixture, id));
    expect(insight.headline).toBe(headline);
    expect(insight.detail).toMatch(
      new RegExp(`This rests on ${rows.length} of your ${storeOf(id).scrape.items.length} SKUs\\.$`),
    );
  });
});

describe('with less than half of the menu compared, the report does not judge pricing', () => {
  const tabOf = (report: ReportPayload, activeTab: DemoTabId) =>
    renderToString(<DemoReportView report={report} activeTab={activeTab} onSelectTab={() => {}} />);
  const tab = (id: string, activeTab: DemoTabId) => tabOf(reportFor(id), activeTab);
  const part = (html: string, mark: string, end: string) => {
    const start = html.indexOf(mark);
    expect(start, mark).toBeGreaterThan(-1);
    return textOf(html.slice(html.lastIndexOf('<', start), html.indexOf(end, start)));
  };
  const comparedIn = (id: string) => compared(storeOf(id), selectCohort(fixture, id)).length;
  const sizeOf = (id: string) => storeOf(id).scrape.items.length;
  const isThin = (id: string) => comparedIn(id) < sizeOf(id) / 2;
  const thin = PICKABLE_IDS.filter(isThin);
  const judged = PICKABLE_IDS.filter((id) => !isThin(id));

  const placesIn = (report: ReportPayload): Record<string, string> => ({
    banner: part(tabOf(report, 'summary'), 'data-testid="verdict-card"', '</div>'),
    'at a glance': part(tabOf(report, 'summary'), 'data-testid="headline-insights"', '</section>'),
    'where you win': part(tabOf(report, 'summary'), '>Where you win<', '</ul>'),
    'pricing tab': part(tabOf(report, 'pricing'), 'data-testid="dimension-section-improvements"', '</section>'),
    'phone card 3': textOf(
      renderToString(<SummaryCards report={report} />).split('data-testid="summary-card"')[3]!.split('</li>')[0]!,
    ),
  });
  const places = (id: string) => placesIn(reportFor(id));
  const PRAISE = /(strongest area|smallest gap)( is|:) pricing|pricing \+[\d.]|nothing to fix here/i;

  test('one store is thin, and every place would praise good prices, so the checks below run', () => {
    expect(thin).toEqual(['store-02']);
    for (const [place, text] of Object.entries(placesIn(atNearbyPrices('store-03')))) expect(text, place).toMatch(PRAISE);
  });

  test.each(thin)('%s: no card asks for a price change, or says that prices are fine', (id) => {
    expect(reportFor(id).improvements.map((i) => i.dimension)).not.toContain('menu_prices');
    for (const { id: tabId } of DEMO_TABS) expect(textOf(tab(id, tabId))).not.toMatch(/close to nearby stores|room to raise|SKUs? priced/i);
  });

  test.each(thin)('%s: every such place says why instead, with the count from the menus', (id) => {
    const reason = `Too few SKUs to judge pricing: ${comparedIn(id)} of ${sizeOf(id)}.`;
    const hasRoomForOneLine = ['at a glance', 'phone card 3'];
    for (const [place, text] of Object.entries(places(id))) {
      expect.soft(text, place).toContain(reason);
      expect.soft(text.includes('Add types and sizes to compare more.'), place).toBe(!hasRoomForOneLine.includes(place));
      expect.soft(text, place).not.toMatch(PRAISE);
    }
    expect(places(id)['where you win']).not.toContain('No dimension is ahead');
    const all = [...DEMO_TABS.map((t) => tab(id, t.id)), renderToString(<SummaryCards report={reportFor(id)} />)];
    for (const html of all) expect(textOf(html)).not.toMatch(PRAISE);
  });

  const isThinAgainst = (s: FixtureStore, nearby: FixtureStore[]) => compared(s, nearby).length < s.scrape.items.length / 2;

  test.each(PICKABLE_IDS)('%s: the best nearby store on pricing had at least half of its menu compared', (id) => {
    const nearby = selectCohort(fixture, id);
    const { leaderboard, dimensions } = reportFor(id);
    const scoreOf = (s: FixtureStore) => leaderboard.find((r) => r.dispensary_id === s.id)!.dimensions!.menu_prices!;
    const fair = nearby.filter((s) => !isThinAgainst(s, nearby));
    expect(fair.length).toBeLessThan(nearby.length);
    const best = dimensions.find((d) => d.key === 'menu_prices')!.top_performer!;
    expect(best.score).toBe(Math.max(...fair.map(scoreOf)));
    expect(fair.map((s) => s.name)).toContain(best.name);
  });

  test.each(thin)('%s: "Where competitors lead" does not say that a store leads it on pricing', (id) => {
    for (const tabId of ['pricing', 'descriptions', 'freshness'] as const) {
      const text = part(tab(id, tabId), 'data-testid="cohort-strengths"', '</section>');
      expect(text).toContain('Best at Descriptions and photos');
      expect(text).not.toContain('Best at Pricing');
    }
  });

  test.each(PICKABLE_IDS)('%s: the rival card compares pricing only when both menus can be judged', (id) => {
    const nearby = selectCohort(fixture, id);
    const [rival] = nearby;
    const isFair = !isThin(id) && !isThinAgainst(rival!, nearby);
    const card = textOf(renderToString(<SummaryCards report={reportFor(id)} />).split('data-testid="summary-card"')[6]!);
    expect(card).toContain(rival!.name.replace('&', '&amp;'));
    expect(card).toMatch(isFair ? /of (the )?5 dimensions/ : /of (the )?4 dimensions/);
    expect(card.includes('Pricing is left out: too few SKUs to compare.')).toBe(!isFair);
    if (!isFair) expect(card).not.toMatch(/dimensions: [^.]*pricing/);
  });

  test.each(PICKABLE_IDS)('%s: the pricing score compares itself with the median only when it can be judged', (id) => {
    const html = tab(id, 'pricing');
    const score = html.slice(html.indexOf('data-testid="dimension-section"'), html.indexOf('data-testid="dimension-section-scoreboard"'));
    const { home_score: own, cohort_median: median } = reportFor(id).dimensions.find((d) => d.key === 'menu_prices')!;
    expect(textOf(score).includes('vs nearby median')).toBe(!isThin(id));
    expect(score.includes('data-testid="score-gauge-fill"')).toBe(!isThin(id) && own! > median!);
  });

  test('a judged score ahead of the median does get the green bar', () => {
    const html = tabOf(atNearbyPrices('store-03'), 'pricing');
    expect(html.slice(html.indexOf('data-testid="dimension-section"'), html.indexOf('data-testid="dimension-section-scoreboard"'))).toContain('data-testid="score-gauge-fill"');
  });

  test.each(judged)('%s: a menu that is at least half compared shows no such note', (id) => {
    for (const { id: tabId } of DEMO_TABS) expect(textOf(tab(id, tabId))).not.toContain('Too few SKUs');
    expect(Object.values(places(id)).join()).not.toContain('Too few SKUs');
  });

  test.each(thin)('%s: the advice fits, because most of the SKUs left out have no type or no size', (id) => {
    const blank = storeOf(id).scrape.items.filter((i) => i.subcategory === '' || i.weight === '').length;
    expect(blank).toBeGreaterThan((sizeOf(id) - comparedIn(id)) / 2);
  });

  test('half of the menu is enough, one SKU less is not, and an empty menu gets no note', () => {
    expect(thinPriceNote(5, 10)).toBeNull();
    expect(thinPriceNote(4, 9)).toBe('Too few SKUs to judge pricing: 4 of 9.');
    expect(THIN_PRICE_ADVICE).toBe('Add types and sizes to compare more.');
    expect(thinPriceNote(0, 0)).toBeNull();
  });

  test.each([
    ['store-01', 'Descriptions and photos'],
    ['store-02', null],
    ['store-03', 'Content freshness'],
    ['store-04', 'Descriptions and photos'],
    ['store-05', 'Descriptions and photos'],
  ] as const)('%s: its strongest area is %s, and its scores prove it', (id, name) => {
    const { leaderboard, dimensions, headline_insights: insights } = reportFor(id);
    const own = leaderboard.find((r) => r.is_home)!.dimensions!;
    const [best] = dimensions
      .filter(({ key }) => key !== 'menu_prices' || !isThin(id))
      .map(({ key, label }) => ({
        label: label!,
        lead: own[key!]! - middle(leaderboard.filter((r) => !r.is_home).map((r) => r.dimensions![key!]!)),
      }))
      .sort((a, b) => b.lead - a.lead);
    expect(best!.lead > 0 ? best!.label : null).toBe(name);
    expect(insights![1]!.headline).toBe(`${name ? 'Your strongest area' : 'Your smallest gap'}: ${best!.label}`);
    const { banner } = places(id);
    if (name) expect(banner).toContain(`Your strongest area is ${name.toLowerCase()}`);
    else expect(banner).not.toContain('strongest area');
  });
});
