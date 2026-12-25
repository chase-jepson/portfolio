import { finalText, type Highlight } from './highlight';

export const MAX_LEADS = 2;

export function isLeadOfLabel({ label, lead }: Highlight): boolean {
  if (lead === undefined) return true;
  return label.startsWith(lead) && !/^[\p{L}\p{N}]/u.test(lead && label.slice(lead.length));
}

const startSmall = (text: string) => text.replace(/^[A-Z](?=[a-z]* |[a-z]+$)/, (letter) => letter.toLowerCase());

export const leadResults = (highlights: readonly Highlight[]): { value: string; words: string }[] =>
  highlights.flatMap((highlight) =>
    highlight.lead === undefined ? [] : [{ value: startSmall(finalText(highlight)), words: highlight.lead }],
  );
