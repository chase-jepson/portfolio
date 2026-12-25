import type { CSSProperties, ReactElement, ReactNode } from 'react';
import { timeText } from './controls';
import { CaptionsIcon, ExitFullScreenIcon, FullScreenIcon, MutedIcon, PauseIcon, PlayIcon, SoundIcon, SpeedIcon } from './icons';
import type { Player } from './use-player';

const ROUND = 'inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full';
const PLAIN = 'border border-border-active bg-bg-base text-text-primary hover:border-border-strong';
const PILL =
  'inline-flex h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-1.5 text-xs font-medium tracking-wider tabular-nums @lg:px-3.5';
const PILL_ICON = 'hidden size-3.5 @lg:block';
const pillLook = (isLit: boolean) =>
  isLit ? 'border-mint bg-mint/10 text-mint' : 'border-border-active bg-bg-base text-text-muted hover:border-border-strong';

function RoundButton(props: { label: string; hint: string; onClick: () => void; isOff?: boolean; className?: string; children: ReactNode }): ReactElement {
  const { label, hint, onClick, isOff = false, className = '', children } = props;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={`${label} (${hint})`}
      disabled={isOff}
      className={`${ROUND} ${PLAIN} disabled:cursor-default disabled:text-text-muted ${className}`}
    >
      {children}
    </button>
  );
}

function SeekBar({ player }: { player: Player }): ReactElement {
  const { time, duration, seek, seekByKey } = player;
  return (
    <input
      type="range"
      aria-label="Seek"
      aria-valuetext={`${timeText(time)} of ${timeText(duration)}`}
      min={0}
      max={duration}
      step="any"
      value={time}
      onInput={(event) => seek(event.currentTarget.valueAsNumber)}
      onKeyDown={(event) => {
        if (seekByKey(event.key)) event.preventDefault();
      }}
      style={{ '--played': `${(time / duration) * 100}%` } as CSSProperties}
      className="seek mx-2 h-6 min-w-0 flex-auto basis-[calc(100%-6.5rem)] max-sm:portrait:h-11 @lg:mx-0 @lg:basis-full"
    />
  );
}

export function ControlBar({ player }: { player: Player }): ReactElement {
  const { isOn, isMuted, hasCaptions, speed, isFullScreen, canFillScreen, time, duration, act } = player;
  return (
    <div className="@container border-t border-border bg-bg-elevated">
      <div data-controls className="flex flex-wrap items-center justify-between gap-x-1 px-1 pb-1.5 @lg:justify-start @lg:gap-x-2 @lg:px-3 @lg:pt-0.5 @lg:pb-2">
        <SeekBar player={player} />
        <p className="mr-2 min-w-9 text-right text-xs leading-4 whitespace-nowrap text-text-muted tabular-nums @lg:order-1 @lg:mr-1 @lg:ml-auto">
          <span className="sr-only tracking-wider uppercase @lg:not-sr-only">Time remaining: </span>
          {timeText(Math.ceil(duration - time))}
        </p>
        <button
          ref={player.playButton}
          type="button"
          onClick={player.press}
          aria-label={isOn ? 'Pause' : 'Play'}
          title={`${isOn ? 'Pause' : 'Play'} (Space)`}
          className={`${ROUND} bg-mint text-bg-base hover:bg-mint/90`}
        >
          {isOn ? <PauseIcon /> : <PlayIcon />}
        </button>
        <RoundButton label={isMuted ? 'Unmute' : 'Mute'} hint="M" onClick={() => act('mute')}>
          {isMuted ? <MutedIcon /> : <SoundIcon />}
        </RoundButton>
        <button type="button" onClick={() => act('captions')} aria-pressed={hasCaptions} title="Captions (C)" className={`${PILL} ${pillLook(hasCaptions)}`}>
          <CaptionsIcon className={PILL_ICON} />
          CC<span className="sr-only"> captions</span>
        </button>
        <button type="button" onClick={player.changeSpeed} title="Playback speed" className={`${PILL} @lg:min-w-23 ${pillLook(speed !== 1)}`}>
          <SpeedIcon className={PILL_ICON} />
          <span className="sr-only">Playback speed: </span>
          {speed}x
        </button>
        <RoundButton
          label={isFullScreen ? 'Exit full screen' : 'Full screen'}
          hint="F"
          onClick={() => act('fullScreen')}
          isOff={!canFillScreen}
          className="@lg:order-2"
        >
          {isFullScreen ? <ExitFullScreenIcon /> : <FullScreenIcon />}
        </RoundButton>
      </div>
    </div>
  );
}
