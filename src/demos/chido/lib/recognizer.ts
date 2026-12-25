export function findRecognizer<T>(win: Window): T | undefined {
  const { SpeechRecognition, webkitSpeechRecognition } = win as unknown as Record<string, T | undefined>;
  return SpeechRecognition ?? webkitSpeechRecognition;
}
