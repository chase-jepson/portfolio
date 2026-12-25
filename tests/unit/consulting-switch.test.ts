import { afterEach, expect, test, vi } from 'vitest';
import { isShown } from '../../src/data/consulting-switch';
import { CONSULTING_PAGES } from '../../src/data/consulting';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function consultingPaths(setting: string): Promise<string[]> {
  vi.resetModules();
  vi.stubEnv('CONSULTING', setting);
  const { sitePages } = await import('../../scripts/site-pages.mjs');
  return sitePages().filter((path: string) => path.startsWith('/consulting/'));
}

test('one build can turn the section on or off, whatever the default is', () => {
  expect(isShown('off', true)).toBe(false);
  expect(isShown('on', false)).toBe(true);
  for (const unset of [undefined, '']) {
    expect(isShown(unset, true)).toBe(true);
    expect(isShown(unset, false)).toBe(false);
  }
});

test('a typo stops the build', () => {
  expect(() => isShown('false', true)).toThrow('CONSULTING must be "on" or "off"');
});

test('the page list that Lighthouse and the browser tests use follows the switch', async () => {
  const all = ['/consulting/', ...CONSULTING_PAGES.map(({ slug }) => `/consulting/${slug}/`)];
  expect((await consultingPaths('on')).toSorted()).toEqual(all.toSorted());
  expect(await consultingPaths('off')).toEqual([]);
});
