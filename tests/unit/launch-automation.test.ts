import { describe, expect, test } from 'vitest';
import { REQUESTS, type RequestType } from '../../src/demos/launch-automation/data/requests';
import { DATES, MIGRATION_STATUSES, REQUEST_STATUSES } from '../../src/demos/launch-automation/data/story';
import {
  addWord,
  carryStatus,
  dateBeats,
  migrationBeats,
  play,
  requestBeats,
  requestTicketBeats,
} from '../../src/demos/launch-automation/model/beats';
import { GO_LIVE_DAYS, sameDay, weeks } from '../../src/demos/launch-automation/model/calendar';
import { DEFAULT_REQUEST, migrationDay, START } from '../../src/demos/launch-automation/model/desk';
import { carryOver, dayOf, deskAt, STEPS } from '../../src/demos/launch-automation/model/steps';
import { runUntilQuiet, runZap, ZAP } from '../../src/demos/launch-automation/model/zap';
import { sayFor } from '../../src/demos/launch-automation/ui/guide';
import { startState, type State } from '../../src/demos/launch-automation/ui/state';
import type { Flow } from '../../src/demos/weedy/engine/flow';
import { scrollToShow } from '../../src/demos/launch-automation/ui/reveal';

const requestOf = (type: RequestType) => ({ ...DEFAULT_REQUEST, type });
const asked = (type: RequestType = 'new') => play(START, requestBeats(requestOf(type)));

describe('the store request', () => {
  test('goes from the form to a ticket, back with its link, and only then to Slack', () => {
    const beats = requestBeats(DEFAULT_REQUEST);
    expect(beats.map(({ from, to, by }) => [from, to, by])).toEqual([
      [null, 'salesforce', 'Salesforce'],
      ['salesforce', 'jira', 'Zapier'],
      ['jira', 'salesforce', 'Zapier'],
      ['salesforce', 'slack', 'Zapier'],
    ]);
    const beforeLink = play(START, beats.slice(0, 2));
    expect(beforeLink.requestTicket).toMatchObject({ status: 'In Queue', recordId: 'SUB-DEMO-0117' });
    expect(beforeLink.posts).toEqual([]);
    expect(play(START, beats).salesforce).toMatchObject({ requestStatus: 'Requested', ticketLink: 'OPS-2041' });
    expect(play(START, beats).posts).toHaveLength(1);
  });

  test('deactivation sets the message flag when the link is saved', () => {
    const beats = requestBeats(requestOf('deactivate'));
    expect(beats[2]!.text).toContain('Send Deactivate Slack');
    expect(beats[3]!.by).toBe('Salesforce');
    expect(requestBeats(DEFAULT_REQUEST)[2]!.text).not.toContain('Send Deactivate Slack');
  });

  test('a post never goes out without the link', () => {
    const post = requestBeats(DEFAULT_REQUEST).at(-1)!;
    expect(post.change(START).posts).toEqual([]);
  });

  test.each<[RequestType, string, string]>([
    ['new', 'Requested', 'Live'],
    ['pause', 'Pause Requested', 'Paused'],
    ['unpause', 'Unpause Requested', 'Live'],
    ['deactivate', 'Deactivation Requested', 'Deactivated'],
    ['reactivate', 'Reactivation Requested', 'Live'],
  ])('%s: %s, then In Progress, then %s', (type, requested, finished) => {
    const start = asked(type);
    expect(start.salesforce.requestStatus).toBe(requested);
    const working = play(start, requestTicketBeats(start, 'In Progress'));
    expect(working.salesforce.requestStatus).toBe('In Progress');
    const done = play(working, requestTicketBeats(working, 'Done'));
    expect(done.salesforce.requestStatus).toBe(finished);
    expect(done.posts.at(-1)!.text).toContain(`Wrenfold - Larkhill is ${REQUESTS[type].outcome}.`);
    expect(done.salesforce.delivery).toBe(REQUESTS[type].isDelivery ? DATES.delivery : null);
  });

  test('External Review counts as finished too, and Done after it changes nothing more', () => {
    const start = asked();
    const reviewed = play(start, requestTicketBeats(start, 'External Review'));
    expect(reviewed.salesforce).toMatchObject({ requestStatus: 'Live', address: 'wrenfold-larkhill', notice: 'wrenfold-larkhill is ready!' });
    const again = requestTicketBeats(reviewed, 'Done');
    expect(again.map(({ to }) => to)).toEqual(['jira']);
    expect(play(reviewed, again).posts).toHaveLength(2);
  });

  test('a ticket that goes back to the queue leaves Salesforce alone', () => {
    const start = asked();
    const working = play(start, requestTicketBeats(start, 'In Progress'));
    const back = play(working, requestTicketBeats(working, REQUEST_STATUSES[0]));
    expect(back.salesforce.requestStatus).toBe('In Progress');
  });
});

