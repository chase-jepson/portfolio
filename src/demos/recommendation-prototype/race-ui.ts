import { RACE_SIZES, type RaceResult } from './race';

const count = (n: number) => n.toLocaleString('en-US');
const ms = (time: number) => (time >= 1000 ? `${(time / 1000).toFixed(1)} s` : `${time < 10 ? time.toFixed(1) : Math.round(time)} ms`);

export function startRace(dialog: HTMLDialogElement, opener: HTMLButtonElement): void {
  const find = <T extends HTMLElement>(selector: string) => dialog.querySelector<T>(selector)!;
  const size = find<HTMLInputElement>('#race-size');
  const shown = find<HTMLOutputElement>('#race-n');
  const go = find<HTMLButtonElement>('[data-race="go"]');
  const status = find('[data-race="status"]');
  const bars = { slow: find('[data-bar="slow"]'), fast: find('[data-bar="fast"]') };
  let worker: Worker | null = null;

  const isRacing = () => go.getAttribute('aria-disabled') === 'true';
  const setRacing = (isOn: boolean) => (isOn ? go.setAttribute('aria-disabled', 'true') : go.removeAttribute('aria-disabled'));

  const setBar = (bar: HTMLElement, share: number, label: string) => {
    bar.style.setProperty('--share', String(share));
    bar.querySelector('b')!.textContent = label;
  };

  function show(result: RaceResult) {
    setBar(bars.slow, 1, ms(result.slowMs));
    setBar(bars.fast, Math.max(result.fastMs / result.slowMs, 0.004), ms(result.fastMs));
    const times = result.fastMs > 0 ? `about ${count(Math.round(result.slowMs / result.fastMs))} times faster` : 'faster than the clock can tell';
    status.textContent = result.isSame
      ? `Same answer: yes. All ${count(result.results)} results match, in the same order. The fast way was ${times}, on ${count(result.size)} invented products in your browser.`
      : 'The two answers differ. That shouldn’t happen: please tell me.';
    setRacing(false);
    go.textContent = 'Race again';
  }

  function fail(message: string) {
    status.textContent = `The race couldn’t run here: ${message}`;
    worker?.terminate();
    worker = null;
    setRacing(false);
    go.textContent = 'Race';
  }

  size.addEventListener('input', () => {
    shown.value = count(Number(size.value));
  });

  go.addEventListener('click', () => {
    if (isRacing()) return;
    setRacing(true);
    go.textContent = 'Racing…';
    status.textContent = `Racing on ${count(Number(size.value))} invented products…`;
    setBar(bars.slow, 0, '…');
    setBar(bars.fast, 0, '…');
    try {
      worker ??= new Worker(new URL('./race-worker.ts', import.meta.url), { type: 'module' });
    } catch (error) {
      return fail(String(error));
    }
    worker.onmessage = ({ data }: MessageEvent<{ ok: boolean; result?: RaceResult; message?: string }>) =>
      data.ok && data.result ? show(data.result) : fail(data.message ?? 'unknown error');
    worker.onerror = () => fail('the worker stopped');
    worker.postMessage({ size: Number(size.value) });
  });

  opener.addEventListener('click', () => dialog.showModal());
  find('[data-race="close"]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => opener.focus({ preventScroll: true }));
  shown.value = count(RACE_SIZES.start);
}
