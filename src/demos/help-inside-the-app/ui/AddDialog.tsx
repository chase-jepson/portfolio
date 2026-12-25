import { TextField } from '../../kit/Fields';
import { useEffect, useRef, useState } from 'preact/hooks';
import '../../kit/css/buttons.css';
import '../../kit/css/dialog.css';
import { IconCloseLarge } from '../../kit/icons';
import type { Collection } from '../logic/collections';

const KINDS: readonly { kind: Collection['type']; note: string }[] = [
  { kind: 'Automated', note: 'Rules choose the products.' },
  { kind: 'Manual', note: 'You choose the products.' },
];

interface AddDialogProps {
  kind: Collection['type'];
  onKind: (kind: Collection['type']) => void;
  onCreate: (name: string) => void;
  onCancel: () => void;
}

export function AddDialog({ kind, onKind, onCreate, onCancel }: AddDialogProps) {
  const [name, setName] = useState('');
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!box.current!.contains(document.activeElement)) box.current!.querySelector<HTMLElement>('input:checked')!.focus({ preventScroll: true });
  }, []);
  return (
    <div class="hd-modal" onKeyDown={({ key }) => key === 'Escape' && onCancel()}>
      <div ref={box} class="k-dialog hd-add-dialog" data-tour="window" role="dialog" aria-modal="true" aria-labelledby="hd-add-title">
        <div class="k-dialog__head">
          <h2 id="hd-add-title" class="k-dialog__title">Add Collection</h2>
          <button type="button" class="k-dialog__close" aria-label="Close" onClick={onCancel}><IconCloseLarge /></button>
        </div>
        <div class="k-dialog__body">
          <fieldset class="hd-kinds">
            <legend class="k-hidden">Type</legend>
            {KINDS.map((entry) => (
              <label key={entry.kind} class="hd-kind">
                <input type="radio" name="hd-kind" checked={kind === entry.kind} onChange={() => onKind(entry.kind)} />
                <span><b>{entry.kind}</b>{entry.note}</span>
              </label>
            ))}
          </fieldset>
          <TextField label="Product collection name" value={name} onChange={setName} />
        </div>
        <div class="k-dialog__foot">
          <button type="button" class="k-btn k-btn--outline" onClick={onCancel}>Cancel</button>
          <button type="button" class="k-btn" data-tour="create" onClick={() => onCreate(name.trim())}>Create</button>
        </div>
      </div>
    </div>
  );
}
