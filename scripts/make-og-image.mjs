import { chromium } from '@playwright/test';
import { readdirSync, readFileSync, statSync } from 'node:fs';

const OUT = new URL('../public/og.png', import.meta.url).pathname;
const WIDTH = 1200;
const HEIGHT = 630;
const MAX_BYTES = 80 * 1024;

const tokens = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
const token = (name) => tokens.match(new RegExp(`--${name}:\\s*([^;]+);`))[1].trim();
const jost = (file, style) => {
  const data = readFileSync(new URL(`../src/fonts/${file}`, import.meta.url)).toString('base64');
  return `@font-face { font-family: Jost; font-style: ${style}; size-adjust: 106%; src: url(data:font/woff2;base64,${data}); }`;
};

const content = new URL('../src/content/projects/', import.meta.url);
const field = (text, name) => text.match(new RegExp(`^${name}: (.+)$`, 'm'))?.[1].replace(/^['"]|['"]$/g, '');
const projects = readdirSync(content)
  .map((file) => readFileSync(new URL(file, content), 'utf8'))
  .filter((text) => field(text, 'homeOrder'))
  .toSorted((a, b) => field(a, 'homeOrder') - field(b, 'homeOrder'))
  .map((text) => field(text, 'title'));

const html = `<!doctype html>
<html><head><meta charset="utf-8"><style>
  ${jost('jost-400.woff2', 'normal')}
  ${jost('jost-400-italic.woff2', 'italic')}
  :root {
    --paper: ${token('paper')}; --paper-2: ${token('paper-2')}; --ink: ${token('ink')};
    --muted: ${token('muted')}; --rule: ${token('rule')}; --accent: ${token('accent')};
    --serif: ${token('serif')}; --title: ${token('title')}; --text: ${token('text')}; --mono: ${token('mono')};
  }
  * { box-sizing: border-box; margin: 0; }
  body { width: ${WIDTH}px; height: ${HEIGHT}px; background: var(--paper); color: var(--ink);
    font-family: var(--text); padding: 56px 64px; display: grid;
    grid-template-columns: 1fr 400px; column-gap: 72px; }
  .mono { font: 15px var(--mono); letter-spacing: 0.1em; text-transform: uppercase; color: var(--muted); }
  .left { display: flex; flex-direction: column; border-top: 2px solid var(--ink); padding-top: 22px; }
  h1, .row { font-family: var(--title); }
  h1 { font-weight: 400; font-size: 104px; line-height: 1; letter-spacing: -0.02em; margin-top: 150px; }
  .role { font-size: 30px; white-space: nowrap; font-style: italic; line-height: 1.35; margin-top: 26px; color: var(--accent); }
  .url { margin-top: auto; }
  .right { border-top: 2px solid var(--ink); padding-top: 22px; }
  .row { display: flex; align-items: baseline; gap: 18px; padding: 14px 0; border-bottom: 1px solid var(--rule); font-size: 24px; line-height: 34px; white-space: nowrap; }
  .row.first { background: var(--paper-2); margin: 0 -14px; padding-left: 14px; padding-right: 14px; }
  .list { margin-top: 20px; border-top: 1px solid var(--rule); }
</style></head><body>
  <div class="left">
    <div class="mono">Field notes · portfolio</div>
    <h1>Chase Jepson</h1>
    <p class="role">I take products from idea to everyday use.</p>
    <div class="mono url">chasejepson.com</div>
  </div>
  <div class="right">
    <div class="mono">Index · try the demos</div>
    <div class="list">
      ${projects
        .map((title, i) => `<div class="row${i === 0 ? ' first' : ''}">${title}</div>`)
        .join('')}
    </div>
  </div>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: OUT, type: 'png' });
await browser.close();

const bytes = statSync(OUT).size;
console.log(`${OUT}: ${bytes} bytes`);
if (bytes > MAX_BYTES) {
  console.error(`The card is over ${MAX_BYTES} bytes.`);
  process.exit(1);
}
