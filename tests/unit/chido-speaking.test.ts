import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  HARD_LIMIT_MS,
  SILENCE_AFTER_MS,
  SILENCE_BEFORE_MS,
  START_LIMIT_MS,
  createListener,
  matchesSpoken,
  type ListenResult,
} from '../../src/demos/chido/lib/speaking.ts';

describe('matchesSpoken', () => {
  test.each([
    ['¿Qué onda?', 'que onda guey'],
    ['chido', 'Chido'],
    ['chido', '¡Qué chido!'],
    ['güey', 'guey'],
    ['Órale', 'orale.'],
    ['¿Cuánto cuesta?', '  cuanto   cuesta  '],
    ['mañana', 'MANANA'],
    ['Está bien', 'esta bien'],
  ])('%s matches "%s"', (target, heard) => {
    expect(matchesSpoken(target, heard)).toBe(true);
  });

  test.each([
    ['chido', 'padre'],
    ['¿Qué onda?', 'onda'],
    ['¿Qué onda?', 'onda que'],
    ['chido', ''],
    ['chido', '   '],
    ['chido', '¿?'],
    ['¿?', ''],
    ['¿?', 'chido'],
  ])('%s does not match "%s"', (target, heard) => {
    expect(matchesSpoken(target, heard)).toBe(false);
  });
});

type Handler<E = unknown> = ((event: E) => void) | null;
class FakeRecognition {
  static made: FakeRecognition[] = [];
  static onStart: (self: FakeRecognition) => void = (self) => self.onstart?.({});
  lang = '';
  continuous = false;
  interimResults = false;
  maxAlternatives = 0;
  onstart: Handler = null;
  onresult: Handler<{ results: { transcript: string }[][] }> = null;
  onerror: Handler<{ error: string }> = null;
  onend: Handler = null;
  isOn = false;
  constructor() {
    FakeRecognition.made.push(this);
  }
  start() {
    this.isOn = true;
    FakeRecognition.onStart(this);
  }
  stop() {
    this.abort();
  }
  abort() {
    if (!this.isOn) return;
    this.isOn = false;
    this.onerror?.({ error: 'aborted' });
    this.onend?.({});
  }
  hear(...parts: string[]) {
    this.onresult?.({ results: parts.map((transcript) => [{ transcript }]) });
  }
  fail(error: string) {
    this.isOn = false;
    this.onerror?.({ error });
    this.onend?.({});
  }
  end() {
    this.isOn = false;
    this.onend?.({});
  }
}

const win = (over: object = { SpeechRecognition: FakeRecognition }) => over as unknown as Window;

function listen() {
  const listener = createListener(win())!;
  const results: ListenResult[] = [];
  const partials: string[] = [];
  let starts = 0;
  void listener.listen((text) => partials.push(text), () => (starts += 1)).then((result) => results.push(result));
  return { listener, results, partials, starts: () => starts, mic: FakeRecognition.made.at(-1)! };
}
const flush = () => vi.advanceTimersByTimeAsync(0);
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers();
  FakeRecognition.made = [];
  FakeRecognition.onStart = (self) => self.onstart?.({});
});
afterEach(() => vi.useRealTimers());

