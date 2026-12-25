import { describe, expect, test } from 'vitest';
import { HASHES_MARK, fillHeaders, inlineScriptHashes } from '../../scripts/csp-headers.mjs';

const HELLO = "'sha256-qznLcsROx4GACP2dm0UCKCzCG+HiZ1guq6ZZDob/Tng='";
const hash = (letter: string) => `'sha256-${letter.repeat(43)}='`;

describe('inlineScriptHashes', () => {
  test('hashes the text of an inline script', () => {
    expect(inlineScriptHashes("<p>Hi</p><script>alert('Hello, world.');</script>")).toEqual([HELLO]);
  });

  test('hashes classic and module scripts, whatever their other attributes', () => {
    const html = [
      "<script type=\"module\" data-astro-rerun>alert('Hello, world.');</script>",
      "<script type='text/javascript'>alert('Hello, world.');</script>",
      '<SCRIPT>let a = 1;</SCRIPT>',
    ].join('');
    expect(inlineScriptHashes(html)).toHaveLength(2);
    expect(inlineScriptHashes(html)).toContain(HELLO);
  });

  test('skips scripts that load a file, and data that never runs', () => {
    const html = [
      '<script type="module" src="/_astro/page.js"></script>',
      '<script src=/a.js></script>',
      '<script type="application/ld+json">{"@type":"Person"}</script>',
      '<script type="application/json" id="data">{"a":1}</script>',
    ].join('');
    expect(inlineScriptHashes(html)).toEqual([]);
  });

  test('a data-src attribute is not a src', () => {
    expect(inlineScriptHashes("<script data-src=\"x\">alert('Hello, world.');</script>")).toEqual([HELLO]);
  });

  test('line breaks count as the browser reads them', () => {
    const crlf = inlineScriptHashes('<script>let a = 1;\r\nlet b = 2;</script>');
    expect(crlf).toEqual(inlineScriptHashes('<script>let a = 1;\nlet b = 2;</script>'));
  });

  test('lists each hash once, in a fixed order', () => {
    const html = "<script>b()</script><script>alert('Hello, world.');</script><script>b()</script>";
    const hashes = inlineScriptHashes(html);
    expect(hashes).toHaveLength(2);
    expect(hashes).toEqual([...hashes].sort());
  });
});

describe('fillHeaders', () => {
  const TEMPLATE = [
    '# The site',
    '/*',
    `  Content-Security-Policy: default-src 'self'; script-src 'self' ${HASHES_MARK}; object-src 'none'`,
    '  X-Content-Type-Options: nosniff',
    '',
    '/demos/*',
    '  X-Robots-Tag: noindex',
    '',
  ].join('\n');
  const policy = (hashes: string[]) =>
    `Content-Security-Policy: default-src 'self'; script-src ${["'self'", ...hashes].join(' ')}; object-src 'none'`;
  const lines = (text: string) => text.split('\n').map((line) => line.trim());

  test('the policy for every path allows the scripts of the home page and the 404 page', () => {
    const text = fillHeaders(TEMPLATE, [
      { file: 'index.html', hashes: [hash('a')] },
      { file: '404.html', hashes: [hash('b')] },
    ]);
    expect(lines(text)).toContain(policy([hash('a'), hash('b')]));
    expect(lines(text)).toContain('X-Robots-Tag: noindex');
    expect(text).not.toContain(HASHES_MARK);
  });

  test('a page with other scripts gets its own policy, which replaces the one for every path', () => {
    const text = fillHeaders(TEMPLATE, [
      { file: 'index.html', hashes: [hash('a')] },
      { file: '404.html', hashes: [] },
      { file: 'about/index.html', hashes: [hash('a'), hash('c')] },
    ]);
    expect(text.endsWith(`/about/\n  ! Content-Security-Policy\n  ${policy([hash('a'), hash('c')])}\n`)).toBe(true);
  });

  test('a page whose scripts are all allowed already gets no rule of its own', () => {
    const text = fillHeaders(TEMPLATE, [
      { file: 'index.html', hashes: [hash('a')] },
      { file: '404.html', hashes: [hash('b')] },
      { file: 'work/x/index.html', hashes: [hash('b')] },
      { file: 'skills/index.html', hashes: [] },
    ]);
    expect(text).not.toContain('/work/x/');
    expect(text).not.toContain('/skills/');
  });

  test('a script on more than one page is allowed for every path', () => {
    const text = fillHeaders(TEMPLATE, [
      { file: 'index.html', hashes: [] },
      { file: 'work/x/index.html', hashes: [hash('d')] },
      { file: 'work/y/index.html', hashes: [hash('d')] },
      { file: 'about/index.html', hashes: [hash('d'), hash('e')] },
    ]);
    expect(lines(text)).toContain(policy([hash('d')]));
    expect(text).not.toContain('/work/');
    expect(lines(text)).toContain(policy([hash('d'), hash('e')]));
  });

  test('no inline script leaves only the site itself', () => {
    const text = fillHeaders(TEMPLATE, [{ file: 'index.html', hashes: [] }]);
    expect(lines(text)).toContain(policy([]));
  });

  test('fails without the mark, so a policy never goes out unfilled', () => {
    expect(() => fillHeaders(TEMPLATE.replace(HASHES_MARK, ''), [])).toThrow(HASHES_MARK);
  });

  test('fails when a line is over 2,000 characters', () => {
    const many = Array.from({ length: 40 }, (_, i) => `'sha256-${String(i).padStart(43, '0')}='`);
    expect(() => fillHeaders(TEMPLATE, [{ file: 'demos/x/index.html', hashes: many }])).toThrow(/2,000/);
  });

  test('fails when there are more than 100 rules', () => {
    const own = (i: number) => `'sha256-${String(i).padStart(43, '0')}='`;
    const pages = Array.from({ length: 99 }, (_, i) => ({ file: `p${i}/index.html`, hashes: [own(i)] }));
    expect(() => fillHeaders(TEMPLATE, pages)).toThrow(/100/);
  });
});
