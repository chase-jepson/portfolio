import { html, type Html } from '../../salesforce/html';
import type { Beat, ToolId } from '../model/beats';
import type { Desk } from '../model/desk';
import type { StepId } from '../model/steps';

export interface View {
  desk: Desk;
  step: StepId;
  isLive: boolean;
  trail: readonly Beat[];
}

export interface Tool {
  id: ToolId;
  name: string;
  role: (step: StepId) => string;
  body: (view: View) => Html;
}

export const isEarly = (step: StepId) => step === 'ask' || step === 'watch' || step === 'deliver';

export function toolWindow({ id, name, role, body }: Tool, view: View): Html {
  return html`<section class="win win--${id}" data-tool="${id}" aria-label="${name}">
    <header><h2>${name}</h2><p data-part="role-${id}">${role(view.step)}</p><button type="button" class="win__check" data-action="check" data-check="${id}" hidden>Is it this one?</button></header>
    <div class="win__body" data-part="${id}" role="group" aria-label="Inside ${name}" tabindex="0">${body(view)}</div>
    <p class="win__note" data-part="note-${id}" hidden></p>
  </section>`;
}
