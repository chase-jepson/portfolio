import { SAMPLE } from '../data/sample';
import { flaggedRows, isRunning, type ImportRecord } from '../logic/imports';
import { failingRows } from '../logic/row-check';
import { countGroups, undoGroup } from '../logic/undo';
import { myLog } from '../state/december';
import type { Demo, DemoAction, Version } from '../state/demo';
import { myImport, openImport, type Released } from '../state/released';
import { countMistakes } from './mistakes';

export interface Guide {
  readonly text: string;
  readonly next?: { readonly label: string; readonly step: DemoAction };
}

export const VERSIONS: readonly { id: Version; when: string; name: string }[] = [
  { id: 'october', when: 'October 2025', name: 'First idea' },
  { id: 'december', when: 'December 2025', name: 'Second idea' },
  { id: 'released', when: 'November 2026', name: 'Released' },
];

export const PARTS: readonly { name: string; since: Version }[] = [
  { name: 'Store prices', since: 'december' },
  { name: 'History', since: 'december' },
  { name: 'Preview', since: 'released' },
  { name: 'Undo', since: 'released' },
];

const go = (version: Version): DemoAction => ({ on: 'demo', type: 'version', version });
const inRelease = (action: Extract<DemoAction, { on: 'released' }>['action']): DemoAction => ({ on: 'released', action });
const useSample: Guide['next'] = { label: 'Use the sample file', step: { on: 'demo', type: 'pick', raw: SAMPLE } };
const restart: Guide['next'] = { label: 'Start over', step: { on: 'demo', type: 'restart' } };

const NUMBERS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
const inWords = (count: number) => NUMBERS[count] ?? String(count);
const of = (count: number, one: string, many: string) => `${inWords(count)} ${count === 1 ? one : many}`;

function octoberGuide({ october }: Demo): Guide {
  if (!october.last) return { text: 'My first idea for changing many prices at once. Check a few products, type a price, press Apply.', next: { label: 'Do it for me', step: { on: 'october', action: { type: 'show-me' } } } };
  const { count, price } = october.last;
  const what = count === 1 ? `One price is now ${price}` : `${inWords(count)} prices are now ${price}`;
  return { text: `${what}, in all three stores at once. No price per store, no history, no way back.`, next: { label: 'See my second idea', step: go('december') } };
}

function decemberGuide({ december }: Demo): Guide {
  const log = myLog(december);
  if (!log) return { text: 'A support engineer changed my mind: pricing is a team job, and a spreadsheet can be passed around.', next: useSample };
  const open: Guide['next'] = { label: 'Open History', step: { on: 'december', action: { type: 'open-mine' } } };
  if (december.tab === 'import') return { text: 'The page says it’s uploaded. Did it work? It won’t say. History will.', next: open };
  if (log.status === 'In Progress') return { text: 'The file is being checked.' };
  if (december.openId !== log.id && log.status === 'Failed') return { text: 'The whole file failed. Click its name to see why.', next: { ...open, label: 'Open it' } };
  const learned = log.status === 'Failed' ? 'you learn about mistakes afterward, and can’t go back.' : 'you can’t see what changed, or take it back.';
  return { text: `Now stores have their own prices, and there’s a history. But ${learned}`, next: { label: 'See what was released', step: go('released') } };
}

function uploadGuide({ upload }: Released): Guide {
  switch (upload.phase) {
    case 'empty':
      return { text: 'The same job, a year later. Bring the same file: 40 rows, with a few mistakes in it.', next: useSample };
    case 'rejected':
      return { text: 'Your browser refused that file, and the page says why.', next: useSample };
    case 'checking':
      return { text: 'The browser reads the column names first.' };
    case 'ready':
      return { text: 'The columns are fine. Now every row gets checked, and still no price changes.', next: { label: 'Validate the file', step: inRelease({ type: 'validate' }) } };
    case 'uploading':
    case 'validating':
      return { text: 'The real page’s server checks every row. Here, your browser does.' };
    case 'checked': {
      const { problems, fatal, file } = upload.result;
      if (fatal) return { text: 'The whole file was refused, and nothing was imported.', next: useSample };
      if (problems.length === 0) return { text: `${file.rows.length} rows passed, and still no price has changed. The last step is yours.`, next: { label: 'Import them', step: inRelease({ type: 'dialog', dialog: 'import' }) } };
      const mistakes = countMistakes(problems);
      const rows = failingRows(problems).size;
      const what = mistakes === rows ? `${of(rows, 'row holds', 'rows hold')} up the file` : `${of(mistakes, 'mistake flags', 'mistakes flag')} ${rows} rows`;
      return { text: `${what}. No price has changed. The real page sends you back to your spreadsheet, so here it is.`, next: { label: 'Open the spreadsheet', step: { on: 'demo', type: 'window', window: 'sheet' } } };
    }
  }
}

