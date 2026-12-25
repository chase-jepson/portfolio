export type PauseReason = 'reduced-motion' | 'visitor' | 'example' | 'keyboard' | 'hidden' | 'off-screen';

const ORDER: readonly PauseReason[] = ['reduced-motion', 'visitor', 'example', 'keyboard', 'hidden', 'off-screen'];

const WORDS: Record<PauseReason, string> = {
  'reduced-motion': 'Not rotating: your device asks for less motion.',
  visitor: 'Paused.',
  example: 'Paused while the example is open.',
  keyboard: 'Paused while you use the keyboard in the banner.',
  hidden: 'Paused while this tab is hidden.',
  'off-screen': 'Paused while the banner is off screen.',
};

export const isPaused = (reasons: readonly PauseReason[]): boolean => reasons.length > 0;

export function withReason(reasons: readonly PauseReason[], reason: PauseReason, isOn: boolean): PauseReason[] {
  const others = reasons.filter((each) => each !== reason);
  return isOn ? [...others, reason] : others;
}

export function statusLine(reasons: readonly PauseReason[], index: number, seconds: number): string {
  const reason = ORDER.find((each) => reasons.includes(each));
  if (reason) return WORDS[reason];
  return `Slide ${index + 1}. It stays ${seconds} seconds.`;
}
