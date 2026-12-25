import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { AFTER, CAMPAIGNS, HOME_CARDS, LOG_WORDS, tally } from '../data/popups';
import styles from '../look/popups.css?inline';
import { reportFor, type PopupState, type Press } from '../logic/popups';
import { EventLog } from './EventLog';
import { Launcher, RecapPopup } from './RecapPopup';
import { WebinarPopup } from './WebinarPopup';

interface PopupsProps {
  state: PopupState;
  onPress: (action: Press) => void;
}

const Behind = ({ title, cards }: { title: string; cards: readonly string[] }) => (
  <div class="wp-behind" aria-hidden="true">
    <p>{title}</p>
    <div>{cards.map((card, at) => <i key={at}>{card}</i>)}</div>
  </div>
);
const EMPTY_CARDS: readonly string[] = HOME_CARDS.map(() => '');

function reveal(part: HTMLElement, element: HTMLElement) {
  const [view, box] = [part.getBoundingClientRect(), element.getBoundingClientRect()];
  if (box.top < view.top || box.height > view.height) part.scrollTop += box.top - view.top - EDGE;
  else if (box.bottom > view.bottom) part.scrollTop += box.bottom - view.bottom + EDGE;
}
const EDGE = 10;
const SETTLE_MS = 400;

export function Popups({ state, onPress }: PopupsProps) {
  const part = useRef<HTMLDivElement>(null);
  const hasPressed = useRef(false);
  const { campaign: id } = state;
  const campaign = CAMPAIGNS[id];
  const isOpen = state.isOpen[id];
  const last = state.log.findLast((entry) => entry.campaign === id)!.action;
  const words = isOpen || (id === 'recap' && last === 'close') ? undefined : AFTER[last as Press];

  const [settling, setSettling] = useState(0);
  useEffect(() => {
    if (!settling) return;
    const timer = setTimeout(() => setSettling(0), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [settling]);

  const press = (action: Press) => {
    hasPressed.current = true;
    setSettling((presses) => presses + 1);
    onPress(action);
  };
  useLayoutEffect(() => {
    const target = part.current!.querySelector<HTMLElement>(isOpen ? '[role="dialog"]' : '[data-launcher], [data-again]')!;
    reveal(part.current!, target.closest<HTMLElement>('.wp-after') ?? part.current!.querySelector<HTMLElement>('[data-after]') ?? target);
    if (hasPressed.current) target.focus({ preventScroll: true });
    hasPressed.current = false;
  }, [id, isOpen]);
  useLayoutEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') press('close');
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  return (
    <div ref={part} class="wp">
      <style>{styles}</style>
      <div class="wp-stage" data-campaign={id} data-open={isOpen || undefined} data-settling={settling > 0 || undefined}>
        {id === 'recap' ? <Behind title="The register app" cards={EMPTY_CARDS} /> : <Behind title="Build your Treez" cards={HOME_CARDS} />}
        <div class="wp-after" inert={isOpen} aria-live="polite">
          {words && <p data-after><b>{LOG_WORDS[last]}</b>{words}<span class="wp-tally" data-tally>Simulated log: {tally(campaign, reportFor(state, id))}</span></p>}
          {id === 'webinar' && !isOpen && (
            <button type="button" class="wp-again" data-again onClick={() => press('again')}>Show the popup again</button>
          )}
        </div>
        {id === 'recap' && <div class="wp-corner" inert={isOpen}><Launcher onPress={press} isOpen={isOpen} /></div>}
        <div class="wp-veil" inert={!isOpen}>
          <div key={id} class="wp-popup" role="dialog" aria-labelledby={`wp-title-${id}`} tabIndex={-1}>
            {id === 'recap' ? <RecapPopup onPress={press} /> : <WebinarPopup onPress={press} />}
          </div>
        </div>
      </div>
      <EventLog campaign={campaign} state={state} />
    </div>
  );
}
