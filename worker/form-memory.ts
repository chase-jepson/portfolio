export type FormState = 'sending' | 'sent';

const KEEP_SECONDS: Record<FormState, number> = { sending: 60, sent: 60 * 60 };

export function rememberForm(key: string) {
  const { default: cache } = caches as unknown as { default: Cache };
  const ignoreFailure = () => undefined;

  return {
    key,
    recall: async () => {
      const kept = await cache.match(key).catch(ignoreFailure);
      return kept && ((await kept.text()) as FormState);
    },
    keep: (state: FormState) =>
      cache
        .put(key, new Response(state, { headers: { 'cache-control': `max-age=${KEEP_SECONDS[state]}` } }))
        .catch(ignoreFailure),
    forget: () => cache.delete(key).catch(ignoreFailure),
  };
}
