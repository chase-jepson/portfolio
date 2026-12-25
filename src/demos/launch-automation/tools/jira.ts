import { html, type Html } from '../../salesforce/html';
import { REQUESTS } from '../data/requests';
import { MIGRATION_STATUSES, PEOPLE, REQUEST_STATUSES, STORE, TICKETS } from '../data/story';
import { weekday } from '../model/days';
import { isEarly, type Tool, type View } from './window';

const COLORS: Readonly<Record<string, string>> = {
  'In Queue': 'todo', Backlog: 'todo', Preparation: 'doing', 'In Progress': 'doing', 'In progress': 'doing',
  'External Review': 'doing', Ready: 'doing', Blocked: 'todo', Done: 'done',
};

interface Status {
  field: string;
  now: string;
  all: readonly string[];
  label: string;
  isLive: boolean;
}

function statusChip({ field, now, all, label, isLive }: Status): Html {
  const color = `chip chip--${COLORS[now]}`;
  return isLive
    ? html`<span class="chip-box" data-field="${field}"><select class="${color}" id="${field}" data-status="${field}" aria-label="${label}">${all.map(
        (word) => html`<option ${word === now ? html`selected` : ''}>${word}</option>`,
      )}</select></span>`
    : html`<span class="${color}" data-field="${field}">${now}</span>`;
}

const head = (project: string, key: string, title: string, status: Html, who: string, id: Html | string = '') => html`<p class="ticket__path"><span><i>${project} / </i><b>${key}</b></span>${id}</p>
  <h3>${title}</h3>
  <div class="ticket__status">${status}<span>${who}</span></div>`;

function requestTicket({ desk: { request, requestTicket: ticket }, isLive }: View): Html {
  if (!request || !ticket) return html`<p class="empty">No ticket yet.</p>`;
  const plan = REQUESTS[request.type];
  return html`<article class="ticket">
    ${head('DevOps', TICKETS.request, `${plan.title} - ${request.store}`,
      statusChip({ field: 'ticket_status', now: ticket.status, all: REQUEST_STATUSES, label: `Status of ${TICKETS.request}`, isLive }),
      `Due ${weekday(request.dueDate)}`, html`<span data-field="record_id">Salesforce ID ${ticket.recordId}</span>`)}
    <div class="ticket__text">
      ${plan.order ? html`<p><b>${plan.order}</b></p>` : ''}
      <p>Requested by: ${PEOPLE.manager}</p>
      ${request.answers.map(([label, value]) => html`<p>${label}: ${value}</p>`)}
    </div>
  </article>`;
}

function migrationTicket({ desk: { migrationTicket: ticket }, step, isLive }: View): Html {
  return html`<article class="ticket">
    ${head('Data Migrations', TICKETS.migration, STORE.name,
      statusChip({ field: 'migration_ticket_status', now: ticket.status, all: MIGRATION_STATUSES, label: `Status of ${TICKETS.migration}`, isLive: isLive && step === 'break' }),
      `${PEOPLE.specialist}, migration specialist`)}
    <div class="ticket__box" data-field="box">
      <h4>Account details <span>Zapier writes here</span></h4>
      <p>Go-live: ${weekday(ticket.goLive)}</p>
      <p>Data move: ${weekday(ticket.migration)}</p>
      <p>Previous system: Another point of sale</p>
    </div>
    <div class="ticket__box is-typed" data-field="note">
      <h4>Blockers <span>Kit writes here</span></h4>
      <p>${ticket.note}</p>
    </div>
  </article>`;
}

export const jira: Tool = {
  id: 'jira',
  name: 'Jira',
  role: (step) => (isEarly(step) ? 'The engineers’ tickets' : 'The data team’s tickets'),
  body: (view) => (isEarly(view.step) ? requestTicket(view) : migrationTicket(view)),
};
