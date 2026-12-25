import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { isNoteFile, withoutComments } from '../../scripts/launch/public-comments';
import { parseTerms, scanCommit, scanFiles } from '../../scripts/launch/public-scan';
import { smallPdf } from './helpers/small-pdf';
import { ONLY_MINE, IDENTITY, PrivateFound, makePublicTree } from '../../scripts/launch/public-tree';

const sharp = createRequire(realpathSync('node_modules/astro/package.json'))('sharp');
const SECRET_FIGURE = '7,777 widgets';
const terms = parseTerms(
  JSON.stringify({ terms: [{ why: 'an uncleared figure', pattern: '7,777 widgets' }, ...Array.from({ length: 9 }, (_, i) => ({ why: 'filler', pattern: `nothing-${i}-here` }))] }),
);

let dir = '';
let repo = '';
const git = (...args: string[]) =>
  execFileSync('git', ['-C', repo, '-c', 'user.name=Sam', '-c', 'user.email=sam@example.com', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...args], { encoding: 'utf8' }).trim();
const put = (file: string, content: string | Uint8Array) => {
  mkdirSync(dirname(join(repo, file)), { recursive: true });
  writeFileSync(join(repo, file), content);
};
const commit = () => {
  git('add', '--all', '--force');
  git('commit', '--quiet', '-m', 'more');
};
const publish = () => makePublicTree({ repo, commit: 'HEAD', out: join(dir, 'public'), terms });
const putSheet = (words: string) => {
  const inside = join(dir, 'sheet');
  execFileSync('unzip', ['-q', '-o', 'tests/fixtures/distributor-migration/filled-template.xlsx', '-d', inside]);
  const file = ['xl/sharedStrings.xml', 'xl/worksheets/sheet1.xml'].map((name) => join(inside, name)).find((name) => existsSync(name) && /<t[ >]/.test(readFileSync(name, 'utf8')))!;
  writeFileSync(file, readFileSync(file, 'utf8').replace(/<t([^>]*)>[^<]*</, (_, more: string) => `<t${more}>${words}<`));
  put('src/a.xlsx', '');
  rmSync(join(repo, 'src/a.xlsx'));
  execFileSync('zip', ['-q', '-r', join(repo, 'src/a.xlsx'), '.'], { cwd: inside });
};
const reasons = async () => {
  try {
    await publish();
    return 'clean';
  } catch (error) {
    if (!(error instanceof PrivateFound)) throw error;
    return error.findings.map(({ file, why }) => `${file}: ${why}`).join('\n');
  }
};

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'launch-public-'));
  repo = join(dir, 'repo');
  mkdirSync(repo);
  git('init', '--quiet');
  put('src/data/note.ts', 'export const note = "hello";\n');
  put('old.ts', 'export {};\n');
  commit();
  rmSync(join(repo, 'old.ts'));
  commit();
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

test('a clean commit becomes one commit by the noreply identity, without the old history', async () => {
  const made = await publish();
  const out = join(dir, 'public');
  const log = execFileSync('git', ['-C', out, 'log', '--all', '--format=%an|%ae|%cn|%ce'], { encoding: 'utf8' }).trim();
  expect(log).toBe([IDENTITY.name, IDENTITY.email, IDENTITY.name, IDENTITY.email].join('|'));
  expect(existsSync(join(out, 'old.ts'))).toBe(false);
  expect(made.files).toBe(1);
});

test('the mark that makes missing private data an error stays out of the copy', async () => {
  for (const file of ONLY_MINE) put(file, 'x');
  commit();
  expect((await publish()).files).toBe(1);
  for (const file of ONLY_MINE) expect(existsSync(join(dir, 'public', file))).toBe(false);
});

const gif = (...blocks: string[]) =>
  Buffer.concat([Buffer.from('GIF89a\x01\0\x01\0\0\0\0', 'latin1'), ...blocks.map((block) => Buffer.from(block, 'latin1')), Buffer.from('\x2c\0\0\0\0\x01\0\x01\0\0\x02\x02\x44\x01\0\x3b', 'latin1')]);
const LOOP = '\x21\xff\x0bNETSCAPE2.0\x03\x01\0\0\0';
const note = (text: string) => `\x21\xfe${String.fromCharCode(text.length)}${text}\0`;

