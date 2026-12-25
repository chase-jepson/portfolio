import { describe, expect, it } from 'vitest';
import answers from '../../src/demos/corc/answers.json';
import {
  askWords,
  doneWords,
  nextNotice,
  questionReducer,
  talkingMs,
  type Notice,
  type Question,
  type QuestionEvent,
} from '../../src/demos/corc/bubble';
import { bubbleWidth, placeBubble, type Edges } from '../../src/demos/corc/bubble-place';
import { INITIAL_DESKTOP, type Box, type DesktopState } from '../../src/demos/corc/desktop';
import { createPlayer } from '../../src/demos/corc/player';
import { brokenRules, isPrivateDataMissing, privateRules } from './helpers/private-data';
import { visibleBanner } from '../../src/demos/corc/reducer';
import { shownStatus } from '../../src/demos/corc/rotation';
import { parseScript } from '../../src/demos/corc/script';
import scriptJson from '../../src/demos/corc/script.json';

const script = parseScript(scriptJson);
const PROMPT_MS = 12_000;
const APPROVAL_MS = 18_500;
const OPEN: DesktopState = INITIAL_DESKTOP;
const MINIMIZED: DesktopState = { ...INITIAL_DESKTOP, isMinimized: true, hasTouched: true };
const ASK_A: Notice = { kind: 'ask', pane: 'a', pct: 85 };

function rig(desktop: DesktopState = OPEN) {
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
  let notice: Notice = null;
  const seen: [number, Notice][] = [];
  const follow = (): void => {
    const next = nextNotice(notice, player.getState(), desktop);
    if (next !== notice) seen.push([Math.round(player.positionMs()), next]);
    notice = next;
  };
  return {
    player,
    seen,
    notice: () => notice,
    run(ms: number) {
      for (let done = 0; done < ms; done += 100) {
        time += 100;
        const now = tick;
        tick = null;
        now?.();
        follow();
      }
    },
    setDesktop(next: DesktopState) {
      desktop = next;
      follow();
    },
    phase: () => player.getState().panes.a.phase,
  };
}

describe('an ask', () => {
  it('shows at the prompt, for the pane that asks, with its context', () => {
    const r = rig();
    r.run(PROMPT_MS - 100);
    expect(r.notice()).toBeNull();
    r.run(100);
    expect(r.notice()).toEqual(ASK_A);
    expect(r.player.getState().panes.a.ctxPct).toBe(85);
  });

  it('uses the words of the app', () => {
    expect(askWords('tidy-date-parser', 85)).toBe(
      'Pane "tidy-date-parser" is almost full (85%). Rotate it to a fresh session now?',
    );
    expect(doneWords('tidy-date-parser')).toBe(
      'Pane "tidy-date-parser" rotated. A fresh session took over from the handoff.',
    );
  });

  it('stays the same object while nothing changes, so the page has nothing to do', () => {
    const r = rig();
    r.run(PROMPT_MS);
    const first = r.notice();
    r.run(1_000);
    expect(r.notice()).toBe(first);
  });

  it('goes when it is answered, wherever that happens', () => {
    const r = rig();
    r.player.waitForVisitor();
    r.run(PROMPT_MS + 500);
    r.player.triggerRotation('a');
    r.run(100);
    expect(r.notice()).toBeNull();
  });

  it('comes before the news of a finished rotation', () => {
    const r = rig(MINIMIZED);
    r.player.waitForVisitor();
    r.run(4_000);
    r.player.triggerRotation('c');
    r.run(7_000);
    expect(r.notice()).toEqual({ kind: 'done', pane: 'c' });
    r.run(1_100);
    expect(r.notice()).toEqual(ASK_A);
    r.player.triggerRotation('a');
    r.run(100);
    expect(r.notice()).toEqual({ kind: 'done', pane: 'c' });
  });
});

