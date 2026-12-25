import { realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { parse } from 'yaml';

const KEPT_WORDS = new Set([
  'Material Symbols Rounded by Google, Apache License 2.0: /demos/kit/icons-license.txt',
  'Icons from Lucide 0.462, the set and version the prototype used. License: icons-license.txt, beside this file.',
]);
const KEPT_ORDER = /^(?:@ts-nocheck|@ts-expect-error|@__PURE__|@vite-ignore|<reference types="[\w/.@-]+" ?\/>)$/;

const SERVED_AS_IS = /^(?:public\/|src\/demos\/corc\/avatar\/)/;
export const isNoteFile = (file: string): boolean => /^(?:src|tests|scripts|worker)\/.*\.md$/.test(file) && !file.startsWith('src/content/');

const NO_COMMENTS = /(?:\.(?:json|csv|txt|vtt|webp|gif|avif|jpg|png|woff2|mp4|xlsx|ico)|^LICENSE|^README\.md|\/\.gitkeep)$/;

export const PRIVATE_NOTE = new RegExp(
  [
    String.raw`\bfindings\.md`, String.raw`\bresearch(?:/| \d\.\d)`, String.raw`\bfrom-work\b`, String.raw`\b5-browser-pass\b`,
    String.raw`\.superpowers\b`, String.raw`\bnumbers\.md\b`, String.raw`\breview\.md\b`, String.raw`\binterview-notes\b`,
    String.raw`\bCONFIRM PUBLIC\b`, String.raw`\bOK TO PUBLISH\b`, String.raw`/Users/\w`, String.raw`\bR\d 2\.\d+\b`,
    String.raw`(?:sources?|see):? \d\.\d{1,2}\b`, String.raw`\b\d\.\d{1,2}(?:-[a-z][\w-]+|,? sections?\b)`,
    String.raw`(?<![\w.@-])\d\.\d{1,2}\/[a-z][\w-]{2,}`, String.raw`\bround \d,? \(?\d(?:\.\d|\/[a-z])`, String.raw`\bresearch files? for \d`,
  ].join('|'),
  'i',
);

interface Range {
  start: number;
  end: number;
}

const wordsOf = (comment: string) => comment.replace(/^(?:\/\/+|\/\*+|<!--|#+)|(?:\*+\/|-->)$/g, '').trim();
export function isKept(comment: string): boolean {
  const words = wordsOf(comment);
  return KEPT_WORDS.has(words) || KEPT_ORDER.test(words);
}

function tokensOf(source: ts.SourceFile): ts.Node[] {
  const tokens: ts.Node[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isJSDoc(node)) return;
    const children = node.getChildren(source).filter((child) => !ts.isJSDoc(child));
    if (children.length > 0) children.forEach(visit);
    else if (node.kind !== ts.SyntaxKind.SyntaxList) tokens.push(node);
  };
  visit(source);
  return tokens;
}

const KINDS: Record<string, ts.ScriptKind> = { '.tsx': ts.ScriptKind.TSX, '.jsonc': ts.ScriptKind.JSON };
const readScript = (text: string, kind: string) => ts.createSourceFile(`x${kind}`, text, ts.ScriptTarget.Latest, true, KINDS[kind] ?? ts.ScriptKind.TS);

const COMMENT = /\/\/[^\n\r]*|\/\*[\s\S]*?\*\//g;
function commentsOf(source: ts.SourceFile): Range[] {
  return tokensOf(source).flatMap((token) => {
    if (token.kind === ts.SyntaxKind.JsxText) return [];
    const start = token.getFullStart();
    const gap = source.text.slice(start, token.getStart(source));
    return [...gap.matchAll(COMMENT)].map((match) => ({ start: start + match.index, end: start + match.index + match[0].length }));
  });
}

function withBraces(source: ts.SourceFile, comments: readonly Range[]): Range[] {
  const empty: Range[] = [];
  const isBlank = (node: ts.Node | undefined) => !node || !ts.isJsxText(node) || node.containsOnlyTriviaWhiteSpaces;
  const visit = (node: ts.Node) => {
    if (ts.isJsxElement(node) || ts.isJsxFragment(node)) {
      node.children.forEach((child, index) => {
        if (!ts.isJsxExpression(child) || child.expression) return;
        const range = { start: child.getFullStart(), end: child.getEnd() };
        const inside = comments.filter(({ start }) => start > range.start && start < range.end);
        const isAllCut = inside.every(({ start, end }) => !isKept(source.text.slice(start, end)));
        if (isAllCut && isBlank(node.children[index - 1]) && isBlank(node.children[index + 1])) empty.push(range);
      });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return [...comments.filter(({ start }) => !empty.some((braces) => start > braces.start && start < braces.end)), ...empty].toSorted((a, b) => a.start - b.start);
}

function codeOf(source: ts.SourceFile): string {
  return tokensOf(source)
    .filter((token) => !(ts.isJsxExpression(token.parent) && !token.parent.expression))
    .map((token) => (token.kind === ts.SyntaxKind.JsxText ? token.getFullText(source) : token.getText(source)))
    .filter((text) => text.trim())
    .join('\n');
}

const scriptGap = (comment: string) => (comment.startsWith('{') ? '' : comment.includes('\n') ? '\n' : ' ');
const styleGap = () => '/**/';
const noGap = () => '';

function cut(text: string, ranges: readonly Range[], gapFor: (comment: string) => string): string {
  return ranges.toReversed().reduce((rest, { start, end }) => {
    const lineStart = rest.lastIndexOf('\n', start - 1) + 1;
    const nextBreak = rest.indexOf('\n', end);
    const lineEnd = nextBreak === -1 ? rest.length : nextBreak;
    const before = rest.slice(0, lineStart);
    const isLast = !rest.slice(end, lineEnd).trim();
    if (isLast && !rest.slice(lineStart, start).trim()) {
      const after = rest.slice(Math.min(rest.length, lineEnd + 1));
      return before + (/^$|\n[ \t]*\n$/.test(before) ? after.replace(/^[ \t]*\n/, '') : after);
    }
    if (isLast) return rest.slice(0, start).trimEnd() + rest.slice(end);
    const comment = rest.slice(start, end);
    const isApart = /[\s{}()[\],;]/.test(rest[start - 1] ?? ' ') || /[\s{}()[\],;]/.test(rest[end] ?? ' ');
    return rest.slice(0, start) + (isApart && !comment.includes('\n') ? '' : gapFor(comment)) + rest.slice(end);
  }, text);
}

const cutUnkept = (text: string, ranges: readonly Range[], gapFor: (comment: string) => string) =>
  cut(text, ranges.filter(({ start, end }) => !isKept(text.slice(start, end))), gapFor);

function cleanScript(text: string, kind: string): string {
  const source = readScript(text, kind);
  const cleaned = cutUnkept(text, withBraces(source, commentsOf(source)), scriptGap);
  if (codeOf(readScript(cleaned, kind)) !== codeOf(source)) throw new Error('The code would change without its comments');
  return cleaned;
}

const rangesOf = (text: string, pattern: RegExp): Range[] => [...text.matchAll(pattern)].map((match) => ({ start: match.index, end: match.index + match[0].length }));

const CSS_PARTS = /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\burl\(\s*[^"'\s)][^)]*\)|\/\*[\s\S]*?\*\//gi;
const styleComments = (text: string) => rangesOf(text, CSS_PARTS).filter(({ start }) => text.startsWith('/*', start));

function cleanFrontMatter(yaml: string): string {
  const cleaned = yaml
    .split('\n')
    .filter((line) => !/^\s*#/.test(line))
    .map((line) => {
      if (!line.includes(' #')) return line;
      for (let at = line.indexOf(' #'); at !== -1; at = line.indexOf(' #', at + 1)) {
        const short = line.slice(0, at).trimEnd();
        try {
          if (JSON.stringify(parse(short.trimStart())) === JSON.stringify(parse(line.trimStart()))) return short;
        } catch {
        }
      }
      return line;
    })
    .join('\n');
  if (JSON.stringify(parse(cleaned)) !== JSON.stringify(parse(yaml))) throw new Error('A comment could not be cut without changing a value');
  return cleaned;
}

const FENCED = /^---\n([\s\S]*?)\n---(?=\n|$)/;
const MARKUP_COMMENT = /<!--[\s\S]*?-->/g;
const LINE_NOTE = /^[ \t]*#.*$/gm;

interface AstroNode {
  type?: string;
  start: number;
  end: number;
  value?: unknown;
  openingElement?: { name: { name?: string }; attributes: { name?: { name?: string } }[] };
}
const fromAstro = createRequire(realpathSync(fileURLToPath(new URL('../../node_modules/astro/package.json', import.meta.url))));
const { parse: parseAstro } = (await import(fromAstro.resolve('@astrojs/compiler-rs'))) as { parse(text: string): Promise<{ ast: AstroNode & { comments: AstroNode[] } }> };

async function cleanAstro(text: string): Promise<string> {
  const { ast } = await parseAstro(text);
  const found: Range[] = ast.comments.map(({ start, end }) => ({ start, end }));
  const served: Range[] = [];
  const visit = (node: unknown): void => {
    if (!node || typeof node !== 'object') return;
    const { type, start, end, openingElement } = node as AstroNode;
    if (type === 'AstroComment') found.push({ start, end });
    const isServed = /^(?:script|style)$/.test(openingElement?.name.name ?? '') && openingElement!.attributes.some(({ name }) => name?.name === 'is:inline');
    if (isServed) served.push({ start, end });
    Object.values(node).forEach(visit);
  };
  visit(ast);
  const styles = [...text.matchAll(/(<style\b[^>]*>)([\s\S]*?)<\/style>/g)].flatMap((match) => {
    const from = match.index + match[1]!.length;
    return styleComments(match[2]!).map(({ start, end }) => ({ start: from + start, end: from + end }));
  });
  const all = [...new Map([...found, ...styles].map((range) => [range.start, range])).values()]
    .filter(({ start }) => !served.some((part) => start >= part.start && start < part.end))
    .map((range) => {
      const open = /\{\s*$/.exec(text.slice(0, range.start));
      const close = /^\s*\}/.exec(text.slice(range.end));
      const isAlone = open && close && text.startsWith('/*', range.start) && !/[=$(]$/.test(text.slice(0, open.index));
      return isAlone ? { start: open.index, end: range.end + close[0].length } : range;
    })
    .toSorted((a, b) => a.start - b.start);
  return cutUnkept(text, all, scriptGap);
}

export async function withoutComments(file: string, text: string): Promise<string> {
  const kind = extname(file);
  if (SERVED_AS_IS.test(file) || NO_COMMENTS.test(file)) return text;
  if (/^\.(?:ts|mts|mjs|js|cjs|tsx|jsonc)$/.test(kind)) return cleanScript(text, kind === '.tsx' || kind === '.jsonc' ? kind : '.ts');
  if (kind === '.css') return cutUnkept(text, styleComments(text), styleGap);
  if (kind === '.astro') return cleanAstro(text);
  if (/^\.(?:html|svg)$/.test(kind)) return cutUnkept(text, rangesOf(text, MARKUP_COMMENT), noGap);
  if (kind === '.md') {
    const page = text.replace(FENCED, (_, yaml: string) => `---\n${cleanFrontMatter(yaml)}\n---`);
    return cutUnkept(page, rangesOf(page, MARKUP_COMMENT), noGap);
  }
  if (/(?:\.yaml|(?:^|\/)\.gitignore|\.prettierignore|\.gitattributes|\.example)$/.test(file)) return cutUnkept(text, rangesOf(text, LINE_NOTE), noGap);
  throw new Error("There is a kind of file that public-comments.ts doesn't know. Teach it where the comments are: a file that ends in " + (kind || 'no dot'));
}
