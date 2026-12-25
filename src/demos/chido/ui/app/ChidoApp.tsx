import { useEffect, useRef, useState } from 'preact/hooks';
import { keepButtonsFromSelecting } from '../../../double-click-selection.ts';
import type { DeviceKind } from '../../lib/profile.ts';
import { focusQuietly } from '../focus.ts';
import { LessonsTab } from '../tabs/LessonsTab.tsx';
import { DoneIcon } from './app-icons.tsx';
import { DeviceParts } from './DeviceParts.tsx';
import { DeviceSwitch } from './DeviceSwitch.tsx';
import { morphDevice } from './device-transition.ts';
import { LazyTab } from './LazyTab.tsx';
import { AlertSlot, SkipTo } from './SkipTo.tsx';
import { TabBar } from './TabBar.tsx';
import { TABS, TabActive, panelElementId, tabElementId } from './tabs.ts';
import { useAppStore } from './useAppStore.ts';

const SYNCED_MS = 2200;

function useSyncedCue(): [isShown: boolean, show: () => void] {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (count === 0) return;
    const timer = setTimeout(() => setCount(0), SYNCED_MS);
    return () => clearTimeout(timer);
  }, [count]);
  return [count > 0, () => setCount((c) => c + 1)];
}

export function ChidoApp() {
  const { store, isReady, tab, selectTab } = useAppStore();
  const [isSynced, showSynced] = useSyncedCue();
  const panels = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (tab.isFromApp) focusQuietly(panels.current?.querySelector(`#${panelElementId(tab.id)}`) ?? null);
  }, [tab]);

  useEffect(() => keepButtonsFromSelecting(document), []);

  const changeDevice = (device: DeviceKind) => {
    morphDevice(() => {
      store.updateProfile((profile) => ({ ...profile, device }));
      showSynced();
    });
  };

  return (
    <div class="chido" data-ready={isReady ? 'true' : 'false'}>
      <div class="desk-bar">
        <DeviceSwitch device={store.profile.device} onChange={changeDevice} />
        <SkipTo store={store} />
        <p class="synced" role="status">
          {isSynced && (
            <span>
              <DoneIcon /> Synced
            </span>
          )}
        </p>
      </div>
      <div class="desk">
        <div class="device">
          <div class="glass" ref={panels}>
            <DeviceParts clock={store.clock} />
            <TabBar active={tab.id} isVertical={store.device === 'mac'} onSelect={selectTab} />
            {TABS.map(({ id }) => (
              <div
                key={id}
                id={panelElementId(id)}
                class="tab-panel"
                role="tabpanel"
                aria-labelledby={tabElementId(id)}
                tabIndex={-1}
                hidden={id !== tab.id}
              >
                <TabActive.Provider value={id === tab.id}>
                  <div class="tab-body">
                    {id === 'lessons' && <LessonsTab store={store} />}
                    {id !== 'lessons' && tab.visited.has(id) && <LazyTab id={id} store={store} />}
                  </div>
                </TabActive.Provider>
              </div>
            ))}
          </div>
          <AlertSlot store={store} />
        </div>
      </div>
    </div>
  );
}
