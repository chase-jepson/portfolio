import { plain, termsOf } from './match';
import type { Condition, OrgRule } from './types';

function follows(broad: Condition, narrow: Condition): boolean {
  if (broad.field !== narrow.field) return false;
  const terms = termsOf(broad.value);
  const own = plain(narrow.value);
  const isPositive = narrow.op === 'equals' || narrow.op === 'startsWith' || narrow.op === 'endsWith';
  const hasTerm = (text: string) => terms.some((term) => text.includes(term));
  switch (broad.op) {
    case 'contains':
      return narrow.op === 'contains' ? termsOf(narrow.value).every(hasTerm) : isPositive && hasTerm(own);
    case 'notContains':
      if (narrow.op === 'equals') return !hasTerm(own);
      return narrow.op === 'notContains' && terms.every((term) => termsOf(narrow.value).some((other) => term.includes(other)));
    case 'equals':
      return narrow.op === 'equals' && own === plain(broad.value);
    case 'notEquals':
      return (narrow.op === 'notEquals' && own === plain(broad.value)) || (narrow.op === 'equals' && own !== plain(broad.value));
    case 'startsWith':
      return (narrow.op === 'startsWith' || narrow.op === 'equals') && own.startsWith(plain(broad.value));
    case 'endsWith':
      return (narrow.op === 'endsWith' || narrow.op === 'equals') && own.endsWith(plain(broad.value));
  }
}

export function blockedBy(rule: Pick<OrgRule, 'when'>, above: readonly OrgRule[]): number | undefined {
  if (rule.when.length === 0) return undefined;
  const at = above.findIndex(({ isOn, when }) => isOn && when.every((broad) => rule.when.some((narrow) => follows(broad, narrow))));
  return at < 0 ? undefined : at + 1;
}
