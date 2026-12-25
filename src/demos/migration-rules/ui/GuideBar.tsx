import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { doublePressCheck } from '../../double-press';
import type { Guide, GuideAction } from '../logic/guide';
import './guide.css';

interface GuideBarProps {
  guide: Guide;
  onAction: (action: GuideAction) => void;
  hidden?: { readonly isOn: boolean; readonly count: number };
  onHidden: (isOn: boolean) => void;
}

export function GuideBar({ guide, onAction, hidden, onHidden }: GuideBarProps) {
  const bar = useRef<HTMLElement>(null);
  const isPressed = useRef(false);
  const [isSecondHalf] = useState(doublePressCheck);
  useLayoutEffect(() => {
    if (isPressed.current && document.activeElement === document.body) bar.current!.focus({ preventScroll: true });
    isPressed.current = false;
  });

  return (
    <section ref={bar} class="mg" aria-label="What to try" tabIndex={-1}>
      <p class="mg-text" role="status">{guide.text}</p>
      <div class="mg-actions">
        {guide.actions.map(({ id, label }, index) => (
          <button
            key={id}
            type="button"
            class={index === 0 ? 'mg-btn is-first' : 'mg-btn'}
            onClick={(event) => {
              if (isSecondHalf(event)) return;
              isPressed.current = true;
              onAction(id);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {hidden && (
        <label class="mg-switch">
          <input type="checkbox" role="switch" checked={hidden.isOn} onClick={(event) => isSecondHalf(event) && event.preventDefault()} onChange={(event) => onHidden(event.currentTarget.checked)} />
          <span>Show hidden mistakes<small>Added for this site</small></span>
          {hidden.isOn && <b key={hidden.count} class="mg-count">{hidden.count}<span class="k-hidden"> hidden mistakes</span></b>}
        </label>
      )}
    </section>
  );
}
