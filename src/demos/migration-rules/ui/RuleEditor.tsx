import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Button, IconButton } from '../../kit/Button';
import { IconClose } from '../../kit/icons';
import { CATEGORIES } from '../data/data';
import { isComplete } from '../logic/match';
import { samplesOf } from '../logic/preview';
import { BLANK_CONDITION, canSave, type Draft, type DraftPreview } from '../logic/state';
import type { Condition, Field, Operator } from '../logic/types';
import { FIELDS, OPERATORS, plural } from '../logic/words';

const PREVIEW_DELAY = 300;

export const neverFires = (rule: number) => `⚠ Never fires — rule ${rule} above it already matches every product this rule would match. Move this rule above it to use it.`;

function Pick({ label, value, options, onChange, blank }: { label: string; value: string; options: readonly (readonly [string, string])[]; onChange: (value: string) => void; blank?: string }) {
  return (
    <select class="mr-field" aria-label={label} value={value} onChange={(event) => onChange(event.currentTarget.value)}>
      {blank && <option value="" disabled>{blank}</option>}
      {options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
    </select>
  );
}

const same = (names: readonly string[]) => names.map((name) => [name, name] as const);

function Preview({ preview, isWritten }: Pick<RuleEditorProps, 'preview' | 'isWritten'>) {
  const [ready, setReady] = useState<DraftPreview>();
  useLayoutEffect(() => {
    if (!preview.isReady || !preview.hasPlace) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setReady(preview);
    const timer = setTimeout(() => setReady(preview), PREVIEW_DELAY);
    return () => clearTimeout(timer);
  }, [preview]);
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const scroller = box.current?.closest('.mr-panel__body');
    if (scroller && isWritten) scroller.scrollTop = scroller.scrollHeight;
  }, [ready, isWritten]);

  if (ready !== preview) return <div class="mr-preview"><p>Add a condition and a target to preview which rows this rule would change.</p></div>;
  const { matched, changed, blockedBy } = preview;
  const skipped = matched.filter((row) => !row.start).length;
  const examples = samplesOf(matched);
  return (
    <div ref={box} class="mr-preview">
      <p class="mr-preview__counts" role="status">
        <b>{plural(matched.length, 'row')} {matched.length === 1 ? 'matches' : 'match'}</b>
        {skipped > 0 && ` (${skipped} currently skipped)`}
        {' · '}<b>{plural(changed.length, 'row')} {changed.length === 1 ? 'changes' : 'change'}</b>
      </p>
      {blockedBy && <p class="mr-never">{neverFires(blockedBy)}</p>}
      {examples.length > 0 && (
        <details open={isWritten}>
          <summary class="mr-examples">View {plural(examples.length, 'example')}</summary>
          <ul aria-label="Products that match">
            {examples.map(({ id, name }) => <li key={id}>{name}</li>)}
          </ul>
        </details>
      )}
    </div>
  );
}

interface RuleEditorProps {
  draft: Draft;
  number: number;
  preview: DraftPreview;
  isWritten: boolean;
  onDraft: (draft?: Draft) => void;
  onSave: () => void;
}

export function RuleEditor({ draft, number, preview, isWritten, onDraft, onSave }: RuleEditorProps) {
  const { when, then } = draft;
  const box = useRef<HTMLFormElement>(null);
  const [attempted, setAttempted] = useState(false);
  const setCondition = (index: number, change: Partial<Condition>) => onDraft({ ...draft, when: when.map((condition, at) => (at === index ? { ...condition, ...change } : condition)) });

  useLayoutEffect(() => {
    const scroller = box.current!.closest('.mr-panel__body')!;
    if (isWritten) scroller.scrollTop = scroller.scrollHeight;
  }, [draft, isWritten]);
  useLayoutEffect(() => {
    const scroller = box.current!.closest('.mr-panel__body')!;
    if (!isWritten) scroller.scrollTop += box.current!.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 12;
  }, [draft.id]);

  return (
    <form
      ref={box}
      class="mr-editor"
      aria-label={draft.id ? `Edit rule ${number}` : `New rule ${number}`}
      onSubmit={(event) => {
        event.preventDefault();
        if (!canSave(draft)) return setAttempted(true);
        onSave();
      }}
    >
      <h3>{draft.id ? 'Edit rule' : 'New rule'}</h3>
      {when.map(({ field, op, value }, index) => (
        <fieldset key={index} class="mr-condition">
          <legend>{index === 0 ? 'When' : 'And'}</legend>
          <Pick label="Field" value={field} options={Object.entries(FIELDS)} onChange={(next) => setCondition(index, { field: next as Field })} />
          <Pick label="Operator" value={op} options={Object.entries(OPERATORS)} onChange={(next) => setCondition(index, { op: next as Operator })} />
          <input
            class="mr-field"
            type="text"
            aria-label="Value"
            autocomplete="off"
            autocapitalize="off"
            spellcheck={false}
            placeholder={op === 'contains' || op === 'notContains' ? 'pre roll, preroll, pre-roll' : 'Buds'}
            value={value}
            onInput={(event) => setCondition(index, { value: event.currentTarget.value })}
          />
          <IconButton label={`Remove condition ${index + 1}`} size={36} disabled={when.length === 1} onClick={() => onDraft({ ...draft, when: when.toSpliced(index, 1) })}>
            <IconClose size={18} />
          </IconButton>
        </fieldset>
      ))}
      <Button look="outline" size="small" class="mr-add" onClick={() => onDraft({ ...draft, when: [...when, BLANK_CONDITION] })}>Add Condition</Button>
      <fieldset class="mr-condition mr-condition--then">
        <legend>Then</legend>
        <Pick label="Category" blank="(leave category)" value={then.category} options={same(Object.keys(CATEGORIES))} onChange={(category) => onDraft({ ...draft, then: { category, subCategory: '' } })} />
        <Pick label="Subcategory" blank="(leave subcategory)" value={then.subCategory} options={same(CATEGORIES[then.category] ?? [])} onChange={(subCategory) => onDraft({ ...draft, then: { ...then, subCategory } })} />
      </fieldset>
      <Preview preview={preview} isWritten={isWritten} />
      {attempted && !canSave(draft) && <p role="alert">{when.every(isComplete) ? 'Pick a result' : 'Fill in the condition value'}</p>}
      <div class="mr-editor__actions">
        <Button size="small" look="text" onClick={() => onDraft(undefined)}>Cancel</Button>
        <Button size="small" type="submit">{draft.id ? 'Save Rule' : 'Create Rule'}</Button>
      </div>
    </form>
  );
}
