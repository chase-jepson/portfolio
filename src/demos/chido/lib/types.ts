export type Register = 'casual' | 'formal' | 'both';

export interface DemoItem {
  id: string;
  es: string;
  en: string;
  blank: string | null;
  answer: string | null;
  note: string | null;
  phonetic: string | null;
  register: Register;
}
export interface PoolEntry {
  es: string;
  en: string;
}
export interface TopicSummary {
  slug: string;
  title: string;
  itemCount: number;
}
export interface DemoIndex {
  topics: TopicSummary[];
  fallback: PoolEntry[];
}
export interface SourceCounts {
  vocabItems: number;
  lessons: number;
  scenarios: number;
  registerFlagged: number;
  vulgarTagged: number;
  excludedTotal: number;
}
export interface ScenarioCategory {
  name: string;
  count: number;
}
