import type { ReportPayload } from '../report/lib/report';
import type { ScrapePayload } from '../score/scrape-payload';

const DATA_FOLDER = '/demos/landrace/data/';

export interface DemoData {
  scrape: ScrapePayload;
  report: ReportPayload;
}

async function loadJson<T>(file: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(`${DATA_FOLDER}${file}`, { signal });
  if (!response.ok) throw new Error(`${file} answered ${response.status}`);
  return (await response.json()) as T;
}

export async function loadDemoData(homeId: string, signal: AbortSignal): Promise<DemoData> {
  const [scrape, report] = await Promise.all([
    loadJson<ScrapePayload>(`scrape-${homeId}.json`, signal),
    loadJson<ReportPayload>(`report-${homeId}.json`, signal),
  ]);
  return { scrape, report };
}