test('clips by other people stay out: the leaf stands in for each, at the same size', async () => {
  const gifs = 'src/demos/weedy/gifs';
  const names = ['weedy.gif', 'weedy.webp', 'typing-cat.gif', 'typing-cat.webp', 'bye-bye-bye.gif'];
  const copied = (name: string) => readFileSync(join(dir, 'public', gifs, name));
  for (const name of names) {
    const leaf = `${gifs}/weedy.${name.split('.')[1]}`;
    put(`${gifs}/${name}`, name.startsWith('weedy.') ? readFileSync(leaf) : await sharp(leaf, { animated: true }).resize(90, 40, { fit: 'fill' }).toBuffer());
  }
  const words = 'src/demos/weedy/reactions.ts';
  put(words, readFileSync(words));
  commit();
  expect((await publish()).replaced).toEqual(['bye-bye-bye.gif', 'typing-cat.gif', 'typing-cat.webp'].map((name) => `${gifs}/${name}`));
  const size = async (root: string, name: string) => {
    const { width, height, pageHeight } = await sharp(join(root, gifs, name), { animated: true }).metadata();
    return [width, pageHeight ?? height];
  };
  for (const name of names) {
    const same = copied(name).equals(readFileSync(join(repo, gifs, name)));
    expect(same, name).toBe(name.startsWith('weedy.'));
    expect(await size(join(dir, 'public'), name), name).toEqual(await size(repo, name));
  }
  expect(copied('typing-cat.gif').equals(copied('bye-bye-bye.gif')), 'the build would join the two').toBe(false);
  const alts = readFileSync(join(dir, 'public', words), 'utf8').match(/alt: '.*'/g)!;
  expect(alts.length).toBeGreaterThan(1);
  expect(new Set(alts)).toEqual(new Set(["alt: 'A cartoon leaf with big eyes and black gloves, dancing'"]));
});

test('a GIF that loops, with the name of the tool that made it, is fine', async () => {
  put('src/a.gif', gif(LOOP, note('Optimized with https://ezgif.com/optimize')));
  commit();
  expect(await reasons()).toBe('clean');
});

test('the résumé is fine under its own name', async () => {
  put('public/chase-jepson-resume.pdf', smallPdf());
  commit();
  expect(await reasons()).toBe('clean');
});

