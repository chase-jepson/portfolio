import type { Locator } from '@playwright/test';

export const AA_TEXT = 4.5;
export const AA_MARK = 3;

export function contrastOf(locator: Locator, what: 'text' | 'placeholder' | 'mark' = 'text'): Promise<number> {
  return locator.evaluate((element, what) => {
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const rgba = (color: string) => {
      canvas.clearRect(0, 0, 1, 1);
      canvas.fillStyle = color;
      canvas.fillRect(0, 0, 1, 1);
      return [...canvas.getImageData(0, 0, 1, 1).data];
    };
    const luminance = (color: number[]) => {
      const [r, g, b] = color.map((value) => value / 255).map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    let behind: Element | null = element;
    while (behind && rgba(getComputedStyle(behind).backgroundColor)[3]! < 255) behind = behind.parentElement;
    const back = behind ? getComputedStyle(behind).backgroundColor : '#fff';
    const own = getComputedStyle(element, what === 'placeholder' ? '::placeholder' : null);
    const front = what === 'mark' ? decodeURIComponent(own.backgroundImage).match(/stroke='(#\w+)'/)![1]! : own.color;
    const [light, dark] = [luminance(rgba(front)), luminance(rgba(back))].sort((a, b) => b - a);
    return (light! + 0.05) / (dark! + 0.05);
  }, what);
}
