import { useState } from 'preact/hooks';
import savedTwisters from '../../data/twisters.json';
import { formatClock, type Twister, type TwisterLevel } from '../../lib/twisters.ts';
import { DoneIcon } from '../app/app-icons.tsx';
import { ScreenHeader } from '../app/ScreenHeader.tsx';
import type { AppStore } from '../app/useAppStore.ts';
import { TwisterSession } from './TwisterSession.tsx';
import { useScreenStart } from './useScreenStart.ts';

const TWISTERS = savedTwisters as readonly Twister[];
const LEVEL_CLASS: Record<TwisterLevel, string> = {
  Beginner: 'badge is-beginner',
  Intermediate: 'badge',
  Advanced: 'badge is-advanced',
};

function TwisterList({ store, onPick, onExit }: { store: AppStore; onPick(twister: Twister): void; onExit(): void }) {
  const heading = useScreenStart();
  const { bestTwisterMs, finishedTwisters } = store.profile;
  return (
    <>
      <ScreenHeader title="Choose a Tongue Twister" heading={heading} back={{ label: 'Games', onClick: onExit }} />
      <ul class="twister-list">
        {TWISTERS.map((twister) => {
          const best = bestTwisterMs[twister.id];
          const isFinished = finishedTwisters.includes(twister.id);
          return (
            <li key={twister.id}>
              <button type="button" class="card" data-twister={twister.id} onClick={() => onPick(twister)}>
                <span class="twister-top">
                  <span class={LEVEL_CLASS[twister.level]}>{twister.level}</span>
                  <span class="twister-best">
                    {isFinished && <DoneIcon />}
                    {best !== undefined ? `Best: ${formatClock(best)}` : isFinished && 'Finished'}
                  </span>
                </span>
                <span class="card-title" lang="es-MX">
                  {twister.es}
                </span>
                <span class="card-subtitle">{twister.en}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {!store.canSaveProfile && (
        <p class="small" data-storage-notice>
          This browser won’t let me save your best times, so they last only until you leave.
        </p>
      )}
    </>
  );
}

export function TongueTwisters({ store, onExit }: { store: AppStore; onExit(): void }) {
  const [twister, setTwister] = useState<Twister | null>(null);
  const showList = () => {
    store.speech.stop();
    setTwister(null);
  };
  if (twister === null) return <TwisterList store={store} onPick={setTwister} onExit={onExit} />;
  return <TwisterSession twister={twister} store={store} onList={showList} onExit={onExit} />;
}