describe('who approves', () => {
  it('nobody touched anything: the story approves by itself, once the ask could be read', () => {
    const r = rig();
    r.run(script.durationMs);
    expect(r.seen).toEqual([[PROMPT_MS, ASK_A], [APPROVAL_MS, null]]);
    expect(r.player.getState().panes.a.generation).toBe(1);
    expect(APPROVAL_MS - PROMPT_MS - 300).toBeGreaterThanOrEqual(6_000);
  });

  it('and then every agent comes to rest before the story stops', () => {
    const r = rig();
    r.run(41_000);
    const { panes, atMs } = r.player.getState();
    for (const pane of Object.values(panes)) expect(shownStatus(pane, atMs), pane.id).toBe('idle');
    expect(r.player.endMs()).toBe(script.durationMs);
  });

  it.each([0, 5_000, 17_000])('a visitor who touched the desktop at %i ms decides', (touchedAt) => {
    const r = rig();
    r.run(touchedAt);
    r.player.waitForVisitor();
    r.run(120_000);
    expect(r.phase()).toBe('pending');
    expect(r.notice()).toEqual(ASK_A);
    expect(r.player.status()).toBe('ended');
    expect(r.player.triggerRotation('a')).toBe('started');
    r.run(8_000);
    expect(r.player.getState().panes.a.generation).toBe(1);
  });

  it('a touch after the approval changes nothing, and neither does a second touch', () => {
    const [touched, plain] = [rig(), rig()];
    for (const r of [touched, plain]) r.run(APPROVAL_MS + 1_000);
    const before = touched.player.getState();
    touched.player.waitForVisitor();
    expect(touched.player.getState()).toEqual(before);
    touched.player.waitForVisitor();
    for (const r of [touched, plain]) r.run(40_000);
    expect(touched.player.getState()).toEqual(plain.player.getState());
  });

  it('it holds for the whole visit, also after Replay', () => {
    const r = rig();
    r.run(APPROVAL_MS + 1_000);
    r.player.waitForVisitor();
    r.player.replay();
    r.run(60_000);
    expect(r.phase()).toBe('pending');
  });

  it('while it waits, the agent goes on with its task and comes to rest', () => {
    const r = rig();
    r.player.waitForVisitor();
    let quietSince = { key: '', ms: 0 };
    for (let ms = 0; ms < script.durationMs; ms += 100) {
      r.run(100);
      const state = r.player.getState();
      const { a } = state.panes;
      const sent = state.messages.filter((message) => message.from === 'a').length;
      const key = [...a.lines, sent, a.phase].join('|');
      if (key !== quietSince.key) quietSince = { key, ms: state.atMs };
      if (shownStatus(a, state.atMs) === 'working') {
        expect(state.atMs - quietSince.ms, `at ${state.atMs}`).toBeLessThanOrEqual(6_000);
      }
      if (a.phase === 'pending') expect(a.ctxPct).toBe(85);
    }
    const { panes, messages, atMs } = r.player.getState();
    expect(shownStatus(panes.a, atMs)).toBe('idle');
    expect(panes.a.lines).toContain('14 passed, 0 failed');
    expect(messages.filter((message) => message.from === 'a')).toHaveLength(2);
    expect(messages.every((message) => message.state === 'acknowledged')).toBe(true);
  });

  it.each([15_000, 21_000, 25_000, 27_000, 40_000])(
    'a rotation at %i ms, after a wait, tells the other agent about the fix once',
    (clickedAt) => {
      const r = rig();
      r.player.waitForVisitor();
      r.run(clickedAt);
      r.player.triggerRotation('a');
      r.run(60_000);
      const state = r.player.getState();
      const news = state.messages.filter((message) => message.body.startsWith('Leap-year cases fixed'));
      expect(news).toHaveLength(1);
      expect(news[0]!.state).toBe('acknowledged');
      expect(state.panes.a.generation).toBe(1);
      expect(shownStatus(state.panes.a, state.atMs)).toBe('idle');
    },
  );
});