describe('one date, four tools', () => {
  test('a week later: all four agree, and Copper Finch moves its data on the same day', () => {
    const before = deskAt('move');
    const after = play(before, dateBeats(before, '2024-06-25'));
    expect(after.projectGoLive).toBe('2024-06-25');
    expect(after.salesforce).toMatchObject({ goLive: '2024-06-25', migration: '2024-06-24' });
    expect(after.migrationTicket).toMatchObject({ goLive: '2024-06-25', migration: '2024-06-24' });
    expect(after.calendarGoLive).toBe('2024-06-25');
    expect(sameDay('2024-06-25')).toEqual(['Copper Finch']);
    expect(sameDay(DATES.goLive)).toEqual([]);
  });

  test('the date starts in Rocketlane, and Rocketlane never talks to Jira', () => {
    const route = dateBeats(START, '2024-06-20').map(({ from, to, by }) => [from, to, by]);
    expect(route).toEqual([
      [null, 'rocketlane', 'Robin'],
      ['rocketlane', 'salesforce', 'Rocketlane’s own link'],
      ['salesforce', 'jira', 'Zapier'],
      ['salesforce', 'calendar', 'Zapier'],
    ]);
  });

  test('the note that a person typed stays, and stays in view beside the new dates', () => {
    const after = play(START, dateBeats(START, '2024-06-20'));
    expect(after.migrationTicket.note).toBe(START.migrationTicket.note);
    expect(dateBeats(START, '2024-06-20')[2]).toMatchObject({ to: 'jira', lit: ['box'], kept: ['note'] });
  });

  test('the same date again moves nothing', () => {
    expect(dateBeats(START, DATES.goLive)).toEqual([]);
  });

  test('the calendar shows both days of every date that can be picked, on weekdays', () => {
    expect(GO_LIVE_DAYS).toHaveLength(12);
    expect(GO_LIVE_DAYS.slice(0, 5)).toEqual(['2024-06-11', '2024-06-12', '2024-06-13', '2024-06-14', '2024-06-18']);
    for (const goLive of GO_LIVE_DAYS) {
      const own = weeks(goLive).flat().filter(({ entries }) => entries.some(({ isOwn }) => isOwn));
      expect(own.map(({ date }) => date), goLive).toEqual([migrationDay(goLive), goLive]);
    }
  });

  test('two stores on one day make that day crowded, and only that one', () => {
    const crowded = (goLive: string) => weeks(goLive).flat().filter(({ isCrowded }) => isCrowded).map(({ date }) => date);
    expect(crowded('2024-06-25')).toEqual(['2024-06-24']);
    expect(crowded(DATES.goLive)).toEqual([]);
  });
});

