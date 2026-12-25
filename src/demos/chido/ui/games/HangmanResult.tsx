import type { HangmanWord } from '../../lib/hangman.ts';
import { CloseIcon, DoneIcon } from '../app/app-icons.tsx';
import { ScreenHeader } from '../app/ScreenHeader.tsx';
import { SpeakerButton } from '../SpeakerButton.tsx';
import type { Speech } from '../useSpeech.ts';
import type { RoundEnd } from './HangmanRound.tsx';
import { useScreenStart } from './useScreenStart.ts';

function formatTime(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

interface Props {
  word: HangmanWord;
  end: RoundEnd;
  xp: number;
  speech: Speech;
  onBack(): void;
  onReplay(): void;
  onExit(): void;
}

export function HangmanResult({ word, end, xp, speech, onBack, onReplay, onExit }: Props) {
  const heading = useScreenStart();
  const { isWin, letters, ms } = end;
  const es = word.es.toLocaleLowerCase('es-MX');
  const stats = [
    { label: 'Letters Guessed', value: letters },
    { label: 'Time', value: formatTime(ms) },
    { label: 'XP Earned', value: xp > 0 ? `+${xp} XP` : '—' },
  ];

  return (
    <>
      <ScreenHeader title="Hangman" back={{ label: 'Choose a category', onClick: onBack }} />
      <div class="game-end" data-hangman-result={isWin ? 'won' : 'lost'}>
        <span class={isWin ? 'end-mark is-good' : 'end-mark is-bad'}>{isWin ? <DoneIcon /> : <CloseIcon />}</span>
        <h2 ref={heading} tabIndex={-1}>
          {isWin ? 'Word Complete!' : 'Game Over'}
        </h2>
        <dl class="card end-stats">
          {stats.map(({ label, value }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd class="number">{value}</dd>
            </div>
          ))}
        </dl>
        <div class="end-word">
          <p>
            <strong lang="es-MX">{es}</strong>
          </p>
          <SpeakerButton text={word.es} speech={speech} />
        </div>
        <p class="end-meaning">
          {isWin ? (
            word.en
          ) : (
            <>
              The word was <span lang="es-MX">{es}</span> — {word.en}
            </>
          )}
        </p>
        <div class="end-actions">
          <button type="button" class="primary" onClick={onReplay}>
            Play Again
          </button>
          <button type="button" class="secondary" onClick={onExit}>
            Back to Games
          </button>
        </div>
      </div>
    </>
  );
}
