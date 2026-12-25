import { readdirSync, readFileSync } from 'node:fs';
import { test as base, expect, type FrameLocator, type Locator, type Page, type Route } from '@playwright/test';
import type { Profile } from '../../../src/demos/chido/lib/profile';
import type { DemoItem } from '../../../src/demos/chido/lib/types';

export const DEMO_PATH = '/demos/chido/';
export const FRAME = 'iframe[title="Chido Güey web demo"]';
export const PAULINA = [{ lang: 'es-MX', name: 'Paulina' }];

const SCRIPT_FILES = '**/_astro/*.js';
const TOPICS_DIR = 'src/demos/chido/data/topics';

export interface Spoken {
  text: string;
  lang: string;
  rate: number;
  voice?: string;
}
export type Root = Page | FrameLocator;

export const screen = (root: Root): Locator => root.locator('.tab-panel:not([hidden])');

export async function openTab(root: Root, name: 'Lessons' | 'Scenarios' | 'Games' | 'Review' | 'Profile') {
  const tab = root.getByRole('tab', { name });
  await tab.click();
  await expect(tab).toHaveAttribute('aria-selected', 'true');
  await expect(screen(root).locator('.tab-wait')).toHaveCount(0);
}

export async function placeInTab(root: Root, selector: string) {
  return screen(root)
    .locator(selector)
    .evaluate((element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      const top = y + element.closest('.tab-panel')!.scrollTop;
      return { x: Math.round(x), y: Math.round(top), width: Math.round(width), height: Math.round(height) };
    });
}

export function overflow(root: Root): Promise<number> {
  return root.locator('html').evaluate((html) => {
    const panel = html.querySelector('.tab-panel:not([hidden])')!;
    return Math.max(html.scrollWidth - html.clientWidth, panel.scrollWidth - panel.clientWidth);
  });
}

export function topicItems(slug: string): DemoItem[] {
  return JSON.parse(readFileSync(`${TOPICS_DIR}/${slug}.json`, 'utf8')) as DemoItem[];
}

export const topicSlugs = readdirSync(TOPICS_DIR).map((file) => file.replace('.json', ''));
export const allItems = topicSlugs.flatMap(topicItems);

type Voice = { lang: string; name: string };
export type Device = Profile['device'];
export const DEVICES: readonly Device[] = ['iphone', 'ipad', 'mac'];

export type Mic = { hears: string } | 'silent' | 'blocked' | 'offline' | 'unanswered' | 'missing';
interface MicLog {
  asked: number;
  on: number;
}
const MIC_MS = 50;

function installMic(plan: { mic: Mic; delay: number; isDefault: boolean }) {
  const page = window as unknown as { __micPlan?: typeof plan; __mic?: MicLog };
  if (plan.isDefault && page.__micPlan) return;
  page.__micPlan = plan;
  const log = (page.__mic ??= { asked: 0, on: 0 });
  const { mic, delay } = plan;
  const define = (target: object, key: string, value: unknown) =>
    Object.defineProperty(target, key, { value, configurable: true, writable: true });
  class FakeRecognition {
    onstart?: () => void;
    onresult?: (event: unknown) => void;
    onerror?: (event: { error: string }) => void;
    onend?: () => void;
    private state: 'off' | 'asked' | 'on' = 'off';
    start() {
      log.asked += 1;
      this.state = 'asked';
      if (mic === 'unanswered') return;
      setTimeout(() => {
        if (this.state !== 'asked') return;
        if (mic === 'blocked') return this.fail('not-allowed');
        this.state = 'on';
        log.on += 1;
        this.onstart?.();
        setTimeout(() => {
          if (this.state !== 'on') return;
          if (mic === 'offline') this.fail('network');
          else if (typeof mic === 'object') this.onresult?.({ results: [[{ transcript: mic.hears }]] });
        }, delay);
      }, delay);
    }
    stop() {
      this.abort();
    }
    abort() {
      if (this.state !== 'off') this.fail('aborted');
    }
    private fail(error: string) {
      if (this.state === 'on') log.on -= 1;
      this.state = 'off';
      this.onerror?.({ error });
      this.onend?.();
    }
  }
  define(window, 'SpeechRecognition', undefined);
  define(window, 'webkitSpeechRecognition', mic === 'missing' ? undefined : FakeRecognition);
  if (navigator.mediaDevices) {
    define(navigator.mediaDevices, 'getUserMedia', () => {
      log.asked += 1;
      return Promise.reject(new DOMException('No microphone in tests', 'NotAllowedError'));
    });
  }
}

function silence() {
  if ('__spoken' in window) return;
  Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true, writable: true });
}

