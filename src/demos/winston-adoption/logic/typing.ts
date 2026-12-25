export const MS_PER_CHARACTER = 16;

export function charactersAt(elapsedMs: number, length: number, msPerCharacter = MS_PER_CHARACTER): number {
  if (elapsedMs <= 0) return 0;
  return Math.min(length, Math.floor(elapsedMs / msPerCharacter));
}
