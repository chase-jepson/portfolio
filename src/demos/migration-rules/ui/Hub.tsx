import type { ComponentChildren } from 'preact';
import { Alert } from '../../kit/Alert';
import { Button } from '../../kit/Button';
import { Frame } from '../../kit/Frame';
import { IconCheck, IconSchedule } from '../../kit/icons';
import { RETAILER, STORES } from '../data/hub';
import type { DemoState } from '../logic/state';
import { plural } from '../logic/words';
import './hub.css';

interface HubProps extends Pick<DemoState, 'hubTab' | 'isSourceDown' | 'isWarned'> {
  asking: number;
  onTab: (tab: DemoState['hubTab']) => void;
  onOpen: () => void;
  onNew: () => void;
  onDismiss: () => void;
  onDashboard: () => void;
}

function Milestone({ state }: { state: 'done' | 'current' | 'pending' }) {
  return (
    <span class={`mh-milestone is-${state}`}>
      <i>{state === 'done' ? <IconCheck /> : <IconSchedule />}</i>
      {{ done: 'Done', current: 'In progress', pending: 'Pending' }[state]}
    </span>
  );
}

function Section({ title, count, children }: { title: string; count?: number; children: ComponentChildren }) {
  return (
    <section class="mh-card">
      <h2>{title}{count !== undefined && <span class="mh-count">{count}</span>}</h2>
      {children}
    </section>
  );
}

function Table({ label, first, milestones, children }: { label: string; first: string; milestones: readonly string[]; children: ComponentChildren }) {
  return (
    <div class="mh-scroll k-scroll" role="region" aria-label={label} tabIndex={0}>
      <table>
        <thead>
          <tr>
            <th scope="col" class="is-first">{first}</th>
            <th scope="col" class="is-status">Status</th>
            {milestones.map((milestone, index) => <th key={milestone} scope="col" class={index === 0 ? 'is-wide' : 'is-narrow'}>{milestone}</th>)}
            <th scope="col" class="is-date">Last Updated</th>
            <th scope="col" class="is-end"><span class="k-hidden">Actions</span></th>
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function Overview({ asking, isSourceDown, onOpen }: Pick<HubProps, 'asking' | 'isSourceDown' | 'onOpen'>) {
  return (
    <>
      <Section title="Catalog Migrations" count={1}>
        <Table label="Catalog migrations" first="Migration" milestones={['Setup', 'Review', 'Import']}>
          <tr>
            <th scope="row">Product export</th>
            <td data-label="Status"><span class="mh-chip">Review</span><span class="mh-note">{asking === 0 ? 'Ready to import.' : `${plural(asking, 'product')} ${asking === 1 ? 'needs' : 'need'} a look.`}</span></td>
            <td data-label="Setup"><Milestone state="done" /></td>
            <td data-label="Review"><Milestone state="current" /></td>
            <td data-label="Import"><Milestone state="pending" /></td>
            <td data-label="Last Updated" class="is-small">Oct 6, 2026, 9:05 AM</td>
            <td class="is-end"><Button look="outline" size="small" onClick={onOpen}>View Migration</Button></td>
          </tr>
        </Table>
      </Section>
      <Section title="Inventory Migrations" count={isSourceDown ? undefined : STORES.length}>
        {isSourceDown ? <p class="mh-sentence">Inventory migrations are not available right now.</p> : (
          <Table label="Inventory migrations" first="Store" milestones={['Test Data Loaded', 'Metrc Synced', 'Complete']}>
            {STORES.map((store) => (
              <tr key={store}>
                <th scope="row">{store}</th>
                <td data-label="Status"><span class="mh-chip">No migration yet</span></td>
                {['Test Data Loaded', 'Metrc Synced', 'Complete'].map((name) => <td key={name} data-label={name}><Milestone state="pending" /></td>)}
                <td data-label="Last Updated" class="is-small">—</td>
                <td class="is-end" />
              </tr>
            ))}
          </Table>
        )}
      </Section>
    </>
  );
}

export function Hub({ asking, hubTab, isSourceDown, isWarned, onTab, onOpen, onNew, onDismiss, onDashboard }: HubProps) {
  const numbers: readonly { label: string; value: string; isOrange?: boolean }[] = [
    { label: 'Completed Migrations', value: '0' },
    { label: 'Open Migrations', value: '1' },
    { label: 'Current Store Inventory Complete', value: isSourceDown ? 'Unavailable' : `0 of ${STORES.length}` },
    { label: 'Needs Attention', value: '0', isOrange: true },
  ];
  return (
    <Frame tabs={[]} tab="" rail="none" badges={[]} org={RETAILER} hasOwnScroll label="Migration Hub">
      <header class="mh-head">
        <span>Migration Hub</span>
        <div>
          <Button look="outline" onClick={onDashboard}>Operations Dashboard</Button>
          <Button onClick={onNew}>New Migration</Button>
        </div>
      </header>
      <div class="mh-body k-scroll">
        {isWarned && (
          <Alert color="yellow" title="A catalog migration is already open" action={<Button look="text" size="small" onClick={onOpen}>View Migration</Button>} onDismiss={onDismiss}>
            Finish it, or open it to go on.
          </Alert>
        )}
        <section class="mh-card mh-summary">
          <div class="mh-who"><span aria-hidden="true">LV</span><h1>{RETAILER}</h1></div>
          <dl>
            {numbers.map(({ label, value, isOrange }) => <div key={label}><dt>{label}</dt><dd class={isOrange ? 'is-orange' : undefined}>{value}</dd></div>)}
          </dl>
        </section>
        <nav class="mh-tabs" aria-label="Migration Hub">
          {(['overview', 'activity'] as const).map((tab) => (
            <button key={tab} type="button" aria-current={hubTab === tab ? 'page' : undefined} onClick={() => onTab(tab)}>{tab === 'overview' ? 'Overview' : 'Activity'}</button>
          ))}
        </nav>
        {hubTab === 'overview' ? <Overview asking={asking} isSourceDown={isSourceDown} onOpen={onOpen} /> : (
          <section class="mh-card"><div class="mh-empty"><h3>No recent migration activity.</h3></div></section>
        )}
      </div>
    </Frame>
  );
}
