import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AVATAR_APPROVED } from '../../src/demos/corc/avatar-flag';
import {
  connectMoods,
  followStory,
  isAvatarApproved,
  loadAvatar,
  moodFor,
  playMood,
  shouldLoadAvatar,
  stillVariant,
  type AvatarEnv,
  type Mood,
} from '../../src/demos/corc/avatar-gate';
import { createPlayer } from '../../src/demos/corc/player';
import { stateAt } from '../../src/demos/corc/reducer';
import { parseScript } from '../../src/demos/corc/script';
import scriptJson from '../../src/demos/corc/script.json';
import type { DemoState, PaneId, RotationPhase } from '../../src/demos/corc/types';

const script = parseScript(scriptJson);
const ON: AvatarEnv = {
  approved: true,
  page: 'desktop',
  reducedMotion: false,
  demoReady: true,
};
const PHONE: AvatarEnv = { ...ON, page: 'phone' };

describe('the switch', () => {
  it('is on: Chase approved the look', () => {
    expect(AVATAR_APPROVED).toBe(true);
  });

  it('is on by default, and off only for a build with PUBLIC_CORC_AVATAR_OFF=1', () => {
    expect(isAvatarApproved({})).toBe(true);
    expect(isAvatarApproved({ PUBLIC_CORC_AVATAR_OFF: '' })).toBe(true);
    expect(isAvatarApproved({ PUBLIC_CORC_AVATAR_OFF: '1' })).toBe(false);
  });
});

describe('shouldLoadAvatar', () => {
  it('is true only when every condition holds', () => {
    expect(shouldLoadAvatar(ON)).toBe(true);
  });

  it.each<[string, Partial<AvatarEnv>]>([
    ['not approved', { approved: false }],
    ['on the phone page', { page: 'phone' }],
    ['under reduced motion', { reducedMotion: true }],
    ['before the demo is ready', { demoReady: false }],
  ])('is false %s', (_, change) => {
    expect(shouldLoadAvatar({ ...ON, ...change })).toBe(false);
  });
});

describe('stillVariant', () => {
  it.each<[string, AvatarEnv, 'slot' | 'compact' | null]>([
    ['not approved', { ...ON, approved: false }, null],
    ['not approved, on the phone page', { ...PHONE, approved: false }, null],
    ['before the demo is ready', { ...ON, demoReady: false }, null],
    ['on the phone page', PHONE, 'compact'],
    ['on the desktop page', ON, 'slot'],
  ])('%s', (_, env, variant) => {
    expect(stillVariant(env)).toBe(variant);
  });
});

class FakeElement {
  readonly attributes: Record<string, string> = {};
  readonly heard: unknown[] = [];
  readonly contentWindow = { postMessage: (data: unknown) => this.heard.push(data) };
  children: FakeElement[] = [];
  parent: FakeElement | null = null;
  constructor(readonly tag: string) {}
  setAttribute(name: string, value: string) {
    this.attributes[name] = value;
  }
  append(...nodes: FakeElement[]) {
    for (const node of nodes) node.parent = this;
    this.children = [...this.children, ...nodes];
  }
  replaceChildren(...nodes: FakeElement[]) {
    this.children = [];
    this.append(...nodes);
  }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter((node) => node !== this);
  }
}

