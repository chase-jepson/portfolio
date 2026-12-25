import { useEffect, useState } from 'preact/hooks';
import { useIsTabActive } from '../app/tabs.ts';

export function useIsSeen(): boolean {
  const isActive = useIsTabActive();
  const [isPageShown, setIsPageShown] = useState(!document.hidden);
  useEffect(() => {
    const update = () => setIsPageShown(!document.hidden);
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  return isActive && isPageShown;
}
