const SHOWN_MS = 4000;

export function startToast(root: HTMLElement, signal: AbortSignal): (text: string) => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  signal.addEventListener('abort', () => clearTimeout(timer));
  return (text) => {
    const toast = root.querySelector<HTMLElement>('dialog[open] .wn-toast') ?? root.querySelector<HTMLElement>('.wn-toast:not(dialog *)')!;
    toast.textContent = text;
    clearTimeout(timer);
    timer = setTimeout(() => { toast.textContent = ''; }, SHOWN_MS);
  };
}
