import { html, type Html } from '../../salesforce/html';
import { icon } from '../../salesforce/icons';
import { PHASES, STORE } from '../data/story';
import { GO_LIVE_DAYS } from '../model/calendar';
import { shortDay, weekday } from '../model/days';
import type { StepId } from '../model/steps';
import type { Tool, View } from './window';

const PHASE_NOW: Readonly<Record<StepId, string>> = {
  ask: 'Store system', watch: 'Store system', deliver: 'Store system', move: 'Configuration call', break: 'Go live', look: 'Go live',
};

function dateSlider(goLive: string): Html {
  const at = GO_LIVE_DAYS.indexOf(goLive);
  const last = GO_LIVE_DAYS.length - 1;
  return html`<div class="plan__slide">
    <input type="range" id="go-live" min="0" max="${last}" step="1" value="${at}" data-days aria-label="Go-live date" aria-valuetext="${weekday(goLive)}">
    <p aria-hidden="true"><span>${shortDay(GO_LIVE_DAYS[0]!)}</span><span>${shortDay(GO_LIVE_DAYS[last]!)}</span></p>
  </div>`;
}

function body({ desk: { projectGoLive }, step, isLive }: View): Html {
  const now = PHASES.indexOf(PHASE_NOW[step] as (typeof PHASES)[number]);
  return html`<div class="plan">
    <h3>${STORE.name}</h3>
    <p class="plan__date" data-field="project_go_live"><span>Go-live date</span><output for="go-live" data-part="picked-day">${weekday(projectGoLive)}</output></p>
    ${step === 'move' && isLive ? dateSlider(projectGoLive) : ''}
    <ol>${PHASES.map((phase, index) => {
      const state = index < now ? 'done' : index === now ? 'now' : 'next';
      return html`<li class="is-${state}">${state === 'done' ? icon('check', 12) : html`<i></i>`}<span>${phase}</span></li>`;
    })}</ol>
  </div>`;
}

export const rocketlane: Tool = { id: 'rocketlane', name: 'Rocketlane', role: () => 'The project plan', body };
