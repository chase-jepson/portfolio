import { useId } from 'preact/hooks';
import { Button } from '../kit/Button';
import '../kit/css/dialog.css';
import { IconCloseLarge } from '../kit/icons';
import { Overlay } from './Overlay';

interface SaveQuestionProps {
  canSave: boolean;
  onSave: () => void;
  onDiscard: () => void;
  onStay: () => void;
}

export function SaveQuestion({ canSave, onSave, onDiscard, onStay }: SaveQuestionProps) {
  const id = useId();
  return (
    <Overlay class="k-dialog pc-window" labelledBy={id} dim="50" onClose={onStay}>
      <div class="k-dialog__head">
        <h2 id={id} class="k-dialog__title">UNSAVED CHANGES</h2>
        <button type="button" class="k-dialog__close" aria-label="Close" onClick={onStay}><IconCloseLarge /></button>
      </div>
      <div class="k-dialog__body"><p>Would you like to save the changes you made?</p></div>
      <div class="k-dialog__foot">
        <Button look="outline" onClick={onDiscard}>No</Button>
        <Button disabled={!canSave} onClick={onSave}>Yes</Button>
      </div>
    </Overlay>
  );
}