describe('each private thing stops the copy, and no commit is made', () => {
  const planted: [string, string, () => unknown][] = [
    ['a private folder', 'a private folder', () => put('research/about/notes.md', 'hi')],
    ['the planning folder', 'a private folder', () => put('.superpowers/plan.md', 'hi')],
    ['a blocklist', 'a private list', () => put('tests/fixtures/landrace/real-name-hashes.json', '[]')],
    ['a real secrets file', 'a file with secrets', () => put('.dev.vars', 'A=1')],
    ['a pointer to my notes in page data', 'points to my private notes', () => put('src/a.json', '{"note":"see findings.md:12"}')],
    ['the tests folder of another repo', 'the inside of another repo', () => put('src/a.ts', "export const from = 'engine/tests/fixtures';\n")],
    ['a notes file of another repo', 'the inside of another repo', () => put('src/a.ts', "export const from = 'handbook/zorvantic/list.md';\n")],
    ['a command that asks for the folder of another repo', 'the inside of another repo', () => put('src/a.ts', "export const usage = 'run <zorvantic-root>';\n")],
    ['a comment behind a value in yaml', 'a comment that the cleaner cannot cut', () => put('a.yaml', 'a: 1 # Sam said so.\n')],
    ['a comment behind a rule in .gitattributes', 'a comment that the cleaner cannot cut', () => put('.gitattributes', '*.bin binary # Sam said so.\n')],
    ['a comment in the README', 'a comment that the cleaner cannot cut', () => put('README.md', '# Words\n\n<!-- Sam said so. -->\n')],
    ['a comment in the license', 'a comment that the cleaner cannot cut', () => put('LICENSE', 'Words\n<!-- Sam said so. -->\n')],
    ['a comment in the style of a drawing', 'a comment that the cleaner cannot cut', () => put('src/a.svg', '<svg><style>a { color: red; } /* Sam */</style></svg>\n')],
    ['a comment in the style of a page', 'a comment that the cleaner cannot cut', () => put('src/a.html', '<style>a { color: red; } /* Sam */</style>\n')],
    ['a comment behind the code of a page', 'a comment that the cleaner cannot cut', () => put('src/a.html', '<script>run(); // Sam said so.\n</script>\n')],
    ['an uncleared figure in a string', 'an uncleared figure', () => put('src/a.ts', `export const a = 'It was ${SECRET_FIGURE}.';\n`)],
    ['an uncleared figure in a test', 'an uncleared figure', () => put('tests/unit/a.test.ts', `expect(text).not.toContain('${SECRET_FIGURE}');\n`)],
    ['an uncleared figure in the name of a file', 'an uncleared figure', () => put(`src/${SECRET_FIGURE}.ts`, 'export {};\n')],
    ['an email address', 'an email address', () => put('src/a.ts', `export const to = '${['sam', 'mailbox.test'].join('@')}';\n`)],
    ['an email address in the name of a file', 'an email address in the name', () => put(`src/${['sam', 'mailbox.test'].join('@')}.json`, '{}')],
    ['a phone number in the name of a file', 'a phone number in the name', () => put(`src/${['202', '555', '0138'].join('-')}/a.json`, '{}')],
    ['a token in the name of a file', 'a GitHub token', () => put(`src/${'ghp_'}${'a1B2'.repeat(9)}.json`, '{}')],
    ['an email address in a spreadsheet', 'an email address in a spreadsheet', () => putSheet(['sam', 'mailbox.test'].join('@'))],
    ['a phone number in a spreadsheet', 'a phone number in a spreadsheet', () => putSheet(['202', '555', '0138'].join('-'))],
    ['a token in a spreadsheet', 'a GitHub token', () => putSheet(`${'ghp_'}${'a1B2'.repeat(9)}`)],
    ['a PDF under any other name', 'a kind of file that has no place here', () => put('public/resume.pdf', smallPdf())],
    ['the résumé in any other folder', 'a kind of file that has no place here', () => put('src/chase-jepson-resume.pdf', smallPdf())],
    ['an email address in the résumé', 'an email address that is not on the list', () => put('public/chase-jepson-resume.pdf', smallPdf({ words: ['sam', 'mailbox.test'].join('@') }))],
    ['a phone number in the résumé', 'a phone number or a call link', () => put('public/chase-jepson-resume.pdf', smallPdf({ words: ['202', '555', '0138'].join('-') }))],
    ['an uncleared figure in the résumé', 'an uncleared figure', () => put('public/chase-jepson-resume.pdf', smallPdf({ words: `It was ${SECRET_FIGURE}.` }))],
    ['a phone number', 'a phone number', () => put('src/a.ts', `export const call = '${['202', '555', '0138'].join('-')}';\n`)],
    ['a token', 'a GitHub token', () => put('src/a.ts', `export const t = '${'ghp_'}${'a1B2'.repeat(9)}';\n`)],
    ['editor data in a GIF', 'a picture that says', () => put('src/a.gif', gif(LOOP, '\x21\xff\x0bXMP DataXMP\x03abc\0'))],
    ['a note in a GIF', 'a note inside a GIF', () => put('src/a.gif', gif(LOOP, note('Made by Sam on a trip')))],
    ['words behind the end of a GIF', 'a GIF with something after its end', () => put('src/a.gif', Buffer.concat([gif(), Buffer.from('more')]))],
    [
      'a photo that says where it was taken',
      'a picture that says where',
      async () =>
        put('src/assets/about/a.jpg', await sharp({ create: { width: 8, height: 8, channels: 3, background: '#fff' } }).withExif({ IFD3: { GPSLatitudeRef: 'N' } }).jpeg().toBuffer()),
    ],
  ];

  test.each(planted)('%s', async (_, why, plant) => {
    expect(await reasons()).toBe('clean');
    rmSync(join(dir, 'public'), { recursive: true });
    await plant();
    commit();
    expect(await reasons()).toContain(why);
    expect(existsSync(join(dir, 'public/.git'))).toBe(false);
  });

  test('the list of problems never repeats the private words', async () => {
    put('src/a.ts', `export const a = '${SECRET_FIGURE}';\n`);
    commit();
    await expect(publish()).rejects.toThrow(/an uncleared figure/);
    rmSync(join(dir, 'public'), { recursive: true });
    await expect(publish()).rejects.not.toThrow(/7,777/);
  });
});

test('an address or a token in the name of a file is not printed', async () => {
  const names = [['sam', 'mailbox.test'].join('@'), `${'ghp_'}${'a1B2'.repeat(9)}`, ['202', '555', '0138'].join('-')];
  names.forEach((name) => put(`src/${name}/a.json`, '{}'));
  commit();
  const text = await reasons();
  for (const name of names) expect(text).not.toContain(name);
  expect(text).toMatch(/src\/\[private\]\/a\.json: a GitHub token/);
});

