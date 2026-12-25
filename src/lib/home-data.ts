import { finalText, type Highlight } from './highlight';

export interface HomeHighlight {
  text: string;
  label: string;
}

export interface HomeProject {
  title: string;
  highlights: HomeHighlight[];
}

export const toHomeHighlight = (highlight: Highlight): HomeHighlight => ({
  text: finalText(highlight),
  label: highlight.label,
});

export const openLabel = (title: string): string => `Open ${title}`;
