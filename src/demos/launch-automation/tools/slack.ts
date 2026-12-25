import { html, type Html } from '../../salesforce/html';
import { PEOPLE, STORE, TICKETS } from '../data/story';
import type { Post } from '../model/desk';
import { isEarly, type Tool, type View } from './window';

const link = (to: string, words: string) => html`<button type="button" class="slack__link" data-action="show" data-show="${to}">${words}</button>`;

const card = html`<dl class="slack__card"><div class="is-wide"><dt>${STORE.name}</dt></div>
  <div><dt>Case Number</dt><dd>${STORE.caseNumber}</dd></div><div><dt>Status</dt><dd>Implementation</dd></div>
  <div><dt>Priority</dt><dd>Medium</dd></div><div><dt>Subject</dt><dd>${STORE.type}</dd></div></dl>`;

const post = ({ kind, text, confirm }: Post): Html => html`<article class="slack__post" data-field="${kind}">
  <span class="slack__face" aria-hidden="true">R</span>
  <div><p class="slack__who"><b>Request bot</b> <span>APP</span></p>
    <p>${text}</p>
    ${kind === 'asked'
      ? html`<p>Ticket: ${link('jira', TICKETS.request)}</p><p>Case: ${link('salesforce', STORE.caseNumber)}</p>
        <p>${confirm ?? html`@${PEOPLE.manager} for visibility`}</p>${card}`
      : ''}</div>
</article>`;

function body({ desk: { posts, requestTicket }, step }: View): Html {
  const isWaiting = isEarly(step) && posts.length === 0;
  const quiet = isWaiting && requestTicket ? 'Waiting for the ticket link.' : isWaiting ? 'No posts yet.' : 'No new posts today.';
  return html`<p class="slack__channel"># instance-requests</p>
    ${isEarly(step) && posts.length > 0 ? posts.toReversed().map(post) : html`<p class="empty">${quiet}</p>`}`;
}

export const slack: Tool = { id: 'slack', name: 'Slack', role: () => 'Everybody’s channel', body };
