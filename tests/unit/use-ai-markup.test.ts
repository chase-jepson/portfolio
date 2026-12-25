import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { extractShellMarkup } from '../../src/demos/use-ai/page-markup';

const VENDORED_HTML = readFileSync('public/demos/use-ai/vendor/index.html', 'utf8');

describe('use-ai page markup', () => {
  it('extractShellMarkup on the real vendored index.html', () => {
    const markup = extractShellMarkup(VENDORED_HTML);
    for (const id of ['shell', 'settings', 'set-theme']) expect(markup).toContain(`id="${id}"`);
    expect(markup).not.toContain('<script');
    expect(markup).not.toContain('<body');
  });

  it.each([
    ['the settings panel', 'id="settings"'],
    ['the shell', 'id="shell"'],
    ['the body tag', '<body>'],
    ['the main.js tag', '<script src="main.js">'],
  ])('extractShellMarkup throws on a changed shape: without %s', (_name, marker) => {
    const changed = VENDORED_HTML.replace(marker, '');
    expect(() => extractShellMarkup(changed)).toThrow(/^use-ai vendor shape changed: /);
  });
});
