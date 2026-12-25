import { Alert } from '../../kit/Alert';
import { Button } from '../../kit/Button';
import { WizardCard } from '../../migration-wizard/Wizard';
import { isOver, planOf, runTitle, staleStores, type Run, type StoreRun } from '../logic/run';
import './import.css';

function StoreCard({ run, entry }: { run: Run; entry: StoreRun }) {
  const { status, approved, done, requests, failure } = entry;
  const isActive = status === 'Verifying' || status === 'Importing';
  return (
    <li class="dm-run">
      <div>
        <h3>{approved.name}</h3>
        <span key={status} class="dm-pill">{status}</span>
      </div>
      {isActive && <p>{`Distributor ${done.length}/${planOf(run, entry).rows.length} · Requests ${requests}`}</p>}
      {failure && <p class="is-bad">{failure.text}</p>}
    </li>
  );
}

interface ImportStepProps {
  run: Run;
  isPaused: boolean;
  canResume: boolean;
  onResume: () => void;
  onReviewStale: () => void;
  onDownload: () => void;
  onStartNew: () => void;
}

export function ImportStep({ run, canResume, isPaused, onResume, onReviewStale, onDownload, onStartNew }: ImportStepProps) {
  const isRunning = !isOver(run) && !isPaused;
  const hasFinished = run.stores.some(({ status }) => status === 'Complete' || status === 'Failed');
  return (
    <>
      <WizardCard title={runTitle(run)} text="Stores run one at a time and remain independently retryable.">
        {isRunning && (
          <div class="dm-keep">
            <Alert color="yellow" title="Keep this page open">
              <p>{canResume
                ? 'This import runs in your browser. If you reload this tab, the import picks up where it stopped. If it does not restart on its own, select Resume Import.'
                : 'Storage is unavailable. Reloading or closing this tab will lose the import.'}</p>
            </Alert>
          </div>
        )}
        <ul class="dm-runs">{run.stores.map((entry) => <StoreCard key={entry.storeId} run={run} entry={entry} />)}</ul>
      </WizardCard>
      {isPaused && (
        <section class="wz-card dm-actions">
          <p class="wz-text">This import was interrupted before it finished. Select Resume Import to continue, and keep this page open while it runs.</p>
          <Button onClick={onResume}>Resume Import</Button>
        </section>
      )}
      {hasFinished && (
        <section class="wz-card dm-actions">
          {staleStores(run).length > 0 && <Button look="text" onClick={onReviewStale}>Review Stale Stores</Button>}
          <Button look="outline" disabled={!isOver(run)} onClick={onDownload}>Download Import Results CSV</Button>
          <Button look="text" disabled={!isOver(run)} onClick={onStartNew}>Start New Import</Button>
        </section>
      )}
    </>
  );
}