describe('the missing word', () => {
  const before = deskAt('break');

  test('Jira says Done, and Salesforce keeps its old status', () => {
    const broken = play(before, migrationBeats(before, 'Done'));
    expect(broken.migrationTicket.status).toBe('Done');
    expect(broken.salesforce.migrationStatus).toBe('Ready');
    expect(broken.email).toBe('Done');
    expect({ ...broken, email: null, migrationTicket: before.migrationTicket }).toEqual(before);
  });

  test('every other word goes through, so Done is the only one missing', () => {
    const stopped = MIGRATION_STATUSES.filter((status) => {
      const start = { ...before, migrationTicket: { ...before.migrationTicket, status } };
      return carryStatus(start).result === 'stopped';
    });
    expect(stopped).toEqual(['Done']);
  });

  test('one word on the list, and the same update goes through', () => {
    const broken = play(before, migrationBeats(before, 'Done'));
    const fixed = addWord(broken);
    const beat = carryStatus(fixed);
    expect(beat.result).toBe('done');
    expect(play(fixed, [beat])).toMatchObject({ email: null, salesforce: { migrationStatus: 'Done' } });
    expect(addWord(fixed).salesforce.accepted).toEqual(MIGRATION_STATUSES);
  });
});

describe('the steps', () => {
  test('each one starts from a desk that the story can reach', () => {
    expect(STEPS.map((step) => dayOf(step, deskAt(step)))).toEqual([
      '2024-05-22', '2024-05-22', '2024-06-03', '2024-06-07', '2024-06-24', '2024-06-24',
    ]);
    expect(deskAt('look')).toMatchObject({ migrationTicket: { status: 'Done' }, salesforce: { migrationStatus: 'Done' } });
  });

  test('the visitor’s own words and date travel along', () => {
    const request = { ...DEFAULT_REQUEST, address: 'my-shop' };
    const start = play(START, requestBeats(request));
    const delivered = play(start, requestTicketBeats(start, 'Done'));
    const move = carryOver(delivered, 'move');
    expect(move.salesforce).toMatchObject({ address: 'my-shop', notice: null });
    const day = carryOver(play(move, dateBeats(move, '2024-06-20')), 'break');
    expect(dayOf('break', day)).toBe('2024-06-19');
    expect(day.salesforce.migrationStatus).toBe('Ready');
  });

  test.each([
    ['a store that was paused', { ...DEFAULT_REQUEST, type: 'pause' as const }],
    ['a system that comes too late', { ...DEFAULT_REQUEST, dueDate: '2024-07-10' }],
  ])('%s starts the next step fresh', (_, request) => {
    const start = play(START, requestBeats(request));
    expect(carryOver(play(start, requestTicketBeats(start, 'Done')), 'move')).toEqual(deskAt('move'));
  });

  test('a skipped delivery starts the next step fresh', () => {
    expect(carryOver(asked(), 'move')).toEqual(deskAt('move'));
    expect(carryOver(START, 'deliver')).toEqual(deskAt('deliver'));
  });
});

describe('the Zap', () => {
  test('has the six real steps, in order', () => {
    expect(ZAP.map(({ title }) => title)).toEqual([
      'Updated Issue', 'Parent Issue', 'Find User Record in Salesforce', 'Find Case Record in Salesforce', 'Status Match Filter', 'Update Record',
    ]);
  });

  test('writes a new status, and stops at step 5 when both sides agree', () => {
    expect(runZap({ jira: 'Done', salesforce: 'Ready' })).toEqual({ last: 6, result: 'Updated', after: { jira: 'Done', salesforce: 'Done' } });
    expect(runZap({ jira: 'Done', salesforce: 'Done' })).toMatchObject({ last: 5, result: 'Filtered' });
  });

  test('is quiet after two runs, and never without the filter', () => {
    const start = { jira: 'Done', salesforce: 'Ready' };
    expect(runUntilQuiet(start, true, 50).map(({ result }) => result)).toEqual(['Updated', 'Filtered']);
    const loop = runUntilQuiet(start, false, 50);
    expect(loop).toHaveLength(50);
    expect(loop.every(({ result }) => result === 'Updated')).toBe(true);
  });
});

