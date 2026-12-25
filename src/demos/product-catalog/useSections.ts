import { useEffect, useRef } from 'preact/hooks';

const REACH = 80;
const SETTLE_MS = 120;
const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function useSections(section: string, onSection: (id: string) => void, subject: string, lead: number) {
  const ref = useRef<HTMLDivElement>(null);
  const isSliding = useRef(false);
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);
  const parts = () => [...ref.current!.querySelectorAll<HTMLElement>('[data-section]')];
  const topOf = (part: HTMLElement) => {
    const box = ref.current!;
    const cover = box.querySelector<HTMLElement>('[data-sticky]')?.offsetHeight ?? 0;
    return part.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - cover - lead;
  };

  function slideTo(id: string, behavior: ScrollBehavior = isCalm() ? 'auto' : 'smooth') {
    const part = parts().find((each) => each.dataset.section === id);
    if (!part) return;
    isSliding.current = true;
    ref.current!.scrollTo({ top: parts()[0] === part ? 0 : topOf(part), behavior });
    onSection(id);
    wait();
  }

  function wait() {
    clearTimeout(settle.current);
    settle.current = setTimeout(() => (isSliding.current = false), SETTLE_MS);
  }

  function onScroll() {
    if (isSliding.current) return wait();
    const box = ref.current!;
    const all = parts();
    const isAtEnd = box.scrollTop + box.clientHeight >= box.scrollHeight - 2;
    const current = isAtEnd ? all.at(-1) : (all.findLast((part) => topOf(part) <= box.scrollTop + REACH) ?? all[0]);
    if (current && current.dataset.section !== section) onSection(current.dataset.section!);
  }

  useEffect(() => {
    if (section !== parts()[0]?.dataset.section || ref.current!.scrollTop > 0) slideTo(section, 'auto');
    return () => clearTimeout(settle.current);
  }, [subject]);

  return { ref, onScroll, slideTo };
}
