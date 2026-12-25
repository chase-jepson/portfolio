export interface SearchEntry {
  id: string;
  title: string;
  stack: readonly string[];
  topics?: readonly { name: string; words: readonly string[]; place?: number }[];
  lines: readonly string[];
}

export type Reason = { kind: 'stack' | 'topic'; items: string[] } | { kind: 'line'; text: string } | { kind: 'title' };

export interface Result {
  id: string;
  reason: Reason;
}

const SHORT = 3;
const INITIALS = 2;
const MAX_ENDING = 3;
const LEVELS = new Set(['senior', 'junior', 'sr', 'jr', 'lead', 'head', 'director', 'vp', 'principal']);
const FILLERS = new Set(['a', 'an', 'and', 'at', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'with']);
const ALIASES: Readonly<Record<string, string>> = { postgresql: 'postgres' };
const LETTER = /[\p{L}\p{N}]/u;

export const plain = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[’‘]/g, "'").toLowerCase();

export function wordsOf(query: string): string[] {
  const words = plain(query).split(/[^\p{L}\p{N}.+#]+/u).map((word) => word.replace(/\.+$/, '')).filter(Boolean);
  const named = words.filter((word) => !LEVELS.has(word) && !FILLERS.has(word));
  return (named.length > 0 ? named : words).map((word) => ALIASES[word] ?? word);
}

const formsOf = (word: string): string[] => [
  word,
  ...(word.length > 3 && word.endsWith('s') ? [word.slice(0, -1)] : []),
  ...(word.length > 4 && word.endsWith('es') ? [word.slice(0, -2)] : []),
  ...(word.length > 4 && word.endsWith('ies') ? [`${word.slice(0, -3)}y`] : []),
];

function placeOf(hay: string, word: string, maxEnding: number): number {
  for (let at = hay.indexOf(word); at >= 0; at = hay.indexOf(word, at + 1)) {
    if (at > 0 && LETTER.test(hay[at - 1]!)) continue;
    const ending = /^[\p{L}\p{N}]*/u.exec(hay.slice(at + word.length))![0];
    if (word.length > SHORT ? ending.length <= maxEnding : ['', 's', 'es'].includes(ending)) return at;
  }
  return -1;
}

export function spotOf(text: string, word: string, maxEnding = Infinity): { at: number; length: number } | undefined {
  const hay = plain(text);
  return formsOf(word).map((form) => ({ at: placeOf(hay, form, maxEnding), length: form.length })).find(({ at }) => at >= 0);
}

const hasWord = (name: string, word: string) => spotOf(name, word) !== undefined;

const afterWord = (line: string, word: string): string | undefined => {
  const isShort = word.length <= INITIALS;
  const at = isShort ? placeOf(line, word.toUpperCase(), 0) : spotOf(line, word, MAX_ENDING)?.at ?? -1;
  return at < 0 ? undefined : line.slice(at + word.length);
};
const inLine = (line: string, word: string) => afterWord(line, word) !== undefined;
const inOrder = (line: string, words: readonly string[]) =>
  words.reduce<string | undefined>((rest, word) => (rest === undefined ? undefined : afterWord(rest, word)), line) !== undefined;

const inTool = (tool: string, word: string, maxEnding: number) =>
  [tool.replace(/(\p{Ll})(\p{Lu}{2,})/gu, '$1 $2'), tool].some((name) => spotOf(name, word, maxEnding)) ||
  plain(tool).replaceAll('.', '').split(' ').includes(word);

type Topic = NonNullable<SearchEntry['topics']>[number];

function topicsFor(topics: readonly Topic[], words: readonly string[]): readonly Topic[] {
  const covered = (topic: Topic, some: readonly string[]) =>
    some.filter((word) => [topic.name, ...topic.words].some((name) => hasWord(name, word)));
  const pick = (left: readonly string[]): readonly Topic[] | undefined => {
    if (left.length === 0) return [];
    const [best] = topics.toSorted((a, b) => covered(b, left).length - covered(a, left).length || placeIn(a) - placeIn(b));
    const found = best ? covered(best, left) : [];
    const others = found.length > 0 ? pick(left.filter((word) => !found.includes(word))) : undefined;
    return others && [best!, ...others];
  };
  const picked = pick(words) ?? [];
  return picked.length === 1 || picked.length < words.length ? picked : [];
}

const placeIn = ({ place = 0 }: Topic) => place;

const RANK = { about: 0, parts: 1, stack: 2, both: 3, mention: 4 };

interface Match {
  rank: number;
  place: number;
  reason: Reason;
}

function match({ title, stack, topics = [], lines }: SearchEntry, words: string[]): Match | undefined {
  const about = topicsFor(topics, words);
  if (about.length > 0) {
    const place = about.reduce((sum, topic) => sum + placeIn(topic), 0);
    return { rank: about.length === 1 ? RANK.about : RANK.parts, place, reason: { kind: 'topic', items: about.map(({ name }) => name) } };
  }
  const inTitle = (word: string) => hasWord(title, word);
  if (words.every(inTitle)) return { rank: RANK.about, place: 0, reason: { kind: 'title' } };

  const maxEnding = words.length > 1 ? MAX_ENDING : Infinity;
  const inStack = (word: string) => stack.some((tool) => inTool(tool, word, maxEnding));
  const tools = stack.filter((tool) => words.some((word) => inTool(tool, word, maxEnding)));
  if (words.every(inStack)) return { rank: RANK.stack, place: 0, reason: { kind: 'stack', items: tools } };

  const rest = words.filter((word) => !inStack(word) && !inTitle(word));
  const partly = topicsFor(topics, rest);
  const hits = (line: string) => words.filter((word) => inLine(line, word)).length;
  const [text] = lines.filter((line) => inOrder(line, rest)).toSorted((a, b) => hits(b) - hits(a));
  if (rest.length > 0 && partly.length === 0 && !text) return undefined;
  const rank = rest.length === 0 || partly.length > 0 ? RANK.both : RANK.mention;
  if (tools.length > 0) return { rank, place: 0, reason: { kind: 'stack', items: tools } };
  if (partly.length > 0) return { rank, place: placeIn(partly[0]!), reason: { kind: 'topic', items: partly.map(({ name }) => name) } };
  return { rank, place: 0, reason: { kind: 'line', text: text! } };
}

export function search(entries: readonly SearchEntry[], query: string): Result[] {
  const words = wordsOf(query);
  if (words.length === 0) return [];
  return entries
    .flatMap((entry) => {
      const found = match(entry, words);
      return found ? [{ id: entry.id, ...found }] : [];
    })
    .toSorted((a, b) => a.rank - b.rank || a.place - b.place)
    .map(({ id, reason }) => ({ id, reason }));
}

export const withoutMarkdown = (body: string) =>
  body.replace(/^#+ .*$/gm, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`]+/g, '').replace(/^[-\d.]+ /gm, '');

export const sentencesOf = (text: string): string[] =>
  text.replace(/\s+/g, ' ').split(/(?<=[.!?]) (?=[\p{Lu}\p{N}“"])/u).map((line) => line.trim()).filter(Boolean);