export const test = base.extend<{ quiet: void }>({
  quiet: [
    async ({ context }, use) => {
      await context.addInitScript(silence);
      await context.addInitScript(installMic, { mic: 'blocked' as Mic, delay: MIC_MS, isDefault: true });
      await use();
    },
    { auto: true },
  ],
});
export { expect };

export async function stubMicrophone(page: Page, mic: Mic) {
  await page.addInitScript(installMic, { mic, delay: MIC_MS, isDefault: false });
}
export function micLog(page: Page): Promise<MicLog> {
  return page.evaluate(() => (window as unknown as { __mic: MicLog }).__mic);
}

export async function saveProfile(page: Page, profile: Partial<Profile>) {
  await page.addInitScript((saved) => {
    if (sessionStorage.getItem('profile-seeded') !== null) return;
    sessionStorage.setItem('profile-seeded', '1');
    localStorage.setItem('chido-demo:profile:v1', saved);
  }, JSON.stringify(profile));
}

export async function stubSpeech(
  page: Page,
  voices: Voice[] | 'none',
  sound: 'plays' | 'blocked' | 'silent' | 'endless' = 'plays',
) {
  await page.addInitScript(
    ([list, outcome]) => {
      const define = (key: string, value: unknown) =>
        Object.defineProperty(window, key, { value, configurable: true, writable: true });
      const spoken: unknown[] = [];
      define('__spoken', spoken);
      if (list === 'none') {
        define('speechSynthesis', undefined);
        return;
      }
      let current = list;
      const listeners = new Set<() => void>();
      define('__setVoices', (next: typeof list) => {
        current = next;
        listeners.forEach((listener) => listener());
      });
      define(
        'SpeechSynthesisUtterance',
        class {
          constructor(public text: string) {}
        },
      );
      const synth = {
        speaking: false,
        pending: false,
        getVoices: () => current,
        addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
        removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
        cancel() {
          synth.speaking = false;
        },
        speak(u: {
          text: string;
          lang: string;
          rate: number;
          voice?: { name: string };
          onstart?: () => void;
          onend?: () => void;
          onerror?: (event: { error: string }) => void;
        }) {
          spoken.push({ text: u.text, lang: u.lang, rate: u.rate, voice: u.voice?.name });
          if (outcome === 'silent') return;
          if (outcome === 'blocked') {
            u.onerror?.({ error: 'not-allowed' });
            return;
          }
          u.onstart?.();
          synth.speaking = outcome === 'endless';
          if (!synth.speaking) u.onend?.();
        },
      };
      define('speechSynthesis', synth);
    },
    [voices, sound] as const,
  );
}

export async function setVoices(page: Page, voices: Voice[]) {
  await page.evaluate((next) => (window as unknown as { __setVoices(v: Voice[]): void }).__setVoices(next), voices);
}

export function firstItems(count: number): DemoItem[] {
  return allItems.slice(0, count);
}

export async function blockStorage(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
  });
}

export async function failSaves(page: Page, failingKey = 'chido-demo:v1') {
  await page.addInitScript((failing) => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === failing) throw new DOMException('Full', 'QuotaExceededError');
      setItem.call(this, key, value);
    };
  }, failingKey);
}

export function spokenTexts(root: Root): Promise<Spoken[]> {
  return root
    .locator('html')
    .evaluate(() => (window as unknown as { __spoken?: Spoken[] }).__spoken ?? []);
}

export async function openDemo(page: Page) {
  await page.goto(DEMO_PATH);
  await expect(page.locator('.chido')).toHaveAttribute('data-ready', 'true');
}

export async function reopen(page: Page) {
  await page.reload();
  await expect(page.locator('.chido')).toHaveAttribute('data-ready', 'true');
}

export async function openDemoInProject(page: Page): Promise<FrameLocator> {
  await page.goto('/work/chido-guey/');
  await page.locator('.demo-panel').scrollIntoViewIfNeeded();
  const frame = page.frameLocator(FRAME);
  await expect(frame.locator('.chido')).toHaveAttribute('data-ready', 'true');
  return frame;
}

export function watchErrors(page: Page) {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
  page.on('console', (message) => message.type() === 'error' && problems.push(`console: ${message.text()}`));
  return problems;
}

export async function stallScripts(page: Page): Promise<() => Promise<void>> {
  const held: Route[] = [];
  await page.route(SCRIPT_FILES, (route) => void held.push(route));
  return async () => {
    await Promise.all(held.map((route) => route.continue()));
    await page.unroute(SCRIPT_FILES);
  };
}
