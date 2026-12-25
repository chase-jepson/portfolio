import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { AppStore } from './useAppStore.ts';

export type TabId = 'lessons' | 'scenarios' | 'games' | 'review' | 'profile';
export type TabGroup = 'Learn' | 'Practice' | 'Profile';

export interface TabProps {
  store: AppStore;
}

export const TABS: readonly { id: TabId; label: string; group: TabGroup }[] = [
  { id: 'lessons', label: 'Lessons', group: 'Learn' },
  { id: 'scenarios', label: 'Scenarios', group: 'Learn' },
  { id: 'games', label: 'Games', group: 'Practice' },
  { id: 'review', label: 'Review', group: 'Practice' },
  { id: 'profile', label: 'Profile', group: 'Profile' },
];

export const tabElementId = (id: TabId): string => `tab-${id}`;
export const panelElementId = (id: TabId): string => `panel-${id}`;

export const TabActive = createContext(true);
export const useIsTabActive = (): boolean => useContext(TabActive);
