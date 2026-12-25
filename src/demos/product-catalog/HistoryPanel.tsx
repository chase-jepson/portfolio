import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import { Button, IconButton } from '../kit/Button';
import '../kit/css/base.css';
import '../kit/css/log.css';
import '../kit/css/panel.css';
import { IconClose } from '../kit/icons';
import './drawer.css';
import { logDate } from './format';
import { sentence, titlePiece, type Change, type Entry, type Piece } from './history';
import { Overlay } from './Overlay';

interface HistoryPanelProps {
  entries: readonly Entry[];
  onClose: () => void;
  picture: (name: string) => ComponentChildren;
}

export const Words = ({ pieces }: { pieces: readonly Piece[] }) => (
  <>{pieces.map((piece, index) => (piece.isFixed ? <span key={index} class="is-same">{piece.text}</span> : piece.text))}</>
);

const Block = ({ change, picture }: { change: Extract<Change, { kind: 'list' | 'images' }>; picture: HistoryPanelProps['picture'] }) => (
  <li class="pc-log__block">
    <Words pieces={sentence(change)} />
    {change.kind === 'images' ? (
      <span class="pc-log__pictures">{change.images.map((name) => <span key={name} class="pc-log__picture">{picture(name)}</span>)}</span>
    ) : (
      <ul>{change.items.map((item) => <li key={item}>{item}</li>)}</ul>
    )}
  </li>
);

export function HistoryPanel({ entries, onClose, picture }: HistoryPanelProps) {
  const id = useId();
  return (
    <Overlay class="k-panel pc-side pc-history" labelledBy={id} onClose={onClose} dim="50">
      <div class="k-panel__head">
        <h2 id={id}><span class="is-same">Catalog History Log</span></h2>
        <IconButton label="Close" onClick={onClose}><IconClose size={18} /></IconButton>
      </div>
      <div class="k-panel__body k-scroll" tabIndex={0} role="group" aria-label="Changes">
        <ol class="k-log">
          {entries.map((entry) => (
            <li key={entry.id}>
              <p class="k-log__when"><time>{logDate(entry.when)}</time> {entry.who}</p>
              {entry.groups.map((group) => (
                <div key={group.title}>
                  <p class="k-log__what"><Words pieces={[titlePiece(group.title)]} /></p>
                  <ul>
                    {group.changes.map((change, index) =>
                      change.kind === 'list' || change.kind === 'images' ? (
                        <Block key={index} change={change} picture={picture} />
                      ) : (
                        <li key={index}><Words pieces={sentence(change)} /></li>
                      ),
                    )}
                  </ul>
                </div>
              ))}
            </li>
          ))}
        </ol>
      </div>
      <div class="k-panel__foot"><Button onClick={onClose}>Close</Button></div>
    </Overlay>
  );
}
