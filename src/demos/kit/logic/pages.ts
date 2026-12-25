const SHOWN = 5;

const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from + 1) }, (_, index) => from + index);

export function pageNumbers(count: number, page: number): (number | 'gap')[] {
  if (count <= SHOWN + 2) return range(1, Math.max(1, count));
  if (page < SHOWN) return [...range(1, SHOWN), 'gap', count];
  if (page > count - SHOWN + 1) return [1, 'gap', ...range(count - SHOWN + 1, count)];
  return [1, 'gap', ...range(page - 1, page + 1), 'gap', count];
}

export function pageOf<Row>(rows: readonly Row[], page: number, size: number) {
  const count = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(Math.max(1, page), count);
  return { rows: rows.slice((current - 1) * size, current * size), page: current, count };
}
