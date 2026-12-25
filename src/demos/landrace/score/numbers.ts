const exact = (n: number) => Number(n.toPrecision(12));
export const round1 = (n: number) => Math.round(exact(n * 10)) / 10;
export const round2 = (n: number) => Math.round(exact(n * 100)) / 100;

export const percent = (part: number, total: number) => (total === 0 ? 0 : round1((100 * part) / total));

export const mean = (xs: readonly number[]) => (xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length);

export const plain = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
