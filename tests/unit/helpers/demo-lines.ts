import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { listFiles } from '../../e2e/dist-files';

const NUMBER = /\d|\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|dozen|half|hundred|thousand|million|percent|(day|week|month|year)s?)\b/i;
const NOT_WORDS = /[;{}]\s*$|=>|\bpx\b|\dpx|var\(|rgba?\(|polygon|^[Mm]\s?\d|max-width|<\w/;
const PLACE = '…';

const tidy = (text: string) => text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const wordsIn = (text: string) => text.split(' ').filter((word) => /\p{L}{2}/u.test(word)).length;

function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  return value && typeof value === 'object' ? Object.values(value).flatMap(strings) : [];
}

function textsOf(file: string): { texts: string[]; least: number } {
  const source = readFileSync(file, 'utf8');
  if (file.endsWith('.json')) return { texts: strings(JSON.parse(source)), least: 4 };
  const isAstro = file.endsWith('.astro');
  const code = isAstro
    ? `<>${source.replace(/^---[\s\S]*?\n---/, '').replace(/<!doctype html>/i, '').replace(/<(script|style)[\s\S]*?<\/\1>/g, '')}</>`
    : source;
  const texts: string[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isStringLiteralLike(node) || ts.isJsxText(node)) texts.push(node.text);
    if (ts.isTemplateExpression(node)) texts.push(node.head.text + node.templateSpans.map(({ literal }) => PLACE + literal.text).join(''));
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, isAstro || file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS));
  return { texts, least: 2 };
}

export function numberLines(slug: string): string[] {
  const files = [`src/demos/${slug}`, `src/pages/demos/${slug}`].flatMap(listFiles).filter((file) => /\.(tsx?|astro|json)$/.test(file));
  const lines = files.flatMap((file) => {
    const { texts, least } = textsOf(file);
    return texts.map(tidy).filter((text) => wordsIn(text) >= least && NUMBER.test(text) && !NOT_WORDS.test(text));
  });
  return [...new Set(lines)].sort();
}
