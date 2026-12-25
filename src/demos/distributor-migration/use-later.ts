import { useEffect, useState } from 'preact/hooks';

export type Later = typeof import('./later');

let loading: Promise<Later> | undefined;
function loadLater(): Promise<Later> {
  loading ??= import('./later').catch((error: unknown) => {
    loading = undefined;
    throw error;
  });
  return loading;
}

const FIRST_ACTION = { capture: true, once: true } as const;

export function useLater(): { later?: Later; ensure: () => Promise<Later> } {
  const [later, setLater] = useState<Later>();
  const ensure = async () => {
    const parts = await loadLater();
    setLater(parts);
    return parts;
  };
  useEffect(() => {
    const start = () => void ensure().catch(() => undefined);
    addEventListener('pointerdown', start, FIRST_ACTION);
    addEventListener('keydown', start, FIRST_ACTION);
    return () => {
      removeEventListener('pointerdown', start, FIRST_ACTION);
      removeEventListener('keydown', start, FIRST_ACTION);
    };
  }, []);
  return { later, ensure };
}
