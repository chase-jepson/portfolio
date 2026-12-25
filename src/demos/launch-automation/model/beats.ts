import { MISSING_WORD, PEOPLE, STORE, TICKETS, type MigrationStatus, type RequestStatus } from '../data/story';
import { REQUESTS } from '../data/requests';
import { shortDay } from './days';
import { migrationDay, type Desk, type Post, type Request } from './desk';

export type ToolId = 'rocketlane' | 'salesforce' | 'jira' | 'calendar' | 'zapier' | 'slack';

export type Doer = 'Robin' | 'Theo, an engineer' | 'Kit' | 'Salesforce' | 'Zapier' | 'Rocketlane’s own link';

export interface Beat {
  from: ToolId | null;
  to: ToolId;
  by: Doer;
  carries: string;
  text: string;
  result: 'done' | 'stopped';
  lit: readonly string[];
  kept: readonly string[];
  change: (desk: Desk) => Desk;
}

type Part = Pick<Beat, 'to' | 'by' | 'text' | 'change'> & Partial<Beat>;
const beat = (part: Part): Beat => ({ from: null, carries: '', result: 'done', lit: [], kept: [], ...part });

const inSalesforce = (desk: Desk, change: Partial<Desk['salesforce']>): Desk => ({
  ...desk,
  salesforce: { ...desk.salesforce, ...change },
});

export function askPost(request: Request): Post {
  const { ask, confirm } = REQUESTS[request.type];
  return { kind: 'asked', text: ask.replace('{address}', request.address), confirm };
}

export function requestBeats(request: Request): readonly Beat[] {
  const plan = REQUESTS[request.type];
  return [
    beat({
      to: 'salesforce',
      by: 'Salesforce',
      text: `Salesforce saves the request: ${plan.requested}.`,
      lit: ['request_status'],
      change: (desk) => inSalesforce({ ...desk, request }, { requestStatus: plan.requested }),
    }),
    beat({
      from: 'salesforce',
      to: 'jira',
      by: 'Zapier',
      carries: 'The request',
      text: 'The engineers get a ticket. The Salesforce record ID goes with it.',
      lit: ['ticket_status', 'record_id'],
      change: (desk) => ({ ...desk, requestTicket: { status: 'In Queue', recordId: STORE.recordId } }),
    }),
    beat({
      from: 'jira',
      to: 'salesforce',
      by: 'Zapier',
      carries: TICKETS.request,
      text: request.type === 'deactivate'
        ? 'Zapier saves the ticket link and checks “Send Deactivate Slack” in the same update.'
        : 'The ticket link goes back to the case.',
      lit: ['ticket_link'],
      change: (desk) => inSalesforce(desk, { ticketLink: TICKETS.request }),
    }),
    beat({
      from: 'salesforce',
      to: 'slack',
      by: request.type === 'new' ? 'Zapier' : 'Salesforce',
      carries: 'The post, with the link',
      text: 'Slack waited for that link. Now it gets the post.',
      lit: ['asked'],
      change: (desk) => (desk.salesforce.ticketLink ? { ...desk, posts: [...desk.posts, askPost(request)] } : desk),
    }),
  ];
}

export function requestStatusFor(status: RequestStatus, request: Request): string | null {
  if (status === 'In Queue') return null;
  return status === 'In Progress' ? 'In Progress' : REQUESTS[request.type].finished;
}

