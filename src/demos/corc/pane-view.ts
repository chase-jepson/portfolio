import { MAX_LINES, ROTATED_BANNER_MS, SESSION_AGE_MS } from './constants';
import { attributeSetter, el, hiddenSetter, onChange, textSetter } from './dom';
import {
  STATUS_WORDS,
  formatElapsed,
  formatReset,
  rotatedLabel,
  rotationNote,
  splitHandoffLine,
} from './labels';
import { resumedLine, usageTint, visibleBanner } from './reducer';
import { canStartRotation, isRunning, shownStatus } from './rotation';
import type { AccountUsage, DemoState, PaneId, PaneState, RotationPhase } from './types';

export interface View<T> {
  node: HTMLElement;
  update(value: T): void;
}

export interface PaneOptions {
  onRotate?: (id: PaneId) => void;
  hasNote?: boolean;
}

const HANDOFF_PHASES: readonly RotationPhase[] = ['requestingHandoff', 'spinningUp', 'seeding'];

function attention(pane: PaneState, banner: string | null): 'ask' | 'swap' | 'none' {
  if (pane.phase === 'pending') return 'ask';
  return isRunning(pane) || banner !== null ? 'swap' : 'none';
}

function sessionStart(pane: PaneState, atMs: number): number {
  if (pane.generation === 0) return -SESSION_AGE_MS[pane.id];
  const rotatedUntil = pane.banner?.untilMs ?? null;
  return rotatedUntil === null ? atMs : rotatedUntil - ROTATED_BANNER_MS;
}

function createMeter(
  attributes: Record<string, string>,
  name: (Node | string)[],
  extra: (Node | string)[] = [],
): View<number> {
  const fill = el('span', { class: 'fill' });
  const value = el('span', { class: 'value' });
  const node = el(
    'div',
    attributes,
    el('span', {}, ...name),
    ' ',
    el('span', { class: 'track', 'aria-hidden': 'true' }, fill),
    ' ',
    value,
    ...extra,
  );
  const setText = textSetter(value);
  const setTint = attributeSetter(node, 'data-tint');
  const setWidth = onChange((pct: number) => {
    fill.style.width = `${pct}%`;
  });
  return {
    node,
    update(pct) {
      setText(`${pct}%`);
      setTint(usageTint(pct));
      setWidth(pct);
    },
  };
}

function createUsage(account: string): View<AccountUsage> {
  const time = el('span');
  const reset = el('span', { class: 'reset' }, el('span', { class: 'wide' }, 'resets in '), time);
  const meter = createMeter(
    { class: 'meter usage' },
    ['5h', el('span', { class: 'wide' }, ' limit')],
    [' ', reset],
  );
  const setTime = textSetter(time);
  const setTitle = attributeSetter(meter.node, 'title');
  return {
    node: meter.node,
    update({ fiveHourPct, resetMin }) {
      const resetsIn = formatReset(resetMin);
      meter.update(fiveHourPct);
      setTime(resetsIn);
      setTitle(`${account}: ${fiveHourPct}% of the 5-hour limit used. Resets in ${resetsIn}.`);
    },
  };
}

function createHandoffCard(pane: PaneState): View<PaneState> {
  const title = el('h3');
  const rows = pane.stages![0]!.handoff.map(() => {
    const field = el('b');
    const text = el('span');
    return {
      node: el('p', {}, field, ' ', text),
      setField: textSetter(field),
      setText: textSetter(text),
    };
  });
  const node = el(
    'div',
    { class: 'handoff', 'data-testid': `corc-handoff-${pane.id}`, hidden: '' },
    title,
    ...rows.map((row) => row.node),
  );
  const setTitle = textSetter(title);
  return {
    node,
    update({ generation, stage, stages }) {
      setTitle(`Handoff from session ${generation + 1} to session ${generation + 2}`);
      rows.forEach((row, index) => {
        const { field, text } = splitHandoffLine(stages![stage]!.handoff[index]!);
        row.setField(field);
        row.setText(text);
      });
    },
  };
}

function createRotateButton(pane: PaneState, onRotate: (id: PaneId) => void): View<PaneState> {
  const node = el(
    'button',
    {
      class: 'rotate',
      type: 'button',
      'data-testid': `corc-rotate-${pane.id}`,
      'aria-label': `Rotate ${pane.label}`,
    },
    'Rotate',
  );
  node.addEventListener('click', () => onRotate(pane.id));
  const setOff = attributeSetter(node, 'aria-disabled');
  return { node, update: (next) => setOff(String(!canStartRotation(next))) };
}

