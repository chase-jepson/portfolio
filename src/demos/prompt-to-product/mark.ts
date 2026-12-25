const NAME = 'stayed';
const STAR = /\s?\*$/;

export const KEPT_WORDS: ReadonlySet<string> = new Set([
  'SKU', 'Pricing', 'Product Name', 'Brand', 'Product Category', 'Subcategory', 'Classification', 'Strain', 'Attributes', 'Aroma', 'Effects', 'Flavor',
  'General', 'Ingredients', 'Internal Tags', 'Add SKU', 'Deactivate', 'Use custom name', 'Name', 'Total Amount', 'UoM', 'Unit Count', 'SKU Barcode',
  'Add SKU Barcode', 'Total mg THC', 'Total mg CBD', 'Net Weight', 'Net Weight UoM', 'Label Printer', 'Hide from menu', 'Description', 'External ID', 'Base Price',
]);

const hasHighlights = () => typeof CSS !== 'undefined' && 'highlights' in CSS;

export function markWords(stage: HTMLElement): void {
  if (!hasHighlights()) return;
  const drawer = stage.querySelector('[role="dialog"]');
  const ranges: Range[] = [];
  const walker = document.createTreeWalker(drawer ?? stage, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const text = walker.currentNode as Text;
    if (!KEPT_WORDS.has(text.data.trim().replace(STAR, ''))) continue;
    const range = new Range();
    range.selectNodeContents(text);
    ranges.push(range);
  }
  CSS.highlights.set(NAME, new Highlight(...ranges));
}

export function clearMarks(): void {
  if (hasHighlights()) CSS.highlights.delete(NAME);
}
