import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';

const PUBLIC = new URL('../public/', import.meta.url);
const ICO_SIZE = 32;
const TOUCH_SIZE = 180;
const ICO_HEADER_BYTES = 22;

function icoOf(png, size) {
  const header = Buffer.alloc(ICO_HEADER_BYTES);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  header.writeUInt8(size, 6);
  header.writeUInt8(size, 7);
  header.writeUInt16LE(1, 10);
  header.writeUInt16LE(24, 12);
  header.writeUInt32LE(png.length, 14);
  header.writeUInt32LE(ICO_HEADER_BYTES, 18);
  return Buffer.concat([header, png]);
}

const svg = readFileSync(new URL('favicon.svg', PUBLIC)).toString('base64');
const browser = await chromium.launch();
const page = await browser.newPage();
async function pngOf(size) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>*{margin:0}img{display:block}</style><img width="${size}" height="${size}" src="data:image/svg+xml;base64,${svg}">`);
  return page.screenshot({ type: 'png' });
}
const files = { 'favicon.ico': icoOf(await pngOf(ICO_SIZE), ICO_SIZE), 'apple-touch-icon.png': await pngOf(TOUCH_SIZE) };
await browser.close();

for (const [name, bytes] of Object.entries(files)) {
  writeFileSync(new URL(name, PUBLIC), bytes);
  console.log(`${name}: ${bytes.length} bytes`);
}
