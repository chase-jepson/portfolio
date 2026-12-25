export const PREVIEWS = {
  'catalog-rollout': 'CatalogRolloutPreview',
  'prompt-to-product': 'PrototypePreview',
  'go-live-forecast': 'GoLiveForecastPreview',
  'recommendation-prototype': 'RecommendationPreview',
  'landrace-ops': 'LandracePreview',
  'use-ai': 'UseAiPreview',
  'chido-guey': 'ChidoPreview',
  corc: 'CorcPreview',
  'help-inside-the-app': 'HelpPreview',
  'sales-demo': 'SalesDemoPreview',
  weedy: 'WeedyPreview',
  'customer-health-score': 'CustomerHealthPreview',
  'winston-reports': 'WinstonReportsPreview',
  'winston-adoption': 'WinstonAdoptionPreview',
  'catalog-health-score': 'CatalogHealthPreview',
  'brand-cleanup': 'BrandCleanupPreview',
  'bulk-price-update': 'BulkPricePreview',
  'launch-automation': 'LaunchAutomationPreview',
  'migration-timeline': 'MigrationTimelinePreview',
  'distributor-migration': 'DistributorMigrationPreview',
  'migration-rules': 'MigrationRulesPreview',
} as const satisfies Record<string, string>;

export const hasPreview = (slug: string): boolean => Object.hasOwn(PREVIEWS, slug);

export const previewPath = (slug: string): string => `/demos/previews/${slug}/`;
