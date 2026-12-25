import { RACE_SIZES, race } from './race';

self.addEventListener('message', (event: MessageEvent<{ size: number }>) => {
  const size = Math.min(RACE_SIZES.max, Math.max(RACE_SIZES.min, Math.round(Number(event.data?.size) || RACE_SIZES.start)));
  try {
    self.postMessage({ ok: true, result: race(size) });
  } catch (error) {
    self.postMessage({ ok: false, message: String(error) });
  }
});
