import { useState } from 'preact/hooks';
import { Button } from '../../kit/Button';
import { WizardDialog } from '../../migration-wizard/WizardDialog';
import type { Problem } from '../logic/review';
import { commonTerm } from '../logic/terms';
import { SAVE_MS, pause } from '../pace';

function useBusy(work: () => void) {
  const [isBusy, setBusy] = useState(false);
  async function start() {
    setBusy(true);
    await pause(SAVE_MS);
    work();
    setBusy(false);
  }
  return { isBusy, start };
}

interface AddTermProps {
  problem?: Problem;
  onClose: () => void;
  onAdd: (storeId: string, term: string) => void;
}

export function AddTermDialog({ problem, onClose, onAdd }: AddTermProps) {
  const { isBusy, start } = useBusy(() => {
    onAdd(problem!.store.id, problem!.missingTerm!);
    onClose();
  });
  const [term, store] = [problem?.missingTerm ?? '', problem?.store.name];
  return (
    <WizardDialog
      isOpen={problem !== undefined}
      onClose={onClose}
      title={`Add ${term} to ${store}`}
      isBusy={isBusy}
      foot={
        <>
          <Button look="outline" disabled={isBusy} onClick={onClose}>Cancel</Button>
          <Button disabled={isBusy} onClick={start}>{isBusy ? 'Adding…' : 'Add Payment Term'}</Button>
        </>
      }
    >
      <p>{commonTerm(term)?.meaning}</p>
      <p>This creates a payment term in {store} for all of that store's users.</p>
    </WizardDialog>
  );
}

interface ConfirmProps {
  isOpen: boolean;
  lines: readonly string[];
  onClose: () => void;
  onConfirm: () => void;
}

export function ConfirmDialog({ isOpen, lines, onClose, onConfirm }: ConfirmProps) {
  const { isBusy, start } = useBusy(onConfirm);
  return (
    <WizardDialog
      isOpen={isOpen}
      onClose={onClose}
      title="Confirm Distributor Import"
      isBusy={isBusy}
      foot={
        <>
          <Button look="text" disabled={isBusy} onClick={onClose}>Cancel</Button>
          <Button disabled={isBusy} onClick={start}>{isBusy ? 'Saving Approval…' : 'Confirm Import'}</Button>
        </>
      }
    >
      <ul class="dm-lines">{lines.map((line) => <li key={line}>{line}</li>)}</ul>
      <p class="dm-note">These writes affect every selected store. Changes are applied one store at a time.</p>
      <p>This import runs in your browser. Keep this page open until it finishes.</p>
    </WizardDialog>
  );
}

interface LeaveProps {
  isOpen: boolean;
  onStay: () => void;
  onLeave: () => void;
}

export function LeaveDialog({ isOpen, onStay, onLeave }: LeaveProps) {
  return (
    <WizardDialog
      isOpen={isOpen}
      onClose={onStay}
      title="Import in progress"
      foot={
        <>
          <Button look="outline" onClick={onLeave}>Leave anyway</Button>
          <Button autofocus onClick={onStay}>Stay</Button>
        </>
      }
    >
      <p>Leaving pauses this demo. Your rows stay in this browser tab. Nothing is sent.</p>
    </WizardDialog>
  );
}
