import { readFileSync } from 'node:fs';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { afterAll, expect, test, vi } from 'vitest';
import UseAiPreview from '../../src/components/previews/UseAiPreview.astro';
import { simulate90 } from '../../src/components/previews/use-ai-scene';
import { defaultConfig } from '../../src/demos/use-ai/shim/fixture';
import type { WindowDTO } from '../../src/demos/use-ai/shim/types';

type AppFunctions = {
  formatTokens(count?: number): string;
  countdown(iso: string): string;
  stateClass(percent: number): string;
  sparkline(days: number[]): { bars: { style: { height: string } }[] };
};
const script = readFileSync('public/demos/use-ai/vendor/main.js', 'utf8');
const sourceOf = (name: string) => script.match(new RegExp(`^function ${name}\\([\\s\\S]*?\\n}`, 'm'))![0];
const names = ['formatTokens', 'countdown', 'stateClass', 'sparkline'];
const app = new Function(`
  const el = () => ({ style: {}, bars: [], appendChild(bar) { this.bars.push(bar); } });
  ${names.map(sourceOf).join('\n')}
  return { ${names.join(', ')} };
`)() as AppFunctions;

const { before, after, alert } = await simulate90();
const now = vi.spyOn(Date, 'now').mockReturnValue(Date.parse(after.fetchedAt!));
afterAll(() => now.mockRestore());

const rendered = await (await AstroContainer.create()).renderToString(UseAiPreview);
const html = rendered.replace(/ data-astro-cid-\w+/g, '').replaceAll('\u00a0', ' ');
const all = (pattern: RegExp) => [...html.matchAll(pattern)].map(([, value]) => value!);

const total = ({ tokensIn, tokensOut }: WindowDTO) => tokensIn! + tokensOut!;
const pair = ({ tokensIn, tokensOut }: WindowDTO) => `${app.formatTokens(tokensIn)} / ${app.formatTokens(tokensOut)}`;
const heights = (days: number[]) => app.sparkline(days).bars.map(({ style }) => parseInt(style.height, 10));

test('the home page preview writes the demo’s account the way the app does', () => {
  expect(all(/<div class="header">.*?<b>([^<]*)/g)).toEqual([after.label]);
  expect(all(/class="chip">([^<]*)/g)).toEqual([after.plan]);
  expect(all(/class="(?:old|new|week)">([^<]*)/g)).toEqual([before.session!, after.session!, after.weekly!].map(pair));
  expect(all(/class="resets">([^<]*)/g)).toEqual(
    [after.session!, after.weekly!].map(({ resetsAt }) => `resets in ${app.countdown(resetsAt)}`),
  );
  expect(all(/--(?:from|to|week):(\d+)/g).map(Number)).toEqual(
    [before.session!, after.session!, after.weekly!].map(({ percent }) => percent),
  );
  expect(all(/<p>([^<]*)<\/p>/g)).toEqual([alert]);
});

test('its sparkline is the app’s, before and after', () => {
  const shown = all(/--index:\d+;--was:[\d.]+;height:(\d+)px/g).map(Number);
  expect(shown).toEqual(heights(after.spark!));
  const old = all(/--was:([\d.]+)/g).map((was, day) => Math.round(Number(was) * shown[day]!));
  expect(old).toEqual(heights(before.spark!));
});

test('it starts with blue bars, and ends at the highest alert', () => {
  const states = [before.session!, before.weekly!, after.weekly!].map(({ percent }) => app.stateClass(percent));
  expect(states).toEqual(['state-ok', 'state-ok', 'state-ok']);
  expect(after.session!.percent).toBe(Math.max(...defaultConfig().alerts.thresholds));
  expect(app.stateClass(after.session!.percent)).toBe('state-critical');
});

test('its numbers fit together: today is the session, and the week holds it', () => {
  for (const { session, weekly, spark } of [before, after]) {
    expect(spark!.at(-1)).toBe(total(session!));
    expect(total(weekly!)).toBeGreaterThanOrEqual(total(session!));
  }
  expect(after.weekly).toEqual(before.weekly);
});
