export interface Topic {
  name: string;
  words: readonly string[];
  projects: readonly string[];
}

export const SKILLS: readonly Topic[] = [
  {
    name: 'Product management',
    words: ['product manager', 'product owner', 'roadmap', 'requirements', 'discovery', 'pm'],
    projects: ['catalog-rollout', 'prompt-to-product', 'winston-reports', 'bulk-price-update', 'catalog-health-score', 'recommendation-prototype', 'landrace-ops'],
  },
  {
    name: 'Implementation',
    words: ['implementation manager', 'onboarding', 'go-live', 'go live', 'golive', 'kickoff', 'launch', 'project management', 'project manager', 'rollout'],
    projects: ['catalog-rollout', 'weedy', 'migration-timeline', 'launch-automation', 'go-live-forecast'],
  },
  {
    name: 'Data analysis',
    words: ['analytics', 'analyst', 'dashboard', 'reporting', 'reports', 'forecasting', 'metrics', 'kpi', 'business intelligence', 'bi'],
    projects: ['winston-reports', 'go-live-forecast', 'customer-health-score', 'catalog-health-score', 'winston-adoption', 'landrace-ops'],
  },
  {
    name: 'AI tools',
    words: ['ai agents', 'ai products', 'artificial intelligence', 'llm', 'agentic', 'developer tools', 'dev tools'],
    projects: ['corc', 'use-ai', 'winston-adoption', 'winston-reports'],
  },
  {
    name: 'Data migration',
    words: ['migrate', 'migrating', 'import', 'data mapping', 'etl'],
    projects: ['migration-timeline', 'catalog-rollout', 'migration-rules', 'distributor-migration'],
  },
  {
    name: 'Training',
    words: ['train', 'trainer', 'courses', 'lessons', 'learning', 'lms', 'enablement', 'documentation', 'help center', 'teaching'],
    projects: ['landrace-ops', 'migration-timeline', 'help-inside-the-app'],
  },
  {
    name: 'Automation',
    words: ['automate', 'automated', 'automating', 'integrations', 'workflow', 'no-code', 'low-code', 'process improvement'],
    projects: ['launch-automation', 'weedy', 'migration-timeline', 'distributor-migration'],
  },
  {
    name: 'Data cleanup',
    words: ['data cleaning', 'data quality', 'deduplication', 'dedupe', 'duplicates'],
    projects: ['brand-cleanup', 'migration-timeline', 'migration-rules'],
  },
  {
    name: 'Prototyping',
    words: ['prototype', 'mockup', 'wireframe', 'ux', 'ui', 'product design'],
    projects: ['prompt-to-product', 'recommendation-prototype', 'bulk-price-update', 'winston-reports'],
  },
  {
    name: 'User adoption',
    words: ['change management', 'engagement', 'in-app guides', 'announcements', 'feature launch'],
    projects: ['winston-adoption', 'help-inside-the-app', 'catalog-rollout'],
  },
  { name: 'Mobile apps', words: ['ios', 'iphone', 'ipad', 'app store', 'app design'], projects: ['chido-guey'] },
  { name: 'Mac apps', words: ['macos', 'desktop app'], projects: ['corc', 'use-ai'] },
];

export const RETAIL: readonly Topic[] = [
  {
    name: 'Point of sale',
    words: ['pos', 'register', 'pos software'],
    projects: ['sales-demo', 'catalog-rollout', 'customer-health-score', 'weedy', 'recommendation-prototype'],
  },
  {
    name: 'Product catalogs',
    words: ['sku', 'product data', 'product information', 'pim', 'attributes', 'classification', 'brands', 'master data'],
    projects: ['catalog-rollout', 'catalog-health-score', 'brand-cleanup', 'bulk-price-update', 'prompt-to-product', 'migration-rules', 'migration-timeline', 'winston-reports'],
  },
  {
    name: 'Pricing',
    words: ['price', 'discount', 'promotions', 'clearance', 'margin', 'tax'],
    projects: ['bulk-price-update', 'winston-reports', 'landrace-ops', 'sales-demo'],
  },
  {
    name: 'Dispensaries',
    words: ['dispensary', 'cannabis', 'marijuana', 'store operations', 'retail operations'],
    projects: ['landrace-ops', 'winston-reports', 'sales-demo', 'recommendation-prototype', 'catalog-rollout', 'weedy', 'brand-cleanup'],
  },
  {
    name: 'E-commerce',
    words: ['ecommerce', 'online store', 'online sales', 'online menu'],
    projects: ['catalog-health-score', 'winston-reports', 'winston-adoption'],
  },
  {
    name: 'Inventory',
    words: ['stock', 'receiving', 'supply chain'],
    projects: ['migration-timeline', 'landrace-ops'],
  },
  {
    name: 'Assortment',
    words: ['product mix', 'what to stock', 'buying', 'buyer', 'purchasing', 'merchandising', 'category management', 'competitors', 'market research'],
    projects: ['winston-reports', 'landrace-ops'],
  },
  {
    name: 'Suppliers',
    words: ['vendor', 'distributor', 'wholesale', 'supply chain'],
    projects: ['distributor-migration'],
  },
  {
    name: 'Upselling',
    words: ['upsell', 'cross-sell', 'recommendations', 'suggestions', 'basket'],
    projects: ['recommendation-prototype'],
  },
];

export const UNLISTED_TOPICS: readonly Topic[] = [
  {
    name: 'Leading rollouts and handoffs',
    words: ['leadership', 'leader', 'team lead', 'team leader', 'team management', 'people management', 'people manager', 'mentoring', 'coaching'],
    projects: ['migration-timeline', 'catalog-rollout', '/consulting/customer-implementation/'],
  },
  { name: 'Claude and Codex', words: ['claude code', 'usage limits'], projects: ['corc', 'use-ai'] },
  { name: 'The sales counter', words: ['checkout', 'cashier', 'budtender'], projects: ['sales-demo', 'recommendation-prototype'] },
];
