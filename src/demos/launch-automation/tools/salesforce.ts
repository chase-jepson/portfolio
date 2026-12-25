import { html, type Html } from '../../salesforce/html';
import { tile } from '../../salesforce/icons';
import { field } from '../../salesforce/parts';
import { STORE, TICKETS } from '../data/story';
import type { Tool, View } from './window';

const link = (to: string, words: string) => html`<button type="button" class="sf-link" data-action="show" data-show="${to}">${words}</button>`;

const readyNotice = (title: string): Html => html`<div class="ready" data-field="notice">
  <span class="ready__icon"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M13 2 5 14h6l-1 8 9-13h-6z" fill="currentColor"/></svg></span>
  <div><strong>${title}</strong><p>Please set it up and share it with the client when ready.</p><p class="ready__time">a few seconds ago</p></div>
</div>`;

function body({ desk: { salesforce: now } }: View): Html {
  const rows = [
    { name: 'address', label: 'Treez URL', value: now.address },
    { name: 'ticket_link', label: 'Instance Ticket', value: now.ticketLink && link('jira', now.ticketLink) },
    { name: 'delivery', label: 'Instance Delivery Date', value: now.delivery },
    { name: 'request_status', label: 'Instance Request Status', value: now.requestStatus },
    { name: 'go_live', label: 'Projected Go Live Date', value: now.goLive },
    { name: 'migration_ticket', label: 'Migration Ticket', value: TICKETS.migration },
    { name: 'migration', label: 'Projected Migration Date', value: now.migration },
    { name: 'migration_status', label: 'Migration Status', value: now.migrationStatus },
  ];
  return html`<div class="case">
    <div class="case__top">${tile('case', 'case', 'medium')}<div><p>Case ${STORE.caseNumber}</p><h3>${STORE.name}</h3></div></div>
    <dl class="sf-fields">${rows.map(({ value, ...row }) =>
      typeof value === 'object' && value !== null
        ? html`<div class="sf-field" data-field="${row.name}"><dt>${row.label}</dt><dd><span class="sf-value">${value}</span></dd></div>`
        : field({ ...row, value }),
    )}</dl>
    ${now.notice ? readyNotice(now.notice) : ''}
  </div>`;
}

export const salesforce: Tool = { id: 'salesforce', name: 'Salesforce', role: () => 'The store’s record', body };
