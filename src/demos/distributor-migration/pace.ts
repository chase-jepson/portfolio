export const MS_PER_REQUEST = 60;
export const VERIFY_MS = 500;
export const QUEUE_MS = 150;
export const PLAN_CHECK_MS = 120;
export const SAVE_MS = 500;
export const READ_MS = 300;
export const FIX_MS = 500;

export const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
