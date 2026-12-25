const STEP_BY_KEY: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -1,
  ArrowDown: 1,
};
const VERTICAL_ONLY_KEYS = new Set(['ArrowUp', 'ArrowDown']);

export function nextIndex(current: number, key: string, count: number, isHorizontal: boolean): number | null {
  if (isHorizontal && VERTICAL_ONLY_KEYS.has(key)) return null;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  const step = STEP_BY_KEY[key];
  if (step === undefined) return null;
  return Math.min(count - 1, Math.max(0, current + step));
}
