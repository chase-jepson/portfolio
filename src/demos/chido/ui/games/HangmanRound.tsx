import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import {
  ALPHABET,
  MAX_WRONG,
  guess,
  isRevealed,
  keyState,
  letterOfKey,
  startHangman,
  type HangmanState,
  type HangmanWord,
} from '../../lib/hangman.ts';
import { ScreenHeader } from '../app/ScreenHeader.tsx';
import { useIsTabActive } from '../app/tabs.ts';
import { isDoubleClick } from '../double-click.ts';
import { focusQuietly } from '../focus.ts';
import { TacoFigure } from './TacoFigure.tsx';
import { useIsSeen } from './useIsSeen.ts';
import { useScreenStart } from './useScreenStart.ts';

export interface RoundEnd {
  isWin: boolean;
  letters: number;
  ms: number;
}

const REVEAL_MS = { won: 700, lost: 1500 };
const KEY_NOTE = { open: '', right: ', in the word', wrong: ', not in the word' };

const spokenWord = (state: HangmanState): string =>
  [...state.word].map((ch) => (isRevealed(state, ch) ? ch.toUpperCase() : 'blank')).join(', ');

function bitesLeftText(wrong: number): string {
  const left = MAX_WRONG - wrong;
  if (left === 0) return 'Only crumbs left!';
  return `${left} ${left === 1 ? 'bite' : 'bites'} left`;
}

function announcement(state: HangmanState): string {
  const last = state.guessed.at(-1);
  if (state.status === 'won') return 'You got it!';
  if (state.status === 'lost') return `Only crumbs left. The word was ${state.word}.`;
  if (last === undefined) return '';
  if (keyState(state, last) === 'right') return `Right. Word: ${spokenWord(state)}`;
  return `Wrong. ${bitesLeftText(state.wrong)}.`;
}

interface Props {
  word: HangmanWord;
  onBack(): void;
  onEnd(end: RoundEnd): void;
  onResult(): void;
}

export function HangmanRound({ word, onBack, onEnd, onResult }: Props) {
  const [state, setState] = useState(() => startHangman(word));
  const isActive = useIsTabActive();
  const isSeen = useIsSeen();
  const heading = useScreenStart(false);
  const round = useRef<HTMLDivElement>(null);
  const shownAt = useRef(0);
  const playedMs = useRef(0);
  const { status } = state;
  const isPlaying = status === 'playing';
  const letters = [...state.word];

  useLayoutEffect(() => {
    shownAt.current = performance.now();
    focusQuietly(heading.current);
  }, []);
  useLayoutEffect(() => {
    if (!isSeen || !isPlaying) return;
    const from = performance.now();
    return () => {
      playedMs.current += performance.now() - from;
    };
  }, [isSeen, isPlaying]);
  useLayoutEffect(() => {
    if (!isActive || !isPlaying) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!round.current!.closest('.tab-panel')!.contains(event.target as Node)) return;
      const letter = letterOfKey(event);
      if (letter === null) return;
      event.preventDefault();
      setState((current) => guess(current, letter));
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isActive, isPlaying]);
  useEffect(() => {
    if (status === 'playing') return;
    onEnd({ isWin: status === 'won', letters: state.guessed.length, ms: playedMs.current });
    const timer = setTimeout(onResult, REVEAL_MS[status]);
    return () => clearTimeout(timer);
  }, [status]);

  const press = (event: MouseEvent, letter: string) => {
    if (event.detail > 1 && isDoubleClick(event, shownAt.current)) return;
    setState((current) => guess(current, letter));
  };

  return (
    <>
      <ScreenHeader title="Hangman" heading={heading} back={{ label: 'Choose a category', onClick: onBack }} />
      <div class="hm-round" data-hangman={status} ref={round} tabIndex={-1}>
        <div class="card hm-figure">
          <TacoFigure wrong={state.wrong} isWon={status === 'won'} />
          <p class="taco-line">
            <span class="taco-left">{bitesLeftText(state.wrong)}</span>
            {state.guessed.length === 0 && (
              <span class="taco-hint">
                Tap<span> or type</span> a letter
              </span>
            )}
          </p>
        </div>
        <div class="hm-word">
          <p class="hm-letters" role="img" aria-label={`Word: ${spokenWord(state)}`}>
            {letters.map((ch, i) => (
              <span key={i} class={isRevealed(state, ch) ? 'is-found' : undefined}>
                {isRevealed(state, ch) && <b>{ch}</b>}
              </span>
            ))}
          </p>
          <p class="small">({letters.length} letters)</p>
        </div>
        <div class="hm-keys" role="group" aria-label="Letters">
          {ALPHABET.map((letter) => {
            const kind = keyState(state, letter);
            return (
              <button
                key={letter}
                type="button"
                data-letter={letter}
                data-state={kind}
                aria-disabled={kind !== 'open'}
                aria-label={`${letter.toUpperCase()}${KEY_NOTE[kind]}`}
                onClick={(event) => press(event, letter)}
              >
                {letter.toUpperCase()}
              </button>
            );
          })}
        </div>
        <p class="unseen" role="status">
          {announcement(state)}
        </p>
      </div>
    </>
  );
}
