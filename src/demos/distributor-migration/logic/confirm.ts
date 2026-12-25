import type { Counts, StorePlan } from './plan';
import type { Row, Store } from './types';

const total = (plans: readonly StorePlan[], read: (plan: StorePlan) => number) => plans.reduce((sum, plan) => sum + read(plan), 0);
const named = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

export const totals = (plans: readonly StorePlan[], kind: 'counts' | 'licenseCounts'): Counts => ({
  create: total(plans, (plan) => plan[kind].create),
  update: total(plans, (plan) => plan[kind].update),
  unchanged: total(plans, (plan) => plan[kind].unchanged),
});

export function confirmLines(rows: readonly Row[], stores: readonly Store[], plans: readonly StorePlan[]): string[] {
  const distributors = totals(plans, 'counts');
  const licenses = totals(plans, 'licenseCounts');
  return [
    `${named(stores.length, 'store')}: ${stores.map(({ name }) => name).join(', ')}`,
    `${named(rows.length, 'source distributor')}`,
    `Distributors: ${distributors.create} create · ${distributors.update} update · ${distributors.unchanged} unchanged`,
    `Licenses: ${licenses.create} create · ${licenses.update} update`,
    `Warnings: ${total(plans, (plan) => plan.warnings.length)}`,
  ];
}
