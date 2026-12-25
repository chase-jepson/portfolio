import { describe, expect, test } from 'vitest';
import { GET, getStaticPaths } from '../../../src/pages/demos/landrace/data/[file]';
import market from '../../../src/demos/landrace/fixture/market.json';
import { PICKABLE_IDS } from '../../../src/demos/landrace/fixture/generate';
import type { MarketFixture } from '../../../src/demos/landrace/fixture/types';
import { buildReport } from '../../../src/demos/landrace/score/build-report';
import { REPORT_NOW } from '../../../src/demos/landrace/score/constants';
import { buildScrapePayload } from '../../../src/demos/landrace/score/scrape-payload';

const fixture = market as MarketFixture;
const read = async (file: string) => (await GET({ params: { file } })).json();

describe('landrace data endpoint', () => {
  test('emits a report file and a scrape file for each pickable store', () => {
    const files = getStaticPaths().map((p) => p.params.file).sort();
    const expected = PICKABLE_IDS.flatMap((id) => [`report-${id}.json`, `scrape-${id}.json`]).sort();
    expect(files).toEqual(expected);
    expect(files).toHaveLength(10);
  });

  test.each(PICKABLE_IDS)('%s: the files match the builders', async (id) => {
    const report = await read(`report-${id}.json`);
    expect(report).toEqual(JSON.parse(JSON.stringify(buildReport(fixture, id, new Date(REPORT_NOW)))));
    expect(await read(`scrape-${id}.json`)).toEqual(JSON.parse(JSON.stringify(buildScrapePayload(fixture, id))));
  });

  test('an unknown file answers 404', async () => {
    expect((await GET({ params: { file: 'report-store-09.json' } })).status).toBe(404);
  });
});
