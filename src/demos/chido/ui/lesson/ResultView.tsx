import { useEffect, useRef } from 'preact/hooks';
import { cheerFor, resultMessage, resultTitle, type Outcome } from '../../lib/result-copy.ts';
import { isPass, scorePercent, type SessionState } from '../../lib/session-state.ts';
import type { DemoItem } from '../../lib/types.ts';
import { APP_LESSONS, AppStoreLink } from '../AppStoreLink.tsx';
import { DoneIcon, RepeatIcon, RetryIcon } from '../app/app-icons.tsx';
import { ScreenHeader } from '../app/ScreenHeader.tsx';
import { focusQuietly } from '../focus.ts';
import type { Run } from '../run.ts';
import { Trompo } from '../Trompo.tsx';
import { useClickGuard } from './useClickGuard.ts';

interface Props {
  run: Run;
  final: SessionState;
  bonus: DemoItem | null;
  isBusy: boolean;
  homeLabel: string;
  onReplay?: () => void;
  onHome: () => void;
  onReview: () => void;
}

export function ResultView({ run, final, bonus, isBusy, homeLabel, onReplay, onHome, onReview }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => focusQuietly(heading.current), []);
  const guardClick = useClickGuard(null);
  const percent = scorePercent(final);
  const isPassed = isPass(percent);
  const { mode, items, teachesName } = run;
  const { missed } = final;
  const outcome: Outcome = { mode, items, teachesName, missed, percent, hasBonus: bonus !== null };
  const cheer = cheerFor(outcome);
  const message = resultMessage(outcome);
  const isReplayFirst = onReplay !== undefined && !isPassed;

  return (
    <div class={isPassed ? 'result is-passed' : 'result'} data-result onClickCapture={guardClick}>
      <ScreenHeader title={run.title} />
      <div class="result-mark">
        <Trompo />
        <span>{isPassed ? <DoneIcon /> : <RetryIcon />}</span>
      </div>
      <h2 ref={heading} tabIndex={-1}>
        {resultTitle(outcome)} <span class="score number">{percent}%</span>
      </h2>
      <p class="cheer">
        <strong lang="es-MX">{cheer.es}</strong> <span>{cheer.en}</span>
      </p>
      {mode === 'lesson' && (missed.size > 0 || bonus) ? (
        <button type="button" class="nudge" onClick={onReview}>
          <RepeatIcon />
          <span>
            {message}
            {bonus && (
              <span class="bonus" data-bonus>
                <strong lang="es-MX">{bonus.es}</strong> {bonus.en}
              </span>
            )}
          </span>
          <span class="nudge-go">Open Review</span>
        </button>
      ) : (
        <p>{message}</p>
      )}
      <div class={isReplayFirst ? 'result-actions is-replay-first' : 'result-actions'}>
        <button type="button" class={isReplayFirst ? 'secondary' : 'primary'} disabled={isBusy} onClick={onHome}>
          {homeLabel}
        </button>
        {onReplay && (
          <button type="button" class={isReplayFirst ? 'primary' : 'secondary'} disabled={isBusy} onClick={onReplay}>
            Play another round
          </button>
        )}
      </div>
      <p class="pitch">
        The full app has {APP_LESSONS}. <AppStoreLink label="Get it on the App Store" />
      </p>
    </div>
  );
}
