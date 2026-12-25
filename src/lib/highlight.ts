export type Highlight = (
  | { value: string; label: string }
  | { countTo: number; format?: string; label: string }
) & {
  lead?: string;
};

export function finalText(highlight: Highlight): string {
  if ('value' in highlight) return highlight.value;
  const count = highlight.countTo.toLocaleString('en-US');
  return highlight.format?.replace('{n}', count) ?? count;
}
