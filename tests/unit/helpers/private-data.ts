import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const fixture = (name: string) => fileURLToPath(new URL(`../../fixtures/${name}`, import.meta.url));
export const RULES_PATH = fixture('private-rules.private.json');
const REQUIRED_MARK = fixture('private-data-required');

export interface PrivateRule {
  label: string;
  pattern: RegExp;
  allow: readonly RegExp[];
  catches: readonly string[];
  passes: readonly string[];
}
export interface PrivateData {
  platforms: readonly string[];
  vendorHashes: readonly string[];
  rules: Readonly<Record<string, readonly PrivateRule[]>>;
}

type Settings = Readonly<Record<string, string | undefined>>;
export const isPrivateDataRequired = (env: Settings = process.env, mark: string = REQUIRED_MARK): boolean =>
  env.REQUIRE_PRIVATE_DATA === '1' || env.LAUNCH === '1' || existsSync(mark);

export const missingMessage = (path: string) => `${path} is missing. It is private, and Git ignores it: copy it from another worktree.`;

export function isSkippedWithout(path: string, isRequired = isPrivateDataRequired(), message = missingMessage(path)): boolean {
  if (existsSync(path)) return false;
  if (isRequired) throw new Error(message);
  return true;
}

interface RawRule {
  label: string;
  pattern: string;
  allow?: string[];
  catches: string[];
  passes?: string[];
}
const parseRule = ({ label, pattern, allow = [], catches, passes = [] }: RawRule): PrivateRule => ({
  label, catches, passes, pattern: new RegExp(pattern, 'i'), allow: allow.map((shape) => new RegExp(shape, 'g')),
});

export function parsePrivateData(text: string): PrivateData {
  const { platforms, vendorHashes, rules } = JSON.parse(text) as { platforms?: string[]; vendorHashes?: string[]; rules?: Record<string, RawRule[]> };
  if (!platforms?.length || !vendorHashes?.length || !rules || Object.values(rules).some((list) => list.length === 0)) {
    throw new Error('The private rules are not complete: they need platforms, vendorHashes, and rules, and none may be empty');
  }
  return { platforms, vendorHashes, rules: Object.fromEntries(Object.entries(rules).map(([name, list]) => [name, list.map(parseRule)])) };
}

export const isPrivateDataMissing = isSkippedWithout(RULES_PATH);
if (isPrivateDataMissing) console.warn('The private word list is not part of the public repo. The tests that need it are skipped.');
export const PRIVATE_DATA: PrivateData | null = isPrivateDataMissing ? null : parsePrivateData(readFileSync(RULES_PATH, 'utf8'));

export function privateRules(name: string, data: PrivateData | null = PRIVATE_DATA): readonly PrivateRule[] {
  const rules = data?.rules[name];
  if (!rules) throw new Error(data ? `The private rules have no part "${name}". Copy the newest file.` : 'There are no private rules here. Skip this test.');
  return rules;
}

export const brokenRules = (text: string, rules: readonly PrivateRule[]): string[] =>
  rules.filter(({ pattern, allow }) => pattern.test(allow.reduce((rest, shape) => rest.replace(shape, ' '), text))).map(({ label }) => label);
