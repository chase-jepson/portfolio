import { readFileSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { walk } from './walk';

const DEMO = fileURLToPath(new URL('../../../src/demos/landrace/', import.meta.url));

const ALLOWED_PACKAGES = ['react'];
const OWN_PAGES = '/demos/landrace/';
const ONLY_FETCH_FILE = 'app/load.ts';
const CODE_EXTENSIONS = new Set(['.ts', '.tsx', '.astro']);
const FOREIGN_PATH_EXTENSIONS = new Set([...CODE_EXTENSIONS, '.json', '.css']);

const IMPORT = /(?:\bfrom\s*|\bimport\s*\(?\s*)['"]([^'"]+)['"]/g;
const ROOT_PATH = /(["'`])(\/(?!demos\/landrace\/)[^"'`]*)\1/g;
const CSS_URL = /\burl\(\s*["']?(\/(?!demos\/landrace\/)[^)"']*)/g;
const WEB_ADDRESS = /\b(?:https?|file):\/\/([^\/"'`\s)?#\\]*)/g;
const RESERVED_HOST = /(^|\.)example\.(com|org|net)$/i;
const LINK = /\bhref=\{?["'`]([^"'`]*)/g;

function foreignPaths(path: string, text: string): string[] {
  const quoted = [...text.matchAll(ROOT_PATH)].map(([, , target]) => target as string);
  const urls = [...text.matchAll(CSS_URL)].map(([, target]) => target as string);
  const addresses = [...text.matchAll(WEB_ADDRESS)]
    .filter(([, host]) => !RESERVED_HOST.test(host as string))
    .map(([whole, host]) => (host ? whole : 'file://'));
  return [...new Set([...quoted, ...urls, ...addresses])].map((found) => `${path}: ${found}`);
}

function findings(path: string, text: string): string[] {
  const imports = [...text.matchAll(IMPORT)]
    .map(([, name]) => name as string)
    .filter((name) => !/^\.\.?\//.test(name) && !ALLOWED_PACKAGES.includes(name));
  const links = [...text.matchAll(LINK)]
    .map(([, target]) => target as string)
    .filter((target) => !target.startsWith('#') && !target.startsWith(OWN_PAGES));
  const loads = path !== ONLY_FETCH_FILE && /\bfetch\(/.test(text) ? ['fetch('] : [];
  return [...imports, ...links, ...loads].map((found) => `${path}: ${found}`);
}

describe('port hygiene', () => {
  const all = walk(DEMO)
    .filter((file) => FOREIGN_PATH_EXTENSIONS.has(extname(file)))
    .map((file) => ({ path: relative(DEMO, file), text: readFileSync(file, 'utf8') }));
  const files = all.filter((f) => CODE_EXTENSIONS.has(extname(f.path)));

  test('the scan covers the report components', () => {
    expect(files.filter((f) => f.path.startsWith(join('report', 'components'))).length).toBeGreaterThan(10);
  });

  test('the demo imports, links to, and loads only what is its own', () => {
    expect(files.flatMap((f) => findings(f.path, f.text))).toEqual([]);
  });

  test('no demo file, data and CSS included, holds a path outside its own folder', () => {
    expect(all.some((f) => f.path.endsWith('.css'))).toBe(true);
    expect(all.some((f) => f.path.endsWith('.json'))).toBe(true);
    expect(all.flatMap((f) => foreignPaths(f.path, f.text))).toEqual([]);
  });

  test.each([
    ['data/x.ts', "export const url = '/made-up/path';", '/made-up/path'],
    ['data/x.json', '{ "path": "/made-up/path" }', '/made-up/path'],
    ['styles/x.css', '.a { background: url(/made-up/img.png); }', '/made-up/img.png'],
    ['styles/x.css', '.a { background: url("/made-up/img.png"); }', '/made-up/img.png'],
    ['data/x.ts', 'const t = `/made-up/${id}`;', '/made-up/${id}'],
  ])('the path scan catches a planted path in %s', (path, text, found) => {
    expect(foreignPaths(path, text)).toEqual([`${path}: ${found}`]);
  });

  test.each([
    ['data/x.ts', "const u = 'https://app.made-up.io/api';", 'https://app.made-up.io'],
    ['data/x.json', '{ "u": "http://made-up.io/x" }', 'http://made-up.io'],
    ['data/x.ts', 'const u = `file:///made/up`;', 'file://'],
    ['styles/x.css', '.a { background: url(https://made-up.io/i.png); }', 'https://made-up.io'],
  ])('the path scan catches a web address in %s', (path, text, found) => {
    expect(foreignPaths(path, text)).toEqual([`${path}: ${found}`]);
  });

  test('the path scan lets reserved example domains through', () => {
    expect(foreignPaths('a.ts', 'const u = `https://example.com/img/${id}.jpg`;')).toEqual([]);
    expect(foreignPaths('a.json', '{ "u": "https://www.example.org/x" }')).toEqual([]);
  });

  test('the path scan lets the demo own folder through', () => {
    expect(foreignPaths('a.ts', "const u = '/demos/landrace/data/x.json';")).toEqual([]);
    expect(foreignPaths('a.css', '.a { background: url(/demos/landrace/x.png); }')).toEqual([]);
  });

  test.each([
    ["import X from 'made-up/link';", 'made-up/link'],
    ["import { y } from '@/made/up';", '@/made/up'],
    ["import 'made-up';", 'made-up'],
    ["const z = await import('made-up');", 'made-up'],
    ['<a href="?tab=summary">', '?tab=summary'],
    ['<a href="/made-up/page/">', '/made-up/page/'],
    ["await fetch('/x.json')", 'fetch('],
  ])('the scan catches %s', (text, found) => {
    expect(findings('report/x.tsx', text)).toEqual([`report/x.tsx: ${found}`]);
  });

  test('its own files, pages, and load step pass', () => {
    const own = "import { useState } from 'react';\nimport { a } from '../lib/a';\n<a href=\"/demos/landrace/phone/\">";
    expect(findings('report/x.tsx', own)).toEqual([]);
    expect(findings(ONLY_FETCH_FILE, "await fetch('/x.json')")).toEqual([]);
  });
});
