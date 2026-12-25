import type { ComponentChildren } from 'preact';
import { useEffect, useId, useState } from 'preact/hooks';
import { IconButton } from './Button';
import './css/base.css';
import './css/cards.css';
import './css/drawer.css';
import './css/side.css';
import { IconClose } from './icons-controls';
import { moveTab, type TabsProps } from './Tabs';
import { useDialog } from './useDialog';

const PHONE = '(max-width: 760px)';

interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  sub?: string;
  segments?: ComponentChildren;
  foot?: ComponentChildren;
  children: ComponentChildren;
}

export function Drawer({ isOpen, onClose, title, sub, segments, foot, children }: DrawerProps) {
  const id = useId();
  const [isNarrow, setNarrow] = useState(false);
  useEffect(() => {
    const query = matchMedia(PHONE);
    const update = () => setNarrow(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  const dialog = useDialog({ isOpen, onClose, isModal: isNarrow });

  return (
    <dialog {...dialog} class="k-drawer k-side k-side--clear" aria-labelledby={id}>
      {isOpen && (
        <>
          <div class="k-drawer__head">
            <div>
              <h2 id={id} class="k-drawer__title">{title}</h2>
              {sub && <p class="k-drawer__sub">{sub}</p>}
            </div>
            <IconButton label="Close" class="k-drawer__close" onClick={onClose}>
              <IconClose />
            </IconButton>
          </div>
          <div class="k-drawer__body k-scroll">
            {segments}
            {children}
          </div>
          {foot && <div class="k-drawer__foot">{foot}</div>}
        </>
      )}
    </dialog>
  );
}

export function Segments({ label, tabs, value, onChange, panelId }: Omit<TabsProps, 'look'>) {
  return (
    <div class="k-segments" role="tablist" aria-label={label} onKeyDown={(event) => moveTab(event, { tabs, value, onChange })}>
      {tabs.map((tab) => {
        const isOn = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            class="k-segment"
            aria-selected={isOn}
            aria-controls={isOn ? panelId : undefined}
            tabIndex={isOn ? 0 : -1}
            onClick={() => onChange(tab.id)}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
