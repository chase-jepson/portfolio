import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import type { AppAlert } from '../../lib/alerts.ts';
import styles from './alert.css?inline';
import type { TabProps } from './tabs.ts';

export { alertAt } from '../../lib/alerts.ts';

interface Props extends TabProps {
  alert: AppAlert;
  icons: { app: ComponentChildren; close: ComponentChildren };
}

const focusQuietly = (element: HTMLElement | null) => element?.focus({ preventScroll: true });

export function AlertBanner({ store, alert, icons }: Props) {
  const { dismissAlert, openTab } = store;
  const banner = useRef<HTMLDivElement>(null);
  const belongs = useRef<HTMLElement | null>(null);
  const isVisitor = useRef(false);

  const dismiss = () => {
    const { activeElement, body } = document;
    isVisitor.current = true;
    if (activeElement === body || banner.current?.contains(activeElement)) {
      const isThere = belongs.current?.checkVisibility();
      focusQuietly(isThere ? belongs.current : document.querySelector<HTMLElement>('.tab-panel:not([hidden])'));
    }
    dismissAlert();
  };
  const open = () => {
    isVisitor.current = true;
    dismissAlert();
    openTab('lessons');
  };

  useLayoutEffect(() => {
    const takeFocus = () => focusQuietly(banner.current!.querySelector('button'));
    const isInApp = ({ target }: Event) => (target as Element).closest('.glass') !== null;
    const listeners: { [type: string]: (event: never) => void } = {
      keydown({ key }: KeyboardEvent) {
        if (key === 'Escape') dismiss();
        if (key !== 'Tab') return;
        isVisitor.current = true;
        setTimeout(() => (isVisitor.current = false));
      },
      mousedown(event: MouseEvent) {
        if (!isInApp(event)) return;
        isVisitor.current = true;
        dismissAlert();
      },
      focusin(event: FocusEvent) {
        if (!isInApp(event)) return;
        if (isVisitor.current) return dismissAlert();
        belongs.current = event.target as HTMLElement;
        takeFocus();
      },
      click(event: MouseEvent) {
        if (event.detail > 1 && (event.target as Element).closest('.skip-to')) event.stopPropagation();
      },
    };
    belongs.current = document.activeElement as HTMLElement;
    takeFocus();
    const frameTop = window.frameElement?.getBoundingClientRect().top ?? 0;
    if (frameTop < 0) {
      const element = banner.current!;
      const room = document.documentElement.clientHeight - element.offsetHeight - 16;
      element.style.setProperty('--alert-offset', `${Math.min(-frameTop, room)}px`);
    }
    for (const [type, listener] of Object.entries(listeners)) document.addEventListener(type, listener as EventListener, true);
    return () => {
      for (const [type, listener] of Object.entries(listeners)) document.removeEventListener(type, listener as EventListener, true);
    };
  }, []);

  return (
    <div class="alert" role="alertdialog" aria-label="Notification" ref={banner} data-alert>
      <style>{styles}</style>
      <button type="button" class="alert-open" onClick={open}>
        <span class="alert-icon">{icons.app}</span>
        <span class="alert-text">
          <b>{alert.title}</b> <span class="alert-when">now</span> <span class="alert-body">{alert.body}</span>
        </span>
      </button>
      <button type="button" class="alert-close" aria-label="Dismiss" onClick={dismiss}>
        {icons.close}
      </button>
    </div>
  );
}
