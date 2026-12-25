export const WORK_GROUPS = ['retail-product', 'implementation', 'data', 'development'] as const;

export type WorkGroup = (typeof WORK_GROUPS)[number];

export const GROUP_NAMES: Record<WorkGroup, string> = {
  'retail-product': 'Product management',
  implementation: 'Implementation',
  data: 'Data and analytics',
  development: 'Development',
};
