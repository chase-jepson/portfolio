import { useState } from 'preact/hooks';
import savedCategories from '../../data/hangman-words.json';
import { HANGMAN_XP, MAX_WRONG, drawWord, type HangmanCategory, type HangmanWord } from '../../lib/hangman.ts';
import { ScreenHeader } from '../app/ScreenHeader.tsx';
import type { AppStore } from '../app/useAppStore.ts';
import { ChevronIcon } from '../tabs/game-icons.tsx';
import { HangmanResult } from './HangmanResult.tsx';
import { HangmanRound, type RoundEnd } from './HangmanRound.tsx';
import { useScreenStart } from './useScreenStart.ts';

const CATEGORIES: readonly HangmanCategory[] = savedCategories;

interface Round {
  number: number;
  category: HangmanCategory;
  word: HangmanWord;
  end: (RoundEnd & { xp: number }) | null;
  isOver: boolean;
}

function CategoryList({ onPick, onExit }: { onPick(category: HangmanCategory): void; onExit(): void }) {
  const heading = useScreenStart();
  return (
    <>
      <ScreenHeader title="Choose a Category" heading={heading} back={{ label: 'Games', onClick: onExit }} />
      <p class="game-intro">
        Guess the hidden Spanish word one letter at a time. You have {MAX_WRONG} wrong guesses before the game ends.
      </p>
      <ul class="card category-list">
        {CATEGORIES.map((category) => (
          <li key={category.slug}>
            <button type="button" data-category={category.slug} onClick={() => onPick(category)}>
              <span class="card-title">{category.title}</span>
              <span class="small">{category.words.length} words</span>
              <ChevronIcon />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

interface Props {
  store: AppStore;
  won: ReadonlySet<string>;
  lastId: string | null;
  onDraw(id: string): void;
  onWin(id: string): void;
  onExit(): void;
}

export function Hangman({ store, won, lastId, onDraw, onWin, onExit }: Props) {
  const [round, setRound] = useState<Round | null>(null);

  const play = (category: HangmanCategory) => {
    store.speech.stop();
    const word = drawWord(category.words, won, lastId, Math.random);
    onDraw(word.id);
    setRound({ number: (round?.number ?? 0) + 1, category, word, end: null, isOver: false });
  };
  const showCategories = () => {
    store.speech.stop();
    setRound(null);
  };

  if (round === null) return <CategoryList onPick={play} onExit={onExit} />;

  const { word, end } = round;
  const finish = (result: RoundEnd) => {
    const points = won.has(word.id) ? HANGMAN_XP.repeat : HANGMAN_XP.first;
    const xp = result.isWin ? points : 0;
    setRound({ ...round, end: { ...result, xp } });
    if (!result.isWin) return;
    onWin(word.id);
    store.updateProfile((profile) => ({ ...profile, xp: profile.xp + xp }));
  };

  if (end !== null && round.isOver) {
    return (
      <HangmanResult
        word={word}
        end={end}
        xp={end.xp}
        speech={store.speech}
        onBack={showCategories}
        onReplay={() => play(round.category)}
        onExit={onExit}
      />
    );
  }
  return (
    <HangmanRound
      key={round.number}
      word={word}
      onBack={showCategories}
      onEnd={finish}
      onResult={() => setRound((current) => current && { ...current, isOver: true })}
    />
  );
}
