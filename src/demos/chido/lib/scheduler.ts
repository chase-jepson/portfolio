import { createReviewScheduler, type ReviewScheduler } from './srs.ts';

let pending: Promise<ReviewScheduler> | null = null;

export function loadScheduler(): Promise<ReviewScheduler> {
  pending ??= createReviewScheduler().catch((error: unknown) => {
    pending = null;
    throw error;
  });
  return pending;
}
