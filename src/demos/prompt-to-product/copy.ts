import type { Version } from './export/columns';
import type { Feature } from './store';

interface Side {
  date: string;
  quote?: string;
  text: string;
  wideText?: string;
}

export interface FeatureCopy {
  id: Feature;
  tab: string;
  sides: Readonly<Record<Version, Side>>;
}

export const FEATURES: readonly FeatureCopy[] = [
  {
    id: 'export',
    tab: 'Export',
    sides: {
      first: { date: 'December 2025', text: 'Press “What shipped” to see what stayed. I asked for presets, two locked ID columns and a file name that explains itself.' },
      shipped: { date: 'April 2026', text: 'New look, same words: 43 of my 45 column names are still here. Your choices came along too. Generate the file and open it.' },
    },
  },
  {
    id: 'log',
    tab: 'History log',
    sides: {
      first: { date: 'July 2025', quote: 'Instead of using the word changed, we should always say updated when there is a before and after.', text: 'My prompt, July 29.' },
      shipped: { date: 'August 2025', text: 'Engineers gave it a new look. The sentence pattern is still mine, word for word. Close the log, change a price, save and read your own entry.' },
    },
  },
  {
    id: 'drawer',
    tab: 'Product drawer',
    sides: {
      first: { date: 'Summer 2025', text: 'I wanted to edit a product and its sizes (each one a SKU) without leaving the list. Three buttons slide you through one long form.' },
      shipped: { date: 'January 2026', text: 'The three buttons, the green and most labels stayed. The width and the order changed.', wideText: 'Pick another product: your place in the list stays lit.' },
    },
  },
];

export const VERSION_NAMES: Readonly<Record<Version, string>> = { first: 'First version', shipped: 'What shipped' };
export const fileNote = (rows: number, columns: number) =>
  `Your file has ${rows} rows of invented products and ${columns} columns. Download it to check your choices.`;
export const FAILED_NOTE = 'My prototype skipped failed exports. The released version lets you try again without losing your choices.';
export const LOG_MARKS_NOTE = 'No yellow doesn\'t mean changed. I only marked phrases I could see on both screens.';
export const NOT_LOADED = 'This part didn\'t load. Check your connection, then press the tab again.';
export const pictureNote = (name: string) => `“${name}” did nothing in this first version. A prototype only has to show the idea.`;
