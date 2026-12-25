import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
import type { AppAlert } from '../../lib/alerts.ts';
import { SPEED_RATE, withoutProgress, type DeviceKind, type Profile } from '../../lib/profile.ts';
import { useSavedQueue, type SavedQueue } from '../useSavedQueue.ts';
import { useSpeech, type Speech } from '../useSpeech.ts';
import { SkipTo } from './SkipTo.tsx';
import type { TabId } from './tabs.ts';
import { useProfile } from './useProfile.ts';

const FRAMED = '(min-width: 640px)';
const DEVICE_CLOCK = '08:52';

export type { AppAlert };

export interface AppStore {
  profile: Profile;
  updateProfile(change: (p: Profile) => Profile): void;
  resetProgress(): void;
  canSaveProfile: boolean;
  queue: SavedQueue;
  speech: Speech;
  device: DeviceKind | null;
  alert: AppAlert | null;
  showAlert(a: AppAlert): void;
  dismissAlert(): void;
  openTab(id: TabId): void;
  clock: string;
  setClock(time: string): void;
  SkipTo: typeof SkipTo;
}

interface OpenTab {
  id: TabId;
  isFromApp: boolean;
  visited: ReadonlySet<TabId>;
}

export interface AppFrame {
  store: AppStore;
  isReady: boolean;
  tab: OpenTab;
  selectTab(id: TabId): void;
}

function useIsFramed(): boolean {
  const [isFramed, setIsFramed] = useState(true);
  useEffect(() => {
    const query = matchMedia(FRAMED);
    const update = () => setIsFramed(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return isFramed;
}

export function useAppStore(): AppFrame {
  const [isReady, setIsReady] = useState(false);
  const { profile, canSave, open, update } = useProfile();
  const queue = useSavedQueue();
  const speech = useSpeech(SPEED_RATE[profile.speed]);
  const isFramed = useIsFramed();
  const [alert, setAlert] = useState<AppAlert | null>(null);
  const [tab, setTab] = useState<OpenTab>({ id: 'lessons', isFromApp: false, visited: new Set<TabId>(['lessons']) });
  const [clock, setClock] = useState(DEVICE_CLOCK);

  useEffect(() => {
    open();
    queue.open();
    setIsReady(true);
  }, []);
  useLayoutEffect(() => {
    if (!isReady) return;
    Object.assign(document.documentElement.dataset, { device: profile.device, theme: profile.theme });
  }, [isReady, profile.device, profile.theme]);

  const goTo = (id: TabId, isFromApp: boolean) => {
    if (id !== tab.id) speech.stop();
    setTab(({ visited }) => ({ id, isFromApp, visited: new Set([...visited, id]) }));
  };

  const store: AppStore = {
    profile,
    updateProfile: update,
    resetProgress() {
      queue.clear();
      update(withoutProgress);
    },
    canSaveProfile: canSave,
    queue,
    speech,
    device: isFramed ? profile.device : null,
    alert,
    showAlert: setAlert,
    dismissAlert: () => setAlert(null),
    openTab: (id) => goTo(id, true),
    clock,
    setClock,
    SkipTo,
  };
  return { store, isReady, tab, selectTab: (id) => goTo(id, false) };
}
