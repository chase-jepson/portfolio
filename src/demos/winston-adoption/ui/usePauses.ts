import type { RefObject } from 'preact';
import { useEffect } from 'preact/hooks';
import type { PauseReason } from '../logic/pause';

const LESS_MOTION = '(prefers-reduced-motion: reduce)';

export function usePauses(banner: RefObject<HTMLElement | null>, setReason: (reason: PauseReason, isOn: boolean) => void) {
  useEffect(() => {
    const motion = matchMedia(LESS_MOTION);
    const onMotion = () => setReason('reduced-motion', motion.matches);
    onMotion();
    motion.addEventListener('change', onMotion);

    const onVisibility = () => setReason('hidden', document.visibilityState === 'hidden');
    onVisibility();
    document.addEventListener('visibilitychange', onVisibility);

    const element = banner.current!;
    const seen = new IntersectionObserver(([entry]) => setReason('off-screen', !entry!.isIntersecting));
    seen.observe(element);

    const onFocusIn = (event: FocusEvent) => {
      const target = event.target as HTMLElement;
      setReason('keyboard', target.matches(':focus-visible'));
    };
    const onFocusOut = (event: FocusEvent) => {
      if (!element.contains(event.relatedTarget as Node | null)) setReason('keyboard', false);
    };
    element.addEventListener('focusin', onFocusIn);
    element.addEventListener('focusout', onFocusOut);

    return () => {
      motion.removeEventListener('change', onMotion);
      document.removeEventListener('visibilitychange', onVisibility);
      seen.disconnect();
      element.removeEventListener('focusin', onFocusIn);
      element.removeEventListener('focusout', onFocusOut);
    };
  }, []);
}
