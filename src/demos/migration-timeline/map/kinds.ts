import type { Kind, Mark } from './template';

export type Tone = 'blue' | 'teal' | 'gray' | 'plain';
export const ICONS = {
  file: 'M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5',
  columns: 'M4 5h16v14H4zM12 5v14M4 9h16',
  lines: 'M5 6h14M5 10h14M5 14h14M5 18h14',
  split: 'M5 6h5M5 12h5M5 18h5M14 6h5M14 12h5M14 18h5',
  merge: 'M4 6h4l5 6h7M4 18h4l5-6M17 9l3 3-3 3',
  pen: 'M4 20l1-4L16 5l3 3L8 19zM13 8l3 3',
  text: 'M5 6V5h14v1M12 5v14M9 19h6',
  find: 'M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5L20 20M8 10.5h5M11 8.5l2 2-2 2',
  date: 'M5 6h14v14H5zM5 10h14M9 3v4M15 3v4',
  stack: 'M12 4l8 4-8 4-8-4zM4 12l8 4 8-4M4 16l8 4 8-4',
  overlap: 'M9.5 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM14.5 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z',
  branch: 'M7 7.5v9M7 13c0-3 10-1 10-5.5M7 3.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM7 16.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM17 3.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
  math: 'M6 3h12v18H6zM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01',
  numbers: 'M9 4L7 20M17 4l-2 16M4 9h16M4 15h16',
  filter: 'M4 5h16l-6 7.5V19l-4-2v-4.5z',
  casing: 'M3 18L7.5 6 12 18M4.5 14h6M17.5 11a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM21 11v7',
  brush: 'M20 4l-8 8M9 10l5 5-3 5H4c3-2 1-6 5-10z',
  sum: 'M17 8V5H7l6 7-6 7h10v-3',
  sort: 'M12 4l5 6H7zM12 20l-5-6h10z',
  dedupe: 'M5 5h14v5H5zM5 14h14v5H5z',
  move: 'M4 6v12M20 6v12M8 12h8M10 9.5L7.5 12l2.5 2.5M14 9.5l2.5 2.5-2.5 2.5',
} as const;
export type IconId = keyof typeof ICONS;

interface KindInfo { tone: Tone; icon: IconId; does: string }

export const KIND_INFO: Readonly<Record<Kind, KindInfo>> = {
  'Pull from CSV file': { tone: 'plain', icon: 'file', does: 'Reads a file into the flow.' },
  'Merge columns': { tone: 'blue', icon: 'lines', does: 'Puts several columns into one.' },
  'Split column': { tone: 'blue', icon: 'split', does: 'Breaks one column into several.' },
  'Merge duplicates': { tone: 'gray', icon: 'dedupe', does: 'Folds repeated rows into one and keeps their values.' },
  'Edit columns': { tone: 'blue', icon: 'columns', does: 'Keeps the columns the next steps need, and drops the rest.' },
  'Combine tables': { tone: 'teal', icon: 'merge', does: 'Matches the rows of two tables on a shared column.' },
  'Rename columns': { tone: 'blue', icon: 'pen', does: 'Gives the old system’s columns our names.' },
  'Add text column': { tone: 'blue', icon: 'text', does: 'Adds a column with the same text on every row.' },
  'Find & replace': { tone: 'gray', icon: 'find', does: 'Swaps one piece of text for another.' },
  'Format dates': { tone: 'gray', icon: 'date', does: 'Writes every date the same way.' },
  'Stack tables': { tone: 'teal', icon: 'stack', does: 'Puts one table under another.' },
  'Find overlap': { tone: 'teal', icon: 'overlap', does: 'Compares two tables: which rows are in both, and which aren’t.' },
  'Add if/else column': { tone: 'blue', icon: 'branch', does: 'Fills a column by rules: if this, then that.' },
  'Extract text': { tone: 'blue', icon: 'text', does: 'Pulls a piece of text out of a longer one.' },
  'Add math column': { tone: 'blue', icon: 'math', does: 'Works out a number from other columns.' },
  'Format numbers': { tone: 'gray', icon: 'numbers', does: 'Rounds numbers and writes them the same way.' },
  'Filter rows': { tone: 'gray', icon: 'filter', does: 'Keeps the rows that pass a test.' },
  'Change text casing': { tone: 'gray', icon: 'casing', does: 'Puts text in one letter case, so rules match it.' },
  'Clean data': { tone: 'gray', icon: 'brush', does: 'Removes stray spaces.' },
  'Sum by group': { tone: 'teal', icon: 'sum', does: 'Adds up a number for each group.' },
  'Sort rows': { tone: 'gray', icon: 'sort', does: 'Puts the rows in order.' },
  'Remove duplicates': { tone: 'gray', icon: 'dedupe', does: 'Keeps one row of each.' },
  'Generate CSV file': { tone: 'plain', icon: 'file', does: 'Saves a finished file, ready to import.' },
  'Reorder columns': { tone: 'blue', icon: 'move', does: 'Puts the columns in the order the import expects.' },
  'Fill in blanks': { tone: 'gray', icon: 'dedupe', does: 'Gives empty cells a value.' },
  'Send to Parabola Table': { tone: 'plain', icon: 'columns', does: 'Saves the rows in a table inside Parabola.' },
  Visualize: { tone: 'plain', icon: 'columns', does: 'Shows the rows as a table a person can read.' },
  'Limit rows': { tone: 'gray', icon: 'filter', does: 'Keeps only the first rows.' },
};

export const MARK_INFO: Readonly<Record<Mark, { name: string; means: string }>> = {
  edit: { name: 'Edit', means: 'Work here. Every store is different at this point.' },
  locked: { name: 'Do not edit', means: 'Shared rules, the same for every store.' },
  check: { name: 'Check', means: 'Look at this list before you go on.' },
  none: { name: 'No mark', means: 'Part of the machinery. Nothing to change here.' },
};
