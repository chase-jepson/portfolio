import { html, Html } from '../../salesforce/html';
import { ZAP, type Sides, type ZapRun, type ZapStep } from '../model/zap';

const LINES = {
  copy: '<path d="M8 8h11v11H8zM5 16V5h11"/>',
  pencil: '<path d="m5 19 1-4L16 5l3 3L9 18z"/>',
  filter: '<path d="M4 5h16l-6 7v7l-4-2v-5z"/>',
  clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l-3 2"/>',
  down: '<path d="m7 10 5 5 5-5"/>',
  grid: '<path d="M6 6h.01M12 6h.01M18 6h.01M6 12h.01M12 12h.01M18 12h.01M6 18h.01M12 18h.01M18 18h.01" stroke-width="3"/>',
  folder: '<path d="M3 6h6l2 2h10v11H3z"/>',
};
const line = (name: keyof typeof LINES) =>
  new Html(`<svg class="z-icon" viewBox="0 0 24 24" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">${LINES[name]}</svg>`);

export interface ZapView {
  step: number;
  reached: number;
  sides: Sides;
  runs: readonly ZapRun[];
  hasFilter: boolean;
  isRunning: boolean;
  loops: number;
  isTried: boolean;
}

export const START_ZAP: ZapView = {
  step: 5, reached: 0, sides: { jira: 'Done', salesforce: 'Ready' }, runs: [], hasFilter: true, isRunning: false, loops: 0, isTried: false,
};

const isFilter = ({ app }: ZapStep) => app === 'Filter by Zapier';

function card(step: ZapStep, index: number, { step: picked, reached, runs, hasFilter }: ZapView): Html {
  const number = index + 1;
  const isOut = !hasFilter && number === 5;
  const isStopped = runs.at(-1)?.result === 'Filtered' && number === 5 && reached === 5;
  const state = isStopped ? 'is-stopped' : number <= reached ? 'is-reached' : '';
  return html`<li class="${state} ${isOut ? 'is-out' : ''}">
    <button type="button" class="z-card" id="zap-${number}" data-action="zap-step" data-number="${number}" aria-pressed="${number === picked ? 'true' : 'false'}">
      <span class="z-card__top"><span class="z-app ${isFilter(step) ? 'z-app--filter' : ''}">${isFilter(step) ? line('filter') : html`<i class="z-tile z-tile--${step.app.slice(0, 4).toLowerCase()}"></i>`}${step.app}</span>
        ${number === 1 ? html`<span class="z-every">${line('clock')}1 min</span>` : ''}<span class="z-tools">${line('copy')}${line('pencil')}</span></span>
      <span class="z-card__title"><b>${number}.</b> ${step.title}${isFilter(step) ? line('down') : ''}</span>
    </button>
    <span class="z-result" aria-hidden="true">${isStopped ? 'Filtered' : isOut ? 'Taken out' : number <= reached ? '✓' : ''}</span>
  </li>`;
}

export const zapSteps = (view: ZapView): Html => html`${ZAP.map((step, index) => card(step, index, view))}`;

export function zapNotes(view: ZapView): Html {
  const { step, sides, runs, loops } = view;
  const { title, does } = ZAP[step - 1]!;
  return html`<p class="la-tag">Added for this site</p>
    <div class="z-says"><h3>${step}. ${title}</h3><p>${does}</p></div>
    <dl class="z-sides"><div><dt>Jira says</dt><dd>${sides.jira}</dd></div><div class="${sides.jira === sides.salesforce ? '' : 'is-off'}"><dt>Salesforce says</dt><dd>${sides.salesforce}</dd></div></dl>
    ${loops > 0
      ? html`<p class="z-loops"><b>${loops}</b> runs so far</p>`
      : html`<ol class="z-runs">${runs.map(({ result }, index) => html`<li><span>Run ${index + 1}</span><b class="is-${result.toLowerCase()}">${result}</b></li>`)}</ol>`}`;
}

export const zapEditor = (view: ZapView): Html => html`<div class="zap">
  <header class="z-bar"><span class="z-bar__apps">${line('grid')}<b>Zaps</b></span>
    <span class="z-bar__name"><span>${line('folder')}Data Migration /</span><i>CJ</i><h2>Data Migration Board - Jira</h2></span></header>
  <div class="z-sub"><span class="z-switch" role="img" aria-label="On"></span><p><u>v5.</u> is in use by <b>Chase J.</b> May 12, 2024</p>
    <button type="button" id="zap-run" data-action="zap-run">Run</button></div>
  <aside class="z-notes" data-part="zap-notes">${zapNotes(view)}</aside>
  <div class="z-canvas" role="region" aria-label="The steps of the Zap" tabindex="0"><ol data-part="zap-steps">${zapSteps(view)}</ol></div>
</div>`;
