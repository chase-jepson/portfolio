import type { RawFile } from '../logic/price-file';
import { DECEMBER, december, decemberWait, type December, type DecemberAction } from './december';
import { OCTOBER, october, type October, type OctoberAction } from './october';
import { newReleased, released, releasedWait, type Released, type ReleasedAction } from './released';

export type Version = 'october' | 'december' | 'released';

export interface Demo {
  readonly version: Version;
  readonly october: October;
  readonly december: December;
  readonly released: Released;
  readonly corrected?: RawFile;
  readonly window?: 'picker' | 'sheet';
}

export type DemoAction =
  | { on: 'october'; action: OctoberAction }
  | { on: 'december'; action: DecemberAction }
  | { on: 'released'; action: ReleasedAction }
  | { on: 'demo'; type: 'version'; version: Version }
  | { on: 'demo'; type: 'window'; window?: Demo['window'] }
  | { on: 'demo'; type: 'pick'; raw: RawFile }
  | { on: 'demo'; type: 'save-sheet'; raw: RawFile }
  | { on: 'demo'; type: 'restart' };

export const newDemo = (): Demo => ({ version: 'october', october: OCTOBER, december: DECEMBER, released: newReleased() });

function pick(demo: Demo, raw: RawFile): Demo {
  const next = { ...demo, window: undefined };
  if (demo.version === 'december') return { ...next, december: december(demo.december, { type: 'choose', raw }) };
  const type = demo.released.upload.phase === 'checked' ? 'correct' : 'choose';
  return { ...next, released: released(demo.released, { type, raw }) };
}

export function reduce(demo: Demo, step: DemoAction): Demo {
  if (step.on === 'october') return { ...demo, october: october(demo.october, step.action) };
  if (step.on === 'december') return { ...demo, december: december(demo.december, step.action) };
  if (step.on === 'released') return { ...demo, released: released(demo.released, step.action) };
  switch (step.type) {
    case 'version':
      return { ...demo, version: step.version, window: undefined };
    case 'window':
      return { ...demo, window: step.window };
    case 'pick':
      return pick(demo, step.raw);
    case 'save-sheet':
      return { ...demo, window: undefined, corrected: step.raw, released: released(demo.released, { type: 'correct', raw: step.raw }) };
    case 'restart':
      return newDemo();
  }
}

export function waitOf(demo: Demo): { key: string; ms: number; step: DemoAction } | undefined {
  const file = releasedWait(demo.released);
  if (file) return { ...file, step: { on: 'released', action: { type: 'tick' } } };
  const log = decemberWait(demo.december);
  return log && { ...log, step: { on: 'december', action: { type: 'tick' } } };
}
