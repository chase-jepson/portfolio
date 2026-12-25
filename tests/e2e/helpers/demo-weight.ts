import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, resolve, sep } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium, type Page, type Request } from '@playwright/test';

export const FAST_4G = { offline: false, latency: 150, downloadThroughput: 9_000_000 / 8, uploadThroughput: 1_500_000 / 8 };
export const DATA_READY = '[data-ready="true"], [data-ready=""]';
export const AT_LOAD = 'load';

const PRECOMPRESSED = /^(?:font\/|image\/(?!svg)|audio\/|video\/)/i;
const TYPES: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.vtt': 'text/vtt',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.gif': 'image/gif', '.ico': 'image/x-icon', '.mp4': 'video/mp4',
};

interface Ready { elapsed: number; timestamp: number }

export async function watchReady(page: Page, ready: string): Promise<void> {
  const session = await page.context().newCDPSession(page);
  await session.send('Network.enable');
  await session.send('Network.setCacheDisabled', { cacheDisabled: true });
  await session.send('Network.emulateNetworkConditions', FAST_4G);
  await page.addInitScript(({ ready, atLoad }) => {
    const demoReady = new Promise((resolve) => {
      const done = () => {
        const elapsed = performance.now();
        resolve({ elapsed, timestamp: performance.timeOrigin + elapsed });
      };
      if (ready === atLoad) {
        addEventListener('load', done, { once: true });
      } else {
        const observer = new MutationObserver(() => {
          if (!document.querySelector(ready)) return;
          observer.disconnect();
          done();
        });
        observer.observe(document, { subtree: true, childList: true, attributeFilter: ['data-ready', 'ssr'] });
      }
    });
    Object.assign(window, { demoReady });
  }, { ready, atLoad: AT_LOAD });
}

export async function sentBytes(request: Request, readyAt: number): Promise<number | undefined> {
  const response = await request.response();
  if (request.timing().startTime > readyAt) return undefined;
  if (!response?.ok()) throw new Error(`Could not measure ${request.url()}`);
  const body = await response.body();
  return PRECOMPRESSED.test(response.headers()['content-type'] ?? '') ? body.length : gzipSync(body, { level: 9 }).length;
}

export async function firstLoad(page: Page, url: string): Promise<{ bytes: number; files: string[]; elapsed: number }> {
  await page.goto('about:blank');
  const requests: Request[] = [];
  const collect = (request: Request) => {
    if (/^https?:/.test(request.url())) requests.push(request);
  };
  page.on('request', collect);
  await page.goto(url, { waitUntil: 'commit' });
  const ready = await page.evaluate(() => (window as unknown as { demoReady: Promise<Ready> }).demoReady);
  page.off('request', collect);
  const sizes = await Promise.all(requests.map((request) => sentBytes(request, ready.timestamp)));
  const early = requests.flatMap((request, index) => {
    const bytes = sizes[index];
    return bytes === undefined ? [] : [{ file: new URL(request.url()).pathname, bytes }];
  });
  return {
    bytes: early.reduce((sum, { bytes }) => sum + bytes, 0),
    files: early.map(({ file }) => file),
    elapsed: ready.elapsed,
  };
}

async function serve(distDir: string): Promise<{ origin: string; close: () => Promise<void> }> {
  const root = resolve(distDir);
  const server = createServer(async (request, response) => {
    try {
      const path = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
      const file = resolve(root, `.${path.endsWith('/') ? `${path}index.html` : path}`);
      if (!file.startsWith(root + sep)) throw new Error(`${path} is outside ${root}`);
      const body = await readFile(file);
      response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  const close = () => new Promise<void>((done) => {
    server.closeAllConnections();
    server.close(() => done());
  });
  return { origin: `http://127.0.0.1:${port}`, close };
}

export async function demoWeight(
  distDir: string,
  pageRel: string,
  { ready = DATA_READY }: { ready?: string } = {},
): Promise<{ gzipBytes: number; files: string[] }> {
  const server = await serve(distDir);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await watchReady(page, ready);
    const { bytes, files } = await firstLoad(page, `${server.origin}/${pageRel}`);
    return { gzipBytes: bytes, files };
  } finally {
    await browser.close();
    await server.close();
  }
}
