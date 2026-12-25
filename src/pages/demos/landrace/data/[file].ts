import market from '../../../../demos/landrace/fixture/market.json';
import { PICKABLE_IDS } from '../../../../demos/landrace/fixture/generate';
import type { MarketFixture } from '../../../../demos/landrace/fixture/types';
import { REPORT_NOW } from '../../../../demos/landrace/score/constants';
import { buildReport } from '../../../../demos/landrace/score/build-report';
import { buildScrapePayload } from '../../../../demos/landrace/score/scrape-payload';

const fixture = market as MarketFixture;

const FILES: Record<string, () => unknown> = Object.fromEntries(
  PICKABLE_IDS.flatMap((id) => [
    [`report-${id}.json`, () => buildReport(fixture, id, new Date(REPORT_NOW))],
    [`scrape-${id}.json`, () => buildScrapePayload(fixture, id)],
  ]),
);

export const getStaticPaths = () => Object.keys(FILES).map((file) => ({ params: { file } }));

export const GET = ({ params }: { params: { file?: string } }) => {
  const build = FILES[params.file ?? ''];
  if (!build) return new Response('Not found', { status: 404 });
  return new Response(JSON.stringify(build()), { headers: { 'Content-Type': 'application/json' } });
};
