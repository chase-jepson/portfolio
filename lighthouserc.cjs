const { sitePages } = require('./scripts/site-pages.mjs');

const RUNS = 3;
const pages = sitePages();

const chosen = process.env.LHCI_PAGES?.split(/\s+/).filter(Boolean) ?? pages;
const unknown = chosen.filter((page) => !pages.includes(page));
if (chosen.length === 0 || unknown.length > 0) throw new Error(`LHCI_PAGES has no such page: ${unknown.join(' ')}`);
const skipped = pages.filter((page) => !chosen.includes(page));
if (skipped.length > 0) console.log(`Lighthouse leaves out ${skipped.length} of ${pages.length} pages: ${skipped.join(' ')}`);

module.exports = {
  ci: {
    collect: {
      staticDistDir: './dist',
      url: chosen,
      numberOfRuns: Number(process.env.LHCI_RUNS ?? RUNS),
    },
    assert: {
      assertions: {
        'categories:performance': ['error', { minScore: 0.98 }],
        'categories:accessibility': ['error', { minScore: 1 }],
        'categories:best-practices': ['error', { minScore: 1 }],
        'categories:seo': ['error', { minScore: 1 }],
        'largest-contentful-paint': ['error', { maxNumericValue: 1200 }],
        'cumulative-layout-shift': ['error', { maxNumericValue: 0 }],
      },
    },
    upload: { target: 'filesystem', outputDir: './.lighthouseci' },
  },
};