test.each(['src/7,777 widgets.ts', 'src/7,777 Widgets/a.ts'])('a private word in the name of a file is not printed either: %s', async (file) => {
  put(file, `export const t = '${'ghp_'}${'a1B2'.repeat(9)}';\n`);
  commit();
  const error = await publish().catch((problem: unknown) => problem);
  expect(error).toBeInstanceOf(PrivateFound);
  const { message, findings } = error as PrivateFound;
  expect(message + JSON.stringify(findings)).not.toMatch(/7,777/);
  expect(message).toContain('an uncleared figure');
  expect(message).toMatch(/src\/\[private\][^\n]*a GitHub token/);
});

test('the check of the history finds old commits, a personal identity, another branch, and a trailer', () => {
  const found = () => scanCommit(repo, IDENTITY, terms).map(({ why }) => why).join('\n');
  expect(found()).toContain('2 commits, not one');
  expect(found()).toContain('not the noreply identity');
  git('branch', 'old');
  expect(found()).toContain('2 branches or tags');
  git('commit', '--quiet', '--allow-empty', '-m', 'x\n\nSigned-off-by: Sam');
  expect(found()).toContain('a trailer');
});

test('an empty or short private list is an error, not a clean scan', () => {
  expect(() => parseTerms('{"terms":[]}')).toThrow(/at least 10/);
  expect(() => parseTerms('{}')).toThrow(/at least 10/);
});

test('my own paths, whole-line notes that the cleaner cuts, and addresses are no finding', async () => {
  put('src/a.ts', "export const own = ['../../tests/fixtures/a.json', 'src/content/projects/a.md', '<source-folder>'];\n");
  put('a.yaml', '# One.\na: "b#c"\n');
  put('src/a.html', '<style>a { color: red; }</style>\n<script>open("https://example.com/");</script>\n');
  commit();
  expect(await reasons()).toBe('clean');
});

