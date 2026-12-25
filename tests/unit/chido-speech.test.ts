import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  START_WAIT_MS,
  VOICE_WAIT_MS,
  createSpeaker,
  isMexicanSpanish,
  pickMexicanVoice,
  speakTimeoutMs,
  waitForVoices,
} from '../../src/demos/chido/lib/speech.ts';

const voice = (lang: string, name: string, localService = true) => ({ lang, name, localService });

class FakeUtterance {
  text: string;
  lang = '';
  voice: unknown = null;
  rate = 0;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  constructor(text: string) {
    this.text = text;
  }
}

function fakeSynth(voices: unknown[]) {
  const listeners = new Set<() => void>();
  const spoken: FakeUtterance[] = [];
  const calls: string[] = [];
  const synth = {
    speaking: false,
    pending: false,
    getVoices: () => voices,
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
    cancel: () => calls.push('cancel'),
    speak: (u: FakeUtterance) => {
      calls.push('speak');
      spoken.push(u);
    },
  };
  return { synth, listeners, spoken, calls, voices };
}

const makeWin = (f: ReturnType<typeof fakeSynth>) =>
  ({ speechSynthesis: f.synth, SpeechSynthesisUtterance: FakeUtterance }) as never;

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('pickMexicanVoice', () => {
  it('returns null when no voice is es-MX', () => {
    expect(
      pickMexicanVoice([voice('en-US', 'A'), voice('es-ES', 'B'), voice('es-US', 'C')]),
    ).toBeNull();
  });
  it('prefers Paulina, and normalizes es_MX', () => {
    const paulina = voice('es-MX', 'Paulina');
    expect(pickMexicanVoice([voice('es-ES', 'Monica'), voice('es_MX', 'Juan'), paulina])).toBe(
      paulina,
    );
  });
  it('prefers a local voice over a remote one', () => {
    const local = voice('es-MX', 'Local', true);
    expect(pickMexicanVoice([voice('es-MX', 'Remote', false), local])).toBe(local);
  });
  it('matches case-insensitively', () => {
    expect(isMexicanSpanish('ES-mx')).toBe(true);
    expect(isMexicanSpanish('es-419')).toBe(false);
  });
});

describe('waitForVoices', () => {
  it('resolves at once when voices exist', async () => {
    const f = fakeSynth([voice('es-MX', 'P')]);
    await expect(waitForVoices(f.synth as never)).resolves.toHaveLength(1);
  });
  it('resolves on voiceschanged and removes the listener', async () => {
    const f = fakeSynth([]);
    const p = waitForVoices(f.synth as never);
    f.voices.push(voice('es-MX', 'P'));
    [...f.listeners].forEach((fn) => fn());
    await expect(p).resolves.toHaveLength(1);
    expect(f.listeners.size).toBe(0);
  });
  it('resolves [] after the timeout when no event fires', async () => {
    const f = fakeSynth([]);
    const p = waitForVoices(f.synth as never);
    await vi.advanceTimersByTimeAsync(VOICE_WAIT_MS);
    await expect(p).resolves.toEqual([]);
    expect(f.listeners.size).toBe(0);
  });
});