describe('Later', () => {
  function putOff() {
    const r = rig();
    r.player.waitForVisitor();
    r.run(PROMPT_MS + 500);
    r.player.askLater('a');
    r.run(100);
    return r;
  }

  it('takes the ask out of the bubble only: the pane keeps its banner, and still waits', () => {
    const r = putOff();
    expect(r.notice()).toBeNull();
    const state = r.player.getState();
    expect(state.panes.a.phase).toBe('pending');
    expect(visibleBanner(state.panes.a, state.atMs)).toBe('Context 85% full. Rotate it to a fresh session now?');
  });

  it('never asks again for that agent, and its Rotate button still works', () => {
    const r = putOff();
    r.run(120_000);
    expect(r.seen.filter(([, notice]) => notice !== null)).toHaveLength(1);
    expect(r.phase()).toBe('pending');
    expect(r.player.triggerRotation('a')).toBe('started');
    r.run(8_000);
    expect(r.player.getState().panes.a.generation).toBe(1);
    expect(r.notice()).toBeNull();
  });

  it('leaves a paused story paused, and an ended one ended', () => {
    const paused = rig();
    paused.player.waitForVisitor();
    paused.run(PROMPT_MS + 500);
    paused.player.pause();
    paused.player.askLater('a');
    expect(paused.player.status()).toBe('paused');
    expect(paused.player.getState().panes.a.isAskHidden).toBe(true);
    const ended = rig();
    ended.player.waitForVisitor();
    ended.run(60_000);
    ended.player.askLater('a');
    expect(ended.player.status()).toBe('ended');
    expect(ended.player.getState().panes.a.isAskHidden).toBe(true);
  });

  it('does nothing where nobody asks', () => {
    const r = rig();
    r.run(1_000);
    const before = r.player.getState();
    for (const pane of ['a', 'b', 'c', 'd'] as const) r.player.askLater(pane);
    expect(r.player.getState()).toEqual(before);
  });

  it('Replay forgets it', () => {
    const r = putOff();
    r.player.replay();
    r.run(PROMPT_MS + 100);
    expect(r.notice()).toEqual(ASK_A);
  });
});

describe('a finished rotation', () => {
  it('shows while the window is minimized, as long as the pane says so', () => {
    const r = rig(MINIMIZED);
    r.player.waitForVisitor();
    r.run(PROMPT_MS + 1_000);
    r.player.triggerRotation('a');
    r.run(6_500);
    expect(r.notice()).toBeNull();
    r.run(200);
    expect(r.notice()).toEqual({ kind: 'done', pane: 'a' });
    r.run(10_000);
    expect(r.notice()).toBeNull();
  });

  it('goes with a restored window, where the pane says it', () => {
    const r = rig(MINIMIZED);
    r.run(1_000);
    r.player.triggerRotation('a');
    r.run(7_000);
    expect(r.notice()).toEqual({ kind: 'done', pane: 'a' });
    r.setDesktop({ ...MINIMIZED, isMinimized: false });
    expect(r.notice()).toBeNull();
  });

  it('the latest one shows', () => {
    const r = rig(MINIMIZED);
    r.run(1_000);
    r.player.triggerRotation('c');
    r.run(3_000);
    r.player.triggerRotation('a');
    r.run(4_000);
    expect(r.notice()).toEqual({ kind: 'done', pane: 'c' });
    r.run(3_000);
    expect(r.notice()).toEqual({ kind: 'done', pane: 'a' });
  });
});

describe('the questions', () => {
  const FIELD: Question = { kind: 'field' };
  const THINKING: Question = { kind: 'thinking', question: 2 };
  const ANSWER: Question = { kind: 'answer', question: 2 };

  it.each<[string, Question, QuestionEvent, Question]>([
    ['a click opens them', null, { type: 'clickFrog' }, FIELD],
    ['a second click closes them', FIELD, { type: 'clickFrog' }, null],
    ['a second click closes an answer', ANSWER, { type: 'clickFrog' }, null],
    ['a click does not stop an answer on its way, as in the app', THINKING, { type: 'clickFrog' }, THINKING],
    ['a question starts the thinking', FIELD, { type: 'pick', question: 2 }, THINKING],
    ['the answer comes', THINKING, { type: 'answer' }, ANSWER],
    ['the answer is dropped when the bubble closed meanwhile', null, { type: 'answer' }, null],
    ['another question', ANSWER, { type: 'askAnother' }, FIELD],
    ['Esc closes the field', FIELD, { type: 'escape' }, null],
    ['Esc stops the thinking', THINKING, { type: 'escape' }, null],
    ['Esc closes an answer', ANSWER, { type: 'escape' }, null],
    ['Esc does nothing without a question', null, { type: 'escape' }, null],
    ['a click elsewhere closes the field', FIELD, { type: 'clickAway' }, null],
    ['an answer stays after a click elsewhere, as in the app', ANSWER, { type: 'clickAway' }, ANSWER],
    ['so does the thinking', THINKING, { type: 'clickAway' }, THINKING],
  ])('%s', (_, from, event, to) => {
    expect(questionReducer(from, event)).toEqual(to);
  });

  it('Corc talks for 0.04 s a word, from 1 to 4 s, as in the app', () => {
    const words = (count: number) => Array.from({ length: count }, () => 'word').join(' ');
    expect(talkingMs(words(3))).toBe(1_000);
    expect(talkingMs(words(45))).toBe(1_800);
    expect(talkingMs(words(500))).toBe(4_000);
  });
});

