import { useEffect, useState } from 'preact/hooks';
import { Button } from '../../kit/Button';
import { Select } from '../../kit/Fields';
import { WizardDialog } from '../../migration-wizard/WizardDialog';
import { exportStore } from '../logic/export-store';
import type { Store } from '../logic/types';
import { SAVE_MS, pause } from '../pace';
import { download } from './download';

interface ExportDialogProps {
  isOpen: boolean;
  stores: readonly Store[];
  onClose: () => void;
  onDone: (note: string) => void;
}

export function ExportDialog({ isOpen, stores, onClose, onDone }: ExportDialogProps) {
  const [storeId, setStoreId] = useState('');
  const [isBusy, setBusy] = useState(false);
  const store = stores.find(({ id }) => id === storeId);
  useEffect(() => setStoreId(''), [isOpen]);

  async function exportCsv() {
    setBusy(true);
    await pause(SAVE_MS);
    const { fileName, csv, note } = exportStore(store!);
    download(fileName, csv);
    setBusy(false);
    onDone(note);
    onClose();
  }

  return (
    <WizardDialog
      isOpen={isOpen}
      onClose={onClose}
      title="Export Distributors"
      hasCloseMark
      isBusy={isBusy}
      foot={
        <>
          <Button look="text" disabled={isBusy} onClick={onClose}>Cancel</Button>
          <Button disabled={isBusy || !store} onClick={exportCsv}>{isBusy ? 'Exporting…' : 'Export CSV'}</Button>
        </>
      }
    >
      <p>The exported CSV is ready to import into another store or organization.</p>
      <Select label="Source store" isTall value={storeId} isDisabled={isBusy} onChange={setStoreId} options={stores.map(({ id, name }) => ({ value: id, label: name }))} />
    </WizardDialog>
  );
}
