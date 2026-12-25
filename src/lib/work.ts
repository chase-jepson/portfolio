import { GROUP_NAMES, WORK_GROUPS, type WorkGroup } from '../data/work-groups';

interface Placed {
  data: { order: number; group?: WorkGroup };
}

const groupRank = ({ data }: Placed) => (data.group ? WORK_GROUPS.indexOf(data.group) : 0);

export const byPlace = (a: Placed, b: Placed) =>
  groupRank(a) - groupRank(b) || a.data.order - b.data.order;

export function groupWork<T extends Placed>(entries: T[]): { id: WorkGroup; name: string; rows: T[] }[] {
  return WORK_GROUPS.map((id) => ({
    id,
    name: GROUP_NAMES[id],
    rows: entries.filter(({ data }) => data.group === id),
  })).filter(({ rows }) => rows.length > 0);
}

export const countLabel = (count: number) => `${count} ${count === 1 ? 'demo' : 'demos'}`;
