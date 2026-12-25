import { fileURLToPath } from 'node:url';
import { RULES_PATH, isSkippedWithout } from '../../tests/unit/helpers/private-data.ts';

const NAMES_PATH = fileURLToPath(new URL('../../tests/fixtures/landrace/real-name-hashes.json', import.meta.url));

export function checkPrivateData(paths: readonly string[] = [RULES_PATH, NAMES_PATH]): void {
  for (const path of paths) isSkippedWithout(path, true);
}