export function requestTicketBeats(desk: Desk, status: RequestStatus): readonly Beat[] {
  const { request, requestTicket, salesforce } = desk;
  if (!request || !requestTicket || requestTicket.status === status) return [];
  const plan = REQUESTS[request.type];
  const answer = requestStatusFor(status, request);
  const moved = beat({
    to: 'jira',
    by: 'Theo, an engineer',
    text: `The engineer sets the ticket to ${status}.`,
    lit: ['ticket_status'],
    change: (now) => ({ ...now, requestTicket: { ...now.requestTicket!, status } }),
  });
  if (!answer || answer === salesforce.requestStatus) return [moved];
  const isFinished = answer === plan.finished;
  const followed = beat({
    from: 'jira',
    to: 'salesforce',
    by: 'Zapier',
    carries: status,
    text: `Salesforce follows: ${answer}.`,
    lit: ['request_status'],
    change: (now) => inSalesforce(now, { requestStatus: answer }),
  });
  if (!isFinished) return [moved, followed];
  const told = beat({
    from: 'jira',
    to: 'slack',
    by: 'Zapier',
    carries: `For ${PEOPLE.manager}`,
    text: `${PEOPLE.manager.split(' ')[0]} gets a message. Nobody had to ask.`,
    lit: ['finished'],
    change: (now) => ({
      ...now,
      posts: [...now.posts, { kind: 'finished', text: `@${PEOPLE.manager}, ${request.store} is ${plan.outcome}. The case is up to date.` }],
    }),
  });
  if (!plan.isDelivery) return [moved, followed, told];
  const delivered = beat({
    to: 'salesforce',
    by: 'Salesforce',
    text: 'The case fills in the delivery date and the web address by itself.',
    lit: ['delivery', 'address', 'notice'],
    change: (now) =>
      inSalesforce(now, { delivery: request.dueDate, address: request.address, notice: `${request.address} is ready!` }),
  });
  return [moved, followed, delivered, told];
}

export function dateBeats(desk: Desk, goLive: string): readonly Beat[] {
  if (goLive === desk.projectGoLive) return [];
  const migration = migrationDay(goLive);
  return [
    beat({
      to: 'rocketlane',
      by: 'Robin',
      text: 'Robin changes one date in the project plan.',
      lit: ['project_go_live'],
      change: (now) => ({ ...now, projectGoLive: goLive }),
    }),
    beat({
      from: 'rocketlane',
      to: 'salesforce',
      by: 'Rocketlane’s own link',
      carries: shortDay(goLive),
      text: 'The case takes it, and works out the data move: one day earlier.',
      lit: ['go_live', 'migration'],
      change: (now) => inSalesforce(now, { goLive, migration }),
    }),
    beat({
      from: 'salesforce',
      to: 'jira',
      by: 'Zapier',
      carries: `${shortDay(migration)} and ${shortDay(goLive)}`,
      text: 'Zapier rewrites its own box on Kit’s ticket. Kit’s note stays.',
      lit: ['box'],
      kept: ['note'],
      change: (now) => ({ ...now, migrationTicket: { ...now.migrationTicket, goLive, migration } }),
    }),
    beat({
      from: 'salesforce',
      to: 'calendar',
      by: 'Zapier',
      carries: `${shortDay(migration)} and ${shortDay(goLive)}`,
      text: 'The calendar moves both days.',
      lit: ['own'],
      change: (now) => ({ ...now, calendarGoLive: goLive }),
    }),
  ];
}

export function carryStatus(desk: Desk): Beat {
  const { status } = desk.migrationTicket;
  const isKnown = desk.salesforce.accepted.includes(status);
  return beat({
    from: 'jira',
    to: 'salesforce',
    by: 'Zapier',
    carries: status,
    text: isKnown ? `Salesforce follows: ${status}.` : `Salesforce turned down “${status}”.`,
    result: isKnown ? 'done' : 'stopped',
    lit: isKnown ? ['migration_status'] : [],
    change: (now) =>
      isKnown ? inSalesforce({ ...now, email: null }, { migrationStatus: status }) : { ...now, email: status },
  });
}

export function migrationBeats(desk: Desk, status: MigrationStatus): readonly Beat[] {
  if (desk.migrationTicket.status === status) return [];
  const moved = beat({
    to: 'jira',
    by: 'Kit',
    text: `Kit sets the ticket to ${status}.`,
    lit: ['migration_ticket_status'],
    change: (now) => ({ ...now, migrationTicket: { ...now.migrationTicket, status } }),
  });
  return [moved, carryStatus(moved.change(desk))];
}

export const addWord = (desk: Desk): Desk =>
  inSalesforce(desk, { accepted: [...desk.salesforce.accepted.filter((word) => word !== MISSING_WORD), MISSING_WORD] });

export const play = (desk: Desk, beats: readonly Beat[]): Desk => beats.reduce((now, { change }) => change(now), desk);
