import { keepAccounts } from './accounts';
import { strongestAlert, type DemoAlert } from './shim/alerts';
import { installMock } from './shim/install';
import { SIMULATED_ACCOUNT, type MockBackend } from './shim/mock-app';
import { resetNote } from './shim/resets';
import type { AccountDTO, Snapshot } from './shim/types';

const SIMULATED_PERCENT = 90;
const ALERT_MS = 8_000;
const CLOCK_TICK_MS = 1_000;
const CARD_GAP_PX = 8;

const MESSAGES = {
  hidden: 'Hidden. Click the gauge icon in the menu bar to bring it back.',
  pinned: 'Always on top is on. On a Mac, the widget stays above other windows.',
  unpinned: 'Always on top is off. On a Mac, other windows can now cover the widget.',
  refreshed: 'Refreshed.',
  raised: 'Refresh raised the usage a little.',
  sessionAlertsOff: 'No alert: session alerts are off in Settings.',
  notAThreshold: `No alert: ${SIMULATED_PERCENT}% isn't one of your alert thresholds in Settings.`,
} as const;

const menuBarTime = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

const setPressed = (button: HTMLElement, pressed: boolean) =>
  button.setAttribute('aria-pressed', String(pressed));

const isCollapsed = ({ accounts, collapsed }: Snapshot) =>
  accounts.every(({ id, provider }) => collapsed.includes(id) || collapsed.includes(`${provider}:`));

function createBanner(region: HTMLElement, template: HTMLTemplateElement) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let shown: DemoAlert | undefined;

  const clear = () => {
    clearTimeout(timer);
    shown = undefined;
    region.replaceChildren();
  };
  const hideLater = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (region.matches(':hover, :focus-within')) hideLater();
      else clear();
    }, ALERT_MS);
  };

  const show = (alert: DemoAlert) => {
    if (shown === strongestAlert(shown, alert)) return;
    shown = alert;
    const { message } = alert;
    const returnFocusTo = document.activeElement;
    const banner = document.importNode(template.content, true);
    banner.querySelector('.banner-body')!.textContent = message;
    banner.querySelector('button')!.addEventListener('click', () => {
      clear();
      if (returnFocusTo instanceof HTMLElement) returnFocusTo.focus({ preventScroll: true });
    });
    region.replaceChildren(banner);
    hideLater();
  };
  return { show, clear };
}

function createNote(note: HTMLElement) {
  const resting = [...note.childNodes];
  const legend = note.querySelector('span')!.textContent!;
  const rest = () => {
    note.classList.remove('is-new');
    note.replaceChildren(...resting);
  };
  const show = (title: string, reason = legend) => {
    const [what, why] = [document.createElement('b'), document.createElement('span')];
    what.textContent = title;
    why.textContent = reason;
    note.classList.add('is-new');
    note.replaceChildren(what, ' ', why);
  };
  return { rest, show };
}

