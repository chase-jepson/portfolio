import { useRef, useState } from 'preact/hooks';
import { Alert } from '../../kit/Alert';
import { Button } from '../../kit/Button';
import { StorePicker, type StoreChoice } from '../../migration-wizard/StorePicker';
import { WizardCard } from '../../migration-wizard/Wizard';
import { TEMPLATE_COLUMNS, exampleRow } from '../logic/columns';
import { toCsv } from '../logic/csv';
import type { Store } from '../logic/types';
import { download } from './download';
import type { Later } from '../use-later';
import './setup.css';

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const CLOUD = 'M12 12v9 M8 16l4-4 4 4 M20.4 18.4A5 5 0 0 0 18 9h-1.3A8 8 0 1 0 4 16.2';

export interface FileState {
  readonly name?: string;
  readonly isReading: boolean;
  readonly isExampleRemoved: boolean;
  readonly problems: readonly string[];
}

interface DropZoneProps {
  file: FileState;
  onFile: (file: File) => void;
}

function DropZone({ file, onFile }: DropZoneProps) {
  const input = useRef<HTMLInputElement>(null);
  const [isOver, setOver] = useState(false);

  function take(files: FileList | null | undefined) {
    const [first] = files ?? [];
    if (first) onFile(first);
    input.current!.value = '';
  }

  return (
    <div>
      <div
        class={isOver ? 'dm-drop is-over' : 'dm-drop'}
        role="group"
        aria-label="Upload distributor file"
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          take(event.dataTransfer?.files);
        }}
      >
        <span class="dm-drop__icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={CLOUD} /></svg></span>
        <div>
          <div class="dm-drop__line">
            <Button look="outline" size="small" onClick={() => input.current!.click()}>Choose File</Button>
            <span>or drop CSV/XLSX here</span>
          </div>
          <p>CSV or XLSX, one file per import</p>
        </div>
        <input ref={input} type="file" accept=".csv,.xlsx" hidden onChange={(event) => take(event.currentTarget.files)} />
      </div>
      <div class="dm-file" aria-live="polite">
        {file.name && <p>Loaded <b>{file.name}</b></p>}
        {file.isExampleRemoved && <p class="is-good">Example row removed</p>}
        {file.problems.length > 0 && (
          <Alert color="red">{file.problems.map((problem) => <p key={problem}>{problem}</p>)}</Alert>
        )}
      </div>
    </div>
  );
}

interface SetupStepProps extends DropZoneProps {
  choices: readonly StoreChoice[];
  selected: readonly string[];
  onSelect: (selected: string[]) => void;
  ready: readonly Store[];
  onExport: () => Promise<boolean>;
  ExportDialog?: Later['ExportDialog'];
}

export function SetupStep({ choices, selected, onSelect, ready, file, onFile, onExport, ExportDialog }: SetupStepProps) {
  const [isExporting, setExporting] = useState(false);
  const [note, setNote] = useState('');
  const [isPreparing, setPreparing] = useState(false);

  async function downloadExcel() {
    setPreparing(true);
    setNote('');
    try {
      const { templateWorkbook } = await import('../logic/xlsx-write');
      download('distributor-migration-template.xlsx', templateWorkbook(), XLSX_TYPE);
    } catch {
      setNote('Excel template unavailable. Try the CSV template or reload.');
    } finally {
      setPreparing(false);
    }
  }
  const downloadCsv = () => download('distributor-migration-template.csv', toCsv([TEMPLATE_COLUMNS.map(({ header }) => header), exampleRow()]));

  return (
    <>
      <WizardCard title="Migration Destinations" text="Choose every store that should receive this shared distributor file.">
        <StorePicker stores={choices} selected={selected} onChange={onSelect} />
        <div class="dm-export">
          <p class="wz-note" role="status">{note}</p>
          <Button look="outline" disabled={ready.length === 0} onClick={async () => { if (await onExport()) setExporting(true); }}>Export Distributors</Button>
        </div>
      </WizardCard>
      <WizardCard
        title="Distributor File"
        text="Use the official template, then upload one CSV or XLSX file."
        end={
          <>
            <Button look="outline" disabled={isPreparing} onClick={downloadExcel}>{isPreparing ? 'Preparing Excel…' : 'Download Excel Template'}</Button>
            <Button look="text" onClick={downloadCsv}>Download CSV Template</Button>
          </>
        }
      >
        <DropZone file={file} onFile={onFile} />
      </WizardCard>
      {ExportDialog && <ExportDialog isOpen={isExporting} stores={ready} onClose={() => setExporting(false)} onDone={setNote} />}
    </>
  );
}
