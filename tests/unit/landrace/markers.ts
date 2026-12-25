import { PRIVATE_DATA, brokenRules, privateRules, type PrivateData, type PrivateRule } from '../helpers/private-data';

export const cat = (...parts: string[]) => parts.join('');
export const lettersOnly = (text: string) => text.toLowerCase().replace(/[^a-z]/g, '');

export interface Words {
  platforms: readonly string[];
  markers: readonly PrivateRule[];
}
export const realWords = (data: PrivateData | null): Words => ({ platforms: data?.platforms ?? [], markers: data ? privateRules('markers', data) : [] });
export const REAL_WORDS = realWords(PRIVATE_DATA);

export function platformsIn(text: string, { platforms }: Words = REAL_WORDS): string[] {
  const letters = lettersOnly(text);
  return platforms.filter((name) => letters.includes(name)).map(() => 'platform name');
}
export const markersIn = (text: string, { markers }: Words = REAL_WORDS): string[] => brokenRules(text, markers);
