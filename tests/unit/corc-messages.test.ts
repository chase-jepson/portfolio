import { describe, expect, it } from 'vitest';
import { messagesOf } from '../../src/demos/corc/messages';
import { stateAt } from '../../src/demos/corc/reducer';
import { parseScript } from '../../src/demos/corc/script';
import scriptJson from '../../src/demos/corc/script.json';

const script = parseScript(scriptJson);

describe('the messages in the script', () => {
  const steps = script.panes.flatMap((pane) => pane.stages ?? []).flatMap((stage) => stage.resume);
  const sent = [...script.events, ...steps].filter((item) => item.type === 'message');

  it('never ask a question, because the phone page has no place for the answer', () => {
    expect(new Set(sent.map((m) => m.id))).toEqual(new Set(['m1', 'm2', 'm3', 'm4']));
    for (const { id, body } of sent) expect(body, id).not.toContain('?');
  });

  it('are not announced as questions by the session that sends them', () => {
    const lines = script.events.flatMap((e) => (e.type === 'line' ? [e.text] : []));
    expect(lines.filter((text) => /question/i.test(text))).toEqual([]);
  });
});

describe('messagesOf', () => {
  const end = stateAt(script, [], script.durationMs);

  it('keeps what the pane sent and got, oldest first', () => {
    expect(messagesOf(end, 'a').map((m) => m.id)).toEqual(['m1', 'm2', 'm3']);
  });

  it('leaves out messages between other panes', () => {
    const other = { ...end.messages[0]!, id: 'x', from: 'b' as const, to: 'c' as const };
    const state = { ...end, messages: [other, ...end.messages] };
    expect(messagesOf(state, 'a').map((m) => m.id)).toEqual(['m1', 'm2', 'm3']);
    expect(messagesOf(state, 'b').map((m) => m.id)).toEqual(['x']);
  });
});
