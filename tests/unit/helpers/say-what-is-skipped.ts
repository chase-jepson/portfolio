import { existsSync } from 'node:fs';
import { BLOCKLIST_PATH } from '../landrace/name-guard';
import { RULES_PATH, isPrivateDataRequired } from './private-data';

export default function setup(): void {
  const isMissing = [RULES_PATH, BLOCKLIST_PATH].some((path) => !existsSync(path));
  if (isMissing && !isPrivateDataRequired()) console.log('\nThe private lists of real names and words are not part of this repo. The tests that need them are skipped.');
}
