import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { Button } from '../kit/Button';
import {
  IconDataUsage, IconDomain, IconFolderCopy, IconHome, IconInventory, IconLoyalty, IconPayments, IconPerson, IconSchool, IconSettings,
  IconShoppingCart, IconStorefront,
} from '../kit/icons';
import { Tooltip } from '../kit/Tooltip';
import '../kit/css/base.css';
import '../kit/css/frame.css';
import './wizard.css';
import { WizardSteps } from './WizardSteps';

const RAIL = [IconDataUsage, IconFolderCopy, IconPayments, IconShoppingCart, IconLoyalty, IconInventory, IconSchool];
const RAIL_BOTTOM = [IconHome, IconSettings];

function SideBar() {
  return (
    <div class="k-sidebar" aria-hidden="true">
      <ul>
        <li><span class="k-side-item k-side-item--picker"><IconDomain /></span></li>
        {RAIL.map((Icon, index) => <li key={index}><span class="k-side-item"><Icon /></span></li>)}
        <li><span class="k-side-item k-side-item--picker"><IconStorefront /></span></li>
      </ul>
      <ul>
        {RAIL_BOTTOM.map((Icon, index) => <li key={index}><span class="k-side-item"><Icon /></span></li>)}
      </ul>
    </div>
  );
}

export interface WizardProps {
  org: string;
  title: string;
  steps: readonly string[];
  current: number;
  onStep?: (step: number) => void;
  left?: ComponentChildren;
  right?: ComponentChildren;
  children: ComponentChildren;
}

export function Wizard({ org, title, steps, current, onStep, left, right, children }: WizardProps) {
  const body = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    body.current!.scrollTop = 0;
  }, [current]);
  const hasHadFocus = useRef(false);
  useEffect(() => {
    const note = () => {
      hasHadFocus.current = true;
    };
    document.addEventListener('focusin', note);
    return () => document.removeEventListener('focusin', note);
  }, []);
  const priorStep = useRef(current);
  useEffect(() => {
    if (priorStep.current === current) return;
    priorStep.current = current;
    const frame = requestAnimationFrame(() => {
      const isLost = document.activeElement === null || document.activeElement === document.body;
      if (isLost && hasHadFocus.current) body.current!.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [current]);

  return (
    <div class="k-app wz">
      <header class="k-topbar">
        <span class="k-wordmark">Wickerby</span>
        <div class="k-topbar__right">
          <span class="k-org">{org}</span>
          <span class="k-avatar" aria-hidden="true"><IconPerson /></span>
        </div>
      </header>
      <SideBar />
      <main class="wz-main">
        <div class="wz-head">
          <h1 class="wz-title">{title}</h1>
          <WizardSteps steps={steps} current={current} onStep={onStep} />
        </div>
        <div ref={body} class="wz-body k-scroll" tabIndex={-1}>{children}</div>
        <div class="wz-foot">
          <div>{left}</div>
          <div>{right}</div>
        </div>
      </main>
    </div>
  );
}

export function SkipRows({ label }: { label: string }) {
  return (
    <button
      type="button"
      class="wz-skip"
      onClick={(event) => {
        const body = event.currentTarget.closest('.wz-body');
        const exit = body?.parentElement?.querySelector<HTMLButtonElement>('.wz-foot button');
        if (exit?.getClientRects().length) exit.focus({ preventScroll: true });
        else {
          const end = body?.querySelector<HTMLElement>('[data-rows-end]');
          end?.focus({ preventScroll: true });
          if (body && end) body.scrollTop = body.scrollHeight;
        }
      }}
    >
      {label}
    </button>
  );
}

interface CardProps {
  title: string;
  text?: ComponentChildren;
  end?: ComponentChildren;
  children?: ComponentChildren;
}

export function WizardCard({ title, text, end, children }: CardProps) {
  const heading = (
    <div>
      <h2 class="wz-h">{title}</h2>
      {text && <p class="wz-text">{text}</p>}
    </div>
  );
  return (
    <section class="wz-card">
      {end ? <div class="wz-card__top">{heading}<div class="wz-card__end">{end}</div></div> : heading}
      {children}
    </section>
  );
}

interface NextProps {
  reason?: string;
  onClick: () => void;
  children?: ComponentChildren;
}

export function NextButton({ reason, onClick, children = 'Next' }: NextProps) {
  if (!reason) return <Button onClick={onClick}>{children}</Button>;
  return (
    <Tooltip text={reason}>
      <Button class="is-off" aria-disabled="true">{children}</Button>
    </Tooltip>
  );
}
