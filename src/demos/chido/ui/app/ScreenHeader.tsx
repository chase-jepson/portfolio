import type { ComponentChildren, RefObject } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { scrollTabToTop } from '../focus.ts';
import { BackIcon } from './app-icons.tsx';

interface Props {
  title: string;
  heading?: RefObject<HTMLHeadingElement | null>;
  back?: { label: string; onClick: () => void; isDisabled?: boolean };
  children?: ComponentChildren;
}

export function ScreenHeader({ title, heading, back, children }: Props) {
  const header = useRef<HTMLElement>(null);
  useLayoutEffect(() => scrollTabToTop(header.current), []);
  return (
    <header class={back ? 'screen-header has-back' : 'screen-header'} ref={header}>
      {back && (
        <button type="button" class="back" aria-label={back.label} disabled={back.isDisabled} onClick={back.onClick}>
          <BackIcon />
        </button>
      )}
      <h1 class="screen-title" ref={heading} tabIndex={-1}>
        {title}
      </h1>
      {children}
    </header>
  );
}