function undoGuide(state: Released, record: ImportRecord): Guide {
  const { reverts, changed, 'tier-gone': gone } = countGroups(record.changes.map((change) => undoGroup(state.catalog, change)));
  const stay = changed + gone;
  const what = stay === 0 ? `All ${reverts} prices can go back.` : `${reverts} prices go back. ${stay} stay, and the other tabs say why.`;
  return { text: `${what} Undo was in my spec. The team designed this page.`, next: { label: 'Undo it', step: inRelease({ type: 'dialog', dialog: 'undo' }) } };
}

function afterImport(state: Released, record: ImportRecord): Guide {
  const view = state.page!.view;
  const failed = flaggedRows(record).failed.length;
  const partial = flaggedRows(record).partial.length;
  const worked = record.rows.length - failed - partial;
  const open = (label: string, next: 'changes' | 'undo'): Guide['next'] => ({ label, step: inRelease({ type: 'view', view: next }) });
  if (record.status === 'Undone') {
    const { reverts, changed, 'tier-gone': gone } = countGroups(Object.values(record.outcomes!));
    if (view === 'changes') return { text: 'Every price is accounted for: before the import, imported, after the undo and now.', next: restart };
    const kept = [changed > 0 && of(changed, 'was changed by hand', 'were changed by hand'), gone > 0 && of(gone, 'had a price tier that’s off now', 'had price tiers that are off now')].filter((part) => part !== false);
    const why = kept.map((part, at) => (at > 0 ? part.toLowerCase() : part)).join(', and ');
    return { text: `${reverts} prices went back.${why && ` ${why}, so those stayed.`}`, next: open('Open Price Changes', 'changes') };
  }
  if (view === 'undo') return undoGuide(state, record);
  if (record.changes.length === 0) return { text: 'This file changed no prices, so there’s nothing to undo.', next: restart };
  if (state.isNextDay) return { text: 'Overnight, two people changed a price by hand, and someone switched off an old price tier. Time to undo your import.', next: open('Undo the import', 'undo') };
  if (view === 'changes') return { text: `${record.changes.length} prices, before and after. The history keeps them all. Now sleep on it.`, next: { label: 'Skip to the next day', step: inRelease({ type: 'next-day' }) } };
  if (partial > 0) {
    const inPart = of(partial, 'worked only in part', 'worked only in part');
    return { text: `${worked} rows worked. ${failed > 0 ? `${inWords(failed)} failed, and ${inPart.toLowerCase()}` : inPart}. What changed?`, next: open('Open Price Changes', 'changes') };
  }
  return { text: `${worked} rows worked.${failed > 0 ? ` ${of(failed, 'didn’t, and it says', 'didn’t, and each one says')} why.` : ''} What changed?`, next: open('Open Price Changes', 'changes') };
}

function releasedGuide({ released }: Demo): Guide {
  const mine = myImport(released);
  const opened = openImport(released);
  if (released.tab === 'import') return uploadGuide(released);
  if (opened && isRunning(opened)) return { text: opened.status === 'Undoing' ? 'The old prices are going back.' : 'Prices are being saved in the background. The page refreshes itself.' };
  if (opened && opened === mine) return afterImport(released, opened);
  if (mine) return { text: opened ? 'An older import, invented like the rest.' : 'Every import is on record here. Yours is on top.', next: { label: 'Open yours', step: inRelease({ type: 'open', id: mine.id }) } };
  return { text: opened ? 'An older import, invented like the rest.' : 'Five older imports, all invented. Yours will be on top.', next: { label: 'Bring a file', step: inRelease({ type: 'tab', tab: 'import' }) } };
}

export function guideFor(demo: Demo): Guide {
  if (demo.version === 'october') return octoberGuide(demo);
  return demo.version === 'december' ? decemberGuide(demo) : releasedGuide(demo);
}
