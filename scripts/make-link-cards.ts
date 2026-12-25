import { chromium } from '@playwright/test';
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { parse } from 'yaml';
import { CONSULTING_PAGES } from '../src/data/consulting';
import { curlQuotes } from '../src/lib/curly';

interface Card {
  image: string;
  label: string;
  title: string;
  text: string;
}

const ROOT = new URL('../', import.meta.url);
const WIDTH = 1200;
const HEIGHT = 630;
const MAX_BYTES = 80 * 1024;
const at = (path: string) => new URL(path, ROOT);

const tokens = readFileSync(at('src/styles/tokens.css'), 'utf8');
const token = (name: string) => tokens.match(new RegExp(`--${name}:\\s*([^;]+);`))![1]!.trim();
const jost = (file: string, style: string) =>
  `@font-face { font-family: Jost; font-style: ${style}; size-adjust: 106%; src: url(data:font/woff2;base64,${readFileSync(at(`src/fonts/${file}`)).toString('base64')}); }`;
const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;');

export function linkCards(): Record<string, Card> {
  const folder = at('src/content/projects/');
  const projects = readdirSync(folder)
    .filter((file) => file.endsWith('.md'))
    .map((file): [string, Card] => {
      const { title, summary, org } = parse(readFileSync(new URL(file, folder), 'utf8').split(/^---$/m)[1]!);
      const slug = file.slice(0, -3);
      return [`/work/${slug}/`, { image: `/cards/${slug}.png`, label: org === 'Personal' ? 'Personal project' : `Work · ${org}`, title, text: summary }];
    });
  const services = CONSULTING_PAGES.map(({ slug, name, answer }): [string, Card] => [
    `/consulting/${slug}/`,
    { image: `/cards/consulting-${slug}.png`, label: 'Consulting', title: name, text: answer },
  ]);
  const curled = [...projects, ...services].map(([path, card]): [string, Card] => [path, { ...card, title: curlQuotes(card.title), text: curlQuotes(card.text) }]);
  return Object.fromEntries(curled.toSorted(([a], [b]) => (a < b ? -1 : 1)));
}

const page = ({ label, title, text }: Card) => `<!doctype html><html><head><meta charset="utf-8"><style>
  ${jost('jost-400.woff2', 'normal')}
  :root { --serif: ${token('serif')}; --title: ${token('title')}; --text: ${token('text')}; --mono: ${token('mono')}; }
  * { box-sizing: border-box; margin: 0; }
  body { width: ${WIDTH}px; height: ${HEIGHT}px; padding: 56px 64px; background: ${token('paper')}; color: ${token('ink')}; }
  main { height: 100%; display: flex; flex-direction: column; border-top: 2px solid ${token('ink')}; padding-top: 22px; }
  .mono { font: 20px var(--mono); letter-spacing: 0.08em; text-transform: uppercase; color: ${token('muted')}; }
  h1 { margin: auto 0 0; font: 400 92px/1.04 var(--title); letter-spacing: -0.02em; text-wrap: balance; }
  p { margin: 30px 0 auto; max-width: 980px; font: 36px/1.35 var(--text); color: ${token('accent')}; text-wrap: balance; }
  .foot { display: flex; justify-content: space-between; }
</style></head><body><main><div class="mono">${escape(label)}</div><h1>${escape(title)}</h1><p>${escape(text)}</p>
<div class="mono foot"><span>Chase Jepson</span><span>chasejepson.com</span></div></main></body></html>`;

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const cards = linkCards();
  mkdirSync(at('public/cards/'), { recursive: true });
  const browser = await chromium.launch();
  const tab = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 });
  for (const card of Object.values(cards)) {
    const out = at(`public${card.image}`).pathname;
    await tab.setContent(page(card));
    await tab.evaluate(() => document.fonts.ready);
    const isCut = await tab.evaluate(() => document.querySelector('main')!.scrollHeight > document.querySelector('main')!.clientHeight);
    if (isCut) throw new Error(`${card.image}: the words don't fit`);
    await tab.screenshot({ path: out, type: 'png' });
    if (statSync(out).size > MAX_BYTES) throw new Error(`${card.image} is over ${MAX_BYTES} bytes`);
  }
  await browser.close();
  const words = Object.fromEntries(Object.entries(cards).map(([path, { image, title, text }]) => [path, { image, title, text }]));
  writeFileSync(at('src/data/link-cards.json'), `${JSON.stringify(words, null, 2)}\n`);
  console.log(`${Object.keys(cards).length} cards`);
}
