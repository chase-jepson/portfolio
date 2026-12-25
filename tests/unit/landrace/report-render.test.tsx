import { renderToString } from 'preact-render-to-string';
import { describe, expect, test } from 'vitest';
import market from '../../../src/demos/landrace/fixture/market.json';
import { PICKABLE_IDS } from '../../../src/demos/landrace/fixture/generate';
import type { MarketFixture } from '../../../src/demos/landrace/fixture/types';
import { DemoReportView } from '../../../src/demos/landrace/report/DemoReportView';
import { DEMO_TABS, nextTabIndex, type DemoTabId } from '../../../src/demos/landrace/report/ReportTabs';
import { CompetitorDetail } from '../../../src/demos/landrace/report/components/CompetitorDetail';
import { ImprovementCard, downloadNote } from '../../../src/demos/landrace/report/components/ImprovementCard';
import type { ReportPayload } from '../../../src/demos/landrace/report/lib/report';
import { buildReport } from '../../../src/demos/landrace/score/build-report';
import { scoreMarket } from '../../../src/demos/landrace/score/cohort';
import { REPORT_NOW } from '../../../src/demos/landrace/score/constants';
import { EVIDENCE_LABELS, formatEvidence } from '../../../src/demos/landrace/score/evidence';

const reports = new Map<string, ReportPayload>(
  PICKABLE_IDS.map((id) => [id, buildReport(market as MarketFixture, id, new Date(REPORT_NOW))]),
);
const reportFor = (id: string) => reports.get(id) as ReportPayload;

const render = (report: ReportPayload, tab: DemoTabId) =>
  renderToString(<DemoReportView report={report} activeTab={tab} onSelectTab={() => {}} />);

const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const textOf = (html: string) =>
  html
    .replace(/<!--.*?-->/g, '')
    .replace(/<\/?(strong|span)\b[^>]*>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');
const partOf = (html: string, testId: string) => {
  const start = html.indexOf(`data-testid="${testId}"`);
  expect(start, testId).toBeGreaterThan(-1);
  const next = html.indexOf('data-testid="', start + 13);
  return html.slice(html.lastIndexOf('<', start), next === -1 ? undefined : next);
};

const MARKERS: Record<DemoTabId, string> = {
  summary: 'What we found',
  leaderboard: 'You vs the top 3',
  pricing: 'data-dimension-key="menu_prices"',
  descriptions: 'data-dimension-key="descriptions_and_photos"',
  freshness: 'data-dimension-key="menu_freshness"',
  improvements: 'data-testid="improvements-list"',
};
const HEADINGS: Partial<Record<DemoTabId, string>> = {
  pricing: 'Pricing',
  descriptions: 'Descriptions and photos',
  freshness: 'Content freshness',
};
const TAB_IDS = DEMO_TABS.map((t) => t.id);
const CASES = PICKABLE_IDS.flatMap((id) => TAB_IDS.map((tab) => [id, tab] as const));

describe('every store and tab', () => {
  test.each(CASES)('%s %s: renders its content with no broken values', (id, tab) => {
    const report = reportFor(id);
    const html = render(report, tab);
    expect(html).toContain(escapeHtml(report.home_store.name));
    expect(html).toContain(MARKERS[tab]);
    expect(html).not.toMatch(/NaN|Infinity|undefined|\[object Object\]|top quartile/);
    const heading = HEADINGS[tab];
    if (heading) expect(html).toMatch(new RegExp(`<h2[^>]*>${heading}</h2>`));
  });

  test.each(CASES)('%s %s: says median, and never an average, hours, effort, or money made', (id, tab) => {
    const text = textOf(render(reportFor(id), tab));
    expect(text.replace(/average distance from the nearby price/gi, '')).not.toMatch(/\b(average|avg|mean)\b/i);
    expect(text).not.toMatch(/\b(hours?|effort)\b/i);
    expect(text).not.toMatch(/\b(sales|revenue|profit|ltv)\b/i);
    expect(text).not.toMatch(/\bpts\b/i);
  });

  test.each(CASES)('%s %s: one selected tab, one tab stop, and a panel that names its tab', (id, tab) => {
    const html = render(reportFor(id), tab);
    const tabs = [...html.matchAll(/<button[^>]*role="tab"[^>]*>/g)].map(([tag]) => tag);
    expect(tabs).toHaveLength(DEMO_TABS.length);
    const selected = tabs.filter((tag) => tag.includes('aria-selected="true"'));
    expect(selected).toHaveLength(1);
    expect(selected[0]).toContain(`data-testid="tab-${tab}"`);
    expect(tabs.filter((tag) => /tabindex="0"/i.test(tag))).toEqual(selected);
    const panel = html.match(/<div[^>]*role="tabpanel"[^>]*>/)?.[0] ?? '';
    const tabId = selected[0]?.match(/ id="([^"]+)"/)?.[1];
    const panelId = panel.match(/ id="([^"]+)"/)?.[1];
    expect(panel).toContain(`aria-labelledby="${tabId}"`);
    for (const tag of tabs) expect(tag).toContain(`aria-controls="${panelId}"`);
  });

  test.each(CASES)('%s %s: every table header cell has a scope', (id, tab) => {
    const headers = render(reportFor(id), tab).match(/<th\b[^>]*>/g) ?? [];
    for (const tag of headers) expect(tag).toMatch(/scope="(col|row)"/);
  });
});

