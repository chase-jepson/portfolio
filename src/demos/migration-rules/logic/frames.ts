import type { Draft } from './state';
import type { Condition, RuleBody } from './types';

const STEPS = 6;

const same = (a: Condition | undefined, b: Condition) => a?.field === b.field && a.op === b.op && a.value === b.value;

function typed(condition: Condition): Condition[] {
  const size = Math.max(1, Math.ceil(condition.value.length / STEPS));
  const ends = Array.from({ length: Math.ceil(condition.value.length / size) }, (_, index) => (index + 1) * size);
  return ['', ...ends.map((end) => condition.value.slice(0, end))].map((value) => ({ ...condition, value }));
}

export function writeFrames(from: Draft, target: RuleBody): Draft[] {
  const frames: Draft[] = [];
  let draft: Draft = { ...from, when: from.when.slice(0, target.when.length) };
  target.when.forEach((condition, index) => {
    if (same(draft.when[index], condition)) return;
    for (const step of typed(condition)) {
      draft = { ...draft, when: [...draft.when.slice(0, index), step, ...draft.when.slice(index + 1)] };
      frames.push(draft);
    }
  });
  if (draft.then.category !== target.then.category || draft.then.subCategory !== target.then.subCategory) {
    frames.push({ ...draft, then: { category: target.then.category, subCategory: '' } });
  }
  return [...frames, { ...draft, when: target.when, then: target.then }];
}
