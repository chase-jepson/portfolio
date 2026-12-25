import type { ComponentType } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { withTimeout } from '../../lib/timeout.ts';
import { ScreenHeader } from './ScreenHeader.tsx';
import { TABS, type TabId, type TabProps } from './tabs.ts';

type LazyTabId = Exclude<TabId, 'lessons'>;

const LOADERS: Record<LazyTabId, () => Promise<ComponentType<TabProps>>> = {
  scenarios: () => import('../tabs/ScenariosTab.tsx').then((m) => m.ScenariosTab),
  games: () => import('../tabs/GamesTab.tsx').then((m) => m.GamesTab),
  review: () => import('../tabs/ReviewTab.tsx').then((m) => m.ReviewTab),
  profile: () => import('../tabs/ProfileTab.tsx').then((m) => m.ProfileTab),
};

type State = { kind: 'loading' } | { kind: 'failed' } | { kind: 'ready'; Tab: ComponentType<TabProps> };

export function LazyTab({ id, store }: TabProps & { id: LazyTabId }) {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const load = () => {
    setState({ kind: 'loading' });
    withTimeout(LOADERS[id]()).then(
      (Tab) => setState({ kind: 'ready', Tab }),
      (error: unknown) => {
        console.error(`Chido demo: the ${id} tab did not load.`, error);
        setState({ kind: 'failed' });
      },
    );
  };
  useEffect(load, []);

  if (state.kind === 'ready') return <state.Tab store={store} />;
  return (
    <>
      <ScreenHeader title={TABS.find((tab) => tab.id === id)!.label} />
      <div class="tab-wait" role="status">
        {state.kind === 'loading' ? 'Loading…' : 'This tab didn’t load. Check your connection, then try again.'}
      </div>
      {state.kind === 'failed' && (
        <button type="button" class="primary" onClick={load}>
          Try again
        </button>
      )}
    </>
  );
}