describe('the home store is never its own competitor', () => {
  test.each(PICKABLE_IDS)('%s: the closest competitor is the nearest other store', (id) => {
    const report = reportFor(id);
    const nearest = report.leaderboard
      .filter((r) => !r.is_home)
      .reduce((a, b) => ((b.miles as number) < (a.miles as number) ? b : a));
    const card = partOf(render(report, 'summary'), 'dispensary-card-rival');
    expect(card).toContain(escapeHtml(nearest.name));
    expect(card).not.toContain(escapeHtml(report.home_store.name));
  });

  test.each(PICKABLE_IDS)('%s: panels count ten nearby stores, and the top three leaves yours out', (id) => {
    const report = reportFor(id);
    const summary = textOf(render(report, 'summary'));
    expect(summary).toContain('10 nearby stores scored');
    expect(summary).toContain('We scored your 10 nearest dispensaries');
    const top = partOf(render(report, 'leaderboard'), 'top-three-compare');
    expect(top.split(escapeHtml(report.home_store.name)).length - 1).toBe(2);
    expect(top.match(/<article/g)).toHaveLength(4);
  });

  test.each(PICKABLE_IDS)('%s: ranks read "of 11", the group the rank counts', (id) => {
    const report = reportFor(id);
    const text = textOf(render(report, 'summary'));
    expect(text).toContain(`#${report.rank} of 11`);
    expect(text).not.toContain(`#${report.rank} of 10`);
  });
});

