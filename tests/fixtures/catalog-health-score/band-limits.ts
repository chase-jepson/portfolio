export const EXAMPLE_LIMITS: readonly string[] = ['Needs Work 0 to 59', 'Fair 60 to 89', 'Strong 90 to 100'];

const DEFINITION = /\b(Needs Work|Fair|Strong)["'`],\s*["']?min["']?:\s*(\d+),\s*["']?max["']?:\s*(\d+)/g;

export const bandLimits = (text: string): string[] =>
  [...text.matchAll(DEFINITION)].map(([, label, min, max]) => `${label} ${min} to ${max}`);
