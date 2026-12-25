import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDemoContent } from '../src/demos/chido/content/build.ts';
import { parseLessons, parseScenarios } from '../src/demos/chido/content/source-types.ts';
import { buildTwisters, parseTwisters } from '../src/demos/chido/content/twisters.ts';
import { hangmanWords } from '../src/demos/chido/lib/hangman.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(root, process.env.CHIDO_SOURCE ?? '../chido-guey/chido-guey/Content');
const dataDir = resolve(root, 'src/demos/chido/data');

const readJson = (name: string): unknown => JSON.parse(readFileSync(resolve(source, name), 'utf8'));
const writeJson = (path: string, value: unknown): void => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
};

const lessons = parseLessons(readJson('lessons.json'));
const scenarios = parseScenarios(readJson('scenarios.json'));
const { index, topics, counts, scenarioCategories } = buildDemoContent(lessons, scenarios);

writeJson(resolve(dataDir, 'index.json'), index);
writeJson(resolve(dataDir, 'source-counts.json'), counts);
writeJson(resolve(dataDir, 'scenario-categories.json'), scenarioCategories);
for (const [slug, items] of Object.entries(topics)) writeJson(resolve(dataDir, 'topics', `${slug}.json`), items);
const categories = index.topics.map(({ slug, title }) => ({
  slug,
  title,
  words: hangmanWords(topics[slug]).map(({ id, es, en }) => ({ id, es, en })),
}));
writeJson(resolve(dataDir, 'hangman-words.json'), categories);
writeJson(resolve(dataDir, 'twisters.json'), buildTwisters(parseTwisters(readJson('pronunciation.json'))));

for (const t of index.topics) console.log(`${t.slug}: ${t.itemCount} items`);
console.log(`excludedTotal ${counts.excludedTotal}`);
