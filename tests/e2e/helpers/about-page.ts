import type { Page } from '@playwright/test';

const SETTLE_MS = 250;

export async function scrollThrough(page: Page, atEach?: (y: number) => Promise<void>): Promise<void> {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  const step = Math.round(page.viewportSize()!.height * 0.6);
  for (let y = 0; y < height + step; y += step) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
    await page.waitForTimeout(SETTLE_MS);
    if (atEach) await atEach(y);
  }
  await page.waitForLoadState('networkidle');
}

export function textContrastProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    type Rgba = [number, number, number, number];
    const parse = (value: string): Rgba | null => {
      const rgb = /rgba?\(([^)]+)\)/.exec(value);
      if (rgb) {
        const [r, g, b, a = 1] = rgb[1]!.split(/[\s,/]+/).filter(Boolean).map(Number);
        return [r!, g!, b!, a];
      }
      const srgb = /color\(srgb ([^)]+)\)/.exec(value);
      if (srgb) {
        const [r, g, b, a = 1] = srgb[1]!.split(/[\s/]+/).filter(Boolean).map(Number);
        return [r! * 255, g! * 255, b! * 255, a];
      }
      return null;
    };
    const over = (top: Rgba, bottom: Rgba): Rgba => [
      top[0] * top[3] + bottom[0] * (1 - top[3]),
      top[1] * top[3] + bottom[1] * (1 - top[3]),
      top[2] * top[3] + bottom[2] * (1 - top[3]),
      1,
    ];
    const channel = (v: number) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    const luminance = ([r, g, b]: Rgba) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    const contrast = (a: Rgba, b: Rgba) => {
      const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (hi! + 0.05) / (lo! + 0.05);
    };
    const fades = (style: CSSStyleDeclaration, words: string[]) =>
      style.transitionProperty.split(',').some((name, i) => {
        const duration = parseFloat(style.transitionDuration.split(',')[i] ?? style.transitionDuration.split(',')[0]!);
        return duration > 0 && (name.trim() === 'all' || words.some((word) => name.includes(word)));
      });

    const bands = [...document.querySelectorAll('.band')].map((band) => band.getBoundingClientRect());
    const problems: string[] = [];
    for (const element of document.body.querySelectorAll<HTMLElement>('*')) {
      if (element.closest('script, style, noscript, template, canvas, .visually-hidden, [hidden]')) continue;
      const text = [...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent).join('').trim();
      if (!text) continue;
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      const isOnScreen = rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth;
      if (!isOnScreen || style.visibility !== 'visible' || style.display === 'none') continue;
      let opacity = 1;
      for (let e: HTMLElement | null = element; e; e = e.parentElement) opacity *= Number(getComputedStyle(e).opacity);
      if (opacity < 0.05) continue;
      const name = text.slice(0, 40);
      const layers: Rgba[] = [];
      let painter: HTMLElement | null = null;
      for (let e: HTMLElement | null = element; e; e = e.parentElement) {
        const own = getComputedStyle(e);
        if (e.matches('.band')) problems.push(`${name}: in a band of sky`);
        const color = parse(own.backgroundColor);
        if (color && color[3] > 0) {
          layers.push(color);
          painter ??= e;
          if (color[3] >= 1) break;
        }
      }
      const isOwnSurface = !!painter && !painter.matches('html, body, .part');
      const isOverBand = bands.some((band) => rect.top < band.bottom && rect.bottom > band.top);
      if (isOverBand && !isOwnSurface) problems.push(`${name}: in a band of sky`);
      const base: Rgba = parse(getComputedStyle(document.documentElement).backgroundColor) ?? [255, 255, 255, 1];
      const background = layers.reduceRight((under, layer) => over(layer, under), base);
      const ink = parse(style.color);
      if (!ink) continue;
      const ratio = contrast(over(ink, background), background);
      const size = parseFloat(style.fontSize);
      const isLarge = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      if (ratio < (isLarge ? 3 : 4.5)) problems.push(`${name}: ${ratio.toFixed(2)}`);
      if (fades(style, ['color']) || (painter && fades(getComputedStyle(painter), ['background']))) problems.push(`${name}: its colors fade`);
    }
    return problems;
  });
}
