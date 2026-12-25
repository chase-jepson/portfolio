import { html, type Html } from '../../salesforce/html';
import { CALL_TITLE, PATH, PROMPT, TRANSCRIPT, WITH_NAMES, WITHOUT_NAMES } from '../data/call';

export function callResult(hasNames: boolean): Html {
  const { points, actions } = hasNames ? WITH_NAMES : WITHOUT_NAMES;
  return html`<section class="prompt" aria-label="The prompt">
      <h3>What I asked ChatGPT <span>reworded</span></h3>
      ${PROMPT.filter(({ isNew }) => hasNames || !isNew).map(({ text, isNew }) => html`<p class="${isNew ? 'is-new' : ''}">${text}</p>`)}
    </section>
    <section class="summary" aria-label="The summary">
      <h3>What came back <span>in Salesforce and Slack</span></h3>
      <ul>${points.map((point) => html`<li>${point}</li>`)}</ul>
      <h4>Action items</h4>
      <ul>${actions.map(([who, what]) => html`<li><b class="${hasNames ? 'is-name' : 'is-nobody'}">${who}</b> ${what}</li>`)}</ul>
    </section>`;
}

export const callSwitch = (hasNames: boolean): Html => html`${[
  { id: 'first', label: 'First prompt', value: false },
  { id: 'names', label: 'With the names', value: true },
].map(({ id, label, value }) => html`<button type="button" id="prompt-${id}" data-action="prompt" data-names="${value ? 'yes' : 'no'}" aria-pressed="${value === hasNames ? 'true' : 'false'}">${label}</button>`)}`;

export const callStage = (hasNames: boolean): Html => html`<div class="call">
  <ol class="call__path" aria-label="The path of a call">${PATH.map((tool) => html`<li>${tool}</li>`)}</ol>
  <details class="call__text" open><summary><h2>${CALL_TITLE}</h2></summary>
    <ol tabindex="0" aria-label="Transcript">${TRANSCRIPT.map(([speaker, words]) => html`<li><b>Speaker ${speaker}</b><p>${words}</p></li>`)}</ol></details>
  <div class="call__side"><div class="la-pair" role="group" aria-label="Which prompt?" data-part="call-switch">${callSwitch(hasNames)}</div>
    <div class="call__result" data-part="call-result">${callResult(hasNames)}</div></div>
</div>`;
