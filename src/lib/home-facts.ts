const FACTS: Readonly<Record<string, string>> = {
  'catalog-rollout': 'Implementation · 13%\u00a0→\u00a090% of active stores',
  'winston-reports': 'Retail reports · one from my prototype to production',
  corc: 'Mac app for AI agents · I use it',
  weedy: 'Salesforce · all 404 store launches in two years',
  'go-live-forecast': 'Data · used in the Q2 2023 business review',
  'bulk-price-update': 'Product · released to a first group of retailers',
  'distributor-migration': 'AI-built tool · request to production in 9 days',
};

export function factOf(slug: string): string {
  const fact = FACTS[slug];
  if (!fact) throw new Error(`${slug} is on the home page but has no fact in src/lib/home-facts.ts`);
  return fact;
}
