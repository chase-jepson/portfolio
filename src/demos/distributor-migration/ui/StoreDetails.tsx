import { Fragment } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Button } from '../../kit/Button';
import { WizardDialog } from '../../migration-wizard/WizardDialog';
import type { PlanRow, StorePlan } from '../logic/plan';
import { isBlocked, type Problem, type Review } from '../logic/review';
import type { Action, Store } from '../logic/types';
import './details.css';

const ACTIONS: Readonly<Record<Action, string>> = { create: 'Create', update: 'Update', unchanged: 'Unchanged' };
const EMPTY = 'None';
const NO_VALUE = '—';

function PlanTable({ rows, name }: { rows: readonly PlanRow[]; name: string }) {
  return (
    <div class="dm-plan k-scroll" role="region" aria-label={`Plan for ${name}`} tabIndex={0}>
      <table class="dm-table">
        <thead><tr>{['Distributor', 'Action', 'Resolved ID', 'Changed fields', 'License numbers'].map((head) => <th key={head} scope="col">{head}</th>)}</tr></thead>
        <tbody>
          {rows.map(({ line, name: distributor, action, before, changed, licenses }) => {
            const fields = [...changed, ...licenses.filter((license) => license.action === 'update').flatMap((license) => license.changed.map((field) => `License ${license.slot} ${field}`))];
            return (
              <tr key={line}>
                <td class="is-name">{distributor}</td>
                <td data-label="Action">{ACTIONS[action]}</td>
                <td data-label="Resolved ID">{before?.id ?? 'New'}</td>
                <td data-label="Changed fields">{fields.join(', ') || EMPTY}</td>
                <td data-label="License numbers">{licenses.map(({ number }) => number).join(', ') || EMPTY}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

interface SummaryRowProps {
  store: Store;
  plan: StorePlan;
  isChecking: boolean;
  isOpen: boolean;
  onToggle: () => void;
}

function SummaryRow({ store, plan, isChecking, isOpen, onToggle }: SummaryRowProps) {
  const counts = [
    ['Create', plan.counts.create], ['Update', plan.counts.update], ['Unchanged', plan.counts.unchanged],
    ['Warnings', plan.warnings.length], ['Errors', plan.errors.length],
  ] as const;
  const status = isChecking ? 'Checking' : isBlocked(plan) ? 'Preflight blocked' : 'Ready';
  const look = { Checking: undefined, 'Preflight blocked': 'is-bad', Ready: 'is-good' }[status];
  return (
    <Fragment>
      <tr>
        <td class="is-name">{store.name}</td>
        <td class="is-status"><span class={look}>{status}</span></td>
        {counts.map(([label, count]) => <td key={label} class="is-count" data-label={label}>{isChecking ? NO_VALUE : count}</td>)}
        <td class="is-end">
          <Button look="outline" size="small" disabled={isChecking} aria-expanded={isOpen} aria-label={`${isOpen ? 'Hide' : 'View'} Details of ${store.name}`} onClick={onToggle}>
            {isOpen ? 'Hide Details' : 'View Details'}
          </Button>
        </td>
      </tr>
      {isOpen && <tr class="is-open"><td colSpan={8}><PlanTable rows={plan.rows} name={store.name} /></td></tr>}
    </Fragment>
  );
}

const HEADS = ['Store', 'Source Row', 'Distributor', 'Field', 'Value', 'Problem', 'Fix', 'Action'];

function Problems({ problems, onAdd }: { problems: readonly Problem[]; onAdd: (problem: Problem) => void }) {
  return (
    <section class="dm-problems" aria-labelledby="dm-problems">
      <h3 id="dm-problems" class="wz-h">Problems</h3>
      <div class="dm-frame">
        <table class="dm-table" aria-label="Store problems">
          <thead><tr>{HEADS.map((head) => <th key={head} scope="col">{head}</th>)}</tr></thead>
          <tbody>
            {problems.map((problem) => {
              const { kind, store, line, name, column, value, text, fix, missingTerm } = problem;
              return (
                <tr key={`${store.id} ${line} ${column.key} ${text}`} class={`is-${kind}`}>
                  <td data-label="Store">{store.name}</td>
                  <td data-label="Source Row">{line}</td>
                  <td data-label="Distributor">{name}</td>
                  <td data-label="Field">{column.field}</td>
                  <td data-label="Value">{value || '(blank)'}</td>
                  <td class="is-problem" data-label="Problem">{text}</td>
                  <td data-label="Fix">{fix}</td>
                  <td class={missingTerm ? 'is-end' : 'is-end is-none'}>
                    {missingTerm && <Button look="outline" size="small" onClick={() => onAdd(problem)}>Add to {store.name}</Button>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

interface StoreDetailsProps {
  isOpen: boolean;
  onClose: () => void;
  stores: readonly Store[];
  review: Review;
  checked: number;
  onAdd: (problem: Problem) => void;
}

export function StoreDetails({ isOpen, onClose, stores, review, checked, onAdd }: StoreDetailsProps) {
  const [openId, setOpenId] = useState<string>();
  const top = useRef<HTMLParagraphElement>(null);
  const ready = review.plans.slice(0, checked).filter((plan) => !isBlocked(plan)).length;
  const terms = stores.map((store) => store.terms.length).join();
  useEffect(() => {
    if (!isOpen) return;
    const frame = requestAnimationFrame(() => {
      if (document.activeElement !== document.body) return;
      top.current!.focus({ preventScroll: true });
      top.current!.closest('dialog')!.scrollTop = 0;
    });
    return () => cancelAnimationFrame(frame);
  }, [terms]);

  return (
    <WizardDialog isOpen={isOpen} onClose={onClose} title="Store Details" isWide hasCloseMark>
      <p ref={top} class="dm-ready" tabIndex={-1} role="status">{ready} of {stores.length} selected stores ready</p>
      <div class="dm-frame">
        <table class="dm-table dm-summary" aria-label="Store readiness summary">
          <thead><tr>{['Store', 'Status', 'Create', 'Update', 'Unchanged', 'Warnings', 'Errors', 'Details'].map((head) => <th key={head} scope="col">{head}</th>)}</tr></thead>
          <tbody>
            {stores.map((store, index) => (
              <SummaryRow
                key={store.id}
                store={store}
                plan={review.plans[index]!}
                isChecking={index >= checked}
                isOpen={openId === store.id}
                onToggle={() => setOpenId(openId === store.id ? undefined : store.id)}
              />
            ))}
          </tbody>
        </table>
      </div>
      {review.problems.length > 0 && checked >= stores.length && <Problems problems={review.problems} onAdd={onAdd} />}
    </WizardDialog>
  );
}
