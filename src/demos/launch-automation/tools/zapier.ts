import { html, type Html } from '../../salesforce/html';
import type { Tool, View } from './window';

function body({ trail, step }: View): Html {
  if (step === 'break' && trail.every(({ from }) => from === null)) {
    return html`<p class="empty">Nobody has this open. When a run fails, Zapier sends an email.</p>`;
  }
  if (trail.length === 0) return html`<p class="empty">It watches Salesforce and Jira. When one changes, it tells the other.</p>`;
  return html`<ol class="trail">${trail.map(({ by, text }) => html`<li><b>${by}</b><span>${text}</span></li>`)}</ol>`;
}

export const zapier: Tool = { id: 'zapier', name: 'Zapier', role: () => 'The carrier in between', body };