describe('the answers', () => {
  it('there are four, each short enough for the bubble', () => {
    expect(answers).toHaveLength(4);
    for (const { question, answer } of answers) {
      expect(question).toMatch(/\?$/);
      expect(answer.split(/\s+/).length, question).toBeLessThanOrEqual(45);
    }
  });

  it('say what is on by default, and what is not', () => {
    const text = answers.map(({ answer }) => answer).join(' ');
    expect(text).toContain('off by default');
    expect(text).not.toMatch(/treez|chase|\/users\/|haiku|always works/i);
    if (!isPrivateDataMissing) expect(brokenRules(text, privateRules('corc'))).toEqual([]);
  });
});

describe('where the bubble is', () => {
  const FROG = { width: 139, height: 100 };
  const SMALL_FROG = { width: 89, height: 64 };
  const SIZES = [
    { width: 260, height: 118 },
    { width: 340, height: 90 },
    { width: 340, height: 270 },
  ];
  const roomIn = (width: number, height: number): Edges => ({
    left: 4,
    top: 30,
    right: width - 4,
    bottom: height - 100,
  });

  it('sits left of the frog, with its lower edge at the mouth, as in the app', () => {
    const frog: Box = { x: 775, y: 418, ...FROG };
    const at = placeBubble(frog, SIZES[0]!, roomIn(942, 600), null);
    expect(at).toEqual({ side: 'left', grows: 'up', x: 775 + 9 - 260, y: 418 + 47 - 118 });
  });

  it('goes to the right when the left has no room', () => {
    const at = placeBubble({ x: 100, y: 300, ...FROG }, SIZES[0]!, roomIn(942, 600), null);
    expect(at).toMatchObject({ side: 'right', x: 100 + 139 - 8 });
  });

  it('hangs down when there is no room above', () => {
    const at = placeBubble({ x: 500, y: 26, ...FROG }, SIZES[0]!, roomIn(942, 600), null);
    expect(at).toMatchObject({ grows: 'down', y: 30 });
  });

  it('keeps its side while it fits there, so it does not jump about', () => {
    const frog: Box = { x: 420, y: 300, ...FROG };
    const room = roomIn(942, 600);
    expect(placeBubble(frog, SIZES[0]!, room, null).side).toBe('left');
    expect(placeBubble(frog, SIZES[0]!, room, { side: 'right', grows: 'down' })).toMatchObject({
      side: 'right',
      grows: 'down',
    });
    const cornered: Box = { ...frog, x: 700 };
    expect(placeBubble(cornered, SIZES[0]!, room, { side: 'right', grows: 'up' }).side).toBe('left');
  });

  it.each([[942, 480], [942, 760], [1038, 480], [1038, 800], [558, 600], [768, 600]])(
    'is inside a panel of %i×%i, and beside the frog, wherever the frog is',
    (width, height) => {
      const frogSize = width < 900 ? SMALL_FROG : FROG;
      const room = roomIn(width, height);
      for (let x = 0; x <= width - frogSize.width; x += 7) {
        for (let y = 26; y <= height - 58 - frogSize.height; y += 7) {
          const frog: Box = { x, y, ...frogSize };
          for (const wanted of SIZES) {
            const size = { ...wanted, width: bubbleWidth(frog, wanted.width, room) };
            const at = placeBubble(frog, size, room, null);
            const where = `frog at ${x},${y}`;
            expect(at.x, where).toBeGreaterThanOrEqual(room.left);
            expect(at.x + size.width, where).toBeLessThanOrEqual(room.right);
            expect(at.y, where).toBeGreaterThanOrEqual(room.top);
            expect(at.y + size.height, where).toBeLessThanOrEqual(room.bottom);
            const clear = frogSize.width * 0.13;
            const isBeside = at.x + size.width <= x + clear || at.x >= x + frogSize.width - clear;
            expect(isBeside, where).toBe(true);
          }
        }
      }
    },
  );
});
