import { expect, test } from '@playwright/test';
import { DATA_READY, firstLoad, watchReady } from './helpers/demo-weight';
import { WORK } from './helpers/pages';

const MAX_BYTES = 90 * 1024;
const READY_MS = 1_000;

const READY_AT_HYDRATION = new Set(['bulk-price-update', 'catalog-health-score', 'migration-rules', 'prompt-to-product']);

for (const { data: { demo } } of WORK) {
  test(`cold start on fast 4G: ${demo}`, async ({ page }) => {
    await watchReady(page, READY_AT_HYDRATION.has(demo) ? 'astro-island:not([ssr])' : DATA_READY);
    const samples = [];
    for (let run = 0; run < 3; run++) samples.push(await firstLoad(page, `/demos/${demo}/`));
    const times = samples.map(({ elapsed }) => elapsed);
    const median = times.toSorted((a, b) => a - b)[1]!;
    const bytes = Math.max(...samples.map((sample) => sample.bytes));
    const summary = `${demo}: ${bytes} bytes, ${times.map(Math.round).join(', ')} ms, median ${median.toFixed(1)} ms`;
    console.log(summary);
    expect.soft(bytes, summary).toBeGreaterThan(0);
    expect.soft(bytes, summary).toBeLessThanOrEqual(MAX_BYTES);
    expect(median, summary).toBeLessThan(READY_MS);
  });
}
