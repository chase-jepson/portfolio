export type SourceRegister = 'casual' | 'formal' | 'both' | 'vulgar' | 'offensive';

export interface SourceVocab {
  id: string;
  spanishWord: string;
  englishTranslation: string;
  exampleSentence: string | null;
  usageNote: string | null;
  categoryTags: string[];
  register: SourceRegister;
  phoneticPronunciation: string | null;
}
export interface SourceLesson {
  id: string;
  title: string;
  sortOrder: number;
  vocabItems: SourceVocab[];
}
export interface SourceTopic {
  id: string;
  title: string;
  sortOrder: number;
  categorySlug: string;
  lessons: SourceLesson[];
}
export interface SourceLessons {
  version: number;
  topics: SourceTopic[];
}
export interface SourceScenarios {
  scenarios: { id: string; category: string }[];
}

const REGISTERS: readonly string[] = ['casual', 'formal', 'both', 'vulgar', 'offensive'];

type Obj = Record<string, unknown>;

function fail(file: string, path: string, problem: string): never {
  throw new Error(`${file}: ${path}: ${problem}`);
}

function obj(file: string, path: string, v: unknown): Obj {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) fail(file, path, 'expected an object');
  return v as Obj;
}
function arr(file: string, path: string, v: unknown): unknown[] {
  if (!Array.isArray(v)) fail(file, path, 'expected an array');
  return v;
}
function str(file: string, path: string, v: unknown): string {
  if (typeof v !== 'string') fail(file, path, 'expected a string');
  return v;
}
function num(file: string, path: string, v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) fail(file, path, 'expected a number');
  return v;
}
function strOrNull(file: string, path: string, v: unknown): string | null {
  return v === null || v === undefined ? null : str(file, path, v);
}

const LESSONS = 'lessons.json';
const SCENARIOS = 'scenarios.json';

function parseVocab(raw: unknown, path: string): SourceVocab {
  const o = obj(LESSONS, path, raw);
  const register = str(LESSONS, `${path}.register`, o.register);
  if (!REGISTERS.includes(register)) fail(LESSONS, `${path}.register`, `unknown register "${register}"`);
  return {
    id: str(LESSONS, `${path}.id`, o.id),
    spanishWord: str(LESSONS, `${path}.spanishWord`, o.spanishWord),
    englishTranslation: str(LESSONS, `${path}.englishTranslation`, o.englishTranslation),
    exampleSentence: strOrNull(LESSONS, `${path}.exampleSentence`, o.exampleSentence),
    usageNote: strOrNull(LESSONS, `${path}.usageNote`, o.usageNote),
    categoryTags: arr(LESSONS, `${path}.categoryTags`, o.categoryTags).map((t, i) =>
      str(LESSONS, `${path}.categoryTags[${i}]`, t),
    ),
    register: register as SourceRegister,
    phoneticPronunciation: strOrNull(LESSONS, `${path}.phoneticPronunciation`, o.phoneticPronunciation),
  };
}

function parseLesson(raw: unknown, path: string): SourceLesson {
  const o = obj(LESSONS, path, raw);
  return {
    id: str(LESSONS, `${path}.id`, o.id),
    title: str(LESSONS, `${path}.title`, o.title),
    sortOrder: num(LESSONS, `${path}.sortOrder`, o.sortOrder),
    vocabItems: arr(LESSONS, `${path}.vocabItems`, o.vocabItems).map((v, i) =>
      parseVocab(v, `${path}.vocabItems[${i}]`),
    ),
  };
}

function parseTopic(raw: unknown, path: string): SourceTopic {
  const o = obj(LESSONS, path, raw);
  return {
    id: str(LESSONS, `${path}.id`, o.id),
    title: str(LESSONS, `${path}.title`, o.title),
    sortOrder: num(LESSONS, `${path}.sortOrder`, o.sortOrder),
    categorySlug: str(LESSONS, `${path}.categorySlug`, o.categorySlug),
    lessons: arr(LESSONS, `${path}.lessons`, o.lessons).map((l, i) => parseLesson(l, `${path}.lessons[${i}]`)),
  };
}

export function parseLessons(json: unknown): SourceLessons {
  const o = obj(LESSONS, '$', json);
  return {
    version: num(LESSONS, 'version', o.version),
    topics: arr(LESSONS, 'topics', o.topics).map((t, i) => parseTopic(t, `topics[${i}]`)),
  };
}

export function parseScenarios(json: unknown): SourceScenarios {
  const o = obj(SCENARIOS, '$', json);
  return {
    scenarios: arr(SCENARIOS, 'scenarios', o.scenarios).map((raw, i) => {
      const path = `scenarios[${i}]`;
      const s = obj(SCENARIOS, path, raw);
      return { id: str(SCENARIOS, `${path}.id`, s.id), category: str(SCENARIOS, `${path}.category`, s.category) };
    }),
  };
}
