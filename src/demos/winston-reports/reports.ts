import type { Report } from './shared/report';

export const REPORTS = {
  pricing: { label: 'Pricing', load: async (): Promise<Report> => (await import('./pricing/index')).pricing },
  assortment: { label: 'Assortment', load: async (): Promise<Report> => (await import('./assortment/index')).assortment },
  audit: { label: 'Catalog audit', load: async (): Promise<Report> => (await import('./audit/index')).audit },
} as const;
export type ReportId = keyof typeof REPORTS;
export const FIRST: ReportId = 'pricing';
