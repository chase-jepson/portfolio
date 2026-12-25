import { useLayoutEffect, useRef } from 'preact/hooks';
import { EXCEL, SAMPLE } from '../data/sample';
import { readPriceFile, type RawFile } from '../logic/price-file';
import { readFile } from './files';
import { Window } from './Window';

interface PickerProps {
  isOpen: boolean;
  corrected?: RawFile;
  onClose: () => void;
  onPick: (raw: RawFile) => void;
}

export function FilePicker({ isOpen, corrected, onClose, onPick }: PickerProps) {
  const input = useRef<HTMLInputElement>(null);
  const revision = useRef(0);
  useLayoutEffect(() => () => void (revision.current += 1), [isOpen]);
  const files = [
    { raw: SAMPLE, note: '40 rows. A few mistakes are in it on purpose.' },
    ...(corrected ? [{ raw: corrected, note: `Your corrected copy, ${readPriceFile(corrected).rows.length} rows.` }] : []),
    { raw: EXCEL, note: 'The wrong kind of file, to see it refused.' },
  ];
  return (
    <Window isOpen={isOpen} onClose={onClose} label="Your computer · added for this site" title="Pick a file">
      <ul class="o-files">
        {files.map(({ raw, note }) => <li key={note}><button type="button" onClick={() => onPick(raw)}><b>{raw.name}</b><span>{note}</span></button></li>)}
        <li><button type="button" onClick={() => input.current!.click()}><b>A file of your own</b><span>Press Export on the page to get one. It stays in your browser.</span></button></li>
      </ul>
      <input
        ref={input}
        type="file"
        hidden
        aria-label="A file of your own"
        onChange={async (event) => {
          const [file] = event.currentTarget.files ?? [];
          event.currentTarget.value = '';
          if (!file) return;
          revision.current += 1;
          const started = revision.current;
          const raw = await readFile(file);
          if (revision.current === started) onPick(raw);
        }}
      />
    </Window>
  );
}
