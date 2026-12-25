import { afterEach, expect, test } from 'vitest';
import { demos, resolveDemo } from '../../src/demos/registry';

const TEST_KEY = 'registry-test';

afterEach(() => {
  delete demos[TEST_KEY];
});

test('a placeholder key resolves to the placeholder page for its project', () => {
  demos[TEST_KEY] = { kind: 'placeholder' };
  expect(resolveDemo(TEST_KEY, 'use-ai')).toEqual({
    src: '/demos/placeholder/use-ai/',
    title: 'use-ai demo (coming soon)',
  });
});

test('an iframe key resolves to its own pages and title', () => {
  demos[TEST_KEY] = { kind: 'iframe', src: '/demos/x/', phoneSrc: '/demos/x/phone/', title: 'X' };
  expect(resolveDemo(TEST_KEY, 'x')).toEqual({
    src: '/demos/x/',
    phoneSrc: '/demos/x/phone/',
    title: 'X',
  });
});

test('an unknown key stops the build with a clear message', () => {
  expect(() => resolveDemo('nope', 'x')).toThrow('unknown demo key: nope');
});
