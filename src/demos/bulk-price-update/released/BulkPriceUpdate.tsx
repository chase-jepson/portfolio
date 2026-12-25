import { useEffect, useRef } from 'preact/hooks';
import { Button } from '../../kit/Button';
import { Dialog } from '../../kit/Dialog';
import { Frame } from '../../kit/Frame';
import { showOpenTab } from '../../kit/showOpenTab';
import { Steps } from '../../kit/Steps';
import { Tabs } from '../../kit/Tabs';
import { Toast } from '../../kit/Toast';
import type { StatusFilter } from '../logic/export';
import { countGroups, undoGroup } from '../logic/undo';
import { openImport, type Released, type ReleasedAction } from '../state/released';
import { ChooseFile } from './ChooseFile';
import { ExportDialog } from './ExportDialog';
import { HistoryList } from './HistoryList';
import { ImportPage } from './ImportPage';
import { ReviewValidation } from './ReviewValidation';
import { UndoReview } from './UndoReview';
import '../../kit/css/fonts.css';
import './released.css';

type Do = (action: ReleasedAction) => void;

const TOP = ['Products', 'Pricing', 'Price Tiers', 'Collections', 'Manage'].map((label) => ({ id: label, label }));
const SECOND = ['Categories', 'Subcategories', 'Brands', 'Bulk Price Update', 'Reassignment Jobs'];
const TABS = [{ id: 'import', label: 'Import' }, { id: 'history', label: 'History' }];

function ImportTab({ state, act, onPick, onCorrect }: Pick<Props, 'state' | 'act' | 'onPick' | 'onCorrect'>) {
  const { upload } = state;
  const isReview = upload.phase === 'validating' || upload.phase === 'checked';
  return (
    <div class="r-page r-import">
      <div class="r-steps"><Steps steps={['Choose File', 'Review Validation']} current={isReview ? 2 : 1} onStep={() => act({ type: 'back' })} /></div>
      {isReview ? <ReviewValidation upload={upload} act={act} onCorrect={onCorrect} /> : <ChooseFile upload={upload} act={act} onPick={onPick} />}
    </div>
  );
}

function HistoryTab({ state, act }: { state: Released; act: Do }) {
  const record = openImport(state);
  if (!record) return <HistoryList state={state} act={act} />;
  if (state.page!.view === 'undo') return <UndoReview key={record.id} record={record} state={state} act={act} />;
  return <ImportPage key={record.id} record={record} state={state} act={act} />;
}

function ImportDialog({ state, act }: { state: Released; act: Do }) {
  const close = () => act({ type: 'dialog' });
  const count = state.upload.phase === 'checked' ? state.upload.result.file.rows.length : 0;
  return (
    <Dialog isOpen={state.dialog === 'import'} onClose={close} title={`Import ${count} price update rows?`} foot={<><Button look="outline" onClick={close}>Cancel</Button><Button onClick={() => act({ type: 'start-import' })}>Import</Button></>}>
      <p>Any price that can't be applied is skipped, and the rest of the import carries on. Skipped rows and the reasons are listed on the History tab, where you can also undo the whole import.</p>
    </Dialog>
  );
}

function UndoDialog({ state, act }: { state: Released; act: Do }) {
  const close = () => act({ type: 'dialog' });
  const { reverts, changed, 'tier-gone': gone } = countGroups((openImport(state)?.changes ?? []).map((change) => undoGroup(state.catalog, change)));
  const stay = changed + gone;
  return (
    <Dialog isOpen={state.dialog === 'undo'} onClose={close} title="Undo this import?" foot={<><Button look="outline" onClick={close}>Cancel</Button><Button onClick={() => act({ type: 'start-undo' })}>Undo Import</Button></>}>
      <p>{reverts} price changes will be reverted.{stay > 0 && ` ${stay} prices are left as they are.`}</p>
    </Dialog>
  );
}

interface Props {
  state: Released;
  act: Do;
  onPick: () => void;
  onCorrect: () => void;
  onDownload: (filter: StatusFilter) => void;
}

export function BulkPriceUpdate({ state, act, onPick, onCorrect, onDownload }: Props) {
  const app = useRef<HTMLDivElement>(null);
  useEffect(() => {
    for (const row of app.current!.querySelectorAll<HTMLElement>('.k-topbar .k-tabs, .r-second .k-tabs')) showOpenTab(row);
  }, []);
  return (
    <div class="r-app" ref={app}>
      <Frame tabs={TOP} tab="Manage" rail="none" badges={['news']} label="Bulk Price Update page">
        <div class="k-tabbar r-second">
          <nav class="k-tabs k-tabs--line" aria-label="Manage">
            {SECOND.map((name) => <span key={name} class="k-tab" aria-current={name === 'Bulk Price Update' ? 'page' : undefined}>{name}</span>)}
          </nav>
        </div>
        <div class="k-pillbar"><Tabs label="Bulk Price Update" look="pill" tabs={TABS} value={state.tab} onChange={(tab) => act({ type: 'tab', tab: tab as Released['tab'] })} /></div>
        {state.tab === 'import' ? <ImportTab state={state} act={act} onPick={onPick} onCorrect={onCorrect} /> : <HistoryTab state={state} act={act} />}
      </Frame>
      <span class="k-help-tab r-need-help" aria-hidden="true">Need Help?</span>
      <ExportDialog state={state} act={act} onDownload={onDownload} />
      <ImportDialog state={state} act={act} />
      <UndoDialog state={state} act={act} />
      <Toast message={state.toast} onClose={() => act({ type: 'dismiss' })} />
    </div>
  );
}
