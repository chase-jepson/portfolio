import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { brokenRules, isPrivateDataMissing, privateRules } from './helpers/private-data';
import { findBlocked, isGuardSkipped, loadBlocklist } from './landrace/name-guard';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const VISITOR = ['src/demos/winston-reports', 'src/pages/demos/winston-reports', 'src/content/projects/winston-reports.md'];

function files(path: string): string[] {
  const full = join(ROOT, path);
  if (!statSync(full).isDirectory()) return [full];
  return readdirSync(full).flatMap((name) => files(join(path, name)));
}

const text = () => VISITOR.flatMap(files).map((file) => ({ file, body: readFileSync(file, 'utf8') }));

describe('the Winston demo keeps private things out', () => {
  test.skipIf(isPrivateDataMissing)('nothing says how the real report scores a store', () => {
    const rules = privateRules('winston-reports');
    expect(text().flatMap(({ file, body }) => brokenRules(body, rules).map((label) => `${file}: ${label}`))).toEqual([]);
  });

  test('no logo files and no picture of a real screen', () => {
    const pictures = VISITOR.flatMap(files).filter((file) => /\.(png|jpe?g|gif|webp|svg)$/i.test(file));
    expect(pictures).toEqual([]);
  });

  test.skipIf(isGuardSkipped())('no name from the real-name blocklist', () => {
    const blocklist = loadBlocklist();
    const hits = text().flatMap(({ file, body }) => {
      const count = findBlocked(body.replace(/\bTreez\b/g, ' '), blocklist, 'prose').length;
      return count ? [`${file}: ${count} match(es)`] : [];
    });
    expect(hits).toEqual([]);
  });
});
