import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { LOAD_TIMEOUT_MS, withTimeout } from '../../src/demos/chido/lib/timeout';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

test('gives up on a load that never finishes, after a few seconds', async () => {
  expect(LOAD_TIMEOUT_MS).toBeGreaterThanOrEqual(3000);
  expect(LOAD_TIMEOUT_MS).toBeLessThanOrEqual(8000);
  const outcome = withTimeout(new Promise(() => {})).catch((error: Error) => error.message);
  await vi.advanceTimersByTimeAsync(LOAD_TIMEOUT_MS - 1);
  expect(vi.getTimerCount()).toBe(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(await outcome).toMatch(/took longer than/);
});

test('passes a result or an error through, and leaves no timer behind', async () => {
  expect(await withTimeout(Promise.resolve('words'))).toBe('words');
  await expect(withTimeout(Promise.reject(new Error('offline')))).rejects.toThrow('offline');
  expect(vi.getTimerCount()).toBe(0);
});
