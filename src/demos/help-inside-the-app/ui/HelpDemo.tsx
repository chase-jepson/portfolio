import { useEffect, useReducer, useRef } from 'preact/hooks';
import { Frame } from '../../kit/Frame';
import { hintFor } from '../logic/hints';
import { START, tell as run, type Action, type Chapter, type Story } from '../logic/story';
import { AddDialog } from './AddDialog';
import { CollectionForm } from './CollectionForm';
import { Collections } from './Collections';
import { Discounts } from './Discounts';
import { HelpMenu, ModulePicker, VideoPanel } from './HelpMenu';
import { Plan } from './Plan';
import { productIntent } from './productFonts';
import { MailWindow, Scheduler } from './Scheduler';
import { StartCard, TourCard } from './Tour';
import '../css/strip.css';
import '../css/plan.css';
import '../css/app.css';
import '../css/cards.css';

const CHAPTERS: readonly { id: Chapter; label: string }[] = [
  { id: 'help', label: 'The help menu' },
  { id: 'date', label: 'The date picker' },
  { id: 'plan', label: 'The plan' },
];
const DRAWN_MS = 30;
const LIVE = 'button, a, input, label, [role="dialog"], [role="listbox"], .hd-shade';
const PICTURES = '.k-tab, .k-badge, .k-avatar, .k-side-item, .k-btn, .hd-list td:first-child';

const PAGES = {
  catalog: { label: 'Collections', tabs: ['Products', 'Pricing', 'Price Tiers', 'Collections', 'Manage'] },
  discounts: { label: 'Automated Discounts', tabs: ['Automated Discounts', 'Manual Discounts'] },
};

type Tell = (action: Action) => void;

function useMorph(tell: Tell) {
  return (action: Action) => {
    const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (isCalm || !document.startViewTransition) return tell(action);
    document.startViewTransition(() => {
      tell(action);
      return new Promise((resolve) => setTimeout(resolve, DRAWN_MS));
    });
  };
}

function Strip({ story, tell }: { story: Story; tell: Tell }) {
  const { text, button } = hintFor(story, new Date());
  return (
    <header class="hd-strip">
      <nav aria-label="Parts of this demo">
        {CHAPTERS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-current={story.chapter === id ? 'step' : undefined}
            onClick={() => tell({ type: 'open', chapter: id })}
          >{label}</button>
        ))}
      </nav>
      <div class="hd-hint">
        <p role="status" class={story.note ? 'is-note' : undefined}>{text}</p>
        {button && <button type="button" onClick={() => tell(button.action)}>{button.label}</button>}
      </div>
    </header>
  );
}

function HelpChapter({ story, tell }: { story: Story; tell: Tell }) {
  const app = useRef<HTMLDivElement>(null);
  const { overlay, draft, adding, page } = story;
  const { label, tabs } = PAGES[page];
  const isTour = overlay?.kind === 'tour' && overlay.step > 0;
  const hasCard = overlay !== null && !isTour;
  const close = () => tell({ type: 'close' });

  useEffect(() => {
    if (!overlay && !adding && !draft && document.activeElement === document.body) app.current!.querySelector<HTMLElement>('button.k-badge')!.focus({ preventScroll: true });
  }, [overlay, adding, draft]);

  function onClick({ target }: MouseEvent) {
    if (target instanceof Element && !target.closest(LIVE) && target.closest(PICTURES)) tell({ type: 'picture' });
  }

  return (
    <div ref={app} class="hd-app" onClick={onClick}>
      <div inert={hasCard || (adding !== null && !isTour)}>
        <Frame
          label={label}
          tabs={tabs.map((name) => ({ id: name, label: name }))}
          tab={label}
          rail={page}
          railActions={{ catalog: () => tell({ type: 'page', page: 'catalog' }), discounts: () => tell({ type: 'page', page: 'discounts' }) }}
          onHelp={() => tell({ type: 'help' })}
          onNeedHelp={() => tell({ type: 'picture' })}
          hasOwnScroll
        >
          {page === 'discounts' && <Discounts />}
          {page === 'catalog' && draft && <CollectionForm draft={draft} tell={tell} />}
          {page === 'catalog' && !draft && <Collections collections={story.collections} onAdd={() => tell({ type: 'add' })} onEdit={(id) => tell({ type: 'edit', id })} />}
        </Frame>
      </div>
      {adding && <AddDialog kind={adding} onKind={(kind) => tell({ type: 'kind', kind })} onCreate={(name) => tell({ type: 'create', name })} onCancel={() => tell({ type: 'cancel' })} />}
      {overlay?.kind === 'menu' && <HelpMenu key={overlay.module} module={overlay.module} isHinted={overlay.hinted} tell={tell} />}
      {overlay?.kind === 'picker' && <ModulePicker tell={tell} />}
      {overlay?.kind === 'video' && <VideoPanel module={overlay.module} video={overlay.video} tell={tell} />}
      {overlay?.kind === 'tour' && (overlay.step === 0 ? <StartCard tell={tell} isFirstView={story === START} /> : <TourCard app={app} step={overlay.step} onClose={close} />)}
    </div>
  );
}

function DateChapter({ story, tell }: { story: Story; tell: Tell }) {
  const { stage, iso } = story.date;
  const hasCard = stage !== 'closed' && stage !== 'sent';
  return (
    <div class="hd-app">
      <div inert>
        <Frame label="Home" tabs={[]} tab="" rail="none" onNeedHelp={() => {}} hasOwnScroll>
          <div class="hd-bones">{Array.from({ length: 9 }, (_, index) => <i key={index} />)}</div>
        </Frame>
      </div>
      {hasCard && <Scheduler form={story.date} tell={tell} />}
      {stage === 'mail' && <MailWindow iso={iso} tell={tell} />}
    </div>
  );
}

export function HelpDemo() {
  const [story, tell] = useReducer(run, START);
  const morph = useMorph(tell);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    root.current!.dataset.ready = 'true';
  }, []);

  return (
    <div ref={root} class="hd" {...productIntent}>
      <Strip story={story} tell={story.chapter === 'plan' ? morph : tell} />
      {story.chapter === 'plan' && (
        <Plan isWhole={story.isWholeMap} onToggle={() => tell({ type: 'toggle-map' })} onBuild={() => morph({ type: 'open', chapter: 'help' })} />
      )}
      {story.chapter === 'help' && <HelpChapter story={story} tell={tell} />}
      {story.chapter === 'date' && <DateChapter story={story} tell={tell} />}
    </div>
  );
}
