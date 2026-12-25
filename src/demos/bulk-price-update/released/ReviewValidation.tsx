import { Alert } from '../../kit/Alert';
import { Button } from '../../kit/Button';
import { IconProgressActivity } from '../../kit/icons-controls';
import type { Column } from '../../kit/Table';
import { SKU_NAME, cellOf, showSize, type FileRow } from '../logic/price-file';
import { failingRows } from '../logic/row-check';
import type { Checked, Released, ReleasedAction } from '../state/released';
import { PagedTable, Tools, fileColumns, useTools } from './tables';

interface FailingRow {
  readonly number: number;
  readonly file: FileRow;
  readonly messages: readonly string[];
}

const PINNED: readonly Column<FailingRow>[] = [
  { key: 'row', label: 'Row', width: 80, isPinned: true, phone: 'corner', cell: ({ number }) => <><span class="r-phone-only">Row </span>{number}</> },
  { key: 'name', label: 'SKU Name', width: 220, isPinned: true, overflow: 'wrap', phone: 'title', cell: ({ file }) => cellOf(file, SKU_NAME) },
  { key: 'errors', label: 'Errors', width: 320, isPinned: true, overflow: 'wrap', cell: ({ messages }) => <span class="r-errors">{messages.map((message) => <span key={message}>{message}</span>)}</span> },
];

function FailingRows({ result }: { result: Checked }) {
  const tools = useTools();
  const { file, problems } = result;
  const numbers = failingRows(problems);
  const all = file.rows.flatMap((row, at): FailingRow[] => (numbers.has(at + 1) ? [{ number: at + 1, file: row, messages: problems.filter(({ key }) => key === row.key).map(({ message }) => message) }] : []));
  const rows = all.filter(({ file: { cells }, messages }) => [...Object.values(cells), ...messages].join(' ').toLowerCase().includes(tools.words));
  return (
    <>
      <Tools tools={tools} searchLabel="Search invalid rows">
        <b>{tools.words ? `${rows.length} of ${all.length} invalid rows` : `${all.length} invalid rows`}</b>
        <span>{file.rows.length} checked · {file.rows.length - all.length} valid</span>
      </Tools>
      <PagedTable label="Rows that need attention" columns={[...PINNED, ...fileColumns<FailingRow>(file.columns, (row) => row.file.cells, tools.isAll)]} rows={rows} rowKey={({ file: row }) => String(row.key)} rowName={({ file: row }) => cellOf(row, SKU_NAME)} empty="No rows match your search." />
    </>
  );
}

function Verdict({ upload }: { upload: Extract<Released['upload'], { phase: 'checked' }> }) {
  const { result, rejection } = upload;
  const total = result.file.rows.length;
  const invalid = failingRows(result.problems).size;
  return (
    <>
      {rejection && <Alert color="red" title={`We couldn't use ${rejection.name}`}>{rejection.message}</Alert>}
      {result.fatal ? (
        <Alert color="red" title="We couldn't validate this file">{result.fatal}. Check that the file is a CSV saved from the Price Update export, then upload it again.</Alert>
      ) : invalid > 0 ? (
        <>
          <Alert color="red" title={`${invalid} of ${total} rows need attention`}>Fix the rows below in your spreadsheet, then upload the corrected file. Nothing has been imported.</Alert>
          <FailingRows result={result} />
        </>
      ) : (
        <Alert color="green" title="Ready to import">{total} rows checked. Any rows that can't be applied are listed on the History tab after the import. No prices have changed yet.</Alert>
      )}
    </>
  );
}

interface ReviewProps {
  upload: Extract<Released['upload'], { phase: 'validating' | 'checked' }>;
  act: (action: ReleasedAction) => void;
  onCorrect: () => void;
}

export function ReviewValidation({ upload, act, onCorrect }: ReviewProps) {
  const result = upload.phase === 'checked' ? upload.result : undefined;
  const isClean = result && !result.fatal && result.problems.length === 0;
  return (
    <>
      <section class="r-card r-card--review" aria-busy={!result}>
        <h2>Review Validation</h2>
        <p>{upload.raw.name} · {showSize(upload.raw.size)}</p>
        {upload.phase === 'checked' ? <Verdict upload={upload} /> : <div class="r-wait" role="status"><IconProgressActivity size={40} class="r-spin" />Checking your file. This usually takes under a minute.</div>}
      </section>
      <div class="r-foot">
        <Button look="outline" onClick={() => act({ type: 'back' })}>Back</Button>
        {!result && <Button disabled>Import</Button>}
        {isClean && <Button onClick={() => act({ type: 'dialog', dialog: 'import' })}>Import {result.file.rows.length} Rows</Button>}
        {result && !isClean && <Button onClick={onCorrect}>Upload Corrected File</Button>}
      </div>
    </>
  );
}
