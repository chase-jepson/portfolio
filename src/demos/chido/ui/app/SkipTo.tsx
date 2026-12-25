import { useState } from 'preact/hooks';
import { clockLabel, nextReminder } from '../../lib/reminders.ts';
import { withTimeout } from '../../lib/timeout.ts';
import { focusQuietly } from '../focus.ts';
import { Trompo } from '../Trompo.tsx';
import { CloseIcon, Line } from './app-icons.tsx';
import type { TabProps } from './tabs.ts';

let loaded: typeof import('./AlertBanner.tsx') | undefined;

export function AlertSlot({ store }: TabProps) {
  const { alert } = store;
  if (!alert || !loaded) return null;
  return <loaded.AlertBanner key={alert} store={store} alert={alert} icons={{ app: <Trompo />, close: <CloseIcon /> }} />;
}

export function SkipTo({ store }: TabProps) {
  const { profile, clock, setClock, showAlert } = store;
  const [hasFailed, setHasFailed] = useState(false);
  const next = nextReminder(profile, clock);
  if (!next) return <p class="skip-to">No reminder to skip to</p>;
  const skip = async ({ currentTarget }: MouseEvent) => {
    focusQuietly(currentTarget as HTMLElement);
    try {
      loaded ??= await withTimeout(import('./AlertBanner.tsx'));
      setHasFailed(false);
      setClock(next.time);
      showAlert(loaded.alertAt(profile, next.time)!);
    } catch (error) {
      console.error('Chido demo: the alert did not load.', error);
      setHasFailed(true);
    }
  };
  return (
    <button type="button" class="skip-to" onClick={skip}>
      <Line>
        <path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21.5h4" />
      </Line>
      {hasFailed ? 'Didn’t load. Try again' : `Skip to ${clockLabel(next.time)}`}
    </button>
  );
}