describe('a window that scrolls to show a change', () => {
  test('stays still when everything is in view', () => {
    expect(scrollToShow(0, 200, [{ top: 60, bottom: 140 }, { top: 150, bottom: 190 }])).toBe(0);
  });

  test('moves only as far as the lowest part needs', () => {
    expect(scrollToShow(0, 200, [{ top: 60, bottom: 140 }, { top: 150, bottom: 216 }])).toBe(16);
  });

  test('moves up to a part above the view', () => {
    expect(scrollToShow(80, 200, [{ top: 40, bottom: 100 }])).toBe(40);
  });

  test('shows the top when the parts are taller than the window', () => {
    expect(scrollToShow(0, 100, [{ top: 30, bottom: 90 }, { top: 95, bottom: 160 }])).toBe(30);
  });

  test('rounds toward the part, so no half line is cut', () => {
    expect(scrollToShow(0, 200, [{ top: 150.2, bottom: 215.5 }])).toBe(16);
    expect(scrollToShow(80, 200, [{ top: 40.7, bottom: 100 }])).toBe(40);
  });

  test('stays still with nothing to show', () => {
    expect(scrollToShow(25, 100, [])).toBe(25);
  });
});

describe('the guide speaks about the request that was sent', () => {
  const formFlow = (request: string | null) => ({ screen: 'store_request', answers: { store_request: { request } }, history: [], errors: {}, loop: null, returnTo: null }) as unknown as Flow;
  const at = (change: Partial<State>): State => ({ ...startState(formFlow(null)), ...change });
  const deliver = (request: typeof DEFAULT_REQUEST, isDone: boolean) => {
    const desk = play(START, requestBeats(request));
    return sayFor(at({ stage: 'desk', step: 'deliver', phase: isDone ? 'done' : 'todo', desk: isDone ? play(desk, requestTicketBeats(desk, 'Done')) : desk }));
  };

  test.each([['deactivate', 'deactivated'], ['pause', 'paused'], ['unpause', 'live again'], ['reactivate', 'live again']] as const)('%s: the engineer did that, and the way back to the sample is named', (type, outcome) => {
    expect(deliver(requestOf(type), false).text).toBe(`The instance is ${outcome}. Set the ticket to Done.`);
    const done = deliver(requestOf(type), true);
    expect(done.text).toBe('The answer came back by itself. The next step goes back to the sample request, a new instance.');
    expect(done.button).toEqual({ label: 'Next: the sample launch', action: 'go-move' });
  });

  test('a new instance that arrives in time goes on as the visitor sent it', () => {
    expect(deliver(DEFAULT_REQUEST, false).text).toMatch(/instance is built/);
    expect(deliver(DEFAULT_REQUEST, true)).toMatchObject({ text: 'The answer came back by itself.', button: { label: 'Next: move the launch' } });
    expect(deliver({ ...DEFAULT_REQUEST, dueDate: '2024-07-10' }, true).button?.label).toBe('Next: the sample launch');
  });

  test('the guide never names another store than the one that was asked for', () => {
    const own = { ...DEFAULT_REQUEST, store: 'Tamarack Shop' };
    expect(deliver(own, false).text).toBe('The new instance is built. Set the ticket to Done.');
    const desk = play(START, requestBeats(own));
    expect(sayFor(at({ stage: 'desk', step: 'break', desk })).text).not.toMatch(/Larkhill/);
  });

  test('a complete request can be sent, whatever it asks for', () => {
    expect(sayFor(at({ flow: formFlow('deactivate'), canSend: true })).button?.action).toBe('send');
    expect(sayFor(at({ flow: formFlow('deactivate'), canSend: false })).button?.action).toBe('fill');
    expect(sayFor(at({ flow: formFlow('deactivate') })).text).not.toMatch(/Ask for its own copy/);
  });
});
