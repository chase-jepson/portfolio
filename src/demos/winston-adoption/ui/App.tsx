import { useEffect, useState } from 'preact/hooks';
import type { Slide } from '../data/slides';
import type { StarterTask } from '../data/tasks';
import { Chat, type Draft, type WayOn } from './Chat';
import { Home } from './Home';
import { Scheduled } from './Scheduled';
import { choose, FIRST_POPUP, press, type PopupState } from '../logic/popups';
import { CampaignPicker, StoreSwitch, Strip, type Part } from './Strip';
import { Winston, type WinstonPage } from './Winston';

type View = 'home' | 'popups' | WinstonPage;
type PopupsPart = typeof import('./Popups').Popups;
const loadPopups = () => import('./Popups').then((module) => module.Popups);
const partOf = (view: View): Part => (view === 'home' || view === 'popups' ? view : 'winston');
type From = 'task' | 'banner' | 'blank';

const SCHEDULED_LINE = 'Winston’s Scheduled page, from a picture of the real one. A task is a job that Winston repeats. Press Set up.';
const CHAT_LINES: Record<From, string> = {
  task: 'Set up creates an empty chat and fills in a draft. Nothing runs until it’s sent. This is a simulation.',
  banner: 'This banner opens a chat with a question ready to send. I wrote sample questions for this demo.',
  blank: 'An example chat. Nothing you type leaves this page.',
};

export function App() {
  const [view, setView] = useState<View>('home');
  const [sellsOnline, setSellsOnline] = useState(false);
  const [isHeld, setHeld] = useState(false);
  const [seen, setSeen] = useState<readonly Part[]>([]);
  const [draft, setDraft] = useState<Draft & { from: From }>({ id: 0, text: '', from: 'blank' });
  const [isReady, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [popups, setPopups] = useState<PopupState>(FIRST_POPUP);
  const [loaded, setLoaded] = useState<{ Popups?: PopupsPart; hasFailed?: boolean }>({});
  const openPopups = () => {
    if (loaded.Popups) return;
    setLoaded({});
    loadPopups().then((Popups) => setLoaded({ Popups }), () => setLoaded({ hasFailed: true }));
  };

  const openChat = (text: string, from: From, title?: string) => {
    setDraft((old) => ({ id: old.id + 1, text, from, title }));
    setView('chat');
  };
  const onPart = (part: Part) => {
    setSeen((parts) => [...parts, part]);
    if (part === 'popups') openPopups();
    setView(part === 'winston' ? 'scheduled' : part);
  };
  const part = partOf(view);
  const wayTo = (to: Part, label: string): WayOn => ({
    label,
    go: () => {
      onPart(to);
      document.getElementById(`part-${to}`)?.focus({ preventScroll: true });
    },
  });
  const wayOn = !seen.includes('popups')
    ? wayTo('popups', 'Next: the popups')
    : !seen.includes('winston')
      ? wayTo('winston', 'Next: the starter tasks')
      : wayTo('home', 'Back to the banner');

  return (
    <div class="wa" id="demo" data-ready={isReady ? 'true' : undefined} data-view={view}>
      <Strip part={part} onPart={onPart}>
        {view === 'home' ? (
          <StoreSwitch isOn={sellsOnline} onChange={setSellsOnline} />
        ) : view === 'popups' ? (
          <CampaignPicker campaign={popups.campaign} onChange={(id) => setPopups((state) => choose(state, id))} />
        ) : (
          <p class="wa-strip__line" data-line>{view === 'chat' ? CHAT_LINES[draft.from] : SCHEDULED_LINE}</p>
        )}
      </Strip>
      <div class="wa-part" id="wa-part" role="tabpanel" aria-labelledby={`part-${part}`}>
        {view === 'home' ? (
          <Home sellsOnline={sellsOnline} isHeld={isHeld} onHold={setHeld} onAsk={(slide: Slide) => openChat(slide.question, slide.question ? 'banner' : 'blank')} />
        ) : view === 'popups' ? (
          loaded.Popups ? (
            <loaded.Popups state={popups} onPress={(action) => setPopups((state) => press(state, action))} />
          ) : (
            <p class="wa-loading" role="status">{loaded.hasFailed ? 'The popups didn’t load. Press “Popups” to try again.' : 'Loading the popups…'}</p>
          )
        ) : (
          <div class="wa-product wa-product--winston">
            <Winston
              page={view}
              onPage={(page) => (page === 'chat' ? openChat('', 'blank') : onPart('winston'))}
              label={view === 'chat' ? 'Winston chat' : 'Winston Scheduled page'}
            >
              {view === 'chat' ? (
                <Chat key={draft.id} draft={draft} wayOn={wayOn} />
              ) : (
                <Scheduled onSetUp={(task: StarterTask) => openChat(task.request, 'task', task.title)} onNewTask={() => openChat('', 'blank')} />
              )}
            </Winston>
          </div>
        )}
      </div>
    </div>
  );
}