describe('createSpeaker', () => {
  it('is unavailable without speechSynthesis, and speak resolves', async () => {
    const s = await createSpeaker({});
    expect(s.available).toBe(false);
    await expect(s.speak('x')).resolves.toBeUndefined();
  });
  it('is unavailable when voiceschanged never fires', async () => {
    const f = fakeSynth([]);
    const p = createSpeaker(makeWin(f));
    await vi.advanceTimersByTimeAsync(VOICE_WAIT_MS);
    expect((await p).available).toBe(false);
  });
  it('is unavailable with only non es-MX voices', async () => {
    const s = await createSpeaker(makeWin(fakeSynth([voice('es-US', 'X')])));
    expect(s.available).toBe(false);
  });

  it('speaks with es-MX, the voice, and rate 1', async () => {
    const p = voice('es-MX', 'Paulina');
    const f = fakeSynth([p]);
    const s = await createSpeaker(makeWin(f));
    expect(s.available).toBe(true);
    const done = s.speak('chido');
    expect(f.calls).toEqual(['speak']);
    const u = f.spoken[0]!;
    expect([u.text, u.lang, u.voice, u.rate]).toEqual(['chido', 'es-MX', p, 1]);
    u.onstart?.();
    u.onend?.();
    await expect(done).resolves.toBeUndefined();
  });
  it('speaks at the speed it is asked for, and waits longer for slow speech', async () => {
    const f = fakeSynth([voice('es-MX', 'P')]);
    const s = await createSpeaker(makeWin(f));
    const done = s.speak('chido', 0.75);
    expect(f.spoken[0]!.rate).toBe(0.75);
    f.spoken[0]!.onstart?.();
    let isDone = false;
    void done.then(() => (isDone = true));
    await vi.advanceTimersByTimeAsync(speakTimeoutMs('chido'));
    expect(isDone).toBe(false);
    await vi.advanceTimersByTimeAsync(speakTimeoutMs('chido', 0.75) - speakTimeoutMs('chido'));
    expect(isDone).toBe(true);
  });
  it('rejects on a real error, resolves on interrupted and canceled', async () => {
    const f = fakeSynth([voice('es-MX', 'P')]);
    const s = await createSpeaker(makeWin(f));
    const bad = s.speak('a');
    f.spoken[0]!.onerror?.({ error: 'synthesis-failed' });
    await expect(bad).rejects.toThrow('synthesis-failed');
    for (const error of ['interrupted', 'canceled']) {
      const ok = s.speak('b');
      f.spoken.at(-1)!.onerror?.({ error });
      await expect(ok).resolves.toBeUndefined();
    }
  });
  it('rejects when the browser blocks speech (not-allowed)', async () => {
    const f = fakeSynth([voice('es-MX', 'P')]);
    const s = await createSpeaker(makeWin(f));
    const p = s.speak('a');
    f.spoken[0]!.onerror?.({ error: 'not-allowed' });
    await expect(p).rejects.toThrow('not-allowed');
  });
  it('rejects when speech never starts', async () => {
    const f = fakeSynth([voice('es-MX', 'P')]);
    const s = await createSpeaker(makeWin(f));
    const p = s.speak('hola');
    const assertion = expect(p).rejects.toThrow('did not start');
    await vi.advanceTimersByTimeAsync(START_WAIT_MS);
    await assertion;
  });
  it('settles by length-based timeout when end never fires', async () => {
    const f = fakeSynth([voice('es-MX', 'P')]);
    const s = await createSpeaker(makeWin(f));
    const text = 'x'.repeat(100);
    let settled = false;
    const p = s.speak(text).then(() => (settled = true));
    f.spoken[0]!.onstart?.();
    await vi.advanceTimersByTimeAsync(speakTimeoutMs(text) - 1);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await p;
    expect(settled).toBe(true);
    expect(speakTimeoutMs('x'.repeat(100))).toBeGreaterThan(speakTimeoutMs('x'));
  });
  it('a second speak settles the first, even if the browser sends no event', async () => {
    const f = fakeSynth([voice('es-MX', 'P')]);
    const s = await createSpeaker(makeWin(f));
    const first = s.speak('uno');
    f.spoken[0]!.onstart?.();
    const second = s.speak('dos');
    await expect(first).resolves.toBeUndefined();
    f.spoken[1]!.onstart?.();
    f.spoken[1]!.onend?.();
    await expect(second).resolves.toBeUndefined();
  });
  it('cancel() settles the playing speech', async () => {
    const f = fakeSynth([voice('es-MX', 'P')]);
    const s = await createSpeaker(makeWin(f));
    const p = s.speak('uno');
    s.cancel();
    await expect(p).resolves.toBeUndefined();
  });

  it('resolves at once for empty or whitespace text, without calling the browser', async () => {
    const f = fakeSynth([voice('es-MX', 'P')]);
    const s = await createSpeaker(makeWin(f));
    await expect(s.speak('')).resolves.toBeUndefined();
    await expect(s.speak('  \n')).resolves.toBeUndefined();
    expect(f.calls).toEqual([]);
  });

  it('does not reject as blocked while the browser is still speaking or queued', async () => {
    const f = fakeSynth([voice('es-MX', 'P')]);
    const s = await createSpeaker(makeWin(f));
    f.synth.pending = true;
    const text = 'x'.repeat(60);
    let outcome = 'open';
    const p = s.speak(text).then(
      () => (outcome = 'resolved'),
      () => (outcome = 'rejected'),
    );
    await vi.advanceTimersByTimeAsync(START_WAIT_MS * 2 + 10);
    expect(outcome).toBe('open');
    await vi.advanceTimersByTimeAsync(speakTimeoutMs(text));
    await p;
    expect(outcome).toBe('resolved');
  });

  it('cancels only when busy, and speaks on the next task after a cancel', async () => {
    const f = fakeSynth([voice('es-MX', 'P')]);
    const s = await createSpeaker(makeWin(f));
    void s.speak('uno');
    expect(f.calls).toEqual(['speak']);
    f.synth.speaking = true;
    const second = s.speak('dos');
    expect(f.calls).toEqual(['speak', 'cancel']);
    await vi.advanceTimersByTimeAsync(0);
    expect(f.calls).toEqual(['speak', 'cancel', 'speak']);
    f.spoken[1]!.onstart?.();
    f.spoken[1]!.onend?.();
    await expect(second).resolves.toBeUndefined();
  });

  it('a speak replaced during the wait never reaches the browser', async () => {
    const f = fakeSynth([voice('es-MX', 'P')]);
    const s = await createSpeaker(makeWin(f));
    f.synth.speaking = true;
    const first = s.speak('uno');
    s.cancel();
    await vi.advanceTimersByTimeAsync(0);
    await expect(first).resolves.toBeUndefined();
    expect(f.calls.filter((c) => c === 'speak')).toEqual([]);
  });

  it('becomes available when an es-MX voice arrives late', async () => {
    const f = fakeSynth([]);
    const p = createSpeaker(makeWin(f));
    await vi.advanceTimersByTimeAsync(VOICE_WAIT_MS);
    const s = await p;
    const seen: boolean[] = [];
    s.onAvailabilityChange((a) => seen.push(a));
    expect(s.available).toBe(false);
    f.voices.push(voice('es-MX', 'P'));
    [...f.listeners].forEach((fn) => fn());
    expect(s.available).toBe(true);
    expect(seen).toEqual([true]);
    expect(f.listeners.size).toBe(0);
    const done = s.speak('hola');
    f.spoken[0]!.onend?.();
    await expect(done).resolves.toBeUndefined();
  });

  it('ignores late non es-MX voices, and dispose removes the listener', async () => {
    const f = fakeSynth([]);
    const p = createSpeaker(makeWin(f));
    await vi.advanceTimersByTimeAsync(VOICE_WAIT_MS);
    const s = await p;
    f.voices.push(voice('es-US', 'X'));
    [...f.listeners].forEach((fn) => fn());
    expect(s.available).toBe(false);
    s.dispose();
    expect(f.listeners.size).toBe(0);
  });
});