describe('loadAvatar', () => {
  let slot: FakeElement;
  let page: EventTarget;
  const start = (env: AvatarEnv, signal?: AbortSignal) =>
    loadAvatar(slot as unknown as HTMLElement, env, signal);
  const tags = () => slot.children.map((node) => node.tag);
  const frame = () => slot.children.find((node) => node.tag === 'iframe')!;
  const post = (data: unknown, source: unknown) =>
    page.dispatchEvent(Object.assign(new Event('message'), { data, source }));

  beforeEach(() => {
    vi.useFakeTimers();
    slot = new FakeElement('div');
    page = new EventTarget();
    vi.stubGlobal('window', page);
    vi.stubGlobal('document', { createElement: (tag: string) => new FakeElement(tag) });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('adds nothing when not approved', async () => {
    await expect(start({ ...ON, approved: false })).resolves.toBe('skipped');
    expect(tags()).toEqual([]);
  });

  it('adds only a 48px image on the phone page', async () => {
    await expect(start(PHONE)).resolves.toBe('skipped');
    expect(tags()).toEqual(['img']);
    expect(slot.children[0]!.attributes).toMatchObject({ width: '48', height: '48', alt: '' });
  });

  it('adds only the still image under reduced motion', async () => {
    await expect(start({ ...ON, reducedMotion: true })).resolves.toBe('skipped');
    expect(tags()).toEqual(['img']);
    expect(slot.children[0]!.attributes).toMatchObject({ width: '139', height: '100', alt: '' });
  });

  it('shows the image, and puts the avatar over it', async () => {
    const result = start(ON);
    expect(tags()).toEqual(['img', 'iframe']);
    expect(frame().attributes).toMatchObject({
      sandbox: 'allow-scripts',
      title: 'Corc avatar',
      'aria-hidden': 'true',
    });
    post('corc-avatar-ready', frame().contentWindow);
    await expect(result).resolves.toBe('loaded');
    expect(slot.attributes).toEqual({ 'data-live': 'true' });
    expect(frame().heard).toEqual(['wave']);
    connectMoods(null);
    vi.advanceTimersByTime(20_000);
    expect(tags()).toEqual(['img', 'iframe']);
  });

  it('ignores a ready message from any other window, and any other message', async () => {
    const result = start(ON);
    post('corc-avatar-ready', {});
    post('corc-avatar-ready', null);
    post('something-else', frame().contentWindow);
    expect(tags()).toEqual(['img', 'iframe']);
    vi.advanceTimersByTime(8_000);
    await expect(result).resolves.toBe('failed');
  });

  it('gives up after 8 s without a ready message: the image stays', async () => {
    const result = start(ON);
    vi.advanceTimersByTime(7_999);
    expect(tags()).toEqual(['img', 'iframe']);
    vi.advanceTimersByTime(1);
    await expect(result).resolves.toBe('failed');
    expect(tags()).toEqual(['img']);
    expect(slot.attributes).toEqual({});
  });

  it('stops waiting when the page aborts it', async () => {
    const stop = new AbortController();
    const result = start(ON, stop.signal);
    stop.abort();
    await expect(result).resolves.toBe('skipped');
    expect(tags()).toEqual(['img']);
    expect(vi.getTimerCount()).toBe(0);
  });
});

function withPhases(phases: Partial<Record<PaneId, RotationPhase>>): DemoState {
  const state = stateAt(script, [], 0);
  const panes = Object.values(state.panes).map((pane) => [
    pane.id,
    { ...pane, phase: phases[pane.id] ?? pane.phase },
  ]);
  return { ...state, panes: Object.fromEntries(panes) as DemoState['panes'] };
}

const calm = withPhases({});

function withMessage(state: DemoState, message: 'queued' | 'delivered'): DemoState {
  const [first] = stateAt(script, [], script.durationMs).messages;
  return { ...state, messages: [{ ...first!, state: message }] };
}

describe('moodFor', () => {
  it.each<[string, DemoState, DemoState, Mood | null]>([
    ['nothing changed', calm, calm, null],
    ['a new ask', calm, withPhases({ a: 'pending' }), 'notification'],
    ['the ask is answered', withPhases({ a: 'pending' }), withPhases({ a: 'awaitingSafePoint' }), 'happy'],
    ['a slow page skips a phase', withPhases({ a: 'pending' }), withPhases({ a: 'spinningUp' }), 'happy'],
    ['a rotation without an ask starts', calm, withPhases({ a: 'awaitingSafePoint' }), null],
    ['the handoff starts', withPhases({ a: 'awaitingSafePoint' }), withPhases({ a: 'requestingHandoff' }), null],
    ['a rotation finishes', withPhases({ a: 'cutover' }), withPhases({ a: 'rotated' }), 'tiny-hop'],
    ['a message arrives', withMessage(calm, 'queued'), withMessage(calm, 'delivered'), null],
  ])('%s', (_, prev, next, mood) => {
    expect(moodFor(prev, next)).toBe(mood);
  });

  it('plays one mood at a time: a new ask comes before a finished rotation', () => {
    const mood = moodFor(withPhases({ a: 'cutover' }), withPhases({ a: 'rotated', c: 'pending' }));
    expect(mood).toBe('notification');
  });
});

describe('playMood', () => {
  const heard: Mood[] = [];
  const avatar = { postMessage: (mood: Mood) => heard.push(mood) } as unknown as Window;
  beforeEach(() => heard.splice(0));
  afterEach(() => connectMoods(null));

  it('does nothing before an avatar is there, and after it has gone', () => {
    playMood('happy');
    connectMoods(avatar);
    connectMoods(null);
    playMood('happy');
    expect(heard).toEqual(['wave']);
  });

  it('an avatar that has just come waves, then plays each mood', () => {
    connectMoods(avatar);
    playMood('notification');
    playMood('happy');
    expect(heard).toEqual(['wave', 'notification', 'happy']);
  });

  it('an avatar that comes late joins a mood that still goes on, and skips one that is over', () => {
    playMood('listening');
    connectMoods(avatar);
    connectMoods(null);
    playMood('tiny-hop');
    connectMoods(avatar);
    connectMoods(null);
    playMood('rest');
    connectMoods(avatar);
    expect(heard).toEqual(['listening', 'wave', 'rest']);
  });
});

describe('followStory', () => {
  function rig() {
    let time = 0;
    let tick: (() => void) | null = null;
    const player = createPlayer({
      script,
      now: () => time,
      schedule: (cb) => {
        tick = cb;
        return () => {
          tick = null;
        };
      },
      reducedMotion: false,
    });
    const heard: [number, Mood][] = [];
    const run = (ms: number) => {
      for (let done = 0; done < ms; done += 100) {
        time += 100;
        const now = tick;
        tick = null;
        now?.();
      }
    };
    const follow = () => followStory(player, (mood) => heard.push([Math.round(player.positionMs()), mood]));
    return { player, heard, run, follow };
  }
  const names = (heard: [number, Mood][]) => heard.map(([, mood]) => mood);

  it('plays each moment of the script once, and nothing else', () => {
    const { heard, run, follow } = rig();
    follow();
    run(script.durationMs);
    const at = (phase: RotationPhase) =>
      script.events.find((event) => event.type === 'rotation' && event.phase === phase)!.atMs;
    expect(heard).toEqual([
      [at('pending'), 'notification'],
      [at('awaitingSafePoint'), 'happy'],
      [at('rotated'), 'tiny-hop'],
    ]);
  });

  it('hops once for each rotation that the visitor starts', () => {
    const { player, heard, run, follow } = rig();
    follow();
    run(3_000);
    player.triggerRotation('a');
    run(3_000);
    player.triggerRotation('c');
    run(8_000);
    expect(names(heard)).toEqual(['tiny-hop', 'tiny-hop']);
  });

  it('keeps still while the story is paused, and comes back to life after', () => {
    const { player, heard, run, follow } = rig();
    follow();
    run(5_000);
    player.pause();
    player.play();
    run(200);
    expect(names(heard)).toEqual(['rest', 'blink']);
  });

  it('waves again when the story starts over', () => {
    const { player, heard, run, follow } = rig();
    follow();
    run(18_000);
    heard.splice(0);
    player.replay();
    run(1_000);
    expect(names(heard)).toEqual(['wave']);
  });

  it('stops when told to', () => {
    const { heard, run, follow } = rig();
    const stop = follow();
    stop();
    run(script.durationMs);
    expect(heard).toEqual([]);
  });
});