function createNote(): View<PaneState> {
  const node = el('p', { class: 'note' });
  const setText = textSetter(node);
  const setHidden = hiddenSetter(node);
  return {
    node,
    update({ generation, phase }) {
      setText(rotationNote(generation));
      setHidden(HANDOFF_PHASES.includes(phase));
    },
  };
}

function createRotationParts(pane: PaneState, { onRotate, hasNote }: PaneOptions) {
  const mark = el('span', { class: 'mark', role: 'img', hidden: '' });
  const button = onRotate ? createRotateButton(pane, onRotate) : null;
  const note = hasNote ? createNote() : null;
  const banner = el('p', {
    class: 'banner',
    'data-testid': `corc-banner-${pane.id}`,
    hidden: '',
  });
  const card = createHandoffCard(pane);

  const setMark = onChange((count: number) => {
    mark.hidden = count === 0;
    mark.textContent = count === 0 ? '' : `↻ ${count}`;
    mark.setAttribute('aria-label', count === 0 ? '' : rotatedLabel(count));
  });
  const setBanner = textSetter(banner);
  const setBannerHidden = hiddenSetter(banner);
  const setCardHidden = hiddenSetter(card.node);
  return {
    header: [mark, ...(button ? [button.node] : [])],
    banner,
    below: [card.node, ...(note ? [note.node] : [])],
    update(next: PaneState, bannerText: string | null) {
      setMark(next.generation);
      button?.update(next);
      note?.update(next);
      if (bannerText !== null) setBanner(bannerText);
      setBannerHidden(bannerText === null);
      setCardHidden(!HANDOFF_PHASES.includes(next.phase));
      card.update(next);
    },
  };
}

export function createPaneView(pane: PaneState, options: PaneOptions): View<DemoState> {
  const [provider, ...plan] = pane.account.split(' · ');
  const labelId = `corc-label-${pane.id}`;
  const word = el('span', { class: 'word' });
  const elapsed = el('span', { class: 'elapsed' });
  const context = createMeter({ class: 'meter context', 'data-testid': `corc-ctx-${pane.id}` }, [
    'Context',
  ]);
  const usage = createUsage(pane.account);
  const lines = Array.from({ length: MAX_LINES }, () => el('p', { class: 'line' }));
  const terminal = el('div', { class: 'lines' }, ...lines);
  const rotation = pane.provider === 'claude' ? createRotationParts(pane, options) : null;

  const node = el(
    'section',
    { class: 'pane', 'data-testid': `corc-pane-${pane.id}`, 'aria-labelledby': labelId },
    el(
      'div',
      { class: 'strip' },
      el(
        'div',
        { class: 'name-row' },
        el('span', { class: 'dot', 'aria-hidden': 'true' }),
        el('h2', { class: 'label', id: labelId }, pane.label),
        el(
          'span',
          { class: `chip ${pane.provider}` },
          provider,
          el('span', { class: 'plan' }, ` · ${plan.join(' · ')}`),
        ),
        elapsed,
        word,
        ...(rotation?.header ?? []),
      ),
      el('div', { class: 'meters' }, context.node, usage.node),
    ),
    el(
      'div',
      { class: 'screen' },
      ...(rotation ? [rotation.banner] : []),
      terminal,
      ...(rotation?.below ?? []),
    ),
  );

  const setStatus = attributeSetter(node, 'data-status');
  const setAttention = attributeSetter(node, 'data-attention');
  const setPhase = attributeSetter(node, 'data-phase');
  const setWord = textSetter(word);
  const setElapsed = textSetter(elapsed);
  const setLines = lines.map(textSetter);
  const setFresh = onChange((isFresh: boolean) => lines[0].classList.toggle('fresh', isFresh));
  const setTerminalHidden = hiddenSetter(terminal);
  let startedAt = { generation: -1, ms: 0 };

  return {
    node,
    update(state) {
      const next = state.panes[pane.id];
      const banner = visibleBanner(next, state.atMs);
      if (next.generation !== startedAt.generation) {
        startedAt = { generation: next.generation, ms: sessionStart(next, state.atMs) };
      }
      const status = shownStatus(next, state.atMs);
      setStatus(status);
      setAttention(attention(next, banner));
      setPhase(next.phase);
      setWord(STATUS_WORDS[status]);
      setElapsed(formatElapsed(Math.max(0, state.atMs - startedAt.ms)));
      context.update(next.ctxPct);
      usage.update(state.usage[next.account]);
      setLines.forEach((setLine, index) => setLine(next.lines[index] ?? ''));
      setFresh(next.lines[0] === resumedLine(next.generation));
      setTerminalHidden(HANDOFF_PHASES.includes(next.phase));
      rotation?.update(next, banner);
    },
  };
}
