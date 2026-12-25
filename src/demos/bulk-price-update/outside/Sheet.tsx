import { useMemo, useRef, useState } from 'preact/hooks';
import { fixSample } from '../data/sample';
import { BASE, SKU_ID, SKU_NAME, TIER, removeRow, setCell, writePriceFile, type FileRow, type PriceFile, type RawFile } from '../logic/price-file';
import { checkRows, type RowProblem } from '../logic/row-check';
import { hintFor, mistakesIn, type Mistake } from './mistakes';
import { showInside } from './scroll';
import { Window } from './Window';

const MOST_ROWS = 60;
const NUMBERS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];

interface CellProps {
  row: FileRow;
  number: number;
  column: string;
  problem?: RowProblem;
  hint?: string;
  onChange: (value: string) => void;
}

function Cell({ row, number, column, problem, hint, onChange }: CellProps) {
  const id = `cell-${row.key}-${column.replace(/\W+/g, '-')}`;
  return (
    <td class={problem ? 'is-wrong' : undefined} data-label={column}>
      <input id={id} aria-label={`Row ${number}, ${column}`} aria-invalid={problem ? true : undefined} aria-describedby={hint ? `${id}-hint` : undefined} autocomplete="off" spellcheck={false} value={row.cells[column] ?? ''} onInput={(event) => onChange(event.currentTarget.value)} />
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </td>
  );
}

function MistakeList({ first, mistakes, onShow }: { first: readonly Mistake[]; mistakes: readonly Mistake[]; onShow: (mistake: Mistake) => void }) {
  const count = mistakes.length;
  const open = new Map(mistakes.map((mistake) => [mistake.id, mistake]));
  const added = mistakes.filter(({ id }) => !first.some((mistake) => mistake.id === id));
  return (
    <div class="o-mistakes">
      <div role="status"><h3>{count === 0 ? 'Every row is fine now. Save it and upload.' : `${NUMBERS[count] ?? count} ${count === 1 ? 'mistake' : 'mistakes'} to fix`}</h3></div>
      <ul>
        {[...first, ...added].map(({ id, where, what }) => {
          const mistake = open.get(id);
          if (!mistake) return <li key={id} class="is-done"><b>{where}</b> Fixed.</li>;
          return <li key={id}><button type="button" onClick={() => onShow(mistake)}><b>{mistake.where}</b> {what}</button></li>;
        })}
      </ul>
    </div>
  );
}

interface SheetProps {
  file: PriceFile;
  stores: readonly string[];
  onSave: (raw: RawFile) => void;
  onOther: () => void;
}

function SheetContent({ file: start, stores, onSave, onOther }: SheetProps) {
  const [file, setFile] = useState(start);
  const box = useRef<HTMLDivElement>(null);
  const problems = useMemo(() => checkRows(file, stores), [file, stores]);
  const [wasWrong] = useState(() => new Set(problems.map(({ key }) => key)));
  const mistakes = mistakesIn(problems, file);
  const [first] = useState(mistakes);
  const columns = file.columns.filter((column) => column === TIER || column === BASE || column.endsWith(' - Price'));
  const isLong = file.rows.length > MOST_ROWS;
  const isFixable = fixSample(file) !== file;

  function show({ key, column }: Mistake) {
    const row = box.current!.querySelector<HTMLElement>(`[data-key="${key}"]`);
    showInside(box.current, row);
    const target = [...row!.querySelectorAll<HTMLElement>('[data-label]')].find((cell) => cell.dataset.label === column)?.querySelector('input');
    (target ?? row!.querySelector<HTMLElement>('.o-delete'))?.focus({ preventScroll: true });
    target?.select();
  }

  return (
    <>
      <MistakeList first={first} mistakes={mistakes} onShow={show} />
      <div class="o-grid" ref={box}>
        <table>
          <thead><tr><th scope="col"><span class="o-hidden">Row</span></th><th scope="col">{SKU_NAME}</th>{columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr></thead>
          <tbody>
            {file.rows.map((row, at) => {
              if (isLong && !wasWrong.has(row.key)) return null;
              const mine = problems.filter(({ key }) => key === row.key);
              const others = mine.filter(({ column }) => !columns.includes(column));
              const isTwice = mine.some(({ rule }) => rule === 'duplicate');
              return (
                <tr key={row.key} data-key={row.key} class={[mine.length > 0 && 'is-wrong', wasWrong.has(row.key) && 'was-wrong'].filter(Boolean).join(' ') || undefined}>
                  <th scope="row">{at + 1}</th>
                  <td class={others.length > 0 ? 'o-name is-wrong' : 'o-name'}>
                    <span>{row.cells[SKU_NAME] ?? row.cells[SKU_ID]}</span>
                    {others.length > 0 && <small>{hintFor(others[0]!, file)}</small>}
                    {isTwice && <button type="button" class="o-delete" aria-label={`Delete row ${at + 1}`} onClick={() => setFile(removeRow(file, row.key))}>Delete row</button>}
                  </td>
                  {columns.map((column) => {
                    const problem = mine.find((each) => each.column === column);
                    return <Cell key={column} row={row} number={at + 1} column={column} problem={problem} hint={problem && hintFor(problem, file)} onChange={(value) => setFile(setCell(file, row.key, column, value))} />;
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div class="o-window-foot">
        <button type="button" class="o-quiet" onClick={onOther}>Pick another file</button>
        {isFixable && <button type="button" class="o-quiet" onClick={() => setFile(fixSample(file))}>Fix them for me</button>}
        <button type="button" class="o-main" onClick={() => {
          const text = writePriceFile(file);
          onSave({ name: file.name, size: new TextEncoder().encode(text).length, text });
        }}>Save and upload</button>
      </div>
    </>
  );
}

export function Sheet({ isOpen, file, onClose, ...rest }: Partial<Pick<SheetProps, 'file'>> & Omit<SheetProps, 'file'> & { isOpen: boolean; onClose: () => void }) {
  return (
    <Window isOpen={isOpen && Boolean(file)} onClose={onClose} label="Your spreadsheet · added for this site" title={file?.name ?? ''} isLarge>
      {file && <SheetContent file={file} {...rest} />}
    </Window>
  );
}
