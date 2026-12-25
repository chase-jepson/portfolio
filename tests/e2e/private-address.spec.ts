import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { filesWithAddresses } from '../unit/helpers/addresses';
import { listFiles } from './dist-files';

test('the built site holds no private address and no mail link', () => {
  const files = listFiles('dist').filter((file) => /\.(html|js|css|json|xml|txt|svg)$|_headers$/.test(file));
  expect(files.length).toBeGreaterThan(20);
  expect(filesWithAddresses(files)).toEqual([]);
  expect(files.filter((file) => readFileSync(file, 'utf8').includes('mailto:'))).toEqual([]);
});
