import { useEffect, useState } from 'preact/hooks';

export function useCountUp(total: number, ms: number, key: string): number {
  const [state, setState] = useState({ key, count: 0 });
  const count = state.key === key ? state.count : 0;
  useEffect(() => {
    if (count >= total) return;
    const timer = setTimeout(() => setState({ key, count: count + 1 }), ms);
    return () => clearTimeout(timer);
  }, [count, total, ms, key]);
  return Math.min(count, total);
}
