import { createRequire } from 'node:module';
import type { Page } from '@playwright/test';
import type { SpeakLog, SpeakPlan } from '../harness/speak';
import { openDemo, openTab, stubMicrophone, type Mic } from './chido';

interface Bundler {
  build(options: object): Promise<{ outputFiles: { path: string; text: string }[] }>;
}
const { build } = createRequire(createRequire(import.meta.url).resolve('tsx'))('esbuild') as Bundler;

let bundle: Promise<{ js: string; css: string }> | undefined;

async function bundleHarness() {
  const { outputFiles } = await build({
    entryPoints: ['tests/e2e/harness/speak.tsx'],
    outdir: 'unused',
    write: false,
    bundle: true,
    jsx: 'automatic',
    jsxImportSource: 'preact',
  });
  const textOf = (ending: string) => outputFiles.find(({ path }) => path.endsWith(ending))?.text ?? '';
  return { js: textOf('.js'), css: textOf('.css') };
}

export async function openSpeaking(page: Page, mic: Mic, plan: Partial<SpeakPlan> = {}) {
  bundle ??= bundleHarness();
  const { js, css } = await bundle;
  await stubMicrophone(page, mic);
  await openDemo(page);
  await openTab(page, 'Games');
  await page.evaluate(
    (given) => Object.assign(window, { __speakPlan: given, __speakLog: { results: [], skips: 0 } }),
    { target: 'qué onda', showsOutcome: false, canSkip: true, ...plan } satisfies SpeakPlan,
  );
  await page.addStyleTag({ content: `${css} .tab-body:has(#speak-harness) > :not(#speak-harness) { display: none; }` });
  await page.addScriptTag({ content: js });
}

export function speakLog(page: Page): Promise<SpeakLog> {
  return page.evaluate(() => (window as unknown as { __speakLog: SpeakLog }).__speakLog);
}
