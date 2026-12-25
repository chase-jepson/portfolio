import type { OrgRule } from '../logic/types';

export function downloadRules(rules: readonly OrgRule[]) {
  const file = new Blob([JSON.stringify(rules.map(({ isOn, when, then }) => ({ isOn, when, then })), null, 2)], { type: 'application/json' });
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: 'migration-rules.json' });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
