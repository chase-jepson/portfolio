import { useRef } from 'preact/hooks';
import { focusQuietly } from '../focus.ts';
import { BookIcon, ChatsIcon, GamepadIcon, PersonIcon, RepeatIcon, type Icon } from './app-icons.tsx';
import { TABS, panelElementId, tabElementId, type TabGroup, type TabId } from './tabs.ts';

const TAB_ICON: Record<TabId, Icon> = {
  lessons: BookIcon,
  scenarios: ChatsIcon,
  games: GamepadIcon,
  review: RepeatIcon,
  profile: PersonIcon,
};
const GROUPS: readonly TabGroup[] = ['Learn', 'Practice', 'Profile'];

interface Props {
  active: TabId;
  isVertical: boolean;
  onSelect: (id: TabId) => void;
}

export function TabBar({ active, isVertical, onSelect }: Props) {
  const list = useRef<HTMLDivElement>(null);
  const [previousKey, nextKey] = isVertical ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight'];

  const onKeyDown = (event: KeyboardEvent) => {
    const index = TABS.findIndex(({ id }) => id === active);
    const targets: Record<string, number> = {
      [previousKey]: (index - 1 + TABS.length) % TABS.length,
      [nextKey]: (index + 1) % TABS.length,
      Home: 0,
      End: TABS.length - 1,
    };
    const target = targets[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const { id } = TABS[target];
    onSelect(id);
    focusQuietly(list.current?.querySelector(`#${tabElementId(id)}`) ?? null);
  };

  return (
    <div class="tabs" role="tablist" aria-label="Chido Güey" aria-orientation={isVertical ? 'vertical' : 'horizontal'} ref={list} onKeyDown={onKeyDown}>
      {GROUPS.map((group) => (
        <div class="tab-group" key={group}>
          <span class="tab-group-label">{group}</span>
          {TABS.filter((tab) => tab.group === group).map(({ id, label }) => {
            const TabIcon = TAB_ICON[id];
            return (
              <button
                key={id}
                type="button"
                role="tab"
                id={tabElementId(id)}
                class="tab"
                aria-controls={panelElementId(id)}
                aria-selected={id === active}
                tabIndex={id === active ? 0 : -1}
                onClick={() => onSelect(id)}
              >
                <TabIcon />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
