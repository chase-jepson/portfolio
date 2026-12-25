import { useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Button, IconButton } from '../../kit/Button';
import { IconClose } from '../../kit/icons';
import { useDialog } from '../../kit/useDialog';
import '../../kit/css/checks.css';
import { BLANK_DRAFT, type Draft, type DraftPreview, type RuleLine } from '../logic/state';
import type { RuleBody } from '../logic/types';
import { FIELDS, OPERATORS, placeName, plural } from '../logic/words';
import { neverFires, RuleEditor } from './RuleEditor';
import './rules.css';

interface RulesPanelProps {
  isOpen: boolean;
  lines: readonly RuleLine[];
  draft?: Draft;
  preview?: DraftPreview;
  isWritten: boolean;
  onClose: () => void;
  onDraft: (draft?: Draft) => void;
  onSave: () => void;
  onToggle: (id: string) => void;
  onMove: (id: string, by: -1 | 1) => void;
  onRemove: (id: string) => void;
}

function Sentence({ when, then }: RuleBody) {
  return (
    <p class="mr-sentence">
      {when.map(({ field, op, value }, index) => (
        <span key={index}>
          <b>{index ? 'AND' : 'WHEN'}</b>
          <span class="mr-chip">{FIELDS[field]}</span>
          {OPERATORS[op]}
          <b class="mr-chip">{value}</b>
        </span>
      ))}
      <b>➝</b><b>SET</b><span class="mr-chip mr-place">{placeName(then)}</span>
    </p>
  );
}

function RuleItem({ line: { rule, number, rows, blockedBy }, isLast, isEdited, onDraft, onToggle, onMove, onRemove }: Pick<RulesPanelProps, 'onDraft' | 'onToggle' | 'onMove' | 'onRemove'> & { line: RuleLine; isLast: boolean; isEdited: boolean }) {
  const [deleting, setDeleting] = useState(false);
  const move = (by: -1 | 1, isAtEnd: boolean) => (
    <Button size="small" look="outline" title={by < 0 ? 'Move up' : 'Move down'} aria-label={`Move rule ${number} ${by < 0 ? 'up' : 'down'}`}
      aria-disabled={isAtEnd || undefined} onClick={() => !isAtEnd && onMove(rule.id, by)}>
      {by < 0 ? '▲' : '▼'}
    </Button>
  );
  return (
    <tr class={['mr-rule', !rule.isOn && 'is-off', isEdited && 'is-edited'].filter(Boolean).join(' ')}>
      <th scope="row">{number}</th>
      <td class="mr-rule__order">
        {!(number === 1 && isLast) && <>{move(-1, number === 1)}{move(1, isLast)}</>}
      </td>
      <td class="mr-rule__main">
        <Sentence {...rule} />
        {blockedBy && <p class="mr-never">{neverFires(blockedBy)}</p>}
      </td>
      <td class="mr-rows" aria-label={rule.isOn ? plural(rows, 'row') : 'Off'}>{rule.isOn ? rows : '—'}</td>
      <td><input type="checkbox" role="switch" class="k-switch" aria-label={`Rule ${number} is on`} checked={rule.isOn} onChange={() => onToggle(rule.id)} /></td>
      <td class="mr-rule__actions">
        {deleting ? (
          <>
            <p>Deletes this rule from every future run.</p>
            <Button size="small" look="outline" onClick={() => setDeleting(false)}>Keep</Button>
            <Button size="small" look="danger" onClick={() => onRemove(rule.id)}>Delete rule</Button>
          </>
        ) : (
          <>
            <Button size="small" look="outline" aria-label={`Edit rule ${number}`} onClick={() => onDraft({ id: rule.id, when: rule.when, then: rule.then })}>Edit</Button>
            <Button size="small" look="danger" aria-label={`Delete rule ${number}`} onClick={() => setDeleting(true)}>Delete</Button>
          </>
        )}
      </td>
    </tr>
  );
}

export function RulesPanel({ isOpen, lines, draft, preview, isWritten, onClose, onDraft, onSave, ...actions }: RulesPanelProps) {
  const id = useId();
  const [discarding, setDiscarding] = useState(false);
  const close = () => draft ? setDiscarding(true) : onClose();
  const dialog = useDialog({ isOpen, onClose: close, isModal: false });
  useLayoutEffect(() => {
    if (!draft) setDiscarding(false);
    if (discarding) dialog.ref.current?.querySelector<HTMLElement>('.mr-keep')?.focus({ preventScroll: true });
  }, [draft, discarding]);
  const isEditing = draft !== undefined;
  const wasEditing = useRef(isEditing);
  useLayoutEffect(() => {
    if (wasEditing.current && !isEditing && isOpen) dialog.ref.current!.querySelector<HTMLElement>('.mr-new')?.focus({ preventScroll: true });
    wasEditing.current = isEditing;
  }, [isEditing, isOpen]);
  const number = (lines.find(({ rule }) => rule.id === draft?.id)?.number ?? lines.length + 1);
  return (
    <div hidden={!isOpen} class="mr-overlay" onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <dialog {...dialog} class="mr-panel k-readable" aria-labelledby={id}>
        {isOpen && (
          <>
            <div class="mr-panel__head">
              <h2 id={id} class="wz-h">Org Rules</h2>
              <IconButton label="Close the rules" onClick={close}><IconClose /></IconButton>
            </div>
            <div class="mr-panel__body k-scroll">
              <p class="mr-order">Rules run in order, top to bottom. The first rule that matches a product sets its category and nothing below it runs for that product — so put specific rules above catch-alls.</p>
              {lines.length > 0 ? (
                <table class="mr-rules" aria-label="Saved rules">
                  <thead><tr>{['#', 'Order', 'Rule', 'Rows', 'Active', 'Actions'].map((name) => <th key={name} scope="col">{name}</th>)}</tr></thead>
                  <tbody>
                    {lines.map((line) => <RuleItem key={line.rule.id} line={line} isLast={line.number === lines.length} isEdited={draft?.id === line.rule.id} onDraft={onDraft} {...actions} />)}
                  </tbody>
                </table>
              ) : !draft && <p>No rules yet. Create one to fix a whole class of products at once.</p>}
              {draft && preview ? (
                <RuleEditor key={draft.id ?? 'new'} draft={draft} number={number} preview={preview} isWritten={isWritten} onDraft={onDraft} onSave={onSave} />
              ) : (
                <Button size="small" look="outline" class="mr-new" onClick={() => onDraft(BLANK_DRAFT)}>New Rule</Button>
              )}
            </div>
            <div class="mr-panel__foot">
              {discarding ? (
                <>
                  <p role="alert">You have an unsaved rule in the editor. Discard it, or keep editing?</p>
                  <Button class="mr-keep" look="outline" onClick={() => {
                    setDiscarding(false);
                    dialog.ref.current?.querySelector<HTMLInputElement>('.mr-editor input')?.focus();
                  }}>Keep Editing</Button>
                  <Button look="danger" onClick={onClose}>Discard</Button>
                </>
              ) : (
                <Button look={draft ? 'outline' : 'main'} onClick={close}>Done</Button>
              )}
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}