describe('every comment stays out, and nothing else changes', () => {
  const MATERIAL = '// Material Symbols Rounded by Google, Apache License 2.0: /demos/kit/icons-license.txt\n';
  const cases: [string, string, string, string][] = [
    ['a whole line', 'a.ts', '// source: 2.6 findings.md, section 4\nexport const a = 1;\n', 'export const a = 1;\n'],
    ['words that no pattern knows', 'a.ts', '// Sam said on Tuesday to keep it out.\nexport const a = 1;\n', 'export const a = 1;\n'],
    ['the end of a line', 'a.ts', 'export const a = 1; // 555 in all\n', 'export const a = 1;\n'],
    ['the empty line after a comment', 'a.ts', '// One.\n\nconst a = 1;\n\n/* Two. */\n\nconst b = 2;\n', 'const a = 1;\n\nconst b = 2;\n'],
    ['a comment for documentation, with a comment in its words', 'a.ts', '/**\n * One. // Two.\n * @returns three\n */\nconst a = () => 3;\n', 'const a = () => 3;\n'],
    ['a comment at the end of a file', 'a.ts', 'const a = [\n  1,\n  // Two.\n];\n// Three.\n', 'const a = [\n  1,\n];\n'],
    ['a notice that a license asks for stays', 'a.ts', `${MATERIAL}const a = 1;\n`, `${MATERIAL}const a = 1;\n`],
    ['more words beside a notice do not', 'a.ts', `${MATERIAL.trimEnd()}, said Sam\nconst a = 1;\n`, 'const a = 1;\n'],
    ['an order to a tool stays', 'a.ts', '// @ts-nocheck\nconst a = /* @__PURE__ */ b();\n', '// @ts-nocheck\nconst a = /* @__PURE__ */ b();\n'],
    ['words in a string stay', 'a.ts', "const a = '// one';\nconst b = `/* two */ ${a /* three */} // four`;\nconst c = /\\/\\*/;\n", "const a = '// one';\nconst b = `/* two */ ${a } // four`;\nconst c = /\\/\\*/;\n"],
    ['a comment between two words', 'a.ts', 'function f() { return/* one */1 }\n', 'function f() { return 1 }\n'],
    ['a comment that ends the statement', 'a.ts', 'function f() { return/* one\n two */1 }\n', 'function f() { return\n1 }\n'],
    ['page text that looks like a comment', 'a.tsx', 'const A = () => <p>{b}/* one */ 1 // 2</p>;\n', 'const A = () => <p>{b}/* one */ 1 // 2</p>;\n'],
    ['a comment between tags', 'a.tsx', 'const A = () => (\n  <p>\n    {/* One. */}\n    <b />\n  </p>\n);\n', 'const A = () => (\n  <p>\n    <b />\n  </p>\n);\n'],
    ['a comment inside a text keeps its braces', 'a.tsx', 'const A = () => <p>one {/* two */} three</p>;\n', 'const A = () => <p>one {} three</p>;\n'],
    ['a style', 'a.css', '/* it\'s one */\na { color: red; }\n', 'a { color: red; }\n'],
    ['words in a style stay', 'a.css', 'p::after { content: "/* one */"; }\n', 'p::after { content: "/* one */"; }\n'],
    ['a comment inside a selector', 'a.css', '.a/* one */.b { color: red; }\n', '.a/**/.b { color: red; }\n'],
    ['the front matter of a page', 'src/content/projects/a.md', '---\n# 555\ntitle: "A # B" # source: 2.6\nyears: 2021\n---\n\n# Words\n', '---\ntitle: "A # B"\nyears: 2021\n---\n\n# Words\n'],
    [
      'a page',
      'a.astro',
      '---\n// One é.\nconst a = 1;\n---\n<!-- Two. -->\n<p title="/* no */">{/* Three. */}{a && (\n  // Four.\n  <b>/* yes */</b>\n)}</p>\n<script>\n  // Five.\n  run();\n</script>\n<style>\n  /* Six. */\n  p { color: red; }\n</style>\n',
      '---\nconst a = 1;\n---\n<p title="/* no */">{a && (\n  <b>/* yes */</b>\n)}</p>\n<script>\n  run();\n</script>\n<style>\n  p { color: red; }\n</style>\n',
    ],
    ['a script that the site serves as it is', 'a.astro', '<script is:inline>\n  // One.\n  run();\n</script>\n<script>\n  // Two.\n  run();\n</script>\n', '<script is:inline>\n  // One.\n  run();\n</script>\n<script>\n  run();\n</script>\n'],
    ['settings', 'a.jsonc', '{\n  // One.\n  "a": "// two" // three\n}\n', '{\n  "a": "// two"\n}\n'],
    ['an ignore list', '.gitignore', '# One.\n/a/\n', '/a/\n'],
    ['a drawing', 'a.svg', '<svg><!-- One. --><path /></svg>\n', '<svg><path /></svg>\n'],
    ['a file that the site serves as it is', 'public/_headers', '# One.\n/*\n', '# One.\n/*\n'],
  ];
  test.each(cases)('%s', async (_, file, before, after) => expect(await withoutComments(file, before)).toBe(after));

  test('a kind of file that nobody taught the cleaner stops the copy', async () => {
    put('src/a.rb', '# One.\n');
    commit();
    await expect(publish()).rejects.toThrow(/doesn't know.*\.rb/);
    expect(existsSync(join(dir, 'public/.git'))).toBe(false);
  });

  test('the scan finds a comment by itself, without the cleaner', async () => {
    put('src/b.ts', "export {};\n// Sam said so.\n/** @ts-nocheck and more */\n// @ts-nocheck\n");
    const found = await scanFiles(repo, ['src/b.ts'], []);
    expect(found).toEqual([2, 3].map((line) => ({ file: 'src/b.ts', line, why: 'a comment that is not on the short list' })));
  });

  test('notes beside a demo stay out, and the pages and the front page of the repo do not', () => {
    expect(['src/demos/kit/README.md', 'src/content/projects/a.md', 'README.md'].map(isNoteFile)).toEqual([true, false, false]);
  });
});

test('the copy of this repo passes the scan, apart from the words that only my own list knows', { timeout: 60_000 }, async () => {
  const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter((file) => file && existsSync(file) && !ONLY_MINE.includes(file) && !isNoteFile(file));
  expect(files.length).toBeGreaterThan(1000);
  const copy = join(dir, 'copy');
  for (const file of files) {
    mkdirSync(dirname(join(copy, file)), { recursive: true });
    const bytes = readFileSync(file);
    const text = bytes.toString('utf8');
    const cleaned = await withoutComments(file, text);
    writeFileSync(join(copy, file), cleaned === text ? bytes : cleaned);
  }
  expect(await scanFiles(copy, files, [])).toEqual([]);
});
