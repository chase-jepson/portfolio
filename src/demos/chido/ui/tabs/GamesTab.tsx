import { useEffect, useState } from 'preact/hooks';
import { APP_STORE_URL } from '../AppStoreLink.tsx';
import { CardFace } from '../app/CardFace.tsx';
import { ScreenHeader } from '../app/ScreenHeader.tsx';
import type { TabProps } from '../app/tabs.ts';
import { Hangman } from '../games/Hangman.tsx';
import { TongueTwisters } from '../games/TongueTwisters.tsx';
import { useScreenStart } from '../games/useScreenStart.ts';
import styles from '../games/games.css?inline';
import { LinkedIcon, MouthIcon, SearchIcon, TacoIcon } from './game-icons.tsx';

type GameId = 'hangman' | 'twisters';

const GAMES = [
  { id: 'hangman', title: 'Hangman', subtitle: 'Guess the word', icon: TacoIcon },
  { id: null, title: 'Word Search', subtitle: 'Find hidden Spanish words', icon: SearchIcon },
  { id: null, title: 'Word Relations', subtitle: 'Test your word knowledge', icon: LinkedIcon },
  { id: 'twisters', title: 'Tongue Twisters', subtitle: 'Speed challenges & trabalenguas', icon: MouthIcon },
] as const;

function GameGrid({ shouldFocus, onOpen }: { shouldFocus: boolean; onOpen(id: GameId): void }) {
  const heading = useScreenStart(shouldFocus);
  return (
    <>
      <ScreenHeader title="Games" heading={heading} />
      <ul class="card-grid">
        {GAMES.map(({ id, ...face }) => (
          <li key={face.title}>
            {id === null ? (
              <a class="grid-card" href={APP_STORE_URL} target="_blank" rel="noopener">
                <CardFace {...face} />
                <span class="badge">
                  In the app <span aria-hidden="true">↗</span>
                </span>
              </a>
            ) : (
              <button type="button" class="grid-card" data-game={id} onClick={() => onOpen(id)}>
                <CardFace {...face} />
              </button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

export function GamesTab({ store }: TabProps) {
  const [game, setGame] = useState<GameId | null>(null);
  const [hasMoved, setHasMoved] = useState(false);
  const [won, setWon] = useState<ReadonlySet<string>>(new Set());
  const [lastWordId, setLastWordId] = useState<string | null>(null);
  useEffect(() => {
    setWon(new Set());
    setLastWordId(null);
  }, [store.queue.clearCount]);

  const open = (next: GameId | null) => {
    store.speech.stop();
    setHasMoved(true);
    setGame(next);
  };
  const exit = () => open(null);

  return (
    <>
      <style>{styles}</style>
      {game === null && <GameGrid shouldFocus={hasMoved} onOpen={open} />}
      {game === 'hangman' && (
        <Hangman
          store={store}
          won={won}
          lastId={lastWordId}
          onDraw={setLastWordId}
          onWin={(id) => setWon((current) => new Set([...current, id]))}
          onExit={exit}
        />
      )}
      {game === 'twisters' && <TongueTwisters store={store} onExit={exit} />}
    </>
  );
}
