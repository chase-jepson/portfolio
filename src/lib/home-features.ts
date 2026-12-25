export const HOME_COUNT = 7;

interface Placeable {
  id: string;
  data: { homeOrder?: number };
}

export function featured<T extends Placeable>(entries: readonly T[], hasScene: (id: string) => boolean): T[] {
  const list = entries
    .filter(({ data }) => data.homeOrder !== undefined)
    .toSorted((a, b) => a.data.homeOrder! - b.data.homeOrder!);
  const isComplete = list.length === HOME_COUNT && list.every(({ data }, index) => data.homeOrder === index + 1);
  if (!isComplete) throw new Error(`homeOrder must be 1 to ${HOME_COUNT}, each once`);
  const bare = list.find(({ id }) => !hasScene(id));
  if (bare) throw new Error(`${bare.id} is on the home page but has no preview scene`);
  return list;
}
