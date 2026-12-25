import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, type APIRequestContext, type Page } from '@playwright/test';

export const CLAUDE_DARK_CARD = 'rgb(31, 31, 36)';
export const HARBOR_LIGHT_CARD = 'rgb(238, 241, 246)';

export const PINNED = JSON.parse(readFileSync('src/demos/use-ai/PINNED.json', 'utf8')) as {
  files: Record<string, string>;
};

export type Problems = { errors: string[]; failed: string[]; urls: string[] };

export function watchPage(page: Page): Problems {
  const problems: Problems = { errors: [], failed: [], urls: [] };
  page.on('console', (message) => {
    if (message.type() === 'error') problems.errors.push(message.text());
  });
  page.on('pageerror', (error) => problems.errors.push(error.message));
  page.on('requestfailed', (request) => problems.failed.push(request.url()));
  page.on('request', (request) => problems.urls.push(request.url()));
  return problems;
}

export async function expectServedVendorMatchesPin(request: APIRequestContext, demoPath: string) {
  const files = Object.entries(PINNED.files);
  expect(files).toHaveLength(3);
  for (const [name, expected] of files) {
    const response = await request.get(`${demoPath}vendor/${name}`);
    expect(response.ok(), name).toBe(true);
    const actual = createHash('sha256').update(await response.body()).digest('hex');
    expect(actual, name).toBe(expected);
  }
}