describe('createListener', () => {
  test('is null in a browser that can’t listen', () => {
    expect(createListener(win({}))).toBeNull();
  });

  test('works with the prefixed name too', () => {
    expect(createListener(win({ webkitSpeechRecognition: FakeRecognition }))).not.toBeNull();
  });

  test('touches nothing until someone listens', () => {
    createListener(win());
    expect(FakeRecognition.made).toEqual([]);
  });

  test('listens in Mexican Spanish and reports what it hears on the way', async () => {
    const { mic, partials, results, starts } = listen();
    expect(starts()).toBe(1);
    expect(mic).toMatchObject({ lang: 'es-MX', interimResults: true, continuous: true });
    mic.hear('qué');
    mic.hear('qué onda ', 'güey');
    mic.hear('qué onda', 'güey');
    expect(partials).toEqual(['qué', 'qué onda güey', 'qué onda güey']);
    await wait(SILENCE_AFTER_MS);
    expect(results).toEqual([{ kind: 'heard', text: 'qué onda güey' }]);
    expect(mic.isOn).toBe(false);
  });

  test('1.2 s of silence after speech ends it, and more speech starts the wait again', async () => {
    const { mic, results } = listen();
    mic.hear('qué');
    await wait(SILENCE_AFTER_MS - 1);
    expect(results).toEqual([]);
    mic.hear('qué onda');
    await wait(SILENCE_AFTER_MS - 1);
    expect(results).toEqual([]);
    await wait(1);
    expect(results).toEqual([{ kind: 'heard', text: 'qué onda' }]);
  });

  test('3 s without any speech is silence', async () => {
    const { mic, results } = listen();
    await wait(SILENCE_BEFORE_MS - 1);
    expect(results).toEqual([]);
    await wait(1);
    expect(results).toEqual([{ kind: 'silence' }]);
    expect(mic.isOn).toBe(false);
  });

  test('a result with no words is not speech', async () => {
    const { mic, results, partials } = listen();
    mic.hear('  ');
    await wait(SILENCE_BEFORE_MS);
    expect(results).toEqual([{ kind: 'silence' }]);
    expect(partials).toEqual([]);
  });

  test('the 3 s wait begins when the microphone is on, not while the browser asks for permission', async () => {
    FakeRecognition.onStart = () => {};
    const { mic, results, starts } = listen();
    await wait(HARD_LIMIT_MS);
    expect(results).toEqual([]);
    expect(starts()).toBe(0);
    mic.onstart?.({});
    expect(starts()).toBe(1);
    await wait(SILENCE_BEFORE_MS);
    expect(results).toEqual([{ kind: 'silence' }]);
  });

  test('a browser that never starts and never answers fails in the end', async () => {
    FakeRecognition.onStart = () => {};
    const { mic, results } = listen();
    await wait(START_LIMIT_MS);
    expect(results).toEqual([{ kind: 'failed' }]);
    expect(mic.isOn).toBe(false);
  });

  test('someone who never stops talking is cut off after 12 s', async () => {
    const { mic, results } = listen();
    for (let ms = 0; ms < HARD_LIMIT_MS - 500; ms += 500) {
      await wait(500);
      mic.hear('bla');
    }
    expect(results).toEqual([]);
    await wait(500);
    expect(results).toEqual([{ kind: 'heard', text: 'bla' }]);
    expect(mic.isOn).toBe(false);
  });

  test.each<[string, ListenResult['kind']]>([
    ['not-allowed', 'blocked'],
    ['service-not-allowed', 'blocked'],
    ['network', 'failed'],
    ['audio-capture', 'failed'],
    ['language-not-supported', 'failed'],
    ['no-speech', 'silence'],
  ])('the error %s means %s', async (error, kind) => {
    const { mic, results } = listen();
    mic.fail(error);
    await flush();
    expect(results).toEqual([{ kind }]);
  });

  test('words that came before a lost connection still count', async () => {
    const { mic, results } = listen();
    mic.hear('chido');
    mic.fail('network');
    await flush();
    expect(results).toEqual([{ kind: 'heard', text: 'chido' }]);
  });

  test('a browser that ends by itself gives what it heard, or silence', async () => {
    const first = listen();
    first.mic.hear('chido');
    first.mic.end();
    const second = listen();
    second.mic.end();
    await flush();
    expect(first.results).toEqual([{ kind: 'heard', text: 'chido' }]);
    expect(second.results).toEqual([{ kind: 'silence' }]);
  });

  test('stop() ends it once, whatever comes later', async () => {
    const { listener, mic, results, partials } = listen();
    mic.hear('chido');
    listener.stop();
    listener.stop();
    expect(mic.isOn).toBe(false);
    mic.hear('chido y más');
    mic.end();
    await wait(HARD_LIMIT_MS + START_LIMIT_MS);
    expect(results).toEqual([{ kind: 'heard', text: 'chido' }]);
    expect(partials).toEqual(['chido']);
  });

  test('stop() before anything is on is safe', () => {
    expect(() => createListener(win())!.stop()).not.toThrow();
  });

  test('listening again ends the first try, so only one microphone is ever on', async () => {
    const first = listen();
    const results: ListenResult[] = [];
    void first.listener.listen(() => {}).then((result) => results.push(result));
    const [one, two] = FakeRecognition.made;
    expect([one.isOn, two.isOn]).toEqual([false, true]);
    two.hear('órale');
    await wait(SILENCE_AFTER_MS);
    expect(first.results).toEqual([{ kind: 'silence' }]);
    expect(results).toEqual([{ kind: 'heard', text: 'órale' }]);
  });

  test('a browser that throws on start fails, and the next try can work', async () => {
    FakeRecognition.onStart = () => {
      throw new Error('InvalidStateError');
    };
    const { listener, results } = listen();
    await flush();
    expect(results).toEqual([{ kind: 'failed' }]);
    FakeRecognition.onStart = (self) => self.onstart?.({});
    const again: ListenResult[] = [];
    void listener.listen(() => {}).then((result) => again.push(result));
    FakeRecognition.made.at(-1)!.hear('chido');
    await wait(SILENCE_AFTER_MS);
    expect(again).toEqual([{ kind: 'heard', text: 'chido' }]);
  });
});
