import { html, type Html } from '../../salesforce/html';
import { MIGRATION_STATUSES, MISSING_WORD } from '../data/story';
import type { Desk } from '../model/desk';

export function lists({ migrationTicket, salesforce }: Desk, wrong: string | null): Html {
  const isAdded = salesforce.accepted.includes(MISSING_WORD);
  return html`<div class="lists" role="dialog" aria-labelledby="lists-title">
    <p class="la-tag">Added for this site. Rebuilt from my notes</p>
    <h2 id="lists-title" tabindex="-1">Jira says ${migrationTicket.status}. Salesforce still says ${salesforce.migrationStatus}.</h2>
    <p>${isAdded
      ? 'That was the whole problem. One word was missing from a list.'
      : 'Each tool has its own list of status words. Salesforce turns down a word it doesn’t know. Which one is missing on its side?'}</p>
    <div class="lists__pair">
      <section><h3>Words in Jira</h3><ul>${MIGRATION_STATUSES.map((word) => html`<li>${isAdded
        ? html`<span class="word">${word}</span>`
        : html`<button type="button" class="word" id="word-${word.toLowerCase().replace(' ', '-')}" data-action="word" data-word="${word}">${word}</button>`}</li>`)}</ul></section>
      <section><h3>Words in Salesforce</h3><ul>${MIGRATION_STATUSES.map((word) =>
        salesforce.accepted.includes(word)
          ? html`<li><span class="word ${isAdded && word === MISSING_WORD ? 'is-added' : ''} ${word === wrong ? 'is-here' : ''}">${word}</span></li>`
          : html`<li><span class="word is-gap" aria-label="A word is missing here">?</span></li>`,
      )}</ul></section>
    </div>
    <footer><p role="status">${wrong ? `Salesforce knows “${wrong}”. Look again.` : isAdded ? 'Now send the update again.' : ''}</p>
      ${isAdded ? html`<button type="button" class="la-main" id="send-again" data-action="send-again">Send it again</button>` : ''}</footer>
  </div>`;
}