export function initDemo(win: Window): MockBackend {
  const byId = <T extends HTMLElement = HTMLElement>(id: string): T => {
    const node = win.document.getElementById(id);
    if (!node) throw new Error(`use-ai demo: #${id} is missing`);
    return node as T;
  };
  const macWindow = byId('mac-window');
  const settings = byId('settings');
  const settingsHeading = settings.querySelector('h2')!;
  const scroller = byId('window-scroll');
  const status = byId('demo-status');
  const announce = byId('demo-announce');
  const hiddenHint = byId('hidden-hint');
  const icon = byId('menubar-icon');
  const clock = byId('menubar-clock');
  const settingsButton = byId('control-settings');
  const collapseButton = byId('control-collapse');
  const pinButton = byId('control-pin');

  const say = (text: string) => {
    status.textContent = text;
  };
  const setShown = (shown: boolean, hint = '') => {
    macWindow.hidden = !shown;
    hiddenHint.textContent = hint;
  };

  const note = createNote(byId('demo-note'));
  let newWindow = '';
  const banner = createBanner(byId('demo-alert'), byId<HTMLTemplateElement>('alert-template'));
  const backend = installMock(win as Window & Parameters<typeof installMock>[0], {
    onWindowSize: (_width, height) => {
      macWindow.style.height = `${height}px`;
    },
    onShow: () => setShown(true),
    onHide: () => setShown(false, MESSAGES.hidden),
    onPinChange: (pinned) => {
      setPressed(pinButton, pinned);
      say(pinned ? MESSAGES.pinned : MESSAGES.unpinned);
    },
    onAlert: banner.show,
    onReset: (resets) => {
      const { title, reason } = resetNote(resets);
      newWindow = title;
      note.show(title, reason);
    },
  });
  const { App, runtime } = backend;

  const noteSimulated = (before: AccountDTO, { label, session }: AccountDTO) => {
    const isRaised = session!.percent > before.session!.percent;
    note.show(`${label} session is now at ${session!.percent}%.`, isRaised ? `Simulate ${SIMULATED_PERCENT}% raised it.` : 'It was already there.');
  };
  const showSimulated = ({ label }: AccountDTO) => {
    const header = [...scroller.querySelectorAll('.card-header')].find((one) => one.querySelector('.account-label')?.textContent === label);
    const bar = header?.parentElement!.querySelector('.window-row + *');
    const alert = byId('demo-alert').firstElementChild;
    if (!header || !bar || !alert) return;
    const [at, over, view] = [bar, alert, scroller].map((one) => one.getBoundingClientRect());
    const isCovered = at!.bottom > over!.top && at!.top < over!.bottom && at!.right > over!.left;
    if (isCovered || at!.bottom > view!.bottom) scroller.scrollTop += header.getBoundingClientRect().top - view!.top - CARD_GAP_PX;
  };
  const readSimulated = async () => (await App.GetUsage()).accounts.find(({ id }) => id === SIMULATED_ACCOUNT)!;
  const simulate = async () => {
    const before = await readSimulated();
    const alerts = backend.simulateCrossing(SIMULATED_PERCENT);
    noteSimulated(before, await readSimulated());
    if (alerts.length > 0) return showSimulated(before);
    banner.clear();
    const { alerts: settings } = await App.GetConfig();
    say(settings.session ? MESSAGES.notAThreshold : MESSAGES.sessionAlertsOff);
  };
  const toggleCards = async () => {
    backend.showWindow();
    const snapshot = await App.GetUsage();
    const collapse = !isCollapsed(snapshot);
    const ids = collapse ? snapshot.accounts.map(({ id }) => id) : snapshot.collapsed;
    await Promise.all(ids.map((id) => App.SetCollapsed(id, collapse)));
  };

  byId('demo-controls').addEventListener(
    'click',
    () => {
      say('');
      announce.textContent = '';
      newWindow = '';
      note.rest();
    },
    { capture: true },
  );
  byId('control-refresh').addEventListener('click', async () => {
    banner.clear();
    await App.Refresh();
    if (!newWindow) note.show(MESSAGES.raised);
    announce.textContent = newWindow ? `${MESSAGES.refreshed} ${newWindow}.` : MESSAGES.refreshed;
  });
  let openedByTouch = false;
  settingsButton.addEventListener('click', ({ detail }) => {
    openedByTouch = detail > 0 && win.matchMedia('(pointer: coarse)').matches;
    backend.showWindow();
    void App.OpenSettings();
  });
  collapseButton.addEventListener('click', () => void toggleCards());
  pinButton.addEventListener('click', () => void App.ToggleAlwaysOnTop());
  byId('control-hide').addEventListener('click', () => void App.HideWindow());
  byId('control-simulate').addEventListener('click', () => void simulate());
  icon.addEventListener('click', () => backend.showWindow());

  runtime.EventsOn('usage', (snapshot) => setPressed(collapseButton, isCollapsed(snapshot as Snapshot)));

  settingsHeading.tabIndex = -1;
  new MutationObserver(() => {
    const isOpen = !settings.hidden;
    if (isOpen) settings.scrollTop = 0;
    scroller.tabIndex = isOpen ? -1 : 0;
    byId('shell').inert = isOpen;
    const firstStop = openedByTouch ? settingsHeading : byId('set-poll');
    (isOpen ? firstStop : settingsButton).focus({ preventScroll: true });
  }).observe(settings, { attributes: true, attributeFilter: ['hidden'] });
  byId('settings-error').setAttribute('role', 'alert');

  const markMore = () => {
    const { scrollTop, clientHeight, scrollHeight } = settings.hidden ? scroller : settings;
    macWindow.classList.toggle('more-below', scrollTop + clientHeight < scrollHeight - 1);
  };
  macWindow.addEventListener('scroll', markMore, { capture: true, passive: true });
  const sizes = new ResizeObserver(markMore);
  for (const box of [scroller, settings, settings.querySelector('.settings-panel')!, byId('shell')]) {
    sizes.observe(box);
  }
  const settingsError = byId('settings-error');
  new MutationObserver(() => {
    if (!settingsError.hidden) settings.scrollTo({ top: settings.scrollHeight });
  }).observe(settingsError, { attributes: true, attributeFilter: ['hidden'] });

  const showTime = () => {
    clock.textContent = menuBarTime.format(Date.now()).replaceAll(',', '');
  };
  showTime();
  setInterval(showTime, CLOCK_TICK_MS);

  keepAccounts(win);

  win.document.addEventListener('DOMContentLoaded', async () => {
    runtime.EventsEmit('usage', await App.GetUsage());
  });

  return backend;
}