describe('ties', () => {
  const rankLine = (report: ReportPayload) => textOf(partOf(render(report, 'summary'), 'key-stats')).match(/Market rank (#\d+ of 11)\s*(.+?) Overall score/)!;
  const banner = (report: ReportPayload) => textOf(partOf(render(report, 'summary'), 'verdict-card')).trim();
  const withRanks = (rank: number, nearby: number[]): ReportPayload => {
    const report = reportFor('store-01');
    const ranks = [...nearby];
    return { ...report, rank, leaderboard: report.leaderboard.map((r) => ({ ...r, rank: r.is_home ? rank : ranks.shift()! })) };
  };

  test.each(PICKABLE_IDS)('%s: the stores above, tied, and below add up to the ten nearby ones', (id) => {
    const report = reportFor(id);
    const own = Math.round(report.overall_score);
    const nearby = report.leaderboard.filter((r) => !r.is_home).map((r) => Math.round(r.overall_score!));
    const tied = nearby.filter((s) => s === own).length;
    const below = nearby.filter((s) => s < own).length;
    const [, rank, line] = rankLine(report);
    expect(rank).toBe(`#${10 - tied - below + 1} of 11`);
    const [first = 0, second = 0] = [...line!.matchAll(/\d+/g)].map(Number);
    expect(tied > 0 ? [first, second] : [0, first]).toEqual([tied, below]);
    expect(line!.startsWith('tied with ')).toBe(tied > 0);
  });

  test('each store says who it ties with, and how many rank below it', () => {
    expect(PICKABLE_IDS.map((id) => rankLine(reportFor(id))[2])).toEqual([
      '9 stores rank below you',
      'no store ranks below you',
      '4 stores rank below you',
      '6 stores rank below you',
      '3 stores rank below you',
    ]);
  });

  test('a tie for the last rank says that no store is below', () => {
    expect(rankLine(withRanks(10, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]))[2]).toBe('tied with 1 store, none below you');
    expect(rankLine(withRanks(10, [1, 2, 3, 4, 5, 6, 7, 8, 9, 11]))[2]).toBe('1 store ranks below you');
  });

  test.each(PICKABLE_IDS)('%s: the banner and "At a glance" say the rank in the same words', (id) => {
    const report = reportFor(id);
    const [insight] = report.headline_insights!;
    expect(`${banner(report).split('. ')[0]} stores`).toBe(insight!.headline);
    expect(insight!.headline.includes('tied')).toBe(rankLine(report)[2]!.includes('tied'));
  });
});

describe('leaderboard', () => {
  test.each(PICKABLE_IDS)('%s: lists all 11 stores and marks yours in words', (id) => {
    const report = reportFor(id);
    const html = render(report, 'leaderboard');
    for (const row of report.leaderboard) expect(html).toContain(escapeHtml(row.name));
    expect(html.match(/data-rank="/g)).toHaveLength(11);
    expect(html.match(/data-testid="leaderboard-row-home"/g)).toHaveLength(1);
    const homeRow = html.match(/<tr[^>]*data-testid="leaderboard-row-home".*?<\/tr>/s)?.[0] ?? '';
    expect(homeRow).toContain(escapeHtml(report.home_store.name));
    expect(homeRow).toContain('>Your store<');
  });

  test.each(PICKABLE_IDS)('%s: every comparison panel shows price gaps and no broken values', (id) => {
    const report = reportFor(id);
    for (const row of report.leaderboard.filter((r) => !r.is_home)) {
      const html = renderToString(<CompetitorDetail row={row} homeSummary={report.home_summary} />);
      const text = textOf(html);
      expect(html).not.toMatch(/NaN|Infinity|undefined|null|\[object Object\]/);
      expect(text).toContain('Their prices vs nearby');
      expect(text).toContain('Your prices vs nearby');
      expect(text).toContain('the same type and package size');
      expect(text).not.toContain('$');
      expect(text).not.toMatch(/\b(average|avg|mean)\b/i);
      for (const tag of html.match(/<th\b[^>]*>/g) ?? []) expect(tag).toMatch(/scope="(col|row)"/);
      const brands = (row.top_brands ?? []).map((b) => b.brand);
      const own = new Set((report.home_summary?.top_brands ?? []).map((b) => b.brand));
      const newToYou = brands.filter((b) => !own.has(b));
      if (newToYou.length > 0) for (const brand of brands) expect(html.includes(`>${escapeHtml(brand)}<`)).toBe(!own.has(brand));
    }
  });
});

describe('dimension tabs', () => {
  const DIMENSION_TABS = ['pricing', 'descriptions', 'freshness'] as const;
  test.each(PICKABLE_IDS.flatMap((id) => DIMENSION_TABS.map((tab) => [id, tab] as const)))(
    '%s %s: evidence shows plain labels, and percent signs where they belong',
    (id, tab) => {
      const report = reportFor(id);
      const html = render(report, tab);
      const key = html.match(/data-dimension-key="([^"]+)"/)?.[1];
      const evidence = report.dimensions.find((d) => d.key === key)?.evidence as Record<string, number>;
      const text = textOf(partOf(html, 'dimension-section-evidence'));
      for (const [name, value] of Object.entries(evidence)) {
        expect(text).toContain(`${EVIDENCE_LABELS[name]} ${formatEvidence(name, value)}`);
        if (name.endsWith('_pct')) expect(text).toContain(`${EVIDENCE_LABELS[name]} ${formatEvidence(name, value)}`.replace(/%?$/, '%'));
      }
      expect(textOf(html)).not.toMatch(/\b[a-z]+_[a-z_]+\b/);
    },
  );

  test('an evidence key with no label still reads as words', () => {
    const report = reportFor('store-01');
    const dimensions = report.dimensions.map((d) => ({ ...d, evidence: { shelf_tag_count: 3 } }));
    expect(textOf(render({ ...report, dimensions }, 'pricing'))).toContain('Shelf tag count 3');
  });
});

describe('improvement cards', () => {
  const BUTTON = 'Download affected SKUs (CSV)';
  const ONE = 'Download the affected SKU (CSV)';
  const card = (count?: number) =>
    renderToString(<ImprovementCard entry={{ title: 'Add photos', csv_predicted_count: count }} />);

  test('the download button shows only when there are affected SKUs', () => {
    expect(card(3)).toContain(BUTTON);
    expect(card(0)).not.toContain(BUTTON);
    expect(card()).not.toContain(BUTTON);
  });

  test('one affected SKU reads naturally, on the button and in the note', async () => {
    expect(card(1)).toContain(ONE);
    expect(card(1)).not.toContain(BUTTON);
    expect(downloadNote(1)).toBe('A CSV of the affected SKU would download here. Downloads are off in this demo.');
    expect(downloadNote(3)).toBe('A CSV of the 3 affected SKUs would download here. Downloads are off in this demo.');
  });

  test.each(PICKABLE_IDS)('%s: one download button per card with affected SKUs, and lift in score points', (id) => {
    const report = reportFor(id);
    const html = render(report, 'improvements');
    const withRows = report.improvements.filter((i) => (i.csv_predicted_count ?? 0) > 0);
    expect(html.split(BUTTON).length - 1).toBe(withRows.length);
    for (const i of report.improvements) expect(html).toContain(i.impact_label);
  });

  test.each(['store-01', 'store-04'])('%s: the price review is a list, so its card has the button too', (id) => {
    const review = reportFor(id).improvements.find((i) => i.dimension === 'menu_prices')!;
    expect(review.title).toMatch(new RegExp(`^Review ${review.csv_predicted_count} SKUs priced`));
    for (const tab of ['pricing', 'improvements'] as const) {
      const cards = render(reportFor(id), tab).split('data-testid="improvement-card"').slice(1);
      expect(cards.find((html) => html.includes(review.title!)), tab).toContain(BUTTON);
    }
  });

  test('no improvements shows the demo\'s own empty text', () => {
    const html = render({ ...reportFor('store-01'), improvements: [] }, 'improvements');
    expect(html).toContain('No dimension is below the nearby median.');
  });

  test.each([['high', 'High impact'], ['medium', 'Medium impact'], ['low', 'Low impact']] as const)(
    'a %s badge states impact, never priority',
    (severity, label) => {
      const text = textOf(renderToString(<ImprovementCard entry={{ title: 'Add photos', severity }} />));
      expect(text).toContain(label);
      expect(text).not.toMatch(/priority/i);
    },
  );

  test('a card without a proof number has no empty proof line', () => {
    const entry = { title: 'Add photos', moves_kpi: 'Photos', protects_kpi: 'Trust' };
    expect(renderToString(<ImprovementCard entry={entry} />)).not.toContain('Proof number');
    expect(renderToString(<ImprovementCard entry={{ ...entry, proof_number: '4 of 9' }} />)).toContain('Proof number');
  });
});

describe('projection', () => {
  const liftsIn = (text: string) =>
    [...text.matchAll(/\+(\d+)\.(\d) score points/g)].map(([, whole, tenth]) => Number(whole) * 10 + Number(tenth));
  const sum = (tenths: number[]) => tenths.reduce((a, b) => a + b, 0);
  const sectionOf = (html: string, testId: string) => {
    const start = html.lastIndexOf('<section', html.indexOf(`data-testid="${testId}"`));
    return html.slice(start, html.indexOf('</section>', start));
  };

  test.each(PICKABLE_IDS)('%s: the plan total is the sum of the lifts shown in its lanes', (id) => {
    const report = reportFor(id);
    const [total, ...lanes] = liftsIn(textOf(sectionOf(render(report, 'improvements'), 'action-plan')));
    const actions = report.improvements.filter((i) => i.tier === 'action');
    expect(lanes).toHaveLength(actions.length);
    expect(total).toBe(sum(lanes));
    const text = textOf(partOf(render(report, 'improvements'), 'score-projection'));
    expect(text).toMatch(new RegExp(`Today\\s*${Math.round(report.overall_score)}\\b`));
    expect(text).toMatch(new RegExp(`After plan\\s*${Math.round(report.overall_score + (total as number) / 10)}\\b`));
    expect(text).toContain(actions.length === 1 ? 'The 1 action in this plan adds' : `The ${actions.length} actions in this plan add`);
  });

  test('the plan says that no gain counts twice', () => {
    expect(textOf(render(reportFor('store-01'), 'improvements'))).toContain(
      'A lift is what an action adds, and it stops at the nearby median. No gain counts twice.',
    );
  });

  test.each(PICKABLE_IDS)('%s: small items are listed apart, and the plan says it leaves them out', (id) => {
    const report = reportFor(id);
    const html = render(report, 'improvements');
    const small = report.improvements.filter((i) => i.tier === 'hygiene');
    const note = 'The small items under Background hygiene are not counted.';
    expect(textOf(partOf(html, 'score-projection')).includes(note)).toBe(small.length > 0);
    expect(html.includes('data-testid="background-hygiene"')).toBe(small.length > 0);
    if (small.length > 0) expect(liftsIn(textOf(sectionOf(html, 'background-hygiene')))).toHaveLength(small.length);
  });

  test('the picks cover a plan with small items and one without', () => {
    const hasSmall = PICKABLE_IDS.map((id) => reportFor(id).improvements.some((i) => i.tier === 'hygiene'));
    expect(new Set(hasSmall)).toEqual(new Set([true, false]));
  });

  test.each(PICKABLE_IDS)('%s: the summary total is the sum of the actions it counts', (id) => {
    const report = reportFor(id);
    const [first, total] = liftsIn(textOf(sectionOf(render(report, 'summary'), 'action-plan-callout')));
    const actions = report.improvements.filter((i) => i.tier === 'action');
    const lifts = liftsIn(actions.map((i) => i.impact_label).join(' '));
    expect(first).toBe(lifts[0]);
    expect(total).toBe(sum(lifts));
    const text = textOf(render(report, 'summary'));
    expect(text).toContain(actions.length === 1 ? 'Your plan has 1 action. It adds' : `Your plan has ${actions.length} actions. Together they add`);
  });

  test.each(CASES)('%s %s: every lift has one decimal, and none claims to close a gap', (id, tab) => {
    const text = textOf(render(reportFor(id), tab));
    for (const [label] of text.matchAll(/\+[\d.]+ score points/g)) expect(label).toMatch(/^\+\d+\.\d score points$/);
    expect(text).not.toMatch(/clos(e|ing) (every|the|that|those|each) gaps?/i);
  });

  test.each(PICKABLE_IDS)('%s: if nearby stores gain as much as you, your rank stays the same', (id) => {
    const report = reportFor(id);
    const text = textOf(partOf(render(report, 'improvements'), 'rank-projection-scenarios'));
    const ranks = [...text.matchAll(/#(\d+)/g)].map(([, rank]) => Number(rank));
    expect(ranks).toHaveLength(3);
    expect(ranks[2]).toBe(report.rank);
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
  });
});

describe('demo scoring note', () => {
  test.each(PICKABLE_IDS)('%s: says what freshness measures, on how many SKUs, and that the live product can not see it', (id) => {
    const text = textOf(render(reportFor(id), 'summary'));
    const items = (market as MarketFixture).stores.find((s) => s.id === id)!.scrape.items;
    const counted = items.filter((i) => i.description !== '' || i.imageUrl !== '').length;
    expect(text).toContain('the share of SKUs whose description or photo changed in the last 6 months.');
    expect(text).toContain(`A SKU with neither is left out: here, ${counted} of your ${items.length} SKUs count.`);
    expect(text).toContain('Prices and stock play no part, because synced menus update them every day.');
    expect(text).toContain('The edit dates are invented. The live product cannot see when a description or photo was edited.');
  });

  test('the summary says how the demo scores, and that the real method is private', () => {
    const text = textOf(render(reportFor('store-01'), 'summary'));
    expect(text).toContain('equal weight (20% each)');
    expect(text).toContain('The live product scores 8 dimensions, and its method is not public.');
    expect(text).not.toMatch(/\breal\b/i);
  });
});

describe('nextTabIndex', () => {
  test('arrows wrap, Home and End jump, other keys do nothing', () => {
    expect(nextTabIndex('ArrowRight', 0, 6)).toBe(1);
    expect(nextTabIndex('ArrowRight', 5, 6)).toBe(0);
    expect(nextTabIndex('ArrowLeft', 0, 6)).toBe(5);
    expect(nextTabIndex('Home', 3, 6)).toBe(0);
    expect(nextTabIndex('End', 3, 6)).toBe(5);
    expect(nextTabIndex('a', 3, 6)).toBeNull();
  });
});

describe('brands in the key stats', () => {
  test.each(PICKABLE_IDS)('%s: its own count beside the nearby median', (id) => {
    const { home, cohort } = scoreMarket(market as MarketFixture, id);
    const brands = (s: (typeof cohort)[number]) => new Set(s.store.scrape.items.map((i) => i.brand).filter(Boolean)).size;
    const nearby = cohort.map(brands).sort((a, b) => a - b);
    const text = textOf(render(reportFor(id), 'summary'));
    expect(text.replace(/\s/g, '')).toContain(`Yourbrands${brands(home)}nearbymedian${(nearby[4]! + nearby[5]!) / 2}`);
    expect(text).not.toContain('Nearby brands');
  });

  test('not every store shows the same numbers', () => {
    const shown = PICKABLE_IDS.map((id) => /Your brands\s*[\d.]+\s*nearby median\s*[\d.]+/.exec(textOf(render(reportFor(id), 'summary')))?.[0]);
    expect(new Set(shown).size).toBeGreaterThanOrEqual(4);
  });
});
