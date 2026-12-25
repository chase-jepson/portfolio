import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const THEMES = {
  Prototype: {
    files: ['src/demos/prompt-to-product/first/first.css', 'src/demos/kit/css/tokens.css'],
    signature: ['f-main', 'k-green'],
  },
  GoLiveForecast: { files: ['src/demos/go-live-forecast/demo.css'], signature: ['domo-page', 'domo-line'] },
  Recommendation: { files: ['src/demos/kit/css/tokens.css'], signature: ['k-green', 'k-green-soft', 'k-green-link'] },
  Landrace: { files: ['src/demos/landrace/styles/report.css'], signature: ['bg-base', 'mint'] },
  UseAi: {
    files: ['public/demos/use-ai/vendor/style.css', 'src/demos/use-ai/demo.css'],
    signature: ['bg', 'card', 'ok', 'critical', 'accent'],
  },
  Chido: {
    files: ['src/demos/chido/ui/app/themes.css'],
    signature: ['bg', 'accent-fill', 'accent-soft', 'control-line', 'good'],
  },
  Corc: { files: ['src/demos/corc/corc.css'], signature: ['corc-bg', 'corc-card', 'corc-accent'] },
  Help: { files: ['src/demos/kit/css/tokens.css'], signature: ['k-green', 'k-green-night', 'k-field'] },
  SalesDemo: { files: ['src/demos/sales-demo/look.css'], signature: ['sheet', 'bar', 'marker'] },
  Weedy: { files: ['src/demos/salesforce/salesforce.css'], signature: ['sf-page', 'sf-lit', 'sf-accent'] },
  CustomerHealth: { files: ['src/demos/go-live-forecast/demo.css'], signature: ['domo-line', 'domo-title'] },
  WinstonReports: {
    files: Object.keys(import.meta.glob('/src/demos/winston-reports/css/{base,report}.css')).map((file) => file.slice(1)),
    signature: ['wn-navy', 'wn-muted'],
  },
  WinstonAdoption: { files: ['src/demos/winston-adoption/look/banner.css'], signature: ['navy'] },
  CatalogHealth: { files: ['src/demos/kit/css/tokens.css'], signature: ['k-green', 'k-green-soft', 'k-ink', 'k-text'] },
  BrandCleanup: { files: ['src/demos/kit/css/tokens.css'], signature: ['k-green-mist', 'k-green-soft', 'k-green-link', 'k-ink'] },
  BulkPrice: { files: ['src/demos/kit/css/tokens.css'], signature: ['k-green', 'k-green-soft', 'k-applied', 'k-warning'] },
  LaunchAutomation: {
    files: ['src/demos/launch-automation/css/launch.css', 'src/demos/salesforce/salesforce.css'],
    signature: ['la-paper', 'la-desk', 'la-ink', 'la-rust', 'sf-lit'],
  },
  DistributorMigration: { files: ['src/demos/kit/css/tokens.css'], signature: ['k-green-strong', 'k-green-dark', 'k-error'] },
  MigrationRules: { files: ['src/demos/kit/css/tokens.css'], signature: ['k-green', 'k-green-wash', 'k-error'] },
};

const read = (file: string) => readFileSync(file, 'utf8');

function colors(css: string): Map<string, string> {
  const found = [...css.matchAll(/--([\w-]+):\s*(#[0-9a-f]{3,8}|rgba?\([^)]*\))\s*;/gi)];
  return new Map(found.toReversed().map(([, name, value]) => [name!, value!.toLowerCase()]));
}

test.each(Object.entries(THEMES))('the %s preview wears its app’s colors', (name, { files, signature }) => {
  const source = read(`src/components/previews/${name}Preview.astro`);
  const shown = colors(source);
  const app = colors(files.map(read).join('\n'));
  for (const token of signature) expect(source, `--${token} is used`).toContain(`var(--${token})`);
  expect(signature.filter((token) => !shown.has(token))).toEqual([]);
  expect(Object.fromEntries(shown)).toEqual(
    Object.fromEntries([...shown.keys()].map((token) => [token, app.get(token)])),
  );
});
