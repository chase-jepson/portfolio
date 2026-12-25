import type { ComponentChildren } from 'preact';
import { useId, useState } from 'preact/hooks';
import { logDate } from '../../product-catalog/format';
import { sentence, titlePiece, type Change, type Entry } from '../../product-catalog/history';
import { Words } from '../../product-catalog/HistoryPanel';
import { Overlay } from '../../product-catalog/Overlay';
import { inFirstWords } from '../log';
import './log.css';
import { CloseX } from './parts';

interface LogPanelProps {
  entries: readonly Entry[];
  onClose: () => void;
  picture: (name: string) => ComponentChildren;
}

function Line({ change, picture, onPicture }: { change: Change; picture: LogPanelProps['picture']; onPicture: (name: string) => void }) {
  const words = <Words pieces={sentence(inFirstWords(change))} />;
  if (change.kind === 'list') {
    return <div class="f-log__group"><h5>{words}</h5><ul>{change.items.map((item) => <li key={item}>{item}</li>)}</ul></div>;
  }
  if (change.kind === 'images') {
    return (
      <div class="f-log__group">
        <h5>{words}</h5>
        <p>{change.images.map((name) => <button key={name} type="button" class="f-log__picture" aria-label={`Open the picture: ${change.title}`} onClick={() => onPicture(name)}>{picture(name)}</button>)}</p>
      </div>
    );
  }
  return <p class="f-log__line-text">{words}</p>;
}

export function LogPanel({ entries, onClose, picture }: LogPanelProps) {
  const id = useId();
  const [shown, setShown] = useState<string>();
  return (
    <>
      <Overlay class="f f-log f-sheet pc-side f-log__panel" labelledBy={id} dim="80" closesOutside onClose={onClose}>
        <CloseX onClose={onClose} />
        <h2 id={id}><span class="is-same">Catalog History Log</span></h2>
        <div class="f-log__entries" tabIndex={0} role="group" aria-label="Changes">
          {entries.map((entry) => (
            <section key={entry.id}>
              <h3>{logDate(entry.when)} {entry.who}</h3>
              {entry.groups.map((group) => (
                <div key={group.title} class="f-log__what">
                  <h4><Words pieces={[titlePiece(group.title)]} /></h4>
                  {group.changes.map((change, index) => <Line key={index} change={change} picture={picture} onPicture={setShown} />)}
                </div>
              ))}
            </section>
          ))}
        </div>
      </Overlay>
      {shown && (
        <Overlay class="f f-log f-window f-log__large pc-window" labelledBy={`${id}-picture`} dim="80" closesOutside onClose={() => setShown(undefined)}>
          <h2 id={`${id}-picture`} class="k-hidden">Product picture</h2>
          <CloseX onClose={() => setShown(undefined)} />
          {picture(shown)}
        </Overlay>
      )}
    </>
  );
}
